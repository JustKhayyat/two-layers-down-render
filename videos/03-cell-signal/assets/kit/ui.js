// Set kit: the 2D layer drawn over the 3D. Number badges, labels on leader lines, place names, the logo sting,
// meters, a timer and signal bars. House style: ink pills (#15171a), white text, an orange rule under numbers.
import { clamp, oc, io, seg, lerp } from "./core.js";

export const INK = "#15171a", SUB = "#c9ccc8", ORANGE = "#e4570f", TEAL = "#0e8a84", WHITE = "#ffffff", PAPER = "#f1f2f0";
export const FONT = '"Inter", sans-serif';

export function text(f, s, x, y, o = {}) {
  const { size = 36, weight = 700, color = INK, align = "left", base = "alphabetic", alpha = 1, track = 0 } = o;
  if (alpha <= 0.001) return;
  f.save(); f.globalAlpha = alpha; f.fillStyle = color;
  f.font = `${weight} ${size}px ${FONT}`; f.textAlign = align; f.textBaseline = base;
  if (track) f.letterSpacing = `${track}px`;
  f.fillText(s, x, y); f.restore();
}
export function measure(f, s, size = 36, weight = 700) {
  f.save(); f.font = `${weight} ${size}px ${FONT}`; const w = f.measureText(s).width; f.restore(); return w;
}
export function line(f, x0, y0, x1, y1, color = INK, width = 2, alpha = 1, dash = null) {
  if (alpha <= 0.001) return;
  f.save(); f.globalAlpha = alpha; f.strokeStyle = color; f.lineWidth = width; f.lineCap = "round";
  if (dash) f.setLineDash(dash);
  f.beginPath(); f.moveTo(x0, y0); f.lineTo(x1, y1); f.stroke(); f.restore();
}
export function dot(f, x, y, r, color = INK, alpha = 1, ring = false) {
  if (alpha <= 0.001) return;
  f.save(); f.globalAlpha = alpha; f.beginPath(); f.arc(x, y, r, 0, Math.PI * 2);
  if (ring) { f.strokeStyle = color; f.lineWidth = 3; f.stroke(); } else { f.fillStyle = color; f.fill(); }
  f.restore();
}
function pill(f, x, y, w, h, a, fill = INK) {
  f.save(); f.globalAlpha = a; f.fillStyle = fill;
  f.shadowColor = "rgba(0,0,0,0.25)"; f.shadowBlur = 18; f.shadowOffsetY = 4;
  f.beginPath(); f.roundRect(x, y, w, h, Math.min(h / 2, 18)); f.fill(); f.restore();
}

/**
 * The number badge, top right. big: the number line (white, bold, orange rule under it); small: what it means.
 * a: 0..1 (slides in from the right and fades).
 */
export function badge(f, big, small = "", a = 1, o = {}) {
  if (a <= 0.001) return;
  const e = oc(clamp(a));
  const bs = o.size || 50, ss = 28;
  const wb = measure(f, big, bs, 800), ws = small ? measure(f, small, ss, 600) : 0;
  const w = Math.max(wb, ws) + 64, h = small ? bs + ss + 58 : bs + 44;
  const x = (o.x ?? 1920 - 84) - w + (1 - e) * 60, y = o.y ?? 84;
  pill(f, x, y, w, h, 0.94 * e);
  text(f, big, x + 32, y + 26 + bs * 0.82, { size: bs, weight: 800, color: WHITE, alpha: e });
  f.save(); f.globalAlpha = e; f.fillStyle = ORANGE; f.fillRect(x + 32, y + 26 + bs + 6, Math.min(wb, 160) * oc(clamp(a * 1.4 - 0.2)), 5); f.restore();
  if (small) text(f, small, x + 32, y + 26 + bs + 16 + ss, { size: ss, weight: 600, color: SUB, alpha: e });
}

/**
 * A label: an ink pill at (lx, ly) with a leader line to the target (tx, ty).
 * k: 0..1, the leader draws first, then the pill fades in. o.color tints the dot (orange = ours, teal = theirs).
 */
export function tag(f, s, tx, ty, lx, ly, k, o = {}) {
  if (k <= 0.001) return;
  const kl = clamp(k * 2), kt = clamp(k * 2 - 1);
  const size = o.size || 32, w = measure(f, s, size, 700) + 40, h = size + 24;
  const px = o.align === "left" ? lx : o.align === "right" ? lx - w : lx - w / 2, py = ly - h / 2;
  // the leader ends at the pill's nearest edge
  const ex = clamp(tx, px, px + w), ey = clamp(ty, py, py + h);
  if (!o.noLeader) {
    line(f, tx, ty, lerp(tx, ex, kl), lerp(ty, ey, kl), "rgba(255,255,255,0.9)", 6, kl * (o.alpha ?? 1));
    line(f, tx, ty, lerp(tx, ex, kl), lerp(ty, ey, kl), INK, 2.5, kl * (o.alpha ?? 1));
    dot(f, tx, ty, 9, WHITE, kl * (o.alpha ?? 1));
    dot(f, tx, ty, 6, o.color || INK, kl * (o.alpha ?? 1));
  }
  pill(f, px, py, w, h, 0.94 * kt * (o.alpha ?? 1));
  text(f, s, px + w / 2, py + h / 2 + size * 0.36, { size, weight: 700, color: WHITE, align: "center", alpha: kt * (o.alpha ?? 1) });
}

