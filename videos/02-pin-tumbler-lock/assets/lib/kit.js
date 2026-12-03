// Two Layers Down kit, video 2 additions: chapter marks, dimension lines, paper cards, arrows, counters,
// and the lock cutaway camera and pin helpers shared by the scenes.
import { seg, smooth, oc, io, lerp, clamp, toScreen } from "./core.js";
import { INK, SUB, NOISE, ANTI, PAPER, line, text, dot, logoMark, measure } from "./draw2d.js";
import { D, chamberX, keyPinLen, pinRest } from "./lock.js";

/** Chapter mark, top left: the logo peeled to `peel`, and a title. */
export function chapter(f, t, T0, title, peel = 0.35, END = Infinity) {
  const a = smooth(t, T0, T0 + 0.6) * (1 - smooth(t, END - 0.5, END));
  logoMark(f, 96, 92, 30, peel, a);
  text(f, title, 142, 104, { size: 30, color: SUB, alpha: a });
}

/** A dimension line between two screen points with end ticks and a label. */
export function dim(f, x0, y0, x1, y1, label, k = 1, o = {}) {
  if (k <= 0.001) return;
  const col = o.color || INK;
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const xm = lerp(x0, x1, 0.5), ym = lerp(y0, y1, 0.5);
  const e = oc(Math.min(1, k * 1.6));
  const ax = lerp(xm, x0, e), ay = lerp(ym, y0, e), bx = lerp(xm, x1, e), by = lerp(ym, y1, e);
  line(f, ax, ay, bx, by, col, 2.5, k);
  for (const [px, py] of [[x0, y0], [x1, y1]]) line(f, px - nx * 12, py - ny * 12, px + nx * 12, py + ny * 12, col, 2.5, k);
  const off = o.off ?? 34;
  text(f, label, xm + nx * off * (o.side || 1), ym + ny * off * (o.side || 1) + 12, { size: o.size || 34, align: "center", color: col, alpha: Math.max(0, k * 2 - 1) });
}

/** A slow push-in on the 2D layer over [t0, t1] (about the frame centre), for flat diagrams that would sit still. */
export function push(f, t, t0, t1, amt = 0.04) {
  const k = 1 + amt * seg(t, t0, t1);
  f.setTransform(k, 0, 0, k, 960 * (1 - k), 540 * (1 - k));
}
export const unpush = (f) => f.setTransform(1, 0, 0, 1, 0, 0);

/** A caption on a soft studio-coloured pill, so text placed over the 3D stays readable. */
export function caption(f, s, y, o = {}) {
  const a = o.alpha ?? 1;
  if (a <= 0.001) return;
  const size = o.size || 36, weight = o.weight || 700;
  const w = measure(f, s, size, weight) + 56, h = size + 30, x = o.x ?? 960;
  f.save(); f.globalAlpha = a * 0.92; f.fillStyle = "#f1f2f0";
  f.beginPath(); f.roundRect(x - w / 2, y - size - 4, w, h, h / 2); f.fill(); f.restore();
  text(f, s, x, y, { size, weight, color: o.color || INK, align: "center", alpha: a });
}

/** A paper card (history scene). */
export function card(f, x, y, w, h, a = 1) {
  if (a <= 0.001) return;
  f.save(); f.globalAlpha = a;
  f.fillStyle = "#fbfaf6"; f.strokeStyle = "#c9c6bd"; f.lineWidth = 2;
  f.fillRect(x, y, w, h); f.strokeRect(x, y, w, h);
  f.restore();
}

/** A curved arrow around (cx, cy), radius r, from angle a0 to a1 (radians, canvas convention). */
export function arc(f, cx, cy, r, a0, a1, col = INK, w = 5, a = 1) {
  if (a <= 0.001) return;
  f.save(); f.globalAlpha = a; f.strokeStyle = col; f.fillStyle = col; f.lineWidth = w; f.lineCap = "round";
  f.beginPath(); f.arc(cx, cy, r, a0, a1, a1 < a0); f.stroke();
  const dir = a1 >= a0 ? 1 : -1;
  const hx = cx + Math.cos(a1) * r, hy = cy + Math.sin(a1) * r;
  const tx = -Math.sin(a1) * dir, ty = Math.cos(a1) * dir;
  const nx = Math.cos(a1), ny = Math.sin(a1);
  f.beginPath();
  f.moveTo(hx + tx * 16, hy + ty * 16);
  f.lineTo(hx - tx * 4 + nx * 11, hy - ty * 4 + ny * 11);
  f.lineTo(hx - tx * 4 - nx * 11, hy - ty * 4 - ny * 11);
  f.closePath(); f.fill();
  f.restore();
}

