// Two Layers Down kit: 2D drawing on canvas. Waves (real sums), labels with leaders, axes, the logo mark.
export const INK = "#15171a", SUB = "#4b5056", NOISE = "#e4570f", ANTI = "#0e8a84", PAPER = "#f1f2f0", RULE = "#9aa0a6";
export const FONT = '"Inter", sans-serif';

/** Studio ground, the same gradient as the page background. */
export function studio(ctx, a = 1) {
  if (a <= 0.001) return;
  const g = ctx.createLinearGradient(0, 0, 0, 1080);
  g.addColorStop(0, "#f1f2f0"); g.addColorStop(0.6, "#dcdedb"); g.addColorStop(1, "#cdd0cc");
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(-200, -200, 2320, 1480); ctx.restore();
}

/**
 * A wave as a polyline. f(x) returns the displacement in px for screen x (already scaled).
 * Pass shape(x) (0..1) to taper the amplitude along the lane.
 */
export function wave(ctx, x0, x1, yc, f, color, width = 4, alpha = 1, step = 2) {
  if (x1 <= x0 + 1 || alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.beginPath();
  for (let x = x0; x <= x1 + 0.01; x += step) {
    const y = yc - f(Math.min(x, x1));
    x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

/** Sine helper: amplitude A (px), wavelength L (px), phase p (radians), travelling right as p grows. */
export const sine = (A, L, p) => (x) => A * Math.sin((2 * Math.PI * x) / L - p);

export function line(ctx, x0, y0, x1, y1, color = INK, width = 2, alpha = 1, dash = null) {
  if (alpha <= 0.001) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
}

export function dot(ctx, x, y, r, color = INK, alpha = 1, ring = false) {
  if (alpha <= 0.001) return;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (ring) { ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); }
  ctx.restore();
}

/** Text in the house style. o: { size, weight, color, align, base, alpha, track } */
export function text(ctx, s, x, y, o = {}) {
  const { size = 36, weight = 700, color = INK, align = "left", base = "alphabetic", alpha = 1, track = 0 } = o;
  if (alpha <= 0.001) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = base;
  if (track) ctx.letterSpacing = `${track}px`;
  ctx.fillText(s, x, y); ctx.restore();
}
export function measure(ctx, s, size = 36, weight = 700) {
  ctx.save(); ctx.font = `${weight} ${size}px ${FONT}`; const w = ctx.measureText(s).width; ctx.restore(); return w;
}

/**
 * Label with a leader: a dot at the target (tx, ty), a thin line to the text anchor (lx, ly).
 * k (0..1) draws the leader then fades the text in.
 */
export function label(ctx, s, tx, ty, lx, ly, k, o = {}) {
  if (k <= 0.001) return;
  const kl = Math.min(1, k * 2), kt = Math.max(0, k * 2 - 1);
  dot(ctx, tx, ty, 6, o.color || INK, kl);
  line(ctx, tx, ty, tx + (lx - tx) * kl, ty + (ly - ty) * kl, o.color || INK, 2, kl);
  const up = ly < ty;
  text(ctx, s, lx, ly + (up ? -14 : 40), { size: o.size || 36, align: o.align || "center", alpha: kt, color: o.color || INK });
}

/** The Two Layers Down mark: an ink disc with a quarter cut away down to an orange core.
 * peel 0..1 opens the wedge (0 = whole disc, 1 = cut). */
export function logoMark(ctx, x, y, r, peel = 1, alpha = 1) {
  if (alpha <= 0.001) return;
  const R = [1, 40 / 58, 22 / 58];
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  const a = (Math.PI / 2) * Math.min(1, peel);
  const cols = ["#c9ccc8", "#7d8389", NOISE];
  // the wedge opens clockwise from 12 o'clock; each layer lags a little so they peel one after another
  R.forEach((rr, i) => {
    const ai = (Math.PI / 2) * Math.min(1, Math.max(0, peel * 1.5 - i * 0.25));
    if (ai <= 0) return;
    ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * rr, -Math.PI / 2, -Math.PI / 2 + ai); ctx.closePath(); ctx.fill();
  });
  ctx.restore();
  return a;
}

/** Frequency axis helpers for charts on a log scale. */
export const logX = (f, f0, f1, x0, x1) => x0 + ((Math.log10(f) - Math.log10(f0)) / (Math.log10(f1) - Math.log10(f0))) * (x1 - x0);
