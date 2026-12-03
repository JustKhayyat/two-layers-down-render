// Town shots, part B: "The tower" (rooftop, the panel opened in place, the side-on cut through the street) and
// "Sharing the air" (the crowd, the time–frequency grid, the 5G panel).
import { THREE, move, orbit, clamp, seg, io, oc, glide, lerp, L3, deg, ORANGE, TEAL } from "../kit/core.js";
import { pose } from "../kit/people.js";
import { MAST_AT, ROOF, ROOF5G } from "../kit/town.js";
import { YOU_PHONE, panelFront, phoneUp, busAt } from "./town.js";
import { drawScreen } from "../kit/props.js";

const _v = new THREE.Vector3();
const wp = (o, p = [0, 0, 0]) => { o.updateWorldMatrix(true, false); return _v.set(...p).applyMatrix4(o.matrixWorld).toArray(); };
const PC = [0, 29.6, -10]; // panel 0's centre (faces +z, over the café)
const ringAt = (sh, at, r, a) => { sh.position.set(...at); sh.set(r, a); };
/** panel 0 seen through its cover (the cover stays in place, nearly clear) */
function seeThrough(Pn, k) { Pn.cover.position.y = 0; Pn.coverMat.opacity = 1 - 0.8 * k; Pn.coverMat.depthWrite = k < 0.05; Pn.cover.visible = true; Pn.inner.visible = k > 0.01; }
/** the flat beam from panel 0, tilted down by tilt degrees */
function beam(T, a, tilt = 6, reach = 1) { T.beam.position.set(...panelFront(T, 0)); T.beam.rotation.set(-deg(tilt), Math.PI, 0, "YXZ"); T.beam.set(a, reach); }
/** a line from every phone on the street to panel 0 (teal), yours orange */
function phoneLinks(T, a, t) {
  const to = panelFront(T, 0);
  let n = 1;
  T.links[0].set(YOU_PHONE, to, 0.9 * a, ((t * 0.7) % 1), 0.035);
  for (const p of T.people) {
    if (n >= T.links.length || !p.visible) continue;
    p.updateMatrixWorld(true); p.armR.hand.getWorldPosition(_v);
    T.links[n++].set(_v.toArray(), to, 0.45 * a, -1, 0.02);
  }
  for (const y of [1.4, 1.9]) for (const dx of [-3, 0, 3]) if (n < T.links.length) T.links[n++].set([T.bus.position.x + dx, y + 0.6, T.bus.position.z], to, 0.45 * a, -1, 0.02);
}
/** the grid's tile (col, row) in the world */
const tile = (T, c, r) => T.tileAt(c, r);
const VIDEO = 0x5b7a99, BUS = 0x2aa39a;
/** a leader line from a world point (a tile) to another (a phone); from the top of the frame if the tile is off camera */
function lead(S, from, to, color, a) {
  if (a <= 0.001) return;
  const b = S.at(to); if (b.z > 1) return;
  let p = S.at(from); if (p.z > 1 || p.y < -200) p = { x: b.x + 120, y: -10 };
  S.UI.line(S.f, p.x, p.y, b.x, b.y, color, 4, a); S.UI.dot(S.f, b.x, b.y, 9, color, a);
}

