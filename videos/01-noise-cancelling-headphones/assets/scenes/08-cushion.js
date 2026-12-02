// Scene 8, the cushion's job: how much quiet the cushion gives by pitch, how much the electronics give,
// and the two together: they hand off around the middle. Then where speech sits (2-4 kHz).
// Data: cushion = NIOSH earmuff example (American Optical 1675A); electronics = Zatorska 2024, headphone 2.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, line, text, dot, studio, logX } from "../lib/draw2d.js";
import { chapterTwo } from "./05-race.js";

const C = window.CUES;
const T0 = C.sections.the_cushion_s.start, END = C.sections.the_weird_stuff.start;
const F0 = 40, F1 = 8000, X0 = 330, X1 = 1600, Y0 = 860, PX_DB = 11; // 11 px per dB
const CUSH = [[40, 8], [63, 9], [125, 10], [250, 16], [500, 25], [1000, 34], [2000, 34], [3000, 36], [4000, 41], [6000, 34], [8000, 32]];
const ANC = [[40, 12], [50, 19.9], [100, 26.5], [160, 30.3], [250, 24.4], [500, 17.2], [630, 8.2], [800, 3], [1000, 1], [1500, 0], [8000, 0]];

const interp = (tab, fq) => {
  if (fq <= tab[0][0]) return tab[0][1];
  for (let i = 0; i < tab.length - 1; i++) {
    const [a, va] = tab[i], [b, vb] = tab[i + 1];
    if (fq <= b) { const u = (Math.log(fq) - Math.log(a)) / (Math.log(b) - Math.log(a)); return va + (vb - va) * u; }
  }
  return tab[tab.length - 1][1];
};
const xf = (fq) => logX(fq, F0, F1, X0, X1);
const yd = (db) => Y0 - db * PX_DB;

function curve(f, fn, color, k, width = 6, reveal = 1) {
  if (k <= 0) return;
  f.save(); f.globalAlpha = k; f.strokeStyle = color; f.lineWidth = width; f.lineJoin = "round"; f.beginPath();
  const n = 160;
  for (let i = 0; i <= n * reveal; i++) {
    const fq = Math.exp(lerp(Math.log(F0), Math.log(F1), i / n));
    const x = xf(fq), y = yd(fn(fq));
    i === 0 ? f.moveTo(x, y) : f.lineTo(x, y);
  }
  f.stroke(); f.restore();
}

export default {
  id: "cushion",
  drift: true,
  to: END,
  render(t, Sx) {
    const { hp, fctx: f } = Sx;
    hp.rig.visible = false;
    studio(f, 1);
    chapterTwo(f, t, T0 - 10);
    const k0 = Math.min(smooth(t, T0, T0 + 0.6), 1 - smooth(t, END - 0.5, END));
    // axes
    line(f, X0, Y0, X1, Y0, INK, 2.5, k0);
    line(f, X0, Y0, X0, yd(68), INK, 2.5, k0);
    for (const [fq, s] of [[50, "50 Hz"], [200, "200 Hz"], [1000, "1,000 Hz"], [4000, "4,000 Hz"]]) {
      line(f, xf(fq), Y0, xf(fq), Y0 + 10, INK, 2, k0);
      text(f, s, xf(fq), Y0 + 46, { size: 28, weight: 400, color: SUB, align: "center", alpha: k0 });
    }
    for (const db of [10, 30, 50]) text(f, `${db} dB`, X0 - 16, yd(db) + 10, { size: 26, weight: 400, color: SUB, align: "right", alpha: k0 });
    text(f, "how much quieter", X0 + 20, yd(66), { size: 28, weight: 400, color: SUB, align: "left", alpha: k0 });
    text(f, "deep", X0, Y0 + 92, { size: 26, weight: 400, color: SUB, alpha: k0 });
    text(f, "high", X1, Y0 + 92, { size: 26, weight: 400, color: SUB, align: "right", alpha: k0 });

    // the cushion alone: barely touches bass, blocks highs
    const kc = k0 * smooth(t, C.seal, C.seal + 0.4);
    const rc = oc(seg(t, C.seal, C.thirtyForty + 1));
    curve(f, (q) => interp(CUSH, q), INK, kc, 6, rc);
    text(f, "the cushion", xf(4000) + 10, yd(41) - 24, { size: 34, alpha: k0 * smooth(t, C.brilliantly, C.brilliantly + 0.6) });
    const kl = k0 * win(t, C.tenFifteen, C.brilliantly, 0.4, 0.4);
    text(f, "10–15 dB", xf(125), yd(10) - 30, { size: 34, align: "center", color: NOISE, alpha: kl });
    text(f, "30–40 dB", xf(2000), yd(34) - 30, { size: 34, align: "center", color: NOISE, alpha: k0 * win(t, C.thirtyForty, C.together2, 0.4, 0.4) });

    // the electronics: strong low, gone by about 1 kHz
    const ka = k0 * smooth(t, C.together2, C.together2 + 0.5);
    curve(f, (q) => interp(ANC, q), ANTI, ka, 6, oc(seg(t, C.together2, C.lowEnd + 1.2)));
    text(f, "the electronics", xf(160) - 10, yd(30.3) - 24, { size: 34, color: ANTI, align: "center", alpha: k0 * smooth(t, C.lowEnd, C.lowEnd + 0.6) });
    // together
    const kt = k0 * smooth(t, C.handOff - 0.6, C.handOff + 0.6);
    curve(f, (q) => interp(CUSH, q) + interp(ANC, q), NOISE, kt, 4);
    text(f, "together", xf(300), yd(46) - 20, { size: 34, color: NOISE, alpha: kt });
    // the handoff zone
    const kz = k0 * win(t, C.handOff, C.voices + 0.4, 0.6, 0.5);
    if (kz > 0) {
      f.save(); f.globalAlpha = kz * 0.12; f.fillStyle = INK; f.fillRect(xf(500), yd(64), xf(1000) - xf(500), Y0 - yd(64)); f.restore();
      text(f, "the handoff", (xf(500) + xf(1000)) / 2, yd(64) - 16, { size: 30, align: "center", alpha: kz });
      text(f, "by design", (xf(500) + xf(1000)) / 2, yd(64) + 30, { size: 26, weight: 400, color: SUB, align: "center", alpha: k0 * win(t, C.design, C.voices + 0.4, 0.4, 0.5) });
    }
    // speech: 2-4 kHz, far above where the electronics work
    const kv = k0 * smooth(t, C.k2to4 - 0.3, C.k2to4 + 0.6);
    if (kv > 0) {
      f.save(); f.globalAlpha = kv * 0.16; f.fillStyle = NOISE; f.fillRect(xf(2000), yd(64), xf(4000) - xf(2000), Y0 - yd(64)); f.restore();
      text(f, "speech", (xf(2000) + xf(4000)) / 2, yd(64) - 16, { size: 34, align: "center", color: NOISE, alpha: kv });
      text(f, "2,000–4,000 Hz", (xf(2000) + xf(4000)) / 2, yd(64) + 30, { size: 26, weight: 400, color: SUB, align: "center", alpha: kv });
    }
    text(f, "a bit muffled, but there", 960, 220, { size: 40, align: "center", alpha: k0 * smooth(t, C.muffled, C.muffled + 0.6) });
  },
};
