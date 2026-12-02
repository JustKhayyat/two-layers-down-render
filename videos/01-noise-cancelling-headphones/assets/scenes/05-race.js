// Scene 5, layer two, the race: the noise crosses 1.5 cm in 44 µs, the chip must beat it; fast sampling;
// what the chip really computes (predict, undo, flip); the five-number filter running sample by sample.
import { seg, io, oc, lerp, win, smooth, mulberry32 } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio, logoMark, label } from "../lib/draw2d.js";
import { section } from "../lib/section.js";

const C = window.CUES;
const T0 = C.sections.layer_two_the.start, END = C.sections.two_mics_two.start;
const CX = 560, CY = 560, S = 6.2; // the cutaway: centre and pixels per mm
const B = [0.309, -0.589, 0.286], A = [1.977, -0.986]; // the lab filter's five numbers (Rivera 2017)

export function chapterTwo(f, t, from) {
  const cm = smooth(t, from, from + 0.6);
  logoMark(f, 96, 92, 30, 1, cm);
  text(f, "Layer two: the part nobody explains", 142, 104, { size: 30, color: SUB, alpha: cm });
}

export default {
  id: "race",
  drift: true,
  to: END,
  render(t, Sx) {
    const { hp, fctx: f } = Sx;
    hp.rig.visible = false;
    studio(f, 1);
    chapterTwo(f, t, T0);
    const fadeOut = 1 - smooth(t, END - 0.4, END);

    // ---- the cutaway and the 1.5 cm race (until "And what they compute") ----
    const kA = Math.min(smooth(t, C.lookCup, C.lookCup + 0.8), 1 - smooth(t, C.absurdly - 0.3, C.absurdly + 0.3));
    if (kA > 0) {
      const P = section(f, CX, CY, S, { alpha: kA });
      label(f, "Outer mic", P.outerMic.x, P.outerMic.y, P.outerMic.x - 60, P.outerMic.y - 330, kA * smooth(t, C.lookCup + 0.6, C.lookCup + 1.4), { size: 30 });
      label(f, "Inner mic", P.innerMic.x, P.innerMic.y, P.innerMic.x + 120, P.innerMic.y + 250, kA * smooth(t, C.lookCup + 0.9, C.lookCup + 1.7), { size: 30 });
      // the ruler: 1.5 cm from the outer mic to where the noise ends up
      const kr = kA * smooth(t, C.cm15, C.cm15 + 0.7);
      const yR = CY - 40 * S;
      const xa = P.outerMic.x, xb = P.end.x;
      line(f, xa, yR, xa + (xb - xa) * kr, yR, INK, 3, kr);
      line(f, xa, yR - 14, xa, yR + 14, INK, 3, kr); line(f, xb, yR - 14, xb, yR + 14, INK, 3, kr * kr);
      line(f, xa, yR, xa, P.outerMic.y, SUB, 1.5, kr * 0.6, [5, 6]); line(f, xb, yR, xb, P.end.y, SUB, 1.5, kr * 0.6, [5, 6]);
      text(f, "1.5 cm", (xa + xb) / 2, yR - 26, { size: 34, align: "center", alpha: kr });
      // the wavefront crawls across in slow motion while the clock runs to 44 µs
      const u = seg(t, C.crosses, C.crosses + 4.0);
      const kw = kA * win(t, C.crosses - 0.2, C.absurdly, 0.3, 0.4);
      const xw = lerp(xa - 60, xb, u);
      if (kw > 0) {
        f.save(); f.globalAlpha = kw; f.strokeStyle = NOISE; f.lineWidth = 6;
        f.beginPath(); f.arc(xw - 140, CY, 140, -0.5, 0.5); f.stroke(); f.restore();
      }
      const us = Math.round(44 * u);
      // timer and the bars, to the right
      const X0 = 1100, X1 = 1780;
      const kt = kA * smooth(t, C.crosses, C.crosses + 0.5);
      text(f, `${us} µs`, X0, 330, { size: 96, weight: 900, alpha: kt });
      text(f, "millionths of a second", X0, 380, { size: 30, weight: 400, color: SUB, alpha: kt });
      const scale = (X1 - X0) / 100; // 100 µs across
      const bar = (y, w, color, s, k) => {
        if (k <= 0) return;
        f.save(); f.globalAlpha = k; f.fillStyle = color; f.fillRect(X0, y, w * scale, 34); f.restore();
        text(f, s, X0, y - 14, { size: 30, alpha: k });
      };
      const kb = kA * smooth(t, C.budget, C.budget + 0.6);
      bar(500, 44, NOISE, "The noise: 44 µs to arrive", kb);
      // the chip's job, in three steps, filling inside the budget
      const kc = kA * smooth(t, C.hearNoise, C.hearNoise + 0.6);
      const fill = 40 * oc(seg(t, C.hearNoise, C.hearNoise + 3));
      bar(630, fill, ANTI, "The chip: hear it, work out the opposite, play it", kc);
      // a cheap converter alone takes longer than the whole budget
      const kv = kA * smooth(t, C.converter, C.converter + 0.6);
      const w2 = 75 * oc(seg(t, C.converter, C.converter + 1.5));
      bar(760, w2, "#9aa0a6", "A cheap audio converter alone: 50–100 µs", kv);
      line(f, X0 + 44 * scale, 470, X0 + 44 * scale, 820, NOISE, 3, kb, [8, 8]);
      text(f, "too slow", X0 + w2 * scale + 16, 788, { size: 30, color: NOISE, alpha: kv * smooth(t, C.converter + 1.2, C.converter + 1.6) });
    }

    // ---- sampling: 48,000 vs 768,000 readings a second ----
    const kS = win(t, C.absurdly - 0.2, C.notJust + 0.2, 0.5, 0.5);
    if (kS > 0) {
      const y = 560, x0 = 260, x1 = 1660, amp = 150;
      const dense = smooth(t, C.k768, C.k768 + 1.0);
      const g = (x) => amp * Math.sin(((x - x0) / (x1 - x0)) * Math.PI * 2 * 1.5 - t * 0.6);
      wave(f, x0, x1, y, g, NOISE, 4, kS * 0.5);
      // the window shown is about 0.4 ms of a 2.5 kHz-ish wave: 48 kHz gives ~19 points, 768 kHz gives 16x more
      const n = Math.round(lerp(20, 320, dense));
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        line(f, x, y, x, y - g(x), INK, lerp(2.5, 1.2, dense), kS * 0.45);
        dot(f, x, y - g(x), lerp(7, 3.5, dense), INK, kS);
      }
      text(f, dense < 0.5 ? "48,000 readings a second" : "768,000 readings a second", 260, 300, { size: 48, alpha: kS });
      text(f, "one every 1.3 millionths of a second", 260, 350, { size: 32, weight: 400, color: SUB, alpha: kS * smooth(t, C.fresh, C.fresh + 0.6) });
    }

    // ---- what the chip computes: predict, undo, flip ----
    const kP = win(t, C.notJust, C.heavy + 0.2, 0.5, 0.5);
    if (kP > 0) {
      const steps = [
        [C.predict, "1  Predict", "how the cup muffles and delays the noise", (x) => 0.6 * Math.sin(x / 34 - t * 3 - 0.8), NOISE],
        [C.undo, "2  Undo", "the colouring of its own speaker", (x) => 0.6 * Math.sin(x / 34 - t * 3 - 0.8) + 0.12 * Math.sin(x / 9), ANTI],
        [C.thenFlip, "3  Flip the sign", "the opposite, ready to play", (x) => -0.6 * Math.sin(x / 34 - t * 3 - 0.8), ANTI],
      ];
      // the outside noise it starts from
      text(f, "The noise outside", 260, 300, { size: 36, alpha: kP * smooth(t, C.notJust, C.notJust + 0.5) });
      wave(f, 260, 760, 400, (x) => 70 * Math.sin(x / 34 - t * 3), NOISE, 4, kP * smooth(t, C.notJust, C.notJust + 0.5));
      const km = kP * win(t, C.muffles, C.predict + 0.4, 0.4, 0.4);
      text(f, "muffled, a little late", 800, 410, { size: 30, weight: 400, color: SUB, alpha: km });
      steps.forEach(([cue, head, sub, fn, col], i) => {
        const k = kP * smooth(t, cue - 0.2, cue + 0.5);
        const x = 260 + i * 520, y = 720;
        text(f, head, x, y - 120, { size: 40, alpha: k });
        text(f, sub, x, y - 78, { size: 26, weight: 400, color: SUB, alpha: k });
        wave(f, x, x + 440, y + 40, (xx) => 70 * fn(xx), col, 4, k);
      });
    }

    // ---- the five-number filter ----
    const kF = Math.min(smooth(t, C.heavy + 0.1, C.heavy + 0.8), fadeOut);
    if (kF > 0) {
      const bx = 760, by = 380, bw = 400, bh = 260;
      f.save(); f.globalAlpha = kF; f.fillStyle = "#fbfaf6"; f.strokeStyle = INK; f.lineWidth = 3;
      f.fillRect(bx, by, bw, bh); f.strokeRect(bx, by, bw, bh); f.restore();
      const kn = kF * smooth(t, C.five, C.five + 0.8);
      const nums = [...B, ...A];
      nums.forEach((v, i) => text(f, v.toFixed(3), bx + 75 + (i % 3) * 125, by + 120 + Math.floor(i / 3) * 90, { size: 30, weight: 700, align: "center", alpha: kn, color: i < 3 ? INK : SUB }));
      text(f, "five numbers", bx + bw / 2, by - 24, { size: 32, align: "center", alpha: kn });
      // samples stream in from the left (orange), out come anti-noise samples (teal); one step per tick
      const run = smooth(t, C.lastFew - 0.3, C.lastFew + 0.6);
      const step = Math.floor((t - C.lastFew) * lerp(4, 30, smooth(t, C.again, C.again + 2)));
      const rnd = mulberry32(9);
      const xin = (i) => bx - 40 - i * 46, xout = (i) => bx + bw + 40 + i * 46;
      for (let i = 0; i < 12; i++) {
        const n = step - i;
        const v = Math.sin(n * 0.45) * 0.8 + (mulberry32(n + 999)() - 0.5) * 0.15;
        dot(f, xin(i), 530 - v * 90, 9, NOISE, kF * run * (1 - i / 13));
        dot(f, xout(i), 530 + v * 90, 9, ANTI, kF * run * smooth(t, C.addUp, C.addUp + 0.6) * (1 - i / 13));
      }
      const ko = kF * smooth(t, C.addUp, C.addUp + 0.5);
      text(f, "× each number, add them up, flip the sign", bx + bw / 2, by + bh + 60, { size: 32, align: "center", alpha: ko });
      const kh = kF * smooth(t, C.hundredsK, C.hundredsK + 0.6);
      text(f, "hundreds of thousands of times a second", bx + bw / 2, by + bh + 110, { size: 30, weight: 400, color: SUB, align: "center", alpha: kh });
    }
  },
};
