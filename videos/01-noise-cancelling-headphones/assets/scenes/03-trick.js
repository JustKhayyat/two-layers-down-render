// Scene 3, layer one, the trick: flip a wave and the two cancel; how the cup does it; then the phase dial:
// how much "a little out of step" costs, with real sums (sum amplitude = 2·sin(φ/2) of one wave).
import { seg, io, oc, lerp, win, smooth, placeCamera, toScreen } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio, label, logoMark } from "../lib/draw2d.js";

const C = window.CUES;
const T0 = C.sections.layer_one_the.start, END = C.sections.the_idea_is.start;
const L = 320, SPEED = 140, A = 90;
const CUPCAM = [{ t: C.thatsIt, p: [0.3, 0.25, 3.85], q: [-1.6, -0.05, 0] }, { t: C.simple, p: [0.15, 0.25, 3.65], q: [-1.6, -0.05, 0] }];

// the offset between noise and anti-noise, in degrees, as the narration walks through it
function phi(t) {
  return 18 * smooth(t, C.slide, C.deg18 + 0.5)
    + 42 * smooth(t, C.deg60 - 0.2, C.deg60 + 1.0)
    + 50 * smooth(t, C.backfires, C.louder + 0.6)
    + 70 * smooth(t, C.doubles - 0.4, C.doubles + 0.8)
    - 180 * smooth(t, C.anyone, C.anyone + 1.2);
}
function readout(deg) {
  if (deg < 1) return "in step: silence";
  const r = 2 * Math.sin((deg * Math.PI) / 360); // what's left, as a fraction of one wave
  const db = -20 * Math.log10(r);
  if (deg > 177) return `${Math.round(deg)}° off: twice the pressure`;
  if (Math.abs(db) < 0.6) return `${Math.round(deg)}° off: no change`;
  return db > 0 ? `${Math.round(deg)}° off: ${Math.round(db)} dB quieter` : `${Math.round(deg)}° off: ${Math.round(-db)} dB louder`;
}

