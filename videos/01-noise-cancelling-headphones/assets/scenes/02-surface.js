// Scene 2, the surface: open the cup and name its parts, then what sound is and where a cabin's energy sits.
import { seg, io, oc, lerp, win, smooth, placeCamera, toScreen, mulberry32 } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio, label, logX } from "../lib/draw2d.js";

const C = window.CUES;
const T0 = C.sections.the_surface_what.start, END = C.sections.layer_one_the.start;
const EX = C.shell - 0.3; // the cup comes apart

const CAM = [
  { t: T0, p: [0.25, 0.55, 6.3], q: [-0.35, 0.28, 0] },
  { t: EX, p: [0.15, 0.45, 5.6], q: [-0.6, 0.2, 0] },
  { t: EX + 1.9, p: [0.3, 0.25, 3.85], q: [-1.6, -0.05, 0] },
  { t: C.noiseIntro, p: [0.25, 0.27, 3.7], q: [-1.6, -0.05, 0] },
];

// air molecules: seeded, fixed rest positions in a band
const rnd = mulberry32(21);
const AIR = [];
for (let x = -40; x < 1980; x += 13) for (let r = 0; r < 10; r++) AIR.push({ x: x + (rnd() - 0.5) * 6, y: 410 + r * 19 + (rnd() - 0.5) * 6 });
const LAIR = 360, VAIR = 120;

// a cabin's noise by third-octave band (relative dB): strongest around 150-400 Hz, falling off above
const BANDS = [25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000];
const LEVEL = [58, 61, 63, 66, 69, 71, 73, 75, 77, 78, 78, 77, 76, 73, 70, 67, 64, 62, 60, 58, 56, 54, 52, 50, 48, 46];

export default {
  id: "surface",
  to: END,
  render(t, S) {
    const { camera, hp, bctx: b, fctx: f, explode } = S;
    placeCamera(camera, CAM, t);
    const ex = smooth(t, EX, EX + 1.8);
    explode(hp.left.parts, ex);
    hp.rig.rotation.y = lerp(-0.35, 0, smooth(t, EX, EX + 1.9));
    hp.rest.position.set(3.4 * io(seg(t, EX - 0.2, EX + 1.2)), 0.9 * io(seg(t, EX - 0.2, EX + 1.2)), 0);
    hp.rest.visible = t < EX + 1.2;
    // the parts leave upward when the story turns to sound itself
    const away = smooth(t, C.noiseIntro - 0.1, C.noiseIntro + 1.0);
    hp.rig.position.y = 2.6 * away;
    hp.rig.visible = away < 0.999;

    // studio cover from the sting fades out as the scene opens
    studio(f, 0.97 * (1 - smooth(t, T0, T0 + 0.7)));

    // labels, each as it's named
    const P = hp.left.parts;
    const lab = (name, part, cue, dy, dx = 0) => {
      const k = smooth(t, cue - 0.05, cue + 0.6) * (1 - away);
      if (k <= 0) return;
      const p = toScreen(part.g, camera);
      label(f, name, p.x, p.y, p.x + dx, p.y + dy, k);
    };
    lab("Outer mic", P.outerMic, C.mic1, -190);
    lab("Chip", P.pcb, C.chip1, 230);
    lab("Speaker", P.driver, C.speaker1, -250, -20);
    lab("Inner mic", P.innerMic, C.mic2, 210);
    lab("Cushion", P.cushion, C.cushion1, -270, 150);

    // sound is air pressure: molecules bunching and spreading, with the pressure curve under them
    const air = win(t, C.airPressure - 0.2, C.measure + 0.4, 0.7, 0.6);
    if (air > 0) {
      const ph = (2 * Math.PI * VAIR * t) / LAIR;
      f.save(); f.globalAlpha = air * 0.75; f.fillStyle = INK;
      for (const m of AIR) {
        const x = m.x + 30 * Math.sin((2 * Math.PI * m.x) / LAIR - ph);
        f.beginPath(); f.arc(x, m.y, 3, 0, Math.PI * 2); f.fill();
      }
      f.restore();
      // density = 1 - d(dx)/dx, so pressure follows -cos
      wave(f, 120, 1800, 770, (x) => -70 * Math.cos((2 * Math.PI * x) / LAIR - ph), NOISE, 5, air);
      line(f, 120, 770, 1800, 770, SUB, 1.5, air * 0.5, [6, 8]);
      text(f, "air pressure", 120, 700, { size: 32, weight: 400, color: SUB, alpha: air });
      // name one squeeze and one stretch, riding along with the wave
      const kq = air * smooth(t, C.airPressure + 1.5, C.airPressure + 2.1);
      const fr = ((((ph / (2 * Math.PI)) * LAIR) % LAIR) + LAIR) % LAIR / LAIR;
      const xq = 900 + fr * LAIR - LAIR / 2; // a pressure peak near the middle; the labels fade before they wrap round
      const kq2 = kq * Math.sin(Math.PI * fr);
      dot(f, xq, 700, 7, NOISE, kq2); text(f, "squeezed", xq, 678, { size: 30, align: "center", color: NOISE, alpha: kq2 });
      dot(f, xq + LAIR / 2, 840, 7, SUB, kq2); text(f, "spread out", xq + LAIR / 2, 892, { size: 30, align: "center", color: SUB, alpha: kq2 });
    }

    // a cabin's noise by pitch: most of it low, with a line at 600 Hz
    const sp = smooth(t, C.measure - 0.1, C.measure + 1.4);
    if (sp > 0) {
      const X0 = 300, X1 = 1620, BASE = 850;
      line(f, X0 - 20, BASE, X1 + 20, BASE, INK, 2, sp);
      BANDS.forEach((fr, i) => {
        const x = logX(fr, 20, 10000, X0, X1);
        const k = oc(seg(t, C.measure + i * 0.04, C.measure + 0.6 + i * 0.04));
        const h = (LEVEL[i] - 40) * 12 * k * (1 + 0.025 * Math.sin(t * 3.1 + i * 1.7)); // a live meter, gently moving
        f.save(); f.globalAlpha = sp; f.fillStyle = fr <= 600 ? NOISE : "#b6bbc1";
        f.fillRect(x - 16, BASE - h, 32, h); f.restore();
      });
      for (const [fr, s] of [[50, "50 Hz"], [200, "200 Hz"], [1000, "1,000 Hz"], [5000, "5,000 Hz"]]) {
        text(f, s, logX(fr, 20, 10000, X0, X1), BASE + 44, { size: 28, weight: 400, color: SUB, align: "center", alpha: sp });
      }
      text(f, "Cabin noise, by pitch", X0 - 20, 230, { size: 34, weight: 400, color: SUB, alpha: sp });
      text(f, "deep", X0 - 20, BASE + 90, { size: 28, weight: 400, color: SUB, alpha: sp });
      text(f, "high", X1 + 20, BASE + 90, { size: 28, weight: 400, color: SUB, align: "right", alpha: sp });
      const k6 = smooth(t, C.six00, C.six00 + 0.7);
      const x6 = logX(600, 20, 10000, X0, X1);
      line(f, x6 + 20, BASE - 560 * k6, x6 + 20, BASE, INK, 3, k6, [10, 10]);
      const pulse = 1 + 0.08 * Math.sin(Math.PI * seg(t, C.keepNumber, C.keepNumber + 0.8));
      text(f, "600 Hz", x6 + 44, BASE - 500, { size: 64 * pulse, alpha: smooth(t, C.hz600 - 0.2, C.hz600 + 0.4) });
    }
  },
};
