// The director: loads the assets, builds every world once, then each frame hands render(t) to the shot that owns t.
// A shot is { id (its cue in CUES), place (a world), cam(k, t, S, W) -> {p, q, fov, roll, near?, far?}, do?(S, W, k, t),
// after?(S, W, k, t) } or, for split screens and montages, { id, place, render(S, k, t) } that draws with S.view().
// Each shot runs from its cue to the next shot's cue; k is 0..1 across it. Worlds reset to defaults every frame.
// Dev: index.html?worlds=town,studio builds only those worlds (tools/look.mjs and tools/frames.mjs --worlds).
import { THREE, W, H, makeRenderer, aim, clamp, toScreen, win, seg } from "./kit/core.js";
import { loadAll } from "./kit/load.js";
import * as UI from "./kit/ui.js";
import * as PLACES from "./places/index.js";
import * as SHOTFILES from "./shots/index.js";

const host = window.__hp;
const C = window.CUES;
const renderer = makeRenderer(document.getElementById("gl"));
const fctx = document.getElementById("front").getContext("2d");
const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 20000);

const wantParam = new URLSearchParams(location.search).get("worlds");
const wanted = wantParam ? wantParam.split(",").map((s) => s.trim()).filter(Boolean) : null;
const dev = !!wanted;

// ---------- load the place modules (in dev: only those with a wanted world) ----------
const ASSETS = { models: [], tex: [], img: {}, hdr: {} };
const builders = {};
for (const path of PLACES.MODULES) {
  let m;
  try { m = await PLACES.load(path); }
  catch (e) { if (!dev) throw e; console.warn(`places ${path} skipped: ${e.message}`); continue; }
  const names = Object.keys(m.worlds || {}).filter((n) => !wanted || wanted.includes(n));
  if (!names.length) continue;
  const a = m.assets || {};
  for (const id of a.models || []) if (!ASSETS.models.includes(id)) ASSETS.models.push(id);
  for (const id of a.tex || []) if (!ASSETS.tex.includes(id)) ASSETS.tex.push(id);
  Object.assign(ASSETS.img, a.img || {});
  Object.assign(ASSETS.hdr, a.hdr || {});
  for (const n of names) builders[n] = m.worlds[n];
}
if (wanted) for (const n of wanted) if (!builders[n]) console.warn(`no world "${n}" in any place module`);
await loadAll(ASSETS);
const worlds = {};
for (const [name, build] of Object.entries(builders)) worlds[name] = build(renderer);

// ---------- the shots ----------
const SHOTS = [];
for (const path of SHOTFILES.FILES) {
  try { SHOTS.push(...(await SHOTFILES.load(path)).default); }
  catch (e) { if (!dev) throw e; console.warn(`shots ${path} skipped: ${e.message}`); }
}
// shot times: each starts on its cue (the first at 0) and ends where the next starts. In dev, shots whose world
// isn't built are dropped after the times are worked out, so every shot keeps its real length.
const timed = SHOTS.filter((s) => C[s.at || s.id] !== undefined).map((s) => ({ ...s, t0: C[s.at || s.id] + (s.off || 0) }));
timed.sort((a, b) => a.t0 - b.t0);
if (timed.length) timed[0].t0 = 0;
timed.forEach((s, i) => (s.t1 = i + 1 < timed.length ? timed[i + 1].t0 : host.duration));
const list = timed.filter((s) => worlds[s.place]);
if (!dev) {
  const missing = SHOTS.filter((s) => !worlds[s.place]).map((s) => `${s.id}:${s.place}`);
  if (missing.length) throw new Error("shots in unknown worlds: " + missing.join(" "));
}

