// Town shots, part A: the cold open and "Leaving your phone" (café, the phone opened in the air, the street).
import { THREE, move, orbit, clamp, seg, io, oc, glide, lerp, L3, deg, ORANGE, TEAL } from "../kit/core.js";
import { pose } from "../kit/people.js";
import { drawScreen } from "../kit/props.js";
import { MAST_AT, ROOF } from "../kit/town.js";
import { HOVER } from "../places/town.js";
import { phoneInHand, dial, mix } from "./lib.js";

export const YOU_PHONE = [-1.86, 1.08, 11.12]; // your phone in your hand (about), where the café's rings start
const PANEL0 = [0, 29.65, -9.8]; // the front of the panel that faces the café
const _v = new THREE.Vector3();
export const panelFront = (T, i = 0) => { T.mast.panels[i].front.getWorldPosition(_v); return _v.toArray(); };

/** your right arm from resting on the table (0) to holding the phone (1), "look" or "ear" */
export function youArm(T, k, mode = "look") {
  const a = T.you.armR;
  const tg = mode === "ear" ? { x: -0.35, y: 0.25, z: 0.55, el: -2.35 } : { x: -0.55, y: 0, z: 0.12, el: -1.15 };
  a.sh.rotation.set(mix(-0.9, tg.x, k), mix(0, tg.y, k), mix(-0.08, tg.z, k)); a.el.rotation.x = mix(-0.6, tg.el, k);
  if (mode === "ear") T.you.head.rotation.z = -0.08 * k;
  else T.you.head.rotation.x = 0.4 * k;
}
/** the phone between the table (0) and your hand (1) */
export function phoneUp(T, k, mode = "look") {
  const P = T.phone;
  youArm(T, 1, mode); phoneInHand(T.scene, T.you, P, mode);
  const pB = P.group.position.clone(), qB = P.group.quaternion.clone();
  T.float(0, 0);
  const pA = P.group.position.clone(), qA = P.group.quaternion.clone();
  P.group.position.lerpVectors(pA, pB, io(k)); P.group.quaternion.slerpQuaternions(qA, qB, io(k));
  youArm(T, io(k), mode);
}
/** a camera given in the floating phone's own frame (x across, y along, z out of the screen) */
const pcam = (p, q, fov = 40, ex = 1) => (k, t, S, W) => {
  W.float(1, ex);
  const e = glide(k);
  return { p: W.onPhone(...L3(p[0], p[1], e)), q: W.onPhone(...L3(q[0], q[1], e)), fov, near: 0.004, far: 400 };
};
/** a label pushed outward from the phone's centre on screen */
function tagOut(S, W, s, local, k, push = 170, o = {}) {
  const c = S.at(W.onPhone(0, 0, 0)), p = S.at(W.onPhone(...local));
  let dx = p.x - c.x, dy = p.y - c.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
  S.tag(s, W.onPhone(...local), dx * push, dy * push, k, o);
}
/** a ring of radio from a point: shell sh, radius r, opacity a */
const ringAt = (sh, at, r, a) => { sh.position.set(...at); sh.set(r, a); };
/** macro shots from your side of the phone: hide you except the forearm and hand holding it (the world puts you back) */
function onlyHand(T) {
  const keep = new Set(); T.you.armR.el.traverse((o) => keep.add(o));
  T.you.traverse((o) => { if (o.isMesh) o.visible = keep.has(o); });
  T.you.userData.cut = true;
}
/** the bus, made to pass under the camera at time tc (it drives east at 9 m/s) */
export const busAt = (T, t, tc, x = -2) => { T.bus.position.x = x + 9 * (t - tc); };

