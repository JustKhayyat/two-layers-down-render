// Scene 7, why only low sounds: hum vs conversation; reason one, the same 50 µs delay at three pitches
// (real sums); reason two, the bubble of quiet (a tenth of a wavelength across) against a real-scale head.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio } from "../lib/draw2d.js";
import { section, MM } from "../lib/section.js";
import { chapterTwo } from "./05-race.js";

const C = window.CUES;
const T0 = C.sections.why_only_low.start, END = C.sections.the_cushion_s.start;
const DELAY = 50e-6;

function sumDb(fHz) {
  const deg = 360 * fHz * DELAY;
  const r = 2 * Math.sin((deg * Math.PI) / 360);
  return { deg, db: -20 * Math.log10(r) };
}

export default {
  id: "why-low",
  drift: true,
  to: END,
  render(t, Sx) {
    const { hp, fctx: f } = Sx;
    hp.rig.visible = false;
    studio(f, 1);
    chapterTwo(f, t, T0 - 10);
    const k0 = Math.min(smooth(t, T0, T0 + 0.6), 1 - smooth(t, END - 0.5, END));

    // ---- hum vs conversation ----
    const kA = k0 * win(t, T0, C.firstTiming + 0.3, 0.6, 0.5);
    if (kA > 0) {
      const off = smooth(t, C.engineWell, C.conversation + 1.6);
      const rows = [["engine hum", 420, 220, 1 - off], ["conversation two rows back", 700, 46, 1 - 0.1 * off]];
      for (const [name, y, L, after] of rows) {
        text(f, name, 260, y - 110, { size: 40, alpha: kA });
        wave(f, 260, 900, y, (x) => 70 * Math.sin((2 * Math.PI * x) / L - t * 3), NOISE, 4, kA);
        line(f, 960, y, 1060, y, SUB, 3, kA); dot(f, 1060, y, 6, SUB, kA);
        wave(f, 1120, 1760, y, (x) => 70 * after * Math.sin((2 * Math.PI * x) / L - t * 3), after > 0.5 ? NOISE : INK, 4, kA);
      }
      text(f, "with noise cancelling", 1120, 280, { size: 30, weight: 400, color: SUB, alpha: kA });
      text(f, "below 600 Hz", 260, 470 + 30, { size: 28, weight: 400, color: SUB, alpha: kA * smooth(t, C.backTo600, C.backTo600 + 0.6) });
      text(f, "well above 600 Hz", 260, 780, { size: 28, weight: 400, color: SUB, alpha: kA * smooth(t, C.conversation, C.conversation + 0.6) });
    }

    // ---- reason one: the same delay at three pitches ----
    const kB = k0 * win(t, C.firstTiming, C.secondSize + 0.2, 0.6, 0.5);
    if (kB > 0) {
      text(f, "1  Timing", 260, 220, { size: 48, alpha: kB });
      text(f, "the same 50 millionths of a second, at three pitches", 260, 266, { size: 30, weight: 400, color: SUB, alpha: kB * smooth(t, C.delay50, C.delay50 + 0.6) });
      // first the idea: one fixed delay (a bracket) on a slow wave, then on a fast one
      const kI = kB * win(t, C.firstTiming + 0.6, C.delay50, 0.5, 0.5);
      if (kI > 0) {
        const ph2 = t * 2.2;
        const D = 90; // the same delay, in px, on both waves
        const demo = [[C.firstTiming + 1.2, 470, 1400, "a slow, low wave: the delay is a sliver"], [C.chunk, 760, 140, "a fast, high wave: the same delay is a huge chunk"]];
        for (const [cue, y, Lw, cap] of demo) {
          const k = kI * smooth(t, cue - 0.4, cue + 0.4);
          wave(f, 260, 1660, y, (x) => 80 * Math.sin((2 * Math.PI * x) / Lw - ph2), NOISE, 4, k);
          const kd = k * smooth(t, y < 600 ? C.sliver - 0.4 : C.chunk, y < 600 ? C.sliver + 0.3 : C.chunk + 0.6);
          f.save(); f.globalAlpha = kd * 0.18; f.fillStyle = ANTI; f.fillRect(900, y - 110, D, 220); f.restore();
          line(f, 900, y - 110, 900, y + 110, ANTI, 3, kd); line(f, 900 + D, y - 110, 900 + D, y + 110, ANTI, 3, kd);
          text(f, "delay", 900 + D / 2, y - 124, { size: 26, align: "center", color: ANTI, alpha: kd });
          text(f, cap, 260, y + 150, { size: 32, weight: 400, alpha: kd });
        }
      }
      // wavelengths on screen are proportional to the real ones: 100 Hz : 1 kHz : 5 kHz = 50 : 5 : 1
      const rows = [[100, C.hz100, 420, 4000], [1000, C.at1000, 620, 400], [5000, C.at5000, 820, 80]].map((r) => [...r]);
      const kRows = smooth(t, C.delay50 - 0.2, C.delay50 + 0.4);
      const dpx = 80 / 4; // 50 µs is a quarter of a 5 kHz wave = 20 px at this scale
      for (const [fHz, cue, y, L] of rows) {
        const k = kB * kRows * smooth(t, cue - 0.3, cue + 0.5);
        const ph = t * 2 * Math.PI * 0.4;
        const n = (x) => Math.sin((2 * Math.PI * x) / L - ph);
        const a = (x) => -Math.sin((2 * Math.PI * (x - dpx)) / L - ph);
        text(f, fHz === 100 ? "100 Hz" : fHz === 1000 ? "1,000 Hz" : "5,000 Hz", 260, y + 12, { size: 38, alpha: k });
        wave(f, 520, 1240, y, (x) => 60 * n(x), NOISE, 3, k * 0.35);
        wave(f, 520, 1240, y, (x) => 60 * a(x), ANTI, 3, k * 0.35);
        wave(f, 520, 1240, y, (x) => 60 * (n(x) + a(x)), INK, 5, k);
        const { deg, db } = sumDb(fHz);
        const verdict = db > 0 ? `${Math.round(db)} dB quieter` : `${Math.round(-db)} dB louder`;
        text(f, `${deg < 10 ? deg.toFixed(1) : Math.round(deg)}° off`, 1300, y - 4, { size: 36, alpha: k });
        text(f, verdict, 1300, y + 40, { size: 32, weight: 400, color: db > 0 ? SUB : NOISE, alpha: k });
      }
    }

    // ---- reason two: the bubble of quiet, to scale against a head ----
    const kC = k0 * smooth(t, C.secondSize, C.secondSize + 0.8);
    if (kC > 0) {
      text(f, "2  Size", 260, 220, { size: 48, alpha: kC * (1 - smooth(t, C.mm7 - 1.2, C.mm7 - 0.6)) });
      // 2.6 px per mm (the 190 mm head is about 500 px wide), zooming in on the ear canal for the tiny bubbles
      const zk = smooth(t, C.mm7 - 1.2, C.mm7 + 0.6);
      const s = lerp(2.6, 11, zk), X = 620 - 23 * s, Y = 600 - 5 * s;
      // frequency sweeps from 100 Hz (hum) to 5 kHz (squeal) as the narration does
      const fHz = Math.exp(lerp(Math.log(100), Math.log(5000), smooth(t, C.squeal - 0.3, C.squeal + 1.2)));
      const lambda = 343000 / fHz; // mm
      const r = (lambda / 10 / 2) * s * (1 + 0.015 * Math.sin(t * 2.4)); // bubble radius in px: a tenth of a wavelength across
      const kb = kC * smooth(t, C.bubbleMic, C.bubbleMic + 0.8);
      const P = section(f, X, Y, s, { alpha: kC, head: true, hi: { eardrum: t > C.eardrum, cushion: t > C.takeOver - 0.3 } });
      const m = P.innerMic;
      f.save(); f.globalAlpha = kb * 0.16; f.fillStyle = ANTI; f.beginPath(); f.arc(m.x, m.y, Math.min(r, 3000), 0, Math.PI * 2); f.fill(); f.restore();
      f.save(); f.globalAlpha = kb; f.strokeStyle = ANTI; f.lineWidth = 4; f.beginPath(); f.arc(m.x, m.y, Math.min(r, 3000), 0, Math.PI * 2); f.stroke(); f.restore();
      dot(f, m.x, m.y, 5, ANTI, kb);
      // measure it: a line across the bubble at "thirty-four centimetres"
      const km = kC * win(t, C.cm34 - 0.3, C.squeal, 0.6, 0.4);
      const rr = Math.min(r, 3000) * oc(seg(t, C.cm34 - 0.3, C.cm34 + 0.8));
      line(f, m.x - rr, m.y + 40, m.x + rr, m.y + 40, INK, 4, km);
      text(f, "34 cm", m.x + 30, m.y + 90, { size: 36, alpha: km });
      // the wave itself: 3.4 m long, far bigger than everything on screen
      const kL = kC * win(t, C.m35 - 0.3, C.cm34, 0.5, 0.4);
      wave(f, 120, 1800, 940, (x) => 50 * Math.sin((2 * Math.PI * (x - 120)) / (3430 * s) * 1 - t * 0.8), NOISE, 4, kL);
      text(f, "one wave at 100 Hz: 3.4 m long, off the edge of the screen", 120, 1010, { size: 28, weight: 400, color: SUB, alpha: kL });
      const across = lambda / 10;
      const size = across >= 10 ? `${Math.round(across / 10)} cm` : `${Math.round(across)} mm`;
      const X2 = 1180;
      text(f, `${Math.round(fHz).toLocaleString("en-US")} Hz`, X2, 380, { size: 72, weight: 900, alpha: kb });
      text(f, `bubble of quiet: ${size} across`, X2, 440, { size: 36, color: ANTI, alpha: kb });
      text(f, "a tenth of a wavelength", X2, 486, { size: 30, weight: 400, color: SUB, alpha: kC * smooth(t, C.tenth, C.tenth + 0.6) });
      text(f, "bigger than your whole head", X2, 560, { size: 34, alpha: kC * win(t, C.headBig, C.squeal, 0.4, 0.4) });
      text(f, "smaller than your ear canal", X2, 560, { size: 34, alpha: kC * smooth(t, C.canal, C.canal + 0.5) });
      text(f, "your eardrum is outside it", X2, 610, { size: 34, color: NOISE, alpha: kC * smooth(t, C.eardrum, C.eardrum + 0.5) });
      const ks = kC * smooth(t, C.steam, C.steam + 0.6);
      text(f, "Electronics run out of steam", X2, 740, { size: 34, alpha: ks });
      text(f, "around 1,000 Hz.", X2, 786, { size: 34, alpha: ks });
      text(f, "Above that, it's the cushions.", X2, 856, { size: 34, color: NOISE, alpha: kC * smooth(t, C.takeOver, C.takeOver + 0.5) });
    }
  },
};