const S = {
  THREE, C, camera, renderer, f: fctx, UI, worlds, W, H, t: 0, win, seg, clamp,
  /** screen point of a world point (or a point in obj's frame) */
  at: (p, obj) => toScreen(camera, p, obj),
  /** a label on a leader: target = world point (or [p, obj]); (dx, dy) offset of the pill from the target, px */
  tag(s, target, dx, dy, k, o = {}) {
    const P = Array.isArray(target[0]) || (target.length === 2 && target[1] && target[1].isObject3D) ? toScreen(camera, target[0], target[1]) : toScreen(camera, target);
    if (P.z > 1) return;
    UI.tag(fctx, s, P.x, P.y, P.x + dx, P.y + dy, k, o);
  },
  badge: (big, small, a, o) => UI.badge(fctx, big, small, a, o),
  place: (s, a, sub) => UI.placeName(fctx, s, a, sub),
  /**
   * Render a world into part of the frame (split screens, montages). rect = [x, y, w, h] in px from the top left
   * (default: the whole frame). cam = {p, q, fov, roll}. fn(W) runs after the world's reset, before rendering.
   */
  view(name, cam, rect = [0, 0, W, H], fn = null) {
    const Wd = worlds[name];
    if (!Wd) return;
    Wd.reset(S.t, S);
    const [x, y, w, h] = rect;
    camera.aspect = w / h;
    aim(camera, cam.p, cam.q, cam.fov ?? 40, cam.roll ?? 0);
    camera.near = cam.near ?? Wd.near ?? 0.05; camera.far = cam.far ?? Wd.far ?? 20000; camera.updateProjectionMatrix();
    if (fn) fn(Wd);
    if (Wd.beforeRender) Wd.beforeRender(S);
    renderer.setScissorTest(true);
    renderer.setScissor(x, H - y - h, w, h);
    renderer.setViewport(x, H - y - h, w, h);
    renderer.render(Wd.scene, camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  },
  /**
   * Montages: draw another shot (by id) as it looks at its own k (0..1), into rect, without its labels. The shot runs
   * on its own clock (S.t, S.t0, S.k, S.in are its own while it draws), so its motion and effects match the film.
   * Returns false if that shot's world isn't built (dev).
   */
  replay(id, k, rect = [0, 0, W, H]) {
    const s = timed.find((x) => x.id === id), Wd = s && worlds[s.place];
    if (!Wd || s.render) return false;
    const keep = { t: S.t, shot: S.shot, k: S.k, t0: S.t0, t1: S.t1, dur: S.dur, in: S.in };
    const t = s.t0 + k * (s.t1 - s.t0);
    Object.assign(S, { t, shot: s, k, t0: s.t0, t1: s.t1, dur: s.t1 - s.t0, in: (a = 0.3, fi = 0.4, b = 0.2, fo = 0.3) => win(t, s.t0 + a, s.t1 - b, fi, fo) });
    const [x, y, w, h] = rect;
    Wd.reset(t, S);
    camera.aspect = w / h;
    const c = s.cam(k, t, S, Wd);
    aim(camera, c.p, c.q, c.fov ?? 40, c.roll ?? 0);
    camera.near = c.near ?? Wd.near ?? 0.05; camera.far = c.far ?? Wd.far ?? 20000; camera.updateProjectionMatrix();
    if (s.do) s.do(S, Wd, k, t);
    if (Wd.beforeRender) Wd.beforeRender(S);
    renderer.setScissorTest(true);
    renderer.setScissor(x, H - y - h, w, h);
    renderer.setViewport(x, H - y - h, w, h);
    renderer.render(Wd.scene, camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    Object.assign(S, keep);
    return true;
  },
};

host.render = (t) => {
  S.t = t;
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.clearRect(0, 0, W, H);
  if (!list.length) { renderer.clear(); return; }
  let i = list.findIndex((s) => t < s.t1);
  if (i < 0) i = list.length - 1;
  const s = list[i];
  const Wd = worlds[s.place];
  const k = clamp((t - s.t0) / (s.t1 - s.t0));
  S.shot = s; S.k = k; S.t0 = s.t0; S.t1 = s.t1; S.dur = s.t1 - s.t0;
  /** 0..1 envelope inside the shot: in after a s, out b s before the end */
  S.in = (a = 0.3, fi = 0.4, b = 0.2, fo = 0.3) => win(t, s.t0 + a, s.t1 - b, fi, fo);
  renderer.clear();
  if (s.render) { s.render(S, k, t); return; }
  Wd.reset(t, S);
  const c = s.cam(k, t, S, Wd);
  aim(camera, c.p, c.q, c.fov ?? 40, c.roll ?? 0);
  camera.near = c.near ?? Wd.near ?? 0.05; camera.far = c.far ?? Wd.far ?? 20000; camera.updateProjectionMatrix();
  if (s.do) s.do(S, Wd, k, t);
  if (Wd.beforeRender) Wd.beforeRender(S);
  renderer.render(Wd.scene, camera);
  if (s.after) s.after(S, Wd, k, t);
};

/** Dev: render any world from any camera, without shots (tools/look.mjs). js: code run with (S, W, t, THREE) after reset. */
window.__look = (world, p, q, fov = 40, t = 0, js = "") => {
  const Wd = worlds[world];
  if (!Wd) throw new Error(`no world "${world}" (built: ${Object.keys(worlds).join(", ")})`);
  S.t = t; S.k = 0.5; S.t0 = t - 1; S.t1 = t + 1; S.dur = 2; S.in = () => 1;
  Wd.reset(t, S);
  fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, W, H);
  aim(camera, p, q, fov, 0);
  camera.near = Wd.near ?? 0.05; camera.far = Wd.far ?? 20000; camera.updateProjectionMatrix();
  if (js) new Function("S", "W", "t", "THREE", js)(S, Wd, t, THREE);
  if (Wd.beforeRender) Wd.beforeRender(S);
  renderer.clear(); renderer.render(Wd.scene, camera);
};

/** Dev: what the last render drew. */
window.__lookInfo = () => { const r = renderer.info.render, gl = renderer.getContext(); return `${r.calls} calls, ${(r.triangles / 1000).toFixed(0)}k tris, gl ${gl.getError()}, lost ${gl.isContextLost()}`; };

document.fonts.ready.then(() => {
  host.render(0);
  host.ready();
});
