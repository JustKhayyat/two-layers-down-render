// Town shots, part C: "Layer one: the cell" over the city, "Into the ground" (roof → riser → under the street),
// and the ending in the café.
import { THREE, move, orbit, clamp, seg, io, oc, glide, lerp, L3, deg, ORANGE, TEAL } from "../kit/core.js";
import { pose } from "../kit/people.js";
import { drawScreen } from "../kit/props.js";
import { MAST_AT, ROOF } from "../kit/town.js";
import { TABLE_PHONE } from "../places/town.js";
import { YOU_PHONE, panelFront, phoneUp, open, fibreU } from "./town.js";

const _v = new THREE.Vector3();
const ringAt = (sh, at, r, a) => { sh.position.set(...at); sh.set(r, a); };
const L = (T) => { const l = T.fibrePath.getCurveLengths(); return { l, tot: l[l.length - 1] }; };
/** the honeycomb: lines in white, fill faint, for every cell */
function hexLines(T, a, fill = 0.05) { T.hex.visible = true; T.hex.cells.forEach((c) => c.set(fill * a, 0.75 * a, 0, fill ? 0xffffff : null)); }
/** where three hexagons meet near the middle: the "top" corners of the cells within r of the café cell */
function corners(T, r = 520) {
  const out = []; const cc = T.cellAt(T.cafeCell);
  for (const c of T.hex.cells) { const p = T.cellAt(c); if (Math.hypot(p[0] - cc[0], p[2] - cc[2]) < r) out.push([p[0], 2, p[2] - 150]); }
  return out;
}