export default [
  // ===================== cold open =====================
  { id: "S001", place: "town",
    cam: move({ p: [[-2.7, 1.62, 15.4], [-2.25, 1.48, 12.4]], q: [[-1.9, 1.05, 10.2], [-1.85, 0.95, 10.6]], fov: 44 }),
    do(S, T, k) { drawScreen(T.phone, { mode: "home" }); const r = seg(k, 0.45, 1); T.you.armR.sh.rotation.x = -0.9 - 0.25 * io(r); T.you.armR.el.rotation.x = -0.6 + 0.2 * io(r); T.sun.focus([-2, 1, 11], 6); } },
  { id: "S002", place: "town",
    cam: move({ p: [[-1.45, 1.62, 12.25], [-1.62, 1.5, 11.78]], q: [[-1.85, 1.0, 10.95], [-1.86, 1.06, 11.1]], fov: 40 }),
    do(S, T, k) {
      phoneUp(T, seg(k, 0.05, 0.4), "look");
      drawScreen(T.phone, k < 0.68 ? { mode: "list", tap: k > 0.55 ? "Sam" : null } : { mode: "call", name: "Sam" });
      T.sun.focus([-2, 1, 11], 6);
    } },
  { id: "S003", place: "town",
    cam: move({ p: [[-1.25, 1.3, 11.5], [-1.4, 1.27, 10.4], [-1.6, 1.25, 9.75]], q: [[-1.7, 1.2, 10.6], [-0.9, 9, -3], [0, ROOF + 4.5, -10.6]], fov: [48, 36] }), // the street lamp at (0, 6.3) stays right of the mast
    do(S, T) { phoneUp(T, 1, "look"); drawScreen(T.phone, { mode: "call", name: "Sam" }); T.sun.focus([-1, 6, 0], 30); },
    after(S, T, k) { const a = S.in(0.5); S.badge("Sam · 300 km away", "", a); S.UI.arrow(S.f, 1480, 262, 1840, 262, "#15171a", 5, a * seg(k, 0.35, 0.6)); } },
  { id: "S004", place: "town",
    // a slow orbit 25 cm off the screen's top corner; you are hidden but the hand that holds it (the camera is where your face is)
    cam: (k, t, S, T) => { phoneUp(T, 1, "look"); const a = deg(lerp(28, 62, glide(k)));
      return { p: T.onPhone(0.235 * Math.sin(a), 0.105, 0.235 * Math.cos(a)), q: T.onPhone(0, 0.028, 0), fov: 38, near: 0.008 }; },
    do(S, T, k, t) { phoneUp(T, 1, "look"); onlyHand(T); drawScreen(T.phone, { mode: "call", name: "Sam" }); const c = T.onPhone(0, 0.01, 0);
      const s0 = t - S.t0 - 0.25; // two rings, one every 0.9 s, each leaving the frame and fading by 0.2 m
      [0, 1].forEach((j) => { const ph = s0 > 0 ? ((s0 / 0.9 + j * 0.5) % 1) : 0, on = s0 > j * 0.45 ? 1 : 0;
        ringAt(T.shells[j], c, 0.045 + 0.155 * ph, on * 0.85 * (1 - ph) * Math.min(1, ph * 6)); });
      T.sun.focus(c, 3); } },
  { id: "S005", place: "town",
    cam: move({ p: [[-5.2, 1.5, 11.6], [-4.6, 1.6, 10.2]], q: [[-1.8, 1.2, 10.9], [-1.2, 1.4, 9.4]], fov: 46 }), // stays outside the ring (≥ 2.9 m from the phone)
    do(S, T, k) { phoneUp(T, 1, "look"); drawScreen(T.phone, { mode: "call", name: "Sam" }); const c = T.phone.group.position.toArray();
      ringAt(T.shells[0], c, 0.35 + 1.55 * glide(k), 0.6); T.sun.focus([-1.5, 1.5, 10], 5); },
    after(S) { S.badge("0.2 W max", "", S.in(0.5)); } },
  { id: "S006", place: "town",
    cam: move({ p: [[-6, 1.7, 7.6], [-4.6, 1.55, 6.9]], q: [[-2, 9, -8], [0, 28.5, -10.6]], fov: [50, 38] }),
    do(S, T, k, t) {
      [0, 1, 2].forEach((i) => { const ph = ((t - S.t0) / 1.4 + i * 0.33) % 1; ringAt(T.shells[2 + i], panelFront(T, i), 0.4 + 9 * ph, 0.55 * (1 - ph)); });
      T.sun.focus([0, 15, -10], 30);
    },
    after(S) { S.badge("≈ 40 W per antenna", "", S.in(1.0)); } },
  { id: "S007", place: "town",
    cam: move({ p: [[-30, 6, 7], [-33, 12, 2], [-36, 20, -4]], q: [[-2, 4, 4], [-1, 12, -2], [0, 24, -8]], fov: 50 }), // ≥ 28 m from your phone, outside the ring
    do(S, T, k, t) { busAt(T, t, S.t0 + 0.45 * S.dur, -3); ringAt(T.shells[0], YOU_PHONE, 2 + 31 * glide(k), 0.55); T.sun.focus([-3, 8, -2], 30); } },
  { id: "S008", place: "town",
    cam: move({ p: [[4.5, ROOF + 5.5, -12.5], [3.0, ROOF + 5.0, -11.6]], q: [PANEL0, [0, 29.6, -9.9]], fov: 40 }), // 37 m from your phone: outside the ring as it reaches the panel (35.4 m)
    do(S, T, k) { const d = Math.hypot(PANEL0[0] - YOU_PHONE[0], PANEL0[1] - YOU_PHONE[1], PANEL0[2] - YOU_PHONE[2]);
      ringAt(T.shells[0], YOU_PHONE, d - 2.5 + 3.2 * k, 0.2 * seg(k, 0, 0.3) * (1 - seg(k, 0.85, 1))); T.sun.focus(PANEL0, 10); },
    after(S) { S.badge("can be 100,000,000,000× weaker", "", S.in(0.8), { size: 44 }); } },
  { id: "S009", place: "town",
    cam: (k, t, S, T) => { const c = panelFront(T, 0), e = glide(k), a = deg(lerp(25, 58, e)); return { p: [c[0] + 2.3 * Math.sin(a), c[1] + 0.4, c[2] + 2.3 * Math.cos(a)], q: [c[0], c[1] - 0.2, c[2] - 0.6], fov: 42 }; },
    do(S, T, k) { const c = panelFront(T, 0), f = seg(k, 0.25, 0.5); ringAt(T.shells[1], c, 0.08 + 0.5 * f, f > 0 && f < 1 ? 0.9 * (1 - f) : 0);
      T.mast.radios[0].led.material.emissiveIntensity = 0.4 + 5 * (seg(k, 0.5, 0.55) - seg(k, 0.7, 0.8)); T.sun.focus(c, 6); } },
  { id: "S010", place: "town",
    cam: move({ p: [[-21, 31, -1], [-17.5, 4, -2.5]], q: [[-8, 24, -10.4], [-8, 1, -10.4]], fov: 46 }),
    do(S, T, k) { T.seeThrough(1); T.fibre.visible = true; const L = T.fibrePath.getCurveLengths(), tot = L[L.length - 1];
      T.light.set(lerp(L[2] / tot, L[3] / tot, seg(k, 0, 0.95)), 1, 0.05); T.sun.focus([-8, 12, -12], 20); } },
  { id: "S011", place: "town",
    cam: move({ p: [[22.5, -0.45, 2.6], [33.5, -0.55, 2.3]], q: [[27, -1.0, -1.39], [38, -1.05, -1.39]], fov: 48 }),
    do(S, T, k) { open(T); T.fibre.visible = true; T.light.set(fibreU(T, lerp(18, 44, seg(k, 0, 1))), 1, 0.05); T.sun.focus([30, -1, 2], 12); } },
  // ---------- back in the café ----------
  { id: "S016", place: "town",
    cam: move({ p: [[-1.0, 3.7, 12.7], [-1.55, 1.62, 11.85]], q: [[-1.85, 0.9, 10.75], [-1.85, 0.92, 10.72]], fov: 44 }),
    do(S, T) { drawScreen(T.phone, { mode: "talk", name: "Sam", sec: 7 }); T.sun.focus([-2, 1, 11], 6); } },
  { id: "S017", place: "town",
    cam: move({ p: [[-1.56, 0.99, 10.86], [-1.79, 0.917, 10.765]], q: [[-1.814, 0.91, 10.75], [-1.814, 0.91, 10.75]], fov: 40, ease: (x) => 0.2 * x + 0.8 * io(clamp(x)) }),
    do(S, T) { drawScreen(T.phone, { mode: "talk", name: "Sam", sec: 10 }); T.sun.focus([-1.85, 0.9, 10.75], 2); } },

  // ===================== leaving your phone =====================
  { id: "S020", place: "town",
    cam: (k, t, S, T) => { const e = glide(k), a = deg(lerp(5, 85, e)); return { p: [-2 + 1.2 * Math.sin(a), 1.55, 11.5 + 1.2 * Math.cos(a)], q: [-1.95, 1.35, 11.35], fov: 42 }; },
    do(S, T, k, t) { phoneUp(T, 1, "ear"); T.you.armL.sh.rotation.x = -0.9 - 0.1 * Math.sin(t * 2.2); drawScreen(T.phone, { mode: "talk", name: "Sam", sec: 12 }); T.sun.focus([-2, 1.3, 11.5], 4); } },
  { id: "S021", place: "town",
    cam: (k, t, S, T) => { const e = glide(k), a = deg(lerp(55, 120, e)), r = lerp(1.0, 0.62, e); return { p: [HOVER[0] + r * Math.sin(a), HOVER[1] + lerp(0.35, 0.22, e), HOVER[2] + r * Math.cos(a)], q: L3([-1.88, 1.3, 11.1], HOVER, e), fov: 42, near: 0.01 }; },
    do(S, T, k) {
      const m = seg(k, 0, 0.5);
      // from your ear to the air over the table, then the layers part
      phoneUp(T, 1, "ear"); const pA = T.phone.group.position.clone(), qA = T.phone.group.quaternion.clone();
      T.float(1, 0); const pB = T.phone.group.position.clone(), qB = T.phone.group.quaternion.clone();
      T.phone.group.position.lerpVectors(pA, pB, io(m)); T.phone.group.quaternion.slerpQuaternions(qA, qB, io(m));
      T.phone.explode(io(seg(k, 0.45, 1)), 0.05);
      youArm(T, 1 - io(m), "ear"); drawScreen(T.phone, { mode: "talk", name: "Sam", sec: 13 }); T.sun.focus(HOVER, 3);
    } },
  { id: "S022", place: "town",
    cam: pcam([[0.14, -0.02, 0.045], [0.135, 0.05, 0.04]], [[0.0357, -0.005, 0], [0.0357, 0.056, 0]], 40),
    do(S, T) { T.float(1, 1); T.sun.focus(HOVER, 2); },
    after(S, T, k) { const g = new THREE.Vector3(); T.phone.gaps[1].getWorldPosition(g); S.tag("plastic gap", g.toArray(), 170, -150, seg(k, 0.55, 0.8)); } },
  { id: "S023", place: "town",
    cam: (k, t, S, T) => { T.float(1, 1); const e = glide(k), a = deg(lerp(-35, 5, e)), R = 0.24; return { p: T.onPhone(R * Math.cos(a), R * Math.sin(a) - 0.02, 0.13), q: T.onPhone(0, -0.01, 0), fov: 42, near: 0.004 }; },
    do(S, T, k, t) {
      T.float(1, 1);
      const order = [0, 3, 4];
      order.forEach((i, n) => { const on = seg(k, 0.15 + n * 0.18, 0.25 + n * 0.18); if (on > 0) { T.phone.antennas[i].material.color.lerpColors(new THREE.Color(0x7d838a), new THREE.Color(ORANGE), on); } });
      const fl = Math.max(0, Math.sin((t - S.t0) * 7)) * seg(k, 0.15, 0.3) * (1 - seg(k, 0.8, 1));
      T.phone.gaps.forEach((g) => { g.material.color.setScalar(0.17 + 0.8 * fl); });
      T.sun.focus(HOVER, 2);
    },
    after(S, T, k) {
      [[0.0357, 0, 0], [-0.0357, 0, 0], [0, -0.0735, 0]].forEach((p, n) => tagOut(S, T, "antenna", p, seg(k, 0.2 + n * 0.18, 0.4 + n * 0.18), 150, { color: ORANGE }));
    } },
  { id: "S024", place: "town",
    cam: pcam([[0.06, -0.14, 0.2], [0.02, -0.06, 0.34]], [[0, -0.01, 0], [0, 0, 0]], 40),
    do(S, T) { T.float(1, 1); T.phone.antennas.forEach((a) => a.material.color.set(ORANGE)); T.sun.focus(HOVER, 2); },
    after(S, T, k) {
      [["mobile", [0, -0.0735, 0]], ["WiFi", [-0.03, 0.0735, 0]], ["GPS", [0.03, 0.0735, 0]], ["Bluetooth", [-0.0357, 0.02, 0]], ["5G module", [0.0357, 0.035, 0]]]
        .forEach(([s, p], n) => tagOut(S, T, s, p, seg(k, 0.1 + n * 0.1, 0.3 + n * 0.1), 150));
      S.badge("10+ antennas", "", S.in(1.4));
    } },
  { id: "S025", place: "town",
    cam: pcam([[0.13, -0.15, 0.13], [0.06, -0.2, 0.075]], [[0.012, -0.06, 0.01], [0.012, -0.11, 0]], 42),
    do(S, T, k, t) { T.float(1, 1); T.ribbon(io(seg(k, 0.05, 0.75)), t * 0.18); T.sun.focus(HOVER, 2); },
    after(S, T, k) {
      S.tag("microphone", T.onPhone(0.012, -0.0735, 0), -230, 120, seg(k, 0.45, 0.7));
      const c = new THREE.Vector3(); T.phone.micChip.getWorldPosition(c); S.tag("chip", c.toArray(), 120, -170, seg(k, 0.6, 0.85));
    } },
  { id: "S026", place: "town",
    cam: pcam([[0.085, -0.1, 0.07], [0.085, -0.29, 0.075]], [[0.012, -0.12, 0.004], [0.012, -0.27, 0.006]], 40),
    do(S, T, k, t) { T.float(1, 1); const c = io(seg(k, 0.12, 0.75)); T.ribbon(c > 0 ? 0 : 1, t * 0.18); T.cards(c); T.sun.focus(HOVER, 2); },
    after(S) { S.badge("20 ms slices · 50 a second", "", S.in(0.6)); } },
  { id: "S027", place: "town",
    cam: pcam([[0.075, -0.25, 0.085], [0.045, -0.215, 0.05]], [[0.012, -0.2, 0.006], [0.012, -0.19, 0.008]], 40),
    do(S, T, k) { T.float(1, 1); T.cards(1, io(seg(k, 0.15, 0.7))); T.sun.focus(HOVER, 2); },
    after(S, T, k) { S.tag("≈ 32 bytes", T.cardAt(5), 160, -150, seg(k, 0.65, 0.9), { color: ORANGE }); } },
  { id: "S028", place: "town",
    cam: pcam([[0.11, -0.16, 0.09], [0.12, 0.07, 0.06]], [[0.012, -0.1, 0.01], [0.014, 0.035, 0.022]], 42),
    do(S, T, k) { T.float(1, 1); T.cards(1, 1); T.packetsGo(seg(k, 0.05, 0.92)); T.sun.focus(HOVER, 2); },
    after(S, T, k) { const c = new THREE.Vector3(); T.phone.radioChip.getWorldPosition(c); S.tag("radio chip", c.toArray(), 190, -140, seg(k, 0.45, 0.7)); } },
  { id: "S029", place: "town",
    cam: (k, t, S, T) => { T.float(1, 0); const e = glide(k); return { p: T.onPhone(0.03, lerp(0.0, 0.2, e), 0.33), q: T.onPhone(0, lerp(0.03, 0.2, e), 0), fov: 45, near: 0.01 }; },
    do(S, T, k) { const ex = 1 - io(seg(k, 0, 0.3)); T.float(1, ex); T.waveOut(seg(k, 0.25, 0.85), 1, io(seg(k, 0.55, 0.8))); T.sun.focus(HOVER, 2); },
    after(S) { S.badge("1.8 GHz · one wave = 16.7 cm", "", S.in(1.0)); } },
  { id: "S030", place: "town",
    cam: (k, t, S, T) => { const x = walkerX(t, S), e = glide(k); return { p: [x + 2.6, 1.15, -3.3 + 0.2 * e], q: [x + 0.3, lerp(1.4, 9, io(seg(k, 0.35, 1))), lerp(-6.6, -9, e)], fov: 52 }; },
    do(S, T, k, t) {
      const p = T.people[0], x = walkerX(t, S);
      p.position.set(x, 0.15, -6.6); p.rotation.y = Math.PI / 2; pose(p, "walk", (x + 100) / 1.4);
      p.armR.sh.rotation.x = -0.55; p.armR.el.rotation.x = -1.15; p.head.rotation.x = 0.35;
      for (const q of T.people) if (q !== p && Math.abs(q.position.z + 6.6) < 0.5 && Math.abs(q.position.x - x) < 3) q.visible = false;
      p.updateMatrixWorld(true); p.armR.hand.getWorldPosition(_v);
      const ph = ((t - S.t0) / 1.1) % 1; ringAt(T.shells[0], _v.toArray(), 0.03 + 0.12 * ph, 0.7 * (1 - ph));
      T.sun.focus([x, 3, -7], 12);
    },
    after(S, T, k) { dial(S.f, 1640, 560, 105, 0.03, "phone power", S.in(0.8)); } },
  { id: "S032", place: "town",
    cam: move({ p: [[-5.0, 1.55, 12.2], [-4.4, 1.7, 9.9]], q: [[-1.9, 1.4, 11.2], [-0.8, 2.2, 8.0]], fov: [44, 50], ease: (x) => 0.15 * x + 0.85 * oc(clamp(x)) }),
    do(S, T, k) { phoneUp(T, 1, "ear"); drawScreen(T.phone, { mode: "talk", name: "Sam", sec: 41 }); T.phone.group.updateMatrixWorld(true); T.phone.group.getWorldPosition(_v);
      ringAt(T.shells[0], _v.toArray(), 0.1 + 2.3 * oc(k), 0.6); T.sun.focus([-1.5, 1.5, 10.5], 4); } },
  { id: "S033", place: "town",
    cam: move({ p: [[28, 4, 7], [31, 12, 1.5], [34, 24, -3]], q: [[-1, 3, 4], [0, 12, -2], [0, ROOF + 3, -9.6]], fov: 50 }), // ≥ 30 m from your phone, outside the ring
    do(S, T, k, t) { busAt(T, t, S.t0 + 0.35 * S.dur, -4); ringAt(T.shells[0], YOU_PHONE, 2.5 + 32 * glide(k), 0.55); T.sun.focus([-3, 10, -3], 30); } },
];

/** the road opened up: the near half lifted out, the trench shown */
export function open(T) {
  T.under.group.visible = true;
  for (const m of [...T.cutLid, ...T.cutProps]) m.visible = false;
  // the near half is closed while it's open: no traffic in the near lane, nobody on the south pavement
  for (const p of T.people) if (p.position.z > 0) p.visible = false;
  for (const c of T.cars) if (c.position.z > 0) c.visible = false;
  T.bus.visible = false;
}
/** the fraction along the fibre where it passes street position x (under the road) */
let LEN = null;
export function fibreU(T, x) {
  if (!LEN) LEN = T.fibrePath.getCurveLengths();
  const tot = LEN[LEN.length - 1];
  return x <= 60 ? (LEN[5] + (x + 8)) / tot : (LEN[6] + (x - 60)) / tot;
}
/** S030's walker: along the north pavement, under the mast building, 1.15 m/s */
const walkerX = (t, S) => -7 + 1.15 * (t - S.t0);
