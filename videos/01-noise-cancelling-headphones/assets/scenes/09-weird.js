// Scene 9, the weird stuff: the waterbed effect (press the low end down, a bulge rises near 2.6 kHz;
// Rivera 2017: up to -20 dB low, +10 dB around 2.6 kHz), wind fooling the outer mic, and the pressure feeling.
import { seg, io, oc, lerp, win, smooth, mulberry32 } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio, logX } from "../lib/draw2d.js";
import { section } from "../lib/section.js";
import { chapterTwo } from "./05-race.js";

const C = window.CUES;
const T0 = C.sections.the_weird_stuff.start, END = C.sections.two_myths.start;
const F0 = 50, F1 = 8000, X0 = 330, X1 = 1600, BASE = 640, PX = 11;
const xf = (q) => logX(q, F0, F1, X0, X1);

// change in level (dB) with feedback cancelling on: down to -20 below ~900 Hz, a +10 bump at 2.6 kHz
function change(q) {
  const lowCut = -20 / (1 + Math.pow(q / 700, 3));
  const bump = 10 * Math.exp(-Math.pow(Math.log(q / 2600) / 0.35, 2));
  return lowCut + bump;
}

export default {
  id: "weird",
  drift: true,
  to: END,
  render(t, Sx) {
    const { hp, fctx: f } = Sx;
    hp.rig.visible = false;
    studio(f, 1);
    chapterTwo(f, t, T0 - 10);
    const k0 = Math.min(smooth(t, T0, T0 + 0.6), 1 - smooth(t, END - 0.5, END));

    // ---- the waterbed ----
    const kW = k0 * win(t, T0, C.wind + 0.3, 0.6, 0.5);
    if (kW > 0) {
      text(f, "Can make some sounds louder", 260, 220, { size: 48, alpha: kW * smooth(t, C.louderSome - 0.2, C.louderSome + 0.5) });
      const press = smooth(t, C.pressHere - 0.4, C.bulges + 0.8);
      const y = (q) => BASE - (30 + press * change(q)) * PX * 0.5 - 6 * Math.sin(t * 2 + q / 300) * (1 - press * 0.5);
      // the surface as a filled band
      f.save(); f.globalAlpha = kW; f.fillStyle = "#d6d9d5"; f.strokeStyle = INK; f.lineWidth = 5;
      f.beginPath(); f.moveTo(X0, 900);
      const n = 180;
      for (let i = 0; i <= n; i++) { const q = Math.exp(lerp(Math.log(F0), Math.log(F1), i / n)); f.lineTo(xf(q), y(q)); }
      f.lineTo(X1, 900); f.closePath(); f.fill();
      f.beginPath();
      for (let i = 0; i <= n; i++) { const q = Math.exp(lerp(Math.log(F0), Math.log(F1), i / n)); i ? f.lineTo(xf(q), y(q)) : f.moveTo(xf(q), y(q)); }
      f.stroke(); f.restore();
      line(f, X0, BASE - 30 * PX * 0.5, X1, BASE - 30 * PX * 0.5, SUB, 2, kW * 0.6, [8, 8]);
      text(f, "noise, by pitch", X0, 900 + 46, { size: 28, weight: 400, color: SUB, alpha: kW });
      // the press and the bulge
      const kp = kW * smooth(t, C.pressHere - 0.2, C.pressHere + 0.4);
      const xp = xf(200), yp = y(200);
      for (let i = 0; i < 3; i++) line(f, xp - 60 + i * 60, yp - 170, xp - 60 + i * 60, yp - 60, ANTI, 5, kp);
      text(f, "pressed down", xp, yp - 196, { size: 32, align: "center", color: ANTI, alpha: kp });
      const kb = kW * smooth(t, C.bulges, C.bulges + 0.6);
      text(f, "bulges here", xf(2600), y(2600) - 40, { size: 32, align: "center", color: NOISE, alpha: kb });
      const kn = kW * smooth(t, C.labLow, C.labLow + 0.6);
      text(f, "−20 dB", xf(200), y(200) + 60, { size: 40, align: "center", alpha: kn });
      text(f, "+10 dB around 2,600 Hz", xf(2600), y(2600) - 86, { size: 32, align: "center", alpha: kW * smooth(t, C.k2500, C.k2500 + 0.6) });
      text(f, "where the cushions block it", xf(2600), 900 + 46, { size: 28, weight: 400, color: SUB, align: "center", alpha: kW * smooth(t, C.soak, C.soak + 0.6) });
    }

    // ---- wind ----
    const kV = k0 * win(t, C.wind, C.pressureFeel + 0.3, 0.6, 0.5);
    if (kV > 0) {
      text(f, "Wind", 260, 220, { size: 48, alpha: kV });
      const P = section(f, 700, 560, 4.6, { alpha: kV, hi: { outerMic: t > C.cantTell } });
      const o = P.outerMic;
      // swirls right at the outer mic: little eddies, seeded
      const rnd = mulberry32(4);
      const ks = kV * smooth(t, C.swirls - 0.3, C.swirls + 0.6);
      for (let i = 0; i < 9; i++) {
        const cx = o.x - 60 - rnd() * 160, cy = o.y - 120 + rnd() * 240, r = 16 + rnd() * 26, sp = 2 + rnd() * 3;
        f.save(); f.globalAlpha = ks * 0.8; f.strokeStyle = SUB; f.lineWidth = 3;
        f.beginPath(); f.arc(cx, cy, r, t * sp, t * sp + 4.4); f.stroke(); f.restore();
      }
      // two traces: what the outer mic hears vs what reaches the ear; they don't match
      const X = 1180;
      const rough = (x, seed) => 40 * (Math.sin(x / 9 + t * 7 + seed) * 0.6 + Math.sin(x / 23 - t * 3 + seed * 2) * 0.4);
      text(f, "outer mic", X, 380, { size: 30, alpha: ks });
      wave(f, X, X + 560, 440, (x) => rough(x, 1), SUB, 3, ks);
      text(f, "at your ear", X, 560, { size: 30, alpha: ks });
      wave(f, X, X + 560, 620, (x) => 8 * Math.sin(x / 40 - t * 2), INK, 3, ks);
      const kc = kV * smooth(t, C.cantTell, C.cantTell + 0.6);
      text(f, "no match: nothing to cancel", X, 700, { size: 32, color: NOISE, alpha: kc });
      // it plays the rumble into the ear
      const kr = kV * smooth(t, C.rumble - 0.3, C.rumble + 0.6);
      wave(f, P.innerMic.x, P.eardrum.x, P.eardrum.y, (x) => 18 * Math.sin(x / 11 - t * 9), NOISE, 4, kr);
      text(f, "…so it plays a rumble into your ear", X, 760, { size: 32, alpha: kr });
      text(f, "fix: switch the outer mics off in strong wind", X, 840, { size: 30, weight: 400, color: SUB, alpha: kV * smooth(t, C.switchOff, C.switchOff + 0.6) });
    }

    // ---- the pressure feeling ----
    const kQ = k0 * smooth(t, C.pressureFeel, C.pressureFeel + 0.8);
    if (kQ > 0) {
      text(f, "That pressure feeling", 260, 220, { size: 48, alpha: kQ });
      const P = section(f, 560, 580, 5.2, { alpha: kQ, hi: { eardrum: true } });
      const kq = kQ * smooth(t, C.nobodyKnows, C.nobodyKnows + 0.6);
      text(f, "?", P.eardrum.x + 70, P.eardrum.y + 40, { size: 140, weight: 900, color: NOISE, alpha: kq });
      const X = 1180;
      text(f, "Cause: unknown", X, 400, { size: 44, alpha: kq });
      text(f, "Cancelling works on fast wobbles,", X, 480, { size: 32, weight: 400, alpha: kQ * smooth(t, C.wobbles, C.wobbles + 0.6) });
      text(f, "not the steady pressure your ears balance.", X, 524, { size: 32, weight: 400, alpha: kQ * smooth(t, C.wobbles + 0.6, C.wobbles + 1.2) });
      text(f, "Leading idea: your brain reads the", X, 620, { size: 32, weight: 400, alpha: kQ * smooth(t, C.leading, C.leading + 0.6) });
      text(f, "missing rumble as pressure.", X, 664, { size: 32, weight: 400, alpha: kQ * smooth(t, C.missing, C.missing + 0.6) });
      text(f, "Bose engineers studied it in 2025. Still open.", X, 760, { size: 30, weight: 400, color: SUB, alpha: kQ * smooth(t, C.bose2025, C.bose2025 + 0.6) });
    }
  },
};