export default [
  // ===================== layer one: the cell =====================
  { id: "S068", place: "town",
    cam: move({ p: [[0, 150, 30], [0, 1200, 180]], q: [[0, 0, 10], [0, 0, 60]], fov: 50, ease: (x) => 0.3 * x + 0.7 * io(clamp(x)) }),
    do(S, T) { T.sun.focus([0, 0, 0], 700); },
    after(S, T, k) { S.UI.sting(S.f, "LAYER ONE", "The cell", k, S.in(0.1, 0.35, 0.05, 0.3)); } },
  { id: "S069", place: "town",
    cam: orbit([0, 0, 120], 950, 520, 20, 48, { q: [0, 120, 120], fov: 48 }),
    do(S, T, k) { T.ghost.visible = true; T.ghost.position.y = -330 * (1 - io(seg(k, 0.08, 0.7)));
      T.ghostMat.opacity = 0.5 * seg(k, 0, 0.2); const e = seg(k, 0.7, 1); T.ghostShell.set(20 + 600 * e, 0.5 * e * (1 - e) * 4); T.sun.focus([0, 100, 120], 600); } },
  { id: "S078", place: "town",
    cam: move({ p: [[0, 70, 90], [40, 820, 520]], q: [[0, 0, 10], [0, 0, 80]], fov: 50 }),
    do(S, T, k) { hexLines(T, io(seg(k, 0.2, 0.7))); T.sun.focus([0, 0, 0], 800); },
    after(S, T, k) { const a = seg(k, 0.55, 0.8); for (const c of corners(T)) { const p = S.at(c); if (p.z < 1) { S.UI.dot(S.f, p.x, p.y, 9, "#ffffff", a); S.UI.dot(S.f, p.x, p.y, 6, "#0e8a84", a); } } } },
  { id: "S079", place: "town",
    cam: orbit([0, 0, 139.4], 520, 520, 10, 40, { q: [0, 0, 120], fov: 48 }),
    do(S, T, k) { hexLines(T, 1); const c = T.cafeCell, e = io(seg(k, 0.15, 0.6)); c.set(0.05 + 0.3 * e, 1, 30 * e); T.sun.focus([0, 0, 120], 700); },
    after(S, T, k) { const c = T.cellAt(T.cafeCell); S.tag("cell", [c[0], 30, c[2]], 180, -150, seg(k, 0.45, 0.7)); } },
  { id: "S080", place: "town",
    cam: (k, t, S, T) => { const a = T.cellAt(T.cafeCell), b = T.cellAt(T.twin), e = glide(k), p = L3(a, b, e);
      return { p: [p[0] + 120, 460, p[2] + 420], q: [p[0], 0, p[2]], fov: 50 }; },
    do(S, T, k) { hexLines(T, 1); const f = 0.4 * seg(k, 0.05, 0.3); T.cafeCell.set(f, 1); T.twin.set(0.4 * seg(k, 0.3, 0.6), 1); T.sun.focus(L3(T.cellAt(T.cafeCell), T.cellAt(T.twin), 0.5), 800); } },
  { id: "S081", place: "town",
    cam: (k, t, S, T) => { const m = L3(T.cellAt(T.cafeCell), T.cellAt(T.twin), 0.5), e = glide(k); return { p: [m[0] + 200, lerp(700, 1150, e), m[2] + lerp(600, 750, e)], q: m, fov: 50 }; },
    do(S, T, k, t) { hexLines(T, 1); T.cafeCell.set(0.4, 1); T.twin.set(0.4, 1);
      const D = Math.hypot(T.twin.x - T.cafeCell.x, T.twin.z - T.cafeCell.z);
      [T.cafeCell, T.twin].forEach((c, i) => { const r = T.cellRings[i], ph = ((t - S.t0) / 1.6 + i * 0.1) % 1; const p = T.cellAt(c);
        r.material.uniforms.c.value.set(T.cafeCell.base); r.position.set(p[0], 3, p[2]); r.set(20 + 0.38 * D * ph, 0.9 * (1 - ph) * seg(k, 0.05, 0.2)); });
      T.sun.focus(L3(T.cellAt(T.cafeCell), T.cellAt(T.twin), 0.5), 900); } },
  { id: "S082", place: "town",
    cam: move({ p: [[200, 1000, 700], [300, 2100, 1100]], q: [[0, 0, 100], [0, 0, 60]], fov: 50 }),
    do(S, T, k) { T.hex.visible = true; const cc = T.cellAt(T.cafeCell);
      T.hex.cells.forEach((c) => { const p = T.cellAt(c), d = Math.hypot(p[0] - cc[0], p[2] - cc[2]); const a = seg(k, 0.05 + d / 2400, 0.25 + d / 2400); c.set(0.05 + 0.3 * a, 0.75, 0, a > 0.01 ? null : 0xffffff); });
      T.sun.focus([0, 0, 0], 1200); },
    after(S, T, k) { S.tag("7 sets, repeating", [0, 0, 60], 0, 0, seg(k, 0.6, 0.8), { noLeader: true }); } },
  { id: "S083", place: "town",
    cam: (k, t, S, T) => { const [x, z] = T.district, e = glide(k); return { p: [x + lerp(300, 70, e), lerp(760, 300, e), z + lerp(560, 230, e)], q: [x, 0, z], fov: 50 }; },
    do(S, T, k, t) {
      T.hex.visible = true; T.hex.cells.forEach((c) => c.set(0.3, 0.75));
      const [x, z] = T.district, s = io(seg(k, 0.2, 0.6));
      T.hex.cells.forEach((c) => { const p = T.cellAt(c); if (Math.hypot(p[0] - x, p[2] - z) < 200) c.set(0.3 * (1 - s), 0.75 * (1 - s)); });
      T.small.visible = true; T.small.cells.forEach((c) => c.set(0.32 * s, 0.85 * s));
      T.newMasts.forEach((m, i) => { const e = seg(k, 0.45 + 0.02 * (i % 12), 0.6 + 0.02 * (i % 12)); m.g.visible = e > 0; m.g.scale.set(1, Math.max(e, 1e-3), 1);
        const ph = seg(k, 0.6 + 0.02 * (i % 12), 0.9 + 0.02 * (i % 12)); m.ring.set(4 + 50 * ph, ph > 0 && ph < 1 ? 0.9 * (1 - ph) : 0); });
      T.sun.focus([x, 0, z], 400);
    } },

  // ===================== into the ground =====================
  { id: "S095", place: "town",
    cam: move({ p: [[12, 37, 4], [3.0, 31.2, -5]], q: [[0, 28, -10.6], [0, 29.4, -10.2]], fov: 46, ease: (x) => 0.2 * x + 0.8 * oc(clamp(x)) }),
    do(S, T) { T.sun.focus([0, 28, -9.6], 12); } },
  { id: "S096", place: "town",
    cam: move({ p: [[1.7, 30.4, -8], [1.9, ROOF + 2.3, -7.6]], q: [[0.1, 29.3, -10.3], [0.05, ROOF + 0.4, -10.5]], fov: 44 }),
    do(S, T, k, t) { T.fibre.visible = true; const { l, tot } = L(T);
      const h = seg(k, 0.1, 0.95); T.light.set((l[0] / tot) * h, 1, 0.006 + 0.01 * Math.abs(Math.sin((t - S.t0) * 9)));
      T.mast.radios[0].led.material.emissiveIntensity = 0.4 + 3 * Math.max(0, Math.sin((t - S.t0) * 12)); T.sun.focus([0, 27, -9.6], 6); } },
  { id: "S097", place: "town",
    cam: move({ p: [[-15, 29, 1.5], [-14, 1.2, 0.5]], q: [[-8, 25, -10.4], [-8, 0.5, -8]], fov: 48 }),
    do(S, T, k) { T.seeThrough(1); T.fibre.visible = true; const { l, tot } = L(T); T.light.set(lerp(l[2] / tot, l[5] / tot, seg(k, 0, 1)), 1, 0.06); T.sun.focus([-8, 12, -10], 20); } },
  { id: "S098", place: "town",
    cam: move({ p: [[28.3, 0.95, -5.3], [29.6, 0.85, -5.45]], q: [[29.6, 0.3, -7.4], [30.4, 0.3, -7.4]], fov: 42 }), // from the kerb, 2 m off: the lid's words and the feet crossing it
    do(S, T, k, t) { const p = T.people[2], x = 30 + 1.15 * (t - (S.t0 + 0.55 * S.dur));
      p.visible = true; p.position.set(x, 0.15, -7.4); p.rotation.y = Math.PI / 2; pose(p, "walk", (x + 100) / 1.4);
      for (const q of T.people) if (q !== p && Math.abs(q.position.x - 30) < 6 && q.position.z < 0) q.visible = false;
      T.sun.focus([30, 0, -7], 5); } },
  { id: "S099", place: "town",
    cam: move({ p: [[18.5, 1.7, 7.6], [38, 0.55, 6.2]], q: [[24, -1, -1.5], [43, -1.2, -1.5]], fov: 48 }),
    do(S, T) { open(T); T.sun.focus([32, -1, 3], 16); },
    after(S) { S.badge("≈ 1 m down", "", S.in(1.0)); } },
  { id: "S100", place: "town",
    cam: move({ p: [[32.8, 0.6, 1.8], [31.5, 0.2, -0.85]], q: [[31.3, -0.8, -1.39], [30.95, -0.27, -1.39]], fov: [44, 28], near: 0.02 }), // push in to 0.6 m: the split cable fills the frame
    do(S, T, k) { open(T); T.cableSet(io(seg(k, 0.05, 0.55)), io(seg(k, 0.5, 0.95))); T.sun.focus([31, -0.5, 0], 4); } },

  // ===================== the ending =====================
  { id: "S158", place: "town",
    cam: orbit([TABLE_PHONE[0], TABLE_PHONE[1] + 0.08, TABLE_PHONE[2]], 0.62, 0.32, 140, 215, { q: [TABLE_PHONE[0], TABLE_PHONE[1] + 0.08, TABLE_PHONE[2]], fov: 42 }),
    do(S, T, k) {
      const b = T.brick, gone = io(seg(k, 0.3, 0.6)), come = io(seg(k, 0.45, 0.8));
      b.visible = gone < 0.999; b.position.set(TABLE_PHONE[0], TABLE_PHONE[1], TABLE_PHONE[2]); b.rotation.set(0, (k * 2.2), 0); b.scale.setScalar(Math.max(1 - gone, 1e-3));
      T.phone.group.scale.setScalar(Math.max(come, 1e-3)); T.phone.group.visible = come > 0.001; T.phone.group.rotation.set(-Math.PI / 2, 0, (1 - come) * 2.2);
      drawScreen(T.phone, { mode: "talk", name: "Sam", sec: 59 }); T.sun.focus(TABLE_PHONE, 2);
    } },
  { id: "S159", place: "town",
    cam: move({ p: [[-1.25, 1.42, 10.15], [0.4, 1.95, 9.45]], q: [[-1.95, 1.25, 11.2], [-1.9, 1.05, 11.0]], fov: 44 }),
    do(S, T, k) { phoneUp(T, 1 - io(seg(k, 0.12, 0.7)), "ear"); drawScreen(T.phone, k < 0.3 ? { mode: "talk", name: "Sam", sec: 59 } : { mode: "dark" }); T.sun.focus([-2, 1, 11], 5); } },
  { id: "S160", place: "town",
    cam: orbit(TABLE_PHONE, 0.32, 0.12, 120, 175, { fov: 42 }),
    do(S, T, k) { drawScreen(T.phone, { mode: "dark" }); ringAt(T.shells[0], TABLE_PHONE, 0.05 + 0.6 * oc(seg(k, 0.1, 1)), 0.55 * (1 - seg(k, 0.7, 1))); T.sun.focus(TABLE_PHONE, 2); } },
  { id: "S161", place: "town",
    cam: orbit([0, 29.5, -10], 6.5, 1.2, 10, 70, { q: [0, 29.0, -9.6], fov: 46 }),
    do(S, T, k, t) {
      const pf = panelFront(T, 0), d0 = Math.hypot(...pf.map((v, i) => v - YOU_PHONE[i]));
      ringAt(T.shells[0], YOU_PHONE, d0 - 2 + 4 * k, 0.6);
      [[-30, 1.4, 7], [22, 1.4, 6.5], [-12, 1.4, -6.5]].forEach((p, i) => { const d = Math.hypot(...pf.map((v, j) => v - p[j])); ringAt(T.shells[2 + i], p, d - 3 + 6 * ((k + i * 0.3) % 1), 0.35); });
      T.sun.focus([0, 20, -1.6], 30);
    } },
  { id: "S162", place: "town",
    cam: move({ p: [[24, -0.5, 2.5], [34, -0.6, 2.3]], q: [[28, -1.0, -1.39], [39, -1.05, -1.39]], fov: 48 }),
    do(S, T, k) { open(T); T.fibre.visible = true; T.light.set(fibreU(T, lerp(20, 46, k)), 1, 0.05); T.sun.focus([30, -1, 2], 12); } },
];