/** Where a place is and when: bottom left, an ink pill with a thin orange bar. */
export function placeName(f, s, a = 1, sub = "") {
  if (a <= 0.001) return;
  const e = oc(clamp(a));
  const w = Math.max(measure(f, s, 38, 800), sub ? measure(f, sub, 26, 600) : 0) + 64, h = sub ? 106 : 70;
  const x = 84 - (1 - e) * 40, y = 1080 - 84 - h;
  pill(f, x, y, w, h, 0.92 * e);
  f.save(); f.globalAlpha = e; f.fillStyle = ORANGE; f.fillRect(x, y + 14, 6, h - 28); f.restore();
  text(f, s, x + 30, y + 48, { size: 38, weight: 800, color: WHITE, alpha: e });
  if (sub) text(f, sub, x + 30, y + 86, { size: 26, weight: 600, color: SUB, alpha: e });
}

/** The Two Layers Down mark: an ink disc with a quarter cut away down to an orange core; peel 0..1 opens the wedge. */
export function logoMark(f, x, y, r, peel = 1, alpha = 1) {
  if (alpha <= 0.001) return;
  const R = [1, 40 / 58, 22 / 58];
  f.save(); f.globalAlpha = alpha; f.translate(x, y);
  f.fillStyle = INK; f.beginPath(); f.arc(0, 0, r, 0, Math.PI * 2); f.fill();
  const cols = ["#c9ccc8", "#7d8389", ORANGE];
  R.forEach((rr, i) => {
    const ai = (Math.PI / 2) * clamp(peel * 1.5 - i * 0.25);
    if (ai <= 0) return;
    f.fillStyle = cols[i]; f.beginPath(); f.moveTo(0, 0); f.arc(0, 0, r * rr, -Math.PI / 2, -Math.PI / 2 + ai); f.closePath(); f.fill();
  });
  f.restore();
}

/** The chapter sting over the picture: the mark peels, then "Layer one: the cell". a: 0..1..0 envelope, k: progress. */
export function sting(f, kicker, title, k, a = 1) {
  if (a <= 0.001) return;
  const e = oc(clamp(a));
  f.save(); f.globalAlpha = 0.55 * e; f.fillStyle = INK; f.fillRect(0, 0, 1920, 1080); f.restore();
  logoMark(f, 960, 430, 92 * (0.9 + 0.1 * e), clamp(k * 1.6), e);
  text(f, kicker, 960, 600, { size: 34, weight: 700, color: ORANGE, align: "center", alpha: e * clamp(k * 3 - 0.6), track: 4 });
  text(f, title, 960, 680, { size: 76, weight: 800, color: WHITE, align: "center", alpha: e * clamp(k * 3 - 0.9) });
}

/** Two signal meters side by side (handoff): values 0..1, with an optional margin line on the second. */
export function meters(f, x, y, vals, cols, names, a = 1, margin = null) {
  if (a <= 0.001) return;
  const w = 420, h = 30, gap = 64;
  pill(f, x - 28, y - 56, w + 56, gap * vals.length + 54, 0.9 * a);
  vals.forEach((v, i) => {
    const yy = y + i * gap;
    text(f, names[i], x, yy - 8, { size: 26, weight: 700, color: WHITE, alpha: a });
    f.save(); f.globalAlpha = a; f.fillStyle = "rgba(255,255,255,0.14)"; f.fillRect(x, yy, w, h - 12);
    f.fillStyle = cols[i]; f.fillRect(x, yy, w * clamp(v), h - 12); f.restore();
  });
  if (margin !== null) line(f, x + w * margin, y - 4 + gap, x + w * margin, y + gap + 24, WHITE, 3, a, [5, 4]);
}

/** A stopwatch-style readout, e.g. "0.027 s". */
export function timer(f, s, x, y, a = 1) {
  if (a <= 0.001) return;
  const w = measure(f, s, 64, 800) + 60;
  pill(f, x - w / 2, y - 56, w, 92, 0.92 * a);
  text(f, s, x, y + 14, { size: 64, weight: 800, color: WHITE, align: "center", alpha: a });
}

/** Phone signal bars (0..4) at (x, y) bottom-left, height h. */
export function bars(f, n, x, y, h = 60, a = 1, col = WHITE) {
  if (a <= 0.001) return;
  for (let i = 0; i < 4; i++) {
    const bh = h * (0.35 + 0.65 * (i / 3)), bw = h * 0.18;
    f.save(); f.globalAlpha = a * (i < n ? 1 : 0.25); f.fillStyle = col;
    f.beginPath(); f.roundRect(x + i * bw * 1.45, y - bh, bw, bh, 3); f.fill(); f.restore();
  }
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

/** An X through a point. */
export function cross(f, x, y, r, col = ORANGE, a = 1) {
  line(f, x - r, y - r, x + r, y + r, col, 8, a);
  line(f, x - r, y + r, x + r, y - r, col, 8, a);
}

/** A number counting from a to b over [t0, t1], with thousands separators. */
export function count(t, t0, t1, a, b, digits = 0) {
  const v = lerp(a, b, io(seg(t, t0, t1)));
  return digits ? v.toFixed(digits) : Math.round(v).toLocaleString("en-US");
}