export default {
  id: "trick",
  to: END,
  render(t, S) {
    const { camera, hp, bctx: b, fctx: f, explode } = S;
    const ph = (2 * Math.PI * SPEED * t) / L;
    const s = (x, off = 0) => Math.sin((2 * Math.PI * x) / L - ph - off);

    // chapter mark, top left, for the whole layer
    const cm = smooth(t, T0, T0 + 0.6);
    logoMark(f, 96, 92, 30, 0.35, cm);
    text(f, "Layer one: the trick", 142, 104, { size: 30, color: SUB, alpha: cm });

    // ---- part 1: flip a wave, add them, flat line ----
    const p1 = 1 - smooth(t, C.thatsIt - 0.3, C.thatsIt + 0.4);
    hp.rig.visible = false;
    if (p1 > 0) {
      const y1 = 400, y2 = lerp(660, y1, smooth(t, C.together, C.together + 1.4));
      const kN = smooth(t, C.takeWave - 0.2, C.takeWave + 0.6);
      const reveal = 160 + 1600 * oc(seg(t, C.flipped - 0.2, C.flipped + 1.4));
      const fade = 1 - 0.85 * smooth(t, C.cancelT, C.flatLine + 0.4);
      wave(f, 160, 1760, y1, (x) => A * s(x), NOISE, 5, kN * fade * p1);
      wave(f, 160, reveal, y2, (x) => -A * s(x), ANTI, 5, fade * p1 * smooth(t, C.flipped - 0.2, C.flipped + 0.3));
      const ks = smooth(t, C.cancelT - 0.2, C.cancelT + 0.6) * p1;
      line(f, 160, y1, 1760, y1, INK, 5, ks);
      text(f, "quiet", 1770, y1 + 12, { size: 34, alpha: smooth(t, C.flatLine, C.flatLine + 0.5) * p1 });
      // push / pull at one moment in time: a peak of the noise over a trough of the copy
      const kp = win(t, C.pushes, C.together + 0.4, 0.4, 0.4) * p1;
      if (kp > 0) {
        const xp = 160 + (((ph / (2 * Math.PI)) * L + L / 4) % L) + L * 2;
        dot(f, xp, y1 - A, 8, NOISE, kp);
        text(f, "push", xp, y1 - A - 26, { size: 30, align: "center", color: NOISE, alpha: kp });
        dot(f, xp, y2 + A, 8, ANTI, kp);
        text(f, "pull", xp, y2 + A + 50, { size: 30, align: "center", color: ANTI, alpha: kp });
      }
    }

    // ---- part 2: how the cup does it (exploded view, a lane through the parts) ----
    const p2 = win(t, C.thatsIt, C.simple + 0.3, 0.6, 0.6);
    if (p2 > 0) {
      hp.rig.visible = true;
      hp.rest.visible = false;
      explode(hp.left.parts, 1);
      placeCamera(camera, CUPCAM, t);
      hp.rig.position.y = 2.6 * (1 - p2);
      const P = hp.left.parts;
      const om = toScreen(P.outerMic.g, camera), ch = toScreen(P.pcb.g, camera), sp = toScreen(P.driver.g, camera), im = toScreen(P.innerMic.g, camera);
      const yc = ch.y;
      const a = 60;
      const g = (x) => Math.sin((2 * Math.PI * x) / L - ph);
      // noise arrives at the outer mic and carries on into the cup
      wave(b, -10, Math.max(om.x, im.x), yc, (x) => a * g(x), NOISE, 5, p2);
      // the chip flips it; the speaker plays the copy toward the ear, where the two meet and cancel
      const kf = smooth(t, C.chipFlips, C.chipFlips + 0.6) * p2;
      const kp = smooth(t, C.speakerPlays, C.speakerPlays + 1.0) * p2;
      const xa = Math.min(sp.x, ch.x), xb = Math.max(sp.x, im.x) + 260;
      wave(b, xa, lerp(xa, xb, kp), yc, (x) => -a * g(x), ANTI, 5, kf);
      line(b, Math.max(sp.x, im.x) + 40, yc, 1930, yc, INK, 5, kp);
      label(f, "hears it", om.x, om.y, om.x, om.y - 200, smooth(t, C.outerHears, C.outerHears + 0.6) * p2);
      label(f, "flips it", ch.x, ch.y, ch.x, ch.y + 250, kf);
      label(f, "plays the copy", sp.x, sp.y, sp.x + 40, sp.y - 260, kp);
    }

    // ---- part 3: the phase dial ----
    const p3 = smooth(t, C.simple, C.simple + 0.8);
    if (p3 > 0) {
      const deg = phi(t);
      const off = (deg * Math.PI) / 180;
      const y1 = 330, y2 = 700, x0 = 520, x1 = 1780, AP = 70;
      const fall = 1 - smooth(t, END - 0.6, END);
      const k = p3 * fall;
      wave(f, x0, x1, y1, (x) => AP * s(x), NOISE, 5, k);
      wave(f, x0, x1, y1, (x) => -AP * s(x, off), ANTI, 5, k);
      wave(f, x0, x1, y2, (x) => AP * (s(x) - s(x, off)), INK, 5, k);
      line(f, x0, y2, x1, y2, SUB, 1.5, k * 0.4, [6, 8]);
      text(f, "noise and the copy", x0, y1 - 110, { size: 30, weight: 400, color: SUB, alpha: k });
      text(f, "what you hear", x0, y2 - 175, { size: 30, weight: 400, color: SUB, alpha: k });
      // the dial
      const cx = 260, cy = 570, R = 130;
      f.save(); f.globalAlpha = k; f.strokeStyle = INK; f.lineWidth = 3;
      f.beginPath(); f.arc(cx, cy, R, 0, Math.PI * 2); f.stroke();
      for (let d = 0; d < 360; d += 30) {
        const a2 = (d * Math.PI) / 180 - Math.PI / 2;
        f.beginPath(); f.moveTo(cx + Math.cos(a2) * (R - 14), cy + Math.sin(a2) * (R - 14)); f.lineTo(cx + Math.cos(a2) * R, cy + Math.sin(a2) * R); f.stroke();
      }
      f.fillStyle = NOISE; f.globalAlpha = k * 0.18;
      f.beginPath(); f.moveTo(cx, cy); f.arc(cx, cy, R - 4, -Math.PI / 2, -Math.PI / 2 + off); f.closePath(); f.fill();
      f.globalAlpha = k; f.strokeStyle = NOISE; f.lineWidth = 5;
      f.beginPath(); f.moveTo(cx, cy); f.lineTo(cx + Math.cos(off - Math.PI / 2) * (R - 10), cy + Math.sin(off - Math.PI / 2) * (R - 10)); f.stroke();
      f.restore();
      dot(f, cx, cy, 7, INK, k);
      text(f, `${Math.round(deg)}°`, cx, cy + R + 64, { size: 56, align: "center", alpha: k });
      text(f, "out of step", cx, cy + R + 104, { size: 28, weight: 400, color: SUB, align: "center", alpha: k });
      text(f, readout(deg), x0, y2 + 255, { size: 44, alpha: k * smooth(t, C.slide + 0.4, C.slide + 1) });
      // "It's about timing": the dial rings
      const ring = win(t, C.timing, END, 0.3, 0.5);
      if (ring > 0) { f.save(); f.globalAlpha = ring * k; f.strokeStyle = NOISE; f.lineWidth = 6; f.beginPath(); f.arc(cx, cy, R + 16, 0, Math.PI * 2); f.stroke(); f.restore(); }
    }
  },
};