/** A straight arrow. */
export function arrow(f, x0, y0, x1, y1, col = INK, w = 4, a = 1) {
  if (a <= 0.001) return;
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  line(f, x0, y0, x1 - ux * 10, y1 - uy * 10, col, w, a);
  f.save(); f.globalAlpha = a; f.fillStyle = col;
  f.beginPath(); f.moveTo(x1, y1); f.lineTo(x1 - ux * 22 - uy * 11, y1 - uy * 22 + ux * 11); f.lineTo(x1 - ux * 22 + uy * 11, y1 - uy * 22 - ux * 11); f.closePath(); f.fill();
  f.restore();
}

/** A small "click" burst: three short ticks around a point. */
export function clickMark(f, x, y, k, col = NOISE) {
  if (k <= 0.001 || k >= 1) return;
  const r0 = 18 + 26 * k, r1 = r0 + 16;
  f.save(); f.globalAlpha = Math.sin(Math.PI * k); f.strokeStyle = col; f.lineWidth = 4; f.lineCap = "round";
  for (const a of [-2.4, -1.57, -0.74]) { f.beginPath(); f.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); f.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); f.stroke(); }
  f.restore();
}

/** An X mark. */
export function cross(f, x, y, r, col = INK, a = 1) {
  if (a <= 0.001) return;
  line(f, x - r, y - r, x + r, y + r, col, 5, a);
  line(f, x - r, y + r, x + r, y - r, col, 5, a);
}

/** A number that counts from a to b over [t0, t1], formatted with thousands separators. */
export function count(t, t0, t1, a, b) {
  return Math.round(lerp(a, b, io(seg(t, t0, t1)))).toLocaleString("en-US");
}

// ---------- the cutaway ----------
/** Screen point of a lock-space point (mm). */
export const sp = (S, x, y, z = 0) => toScreen(S.lock.group, S.camera, [x, y, z]);

/** The classic side-on cutaway camera, framed on the pin stacks. zoom 0 = whole lock with key, 1 = stacks close. */
export function sideCam(S, zoom = 0, pan = 0) {
  const c = S.camera;
  // a slow drift, so a held cutaway never sits dead still
  const d = S.t || 0;
  const p = [lerp(4, 12, zoom) + pan + 1.2 * Math.sin(d * 0.23), lerp(6, 7.5, zoom) + 0.8 * Math.sin(d * 0.19 + 1), lerp(86, 56, zoom) + 2.0 * Math.sin(d * 0.15 + 2)];
  const q = [lerp(4, 13, zoom) + pan, lerp(4.5, 7.5, zoom), 0];
  c.position.set(...p); c.lookAt(...q);
  if (c.fov !== 30) { c.fov = 30; c.updateProjectionMatrix(); }
}

/** Put every stack where a key (or none) leaves it. xKey: the key's shoulder position along x. */
export function seat(S, bitting, xKey) {
  for (const st of S.lock.stacks) st.setPins(pinRest(st, bitting, xKey));
}

/** Where a stack's key pin sits when its joint is exactly on the shear line. */
export const setHeight = (st) => D.SHEAR - st.len;

/** Shear-line state of a stack: "driver" if the driver crosses the line, "key" if the key pin does, null if clear. */
export function blocker(st) {
  const kb = st.keyPin.position.y, joint = kb + st.len, db = st.driver.position.y;
  if (joint > D.SHEAR + 0.06) return "key";
  if (db < D.SHEAR - 0.06) return "driver";
  return null;
}

/** Put the hook's tip at (x, y) and tilt the pick about the keyway entrance, as a real one pivots there,
 * so its shaft stays under the front pins while the tip lifts a pin further back. */
export function aimPick(S, x, y) {
  const PX = -1.5, PY = -1.6;
  S.pick.group.position.set(x, y, 0);
  S.pick.group.rotation.set(0, 0, Math.atan2(y - PY, x - PX));
}

export { chamberX, keyPinLen };

/** The key's blade drawn side-on in 2D: x0 = shoulder, yb = bottom edge (px), s px per mm. */
import { keyTop } from "./lock.js";
export function keyProfile(f, x0, yb, s, bitting, a = 1, o = {}) {
  if (a <= 0.001) return;
  const B = D.BLADE_BOTTOM;
  f.save(); f.globalAlpha = a;
  f.beginPath();
  f.moveTo(x0 - 40, yb);
  f.lineTo(x0 + (D.KEY_LEN - 2.6) * s, yb);
  f.lineTo(x0 + D.KEY_LEN * s, yb - 2.0 * s);
  for (let x = D.KEY_LEN; x >= 0; x -= 0.05) f.lineTo(x0 + x * s, yb - (Math.max(B + 2.0, keyTop(x, bitting)) - B) * s);
  f.lineTo(x0 - 40, yb - D.BLADE_H * s);
  f.closePath();
  f.fillStyle = o.fill || "#d6d4cc"; f.fill();
  f.strokeStyle = o.stroke || INK; f.lineWidth = 3; f.stroke();
  f.restore();
}
