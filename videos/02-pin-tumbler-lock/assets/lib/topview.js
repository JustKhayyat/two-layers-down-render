// Two Layers Down kit: the plug seen from above, for "why one pin binds first".
// Each plug hole is drilled a little off the line the housing's holes sit on. Turning the plug slides every plug
// hole sideways by the same amount, so the hole that was furthest off in that direction reaches its pin first:
// that pin binds and stops the plug. Set it, and the plug turns a little more, until the next one binds.
import { NOISE, ANTI, RULE, line, text } from "./draw2d.js";
import { D } from "./lock.js";

/** Sideways drilling errors of the plug holes (mm). Real ones are hundredths of a millimetre. */
export const ERR = [0.012, -0.018, 0.026, -0.006, 0.017];
export const CLEAR = 0.02; // hole radius minus pin radius

/** How far the plug can slide (mm at its surface) with the given pins set and full torque. */
export function plugShift(set, perfect = 0) {
  const free = ERR.map((e, i) => (set[i] ? null : (1 - perfect) * e)).filter((e) => e !== null);
  return free.length ? CLEAR - Math.max(...free) : 1.5;
}
/** Index of the pin that binds first (the largest error among the pins not yet set). */
export function bindingPin(set) {
  let b = -1;
  ERR.forEach((e, i) => { if (!set[i] && (b < 0 || e > ERR[b])) b = i; });
  return b;
}

/**
 * Draws the top view centred at (X, Y), s px per mm along the plug, sideways errors drawn amp times larger.
 * o: { torque 0..1, set: bool[], perfect 0..1 (blend the errors away), hi 0..1, alpha }
 */
export function topView(ctx, X, Y, s, o = {}) {
  const { amp = 50, torque = 0, set = [], perfect = 0, hi = 1, alpha = 1 } = o;
  const shift = torque * Math.max(0, plugShift(set, perfect));
  const PR = D.PIN_R * s;
  const len = (D.LEN + 1) * s, wid = 2 * D.R_PLUG * s;
  const x0 = X - len / 2;
  const bind = perfect > 0.99 ? -2 : bindingPin(set);
  ctx.save();
  ctx.globalAlpha = alpha;
  const dy = shift * amp * s;
  ctx.fillStyle = "#efe0bb"; ctx.strokeStyle = "#c4a56c"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x0, Y - wid / 2 + dy, len, wid, 12); ctx.fill(); ctx.stroke();
  line(ctx, x0 - 40, Y, x0 + len + 40, Y, RULE, 2, 1, [10, 10]);
  for (let i = 0; i < D.N; i++) {
    const cx = x0 + (D.FIRST + 0.5 + i * D.SPACING) * s;
    const hy = Y + ((1 - perfect) * ERR[i] + shift) * amp * s;
    ctx.fillStyle = "#8f7448";
    ctx.beginPath(); ctx.arc(cx, hy, PR * 1.06, 0, Math.PI * 2); ctx.fill();
    // the housing's hole, fixed on the line
    ctx.save(); ctx.strokeStyle = "rgba(21,23,26,0.45)"; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, Y, PR * 1.06, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    // the pin: pinched (orange) if binding, teal once set, steel otherwise
    const pinch = i === bind || (perfect > 0.99 && !set[i]);
    const col = set[i] ? ANTI : pinch && torque > 0.05 ? NOISE : "#b4b9bf";
    ctx.fillStyle = col; ctx.strokeStyle = "rgba(21,23,26,0.4)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, Y, PR * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (pinch && torque > 0.05 && hi > 0) {
      ctx.save(); ctx.globalAlpha = alpha * hi * Math.min(1, torque * 3); ctx.strokeStyle = NOISE; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, Y, PR * 1.5, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  }
  ctx.restore();
  return { bind, shift };
}