export default [
  // ===================== the tower =====================
  { id: "S034", place: "town",
    cam: move({ p: [[1.6, ROOF - 0.8, -3.6], [1.3, ROOF + 2.7, -4.3]], q: [[0, ROOF + 1.5, -10.6], [0, ROOF + 4.4, -10.6]], fov: 46 }),
    do(S, T) { T.sun.focus([0, ROOF + 3, -9.6], 10); } },
  { id: "S035", place: "town",
    cam: move({ p: [[-6.5, 0.45, 8.7], [-4.2, 0.55, 8.4]], q: [[-3.5, 1.3, 6.0], [0, 28.5, -10.6]], fov: [52, 30], ease: (x) => 0.3 * x + 0.7 * io(clamp(x)) }),
    do(S, T) { T.sun.focus([-3, 8, -2], 30); } },
  { id: "S036", place: "town",
    cam: orbit([0, 29.4, -10.6], 4.4, 0.6, 15, 135, { q: [0, 29.2, -10.6], fov: 46 }),
    do(S, T) { T.sun.focus([0, 29, -10.6], 6); } },
  { id: "S037", place: "town",
    cam: (k) => { const e = glide(k), a = deg(lerp(0, 40, e)); return { p: [6 * Math.sin(a), 155, -10.6 + 6 * Math.cos(a) + 40], q: [0, 0, 10], fov: 50, roll: a }; },
    do(S, T, k) { T.slices.forEach((s, i) => { s.material.depthTest = false; s.children[0].material.depthTest = false; s.set(seg(k, 0.1 + i * 0.12, 0.35 + i * 0.12), io(seg(k, 0.1 + i * 0.12, 0.45 + i * 0.12))); }); T.sun.focus([0, 0, 0], 220); },
    after(S, T, k) {
      T.mast.panels.forEach((Pn, i) => { const a = deg(Pn.azimuth), p = [100 * Math.sin(a), 1, -10.6 + 100 * Math.cos(a)]; S.tag("120°", p, 0, 0, seg(k, 0.45 + i * 0.08, 0.65 + i * 0.08), { noLeader: true }); });
      S.tag("café", [0, 1, 18], 120, 90, seg(k, 0.5, 0.7), { color: ORANGE });
    } },
  { id: "S038", place: "town",
    cam: (k, t, S, T) => { const e = glide(k), a = deg(lerp(150, 35, e)), r = 2.3; return { p: [PC[0] + r * Math.sin(a), PC[1] + 0.5, PC[2] + r * Math.cos(a)], q: [PC[0], PC[1] - 0.15, PC[2] - 0.15], fov: 44 }; },
    do(S, T) { T.sun.focus(PC, 5); },
    after(S, T, k) { S.tag("radio", wp(T.mast.radios[0]), -200, -120, seg(k, 0.12, 0.35) * (1 - seg(k, 0.55, 0.65))); S.tag("antenna", panelFront(T, 0), 220, -140, seg(k, 0.62, 0.85)); } },
  { id: "S039", place: "town",
    cam: move({ p: [[4.2, ROOF + 1.2, -5.2], [-1.2, ROOF + 1.4, -5.5]], q: [[1.2, ROOF + 2.4, -9.2], [0.4, ROOF + 3.6, -10]], fov: 50 }),
    do(S, T) { T.tech.rotation.y = -0.2; T.tech.head.rotation.x = -0.5; T.sun.focus([1, ROOF + 2, -8.6], 8); },
    after(S) { S.badge("1.4–1.85 m tall · 15–18 kg", "", S.in(0.8)); } },
  { id: "S040", place: "town",
    cam: move({ p: [[0.9, 30.0, -7], [0.4, 29.75, -8.3]], q: [PC, [0, 29.7, -10]], fov: 42 }),
    do(S, T, k) { T.mast.panels[0].open(io(seg(k, 0.15, 0.95))); T.sun.focus(PC, 4); } },
  { id: "S041", place: "town",
    cam: move({ p: [[0.2, 30.35, -9.35], [0.2, 29.0, -9.4]], q: [[0, 30.2, -9.95], [0, 28.85, -9.95]], fov: 42, near: 0.02 }),
    do(S, T) { T.mast.panels[0].open(1); T.sun.focus(PC, 3); },
    after(S, T, k) { S.tag("aluminium reflector", wp(T.mast.panels[0].reflector, [0.08, 0, 0]), 260, 100, seg(k, 0.3, 0.6)); } },
  { id: "S042", place: "town",
    cam: (k, t, S, T) => {
      const X = T.mast.panels[0].lowX[2].group, c = wp(X), lo = wp(T.mast.panels[0].lowX[0].group);
      const e = glide(k), a = deg(lerp(-40, 35, io(seg(k, 0.45, 1))));
      const track = L3([lo[0] + 0.12, lo[1], lo[2] + 0.34], [c[0] + 0.1, c[1], c[2] + 0.33], seg(e, 0, 0.5) * 2 > 1 ? 1 : seg(e, 0, 0.5));
      const orb = [c[0] + 0.3 * Math.sin(a), c[1] + 0.06, c[2] + 0.3 * Math.cos(a)];
      const m = io(seg(k, 0.42, 0.6));
      return { p: L3(track, orb, m), q: L3([c[0], lerp(lo[1], c[1], seg(e, 0, 0.5)), c[2]], c, m), fov: 42, near: 0.01 };
    },
    do(S, T, k) { const P0 = T.mast.panels[0]; P0.open(1); const X = P0.lowX[2];
      X.arms[0].material.color.lerpColors(new THREE.Color(0xd7d9db), new THREE.Color(ORANGE), seg(k, 0.55, 0.65));
      X.arms[1].material.color.lerpColors(new THREE.Color(0xd7d9db), new THREE.Color(TEAL), seg(k, 0.72, 0.82)); T.sun.focus(PC, 3); },
    after(S, T, k) { const X = T.mast.panels[0].lowX[2];
      S.tag("+45°", [[0.07, 0, 0], X.arms[0]], 140, -120, seg(k, 0.6, 0.75), { color: ORANGE });
      S.tag("−45°", [[0.07, 0, 0], X.arms[1]], -140, -120, seg(k, 0.77, 0.92), { color: TEAL }); } },
  { id: "S043", place: "town",
    cam: move({ p: [[0.15, 29.75, -9.45], [0.45, 29.85, -8.2]], q: [[0, 29.65, -9.95], [0, 29.6, -10]], fov: 44, near: 0.02 }),
    do(S, T) { const P0 = T.mast.panels[0]; P0.open(1); P0.lowX[2].arms[0].material.color.set(ORANGE); P0.lowX[2].arms[1].material.color.set(TEAL); T.sun.focus(PC, 3); },
    after(S, T, k) { const P0 = T.mast.panels[0];
      S.tag("low band", wp(P0.lowX[3].group), 230, -40, seg(k, 0.3, 0.55));
      S.tag("high band", wp(P0.highX[4].group), -240, 60, seg(k, 0.45, 0.7)); } },

  // ---------- the beam aimed down: a side-on cut through the street at x = 0.3 ----------
  { id: "S048", place: "town",
    cam: move({ p: [[70, 18, 22], [70, 17, 8]], q: [[0, 14, 22], [0, 14, 8]], fov: 46 }),
    do(S, T, k) { T.cut(S); beam(T, 0.9, lerp(0, 8, io(seg(k, 0.05, 0.8)))); T.sun.focus([0, 10, 30], 120); },
    after(S, T) { T.uncut(S); } },
  { id: "S049", place: "town",
    cam: move({ p: [[70, 18, 8], [260, 90, 180], [470, 150, 350]], q: [[0, 14, 8], [0, 18, 200], [0, 20, 350]], fov: 46 }),
    do(S, T, k) { beam(T, 0.9, 8); const a = seg(k, 0.25, 0.45); // no cut here: pulled back this far, it would show the void under the ground
      T.dash.set(panelFront(T, 0), [0, 30, 900], 0.85 * a, -1, 1.2, 0); T.sun.focus([0, 10, 200], 400); },
    after(S, T, k) { const end = S.at([0, 30, 700]);
      S.tag("the next town over", [0, 30, 700], -60, -110, seg(k, 0.45, 0.65));
      if (end.z < 1) S.UI.cross(S.f, end.x, end.y, 34, "#e4570f", seg(k, 0.65, 0.75)); } },
  { id: "S050", place: "town",
    cam: (k, t, S, T) => { const e = glide(k), a = deg(lerp(40, 75, e)), r = lerp(1.1, 9, io(seg(k, 0.5, 1)));
      return { p: [PC[0] + r * Math.sin(a), PC[1] + lerp(0.1, 6, io(seg(k, 0.5, 1))), PC[2] + r * Math.cos(a)], q: L3([0.1, 29.0, -9.9], [0, 18, 6], io(seg(k, 0.5, 1))), fov: 44, near: 0.02 }; },
    do(S, T, k, t) { const P0 = T.mast.panels[0]; seeThrough(P0, 1);
      const w = 0.5 - 0.5 * Math.cos((t - S.t0) * 1.4); // the motor turns, the rod slides
      P0.ret.rotation.y = (t - S.t0) * 6; P0.rod.position.y = 0.04 * w; P0.shifters.forEach((s, i) => (s.position.x = 0.1 + (i % 2 ? 1 : -1) * 0.012 * w));
      beam(T, 0.8 * seg(k, 0.45, 0.6), 4 + 6 * w); T.sun.focus([0, 20, -1.6], 30); },
    after(S, T, k) { S.tag("tilt motor", wp(T.mast.panels[0].ret), 200, 120, seg(k, 0.12, 0.3) * (1 - seg(k, 0.5, 0.6))); S.badge("tilt 0–10°", "", S.in(1.0)); } },
  { id: "S051", place: "town",
    cam: move({ p: [[1.6, 30.6, -5.1], [0.5, 29.8, -8.2]], q: [PC, [0, 29.6, -10]], fov: 42 }),
    do(S, T, k) { const d = Math.hypot(...PC.map((v, i) => v - YOU_PHONE[i])); ringAt(T.shells[0], YOU_PHONE, d - 3 + 3.6 * seg(k, 0.2, 0.8), 0.22 * seg(k, 0.15, 0.3) * (1 - seg(k, 0.8, 0.95))); T.sun.focus(PC, 6); },
    after(S) { S.badge("≈ 0.000 000 000 001 W", "", S.in(1.2)); } },
  { id: "S052", place: "town",
    cam: (k, t, S, T) => { const e = glide(k), a = deg(lerp(30, 95, e)), c = wp(T.mast.radios[0]); return { p: [c[0] + 1.3 * Math.sin(a), c[1] + 0.25, c[2] + 1.3 * Math.cos(a)], q: [c[0], c[1] - 0.15, c[2] + 0.2], fov: 42 }; },
    do(S, T, k) { const arm = T.mast.panels[0].arm;
      const a = wp(arm, [0, -0.755 - 0.05, 0.85 * 0.55 + 0.2]), b = wp(arm, [0, -0.43, 0.85 * 0.55 - 0.12]);
      T.links[0].set(a, b, 0.7 * seg(k, 0.1, 0.2) * (1 - seg(k, 0.7, 0.8)), seg(k, 0.15, 0.6), 0.02);
      T.mast.radios[0].led.material.emissiveIntensity = 0.4 + 5 * (seg(k, 0.6, 0.64) - seg(k, 0.74, 0.8)); T.sun.focus(PC, 4); } },

  // ===================== sharing the air =====================
  { id: "S053", place: "town",
    cam: move({ p: [[-6.0, 1.6, 8.6], [-7.0, 7.5, 8.3]], q: [[-6, 1.5, 0], [-3, 3.0, -6]], fov: 50 }),
    do(S, T, k, t) {
      for (let i = 0; i < 14; i++) { const p = T.people[i]; p.position.x = -17 + i * 1.9 + p.speed * (t - S.t0); }
      const d = t - S.t0; // the bus crosses westbound in the far lane, two cars eastbound in the near one
      T.bus.position.set(14 - 9 * d, 0, -2.4); T.bus.rotation.y = Math.PI;
      T.cars[0].position.x = -4 - 11 * d; T.cars[2].position.x = 40 - 11 * d; // a car ahead of it, one behind (far lane)
      T.cars[1].visible = T.cars[3].visible = T.cars[5].visible = false; // nothing in the near lane right under the crane
      T.sun.focus([-5, 2, 0], 25); } },
  { id: "S054", place: "town",
    cam: move({ p: [[-21, 2.4, 7.6], [-5, 2.8, 7.2]], q: [[-9, 5, -2], [1, 11, -8]], fov: 52 }),
    do(S, T, k, t) { phoneLinks(T, seg(k, 0.1, 0.35), t); T.sun.focus([-10, 5, 0], 30); } },
  { id: "S055", place: "town",
    cam: move({ p: [[0.5, 30.6, -11.8], [0.3, 29.4, -8.6]], q: [[0, 22, 5.4], [-3, 3, 7]], fov: 50 }),
    do(S, T, k, t) { phoneLinks(T, 1, t); T.sun.focus([0, 15, 0], 30); } },
  { id: "S056", place: "town",
    cam: orbit([4, 10.2, -0.5], 17, -4, -75, -58, { q: [4, 9.8, -0.5], fov: 52 }),
    do(S, T, k) { T.gridDraw(io(seg(k, 0.05, 0.9)), 0); T.sun.focus([4, 6, 0], 25); },
    after(S, T, k) { const { GX, GY } = T.gridSize; const a = seg(k, 0.6, 0.85);
      const L = S.at(tile(T, 0, 0)), R = S.at(tile(T, GX - 1, 0)), U = S.at(tile(T, 0, GY - 1));
      S.UI.arrow(S.f, L.x, L.y + 40, R.x, R.y + 40, "#ffffff", 4, a); S.UI.text(S.f, "time", R.x - 10, R.y + 80, { size: 30, weight: 800, color: "#ffffff", align: "right", alpha: a });
      S.UI.arrow(S.f, L.x - 40, L.y, U.x - 40, U.y, "#ffffff", 4, a); S.UI.text(S.f, "frequency", U.x - 60, U.y + 10, { size: 30, weight: 800, color: "#ffffff", align: "right", alpha: a }); } },
  { id: "S057", place: "town",
    cam: move({ p: [[-6, 10, 8.4], [12, 10.4, 8.4]], q: [[-3, 10, -0.5], [10, 10.3, -0.5]], fov: 62 }),
    do(S, T, k, t) { T.gridDraw(1, 0, (t - S.t0) * 5); T.sun.focus([4, 6, 0], 25); },
    after(S, T, k) { const { GX, GY } = T.gridSize;
      S.tag("frequency: 1,200 slices", tile(T, 5, GY - 3), 60, -90, seg(k, 0.08, 0.22) * (1 - seg(k, 0.5, 0.6)));
      S.tag("time: 1 ms", tile(T, 38, 0), -60, 50, seg(k, 0.45, 0.6));
      S.badge("1,200 × 15 kHz · every 1 ms", "", S.in(1.4)); } },
  { id: "S058", place: "town",
    cam: move({ p: [[6, 10.6, 8.6], [5, 10.3, 5.0]], q: [[4, 10.2, -0.5], [4.5, 10.3, -0.5]], fov: 50 }),
    do(S, T, k, t) { T.gridDraw(1, io(seg(k, 0.1, 0.85)), (t - S.t0) * 5 + 35); T.sun.focus([4, 6, 0], 25); } },
  { id: "S059", place: "town",
    cam: move({ p: [[14, 4.5, 6.2], [9.5, 3.0, 7.0], [6.2, 2.2, 7.6]], q: [[4.5, 10.2, -0.5], [1, 5, 4], [-1.86, 1.2, 11.1]], fov: [50, 34] }), // from down the pavement: the grid, then a 60° swing down through the glass to your table
    do(S, T, k, t) { phoneUp(T, 1, "ear"); T.gridDraw(1, 1, (t - S.t0) * 5 + 60, ORANGE); T.sun.focus([-1, 4, 6], 12); },
    after(S, T, k, t) { const s0 = (t - S.t0) * 5 + 60, col = Math.ceil(s0 / 20) * 20 - s0 + 20; T.phone.group.getWorldPosition(_v);
      lead(S, tile(T, Math.min(col, T.gridSize.GX - 1), 4), _v.toArray(), "#e4570f", seg(k, 0.35, 0.65)); } },
  { id: "S060", place: "town",
    cam: (k, t, S, T) => { const x = -8 + 9 * (t - S.t0); return { p: [x - 1, 4.0, 5.4], q: [x + 3, 5.5, -0.5], fov: 52 }; }, // in front of the lamp posts (z 6.3), so none wipes the frame
    do(S, T, k, t) { T.bus.position.x = -8 + 9 * (t - S.t0); T.gridDraw(1, 1, (t - S.t0) * 5 + 70, BUS); T.sun.focus([0, 4, 3], 15); },
    after(S, T, k) { lead(S, tile(T, 26, 1), [T.bus.position.x + 1.5, 2.4, T.bus.position.z + 1.3], "#0e8a84", seg(k, 0.2, 0.5)); } },
  { id: "S061", place: "town",
    cam: move({ p: [[-23, 3.2, 2.6], [-19.5, 2.4, 3.6]], q: [[-10, 5, 3], [-13.5, 2.2, 6.6]], fov: 50 }),
    do(S, T, k, t) { T.gridDraw(1, 1, (t - S.t0) * 5 + 80, VIDEO); T.sun.focus([-14, 2, 7], 10); },
    after(S, T, k) { lead(S, tile(T, 2, 12), T.viewer.P.group.position.toArray(), "#5b7a99", seg(k, 0.25, 0.55)); } },
  { id: "S062", place: "town",
    cam: move({ p: [[-4, 10, 8.4], [10, 10.2, 8.4]], q: [[0, 10.2, -0.5], [8, 10.2, -0.5]], fov: 52 }),
    do(S, T, k, t) { T.gridDraw(1, 1, (t - S.t0) * 5 + 90, ORANGE); T.sun.focus([4, 6, 0], 25); },
    after(S, T, k, t) { const s = (t - S.t0) * 5 + 90, c0 = Math.ceil(s / 20) * 20 - s; const a = S.at(tile(T, c0, 5)), b = S.at(tile(T, c0 + 20, 5));
      if (c0 + 20 < T.gridSize.GX) { const al = seg(k, 0.25, 0.45); S.UI.arrow(S.f, a.x, a.y - 60, b.x, b.y - 60, "#e4570f", 4, al); S.UI.arrow(S.f, b.x, b.y - 60, a.x, a.y - 60, "#e4570f", 4, al); S.tag("every 20 ms", [(tile(T, c0 + 10, 5))[0], tile(T, 0, 5)[1] + 1.2, -0.5], 0, -40, al, { noLeader: true }); } } },
  { id: "S063", place: "town",
    cam: move({ p: [[-6, 3.0, 8.3], [-3, 19, 19]], q: [[2, 8, -0.5], [4, 8.5, -1]], fov: 50 }),
    do(S, T, k, t) { T.gridDraw(1, 1, (t - S.t0) * 5 + 110); T.sun.focus([2, 6, 2], 30); } },
  { id: "S064", place: "town",
    cam: move({ p: [[13.5, ROOF5G - 1.2, -4.6], [12.6, ROOF5G + 4.2, -5.8]], q: [[17, ROOF5G + 1.0, -11], [17, ROOF5G + 2.2, -11]], fov: 44, ease: (x) => oc(clamp(x)) }),
    do(S, T) { T.sun.focus([17, ROOF5G, -11], 8); } },
  { id: "S065", place: "town",
    cam: (k, t, S, T) => { const f = wp(T.g5.front), c = wp(T.g5.group), d = [f[0] - c[0], 0, f[2] - c[2]], L = Math.hypot(d[0], d[2]); const e = glide(k), r = lerp(3.4, 1.15, e);
      return { p: [c[0] + d[0] / L * r + 0.3, c[1] + lerp(0.6, 0.15, e), c[2] + d[2] / L * r], q: c, fov: 42 }; },
    do(S, T, k) { T.g5.see(io(seg(k, 0.2, 0.7))); T.sun.focus([17, ROOF5G + 2, -11], 4); },
    after(S) { S.badge("256 antennas · 30 kg", "", S.in(1.2)); } },
  { id: "S066", place: "town",
    cam: (k, t, S, T) => { const x = walk66(t, S); return { p: [x - 5, 3.0, 1.2], q: [x + 0.5, 2.6, 6.6], fov: 52 }; },
    do(S, T, k, t) { const p = walker(T, walk66(t, S), 6.6, t); p.armR.hand.getWorldPosition(_v); T.beams5[0].set(wp(T.g5.front), _v.toArray(), seg(k, 0.1, 0.3), 0.5); T.sun.focus([walk66(t, S), 3, 6], 12); } },
  { id: "S067", place: "town",
    cam: (k, t, S, T) => { const x = -10 + 9 * (t - S.t0); return { p: [x - 8, 3.6, -3.4], q: [x + 2, 2.6, 4], fov: 52 }; },
    do(S, T, k, t) { const bx = -10 + 9 * (t - S.t0); T.bus.position.x = bx;
      const p = walker(T, walk66(t, S, S.t0 - 5.9), 6.6, t); p.armR.hand.getWorldPosition(_v);
      T.beams5[0].set(wp(T.g5.front), _v.toArray(), 1, 0.5); T.beams5[1].set(wp(T.g5.front), [bx + 1, 3.3, 2.4], seg(k, 0.1, 0.3), 1.4); T.sun.focus([bx, 3, 3], 20); } },
];

const walk66 = (t, S, t0 = S.t0) => -4 + 1.2 * (t - t0);
/** one of the street's people, made to walk along the café pavement at x with a phone in hand */
function walker(T, x, z, t) {
  const p = T.people[3];
  p.visible = true; p.position.set(x, 0.15, z); p.rotation.y = Math.PI / 2; pose(p, "walk", (x + 100) / 1.4);
  p.armR.sh.rotation.x = -0.55; p.armR.el.rotation.x = -1.15; p.head.rotation.x = 0.35;
  for (const q of T.people) if (q !== p && Math.abs(q.position.z - z) < 0.6 && Math.abs(q.position.x - x) < 2.5) q.visible = false;
  p.updateMatrixWorld(true);
  return p;
}
