// A cutaway drawing of an over-ear cup on the head, in the house style (ink lines, light fills).
// Geometry is in millimetres (head to the right, the world to the left); s = pixels per millimetre.
// Returns the screen positions of the parts so scenes can hang labels, rulers and arrows on them.
import { INK, SUB, NOISE, ANTI } from "./draw2d.js";

const FILL = "#e3e5e2", FILL2 = "#cfd2ce", PCB = "#2f6b55";

export const MM = {
  outerMic: [-18, 0], chip: [-11, -18], speaker: [-1, 0], innerMic: [3.5, 10.5],
  end: [-3, 0], cushionTop: [12, -36], cushionBot: [12, 36], canalIn: [18, 0], eardrum: [43, 0],
};

export function section(ctx, X, Y, s, o = {}) {
  const a = o.alpha ?? 1;
  const P = (x, y) => [X + x * s, Y + y * s];
  const hi = o.hi || {};
  if (a <= 0.001) return pts();
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  // the head: skin line, and (optionally) the whole head as a soft shape
  if (o.head) {
    ctx.fillStyle = "#ecdcd0"; ctx.strokeStyle = "#b89d8a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(...P(113, 4), 95 * s, 108 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.strokeStyle = "#b89d8a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(...P(18, -62)); ctx.quadraticCurveTo(...P(14, 0), ...P(18, 62)); ctx.stroke();
    ctx.fillStyle = "#ecdcd0"; ctx.globalAlpha = a * 0.6;
    ctx.beginPath(); ctx.moveTo(...P(18, -62)); ctx.quadraticCurveTo(...P(14, 0), ...P(18, 62)); ctx.lineTo(...P(60, 62)); ctx.lineTo(...P(60, -62)); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = a;
  }
  // ear canal and eardrum
  ctx.fillStyle = "#f6ece4"; ctx.strokeStyle = "#b89d8a"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(...P(17, -3.8)); ctx.lineTo(...P(43, -3.2)); ctx.lineTo(...P(43, 3.2)); ctx.lineTo(...P(17, 3.8)); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(...P(17, -3.8)); ctx.lineTo(...P(43, -3.2)); ctx.moveTo(...P(17, 3.8)); ctx.lineTo(...P(43, 3.2)); ctx.stroke();
  ctx.strokeStyle = hi.eardrum ? NOISE : INK; ctx.lineWidth = hi.eardrum ? 5 : 3;
  ctx.beginPath(); ctx.moveTo(...P(43, -4)); ctx.quadraticCurveTo(...P(41.5, 0), ...P(43, 4)); ctx.stroke();

  // cushions (cut): soft blobs at the opening
  for (const c of [MM.cushionTop, MM.cushionBot]) {
    ctx.fillStyle = "#2a2b2e"; ctx.strokeStyle = hi.cushion ? NOISE : INK; ctx.lineWidth = hi.cushion ? 5 : 2;
    ctx.beginPath(); ctx.ellipse(...P(c[0], c[1]), 6 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // shell: a thick C open toward the head
  ctx.fillStyle = FILL2; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(...P(8, -46)); ctx.lineTo(...P(-6, -46)); ctx.quadraticCurveTo(...P(-20, -46), ...P(-20, -32));
  ctx.lineTo(...P(-20, 32)); ctx.quadraticCurveTo(...P(-20, 46), ...P(-6, 46)); ctx.lineTo(...P(8, 46));
  ctx.lineTo(...P(8, 43)); ctx.lineTo(...P(-6, 43)); ctx.quadraticCurveTo(...P(-17, 43), ...P(-17, 32));
  ctx.lineTo(...P(-17, -32)); ctx.quadraticCurveTo(...P(-17, -43), ...P(-6, -43)); ctx.lineTo(...P(8, -43)); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // baffle the speaker sits in
  ctx.fillStyle = FILL; ctx.lineWidth = 2;
  ctx.fillRect(...P(-0.5, -43), 1.5 * s, 86 * s); ctx.strokeRect(...P(-0.5, -43), 1.5 * s, 86 * s);
  // speaker: magnet + cone
  ctx.fillStyle = "#6f747a"; ctx.strokeStyle = hi.speaker ? NOISE : INK; ctx.lineWidth = hi.speaker ? 4.5 : 2;
  ctx.fillRect(...P(-8, -7), 5 * s, 14 * s); ctx.strokeRect(...P(-8, -7), 5 * s, 14 * s);
  ctx.fillStyle = "#a9adb2";
  ctx.beginPath(); ctx.moveTo(...P(-3, -7)); ctx.lineTo(...P(1, -30)); ctx.lineTo(...P(2, -30)); ctx.lineTo(...P(2, 30)); ctx.lineTo(...P(1, 30)); ctx.lineTo(...P(-3, 7)); ctx.closePath(); ctx.fill(); ctx.stroke();
  // chip board
  ctx.fillStyle = PCB; ctx.strokeStyle = hi.chip ? NOISE : INK; ctx.lineWidth = hi.chip ? 4.5 : 2;
  ctx.fillRect(...P(-12.5, -30), 2.5 * s, 24 * s); ctx.strokeRect(...P(-12.5, -30), 2.5 * s, 24 * s);
  ctx.fillStyle = "#151617"; ctx.fillRect(...P(-10, -22), 1.6 * s, 8 * s);
  // outer mic in the wall, inner mic in front of the speaker
  for (const [k, p, w, h] of [["outerMic", MM.outerMic, 5, 7], ["innerMic", MM.innerMic, 3.5, 5]]) {
    ctx.fillStyle = "#d0d4da"; ctx.strokeStyle = hi[k] ? NOISE : INK; ctx.lineWidth = hi[k] ? 4.5 : 2;
    ctx.beginPath(); ctx.roundRect(...P(p[0] - w / 2, p[1] - h / 2), w * s, h * s, 1.2 * s); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#b08d57"; ctx.fillRect(...P(k === "outerMic" ? p[0] - w / 2 - 0.6 : p[0] + w / 2 - 0.2, p[1] - h / 2 + 1), 0.8 * s, (h - 2) * s);
  }
  // wires from the mics to the chip
  ctx.strokeStyle = SUB; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(...P(-15.5, -2)); ctx.lineTo(...P(-12, -8)); ctx.moveTo(...P(3, 8)); ctx.quadraticCurveTo(...P(-6, 32), ...P(-11, -6)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  return pts();

  function pts() {
    const r = {};
    for (const [k, v] of Object.entries(MM)) { const [x, y] = P(v[0], v[1]); r[k] = { x, y }; }
    return r;
  }
}
