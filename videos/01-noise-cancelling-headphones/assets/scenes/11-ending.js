// Scene 11, ending: back in the cabin. Outside, the roar is unchanged; behind the cup, noise and its
// opposite meet in a head-sized bubble of quiet. Then the closing line and the end card.
import { seg, io, oc, lerp, win, smooth, placeCamera, toScreen } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio, logoMark } from "../lib/draw2d.js";

const C = window.CUES;
const T0 = C.sections.ending.start, END = 683.62;
const CAM = [
  { t: T0, p: [0.6, 0.62, 7.0], q: [-0.4, 0.4, 0] },
  { t: C.insideCup - 0.2, p: [0.2, 0.5, 6.4], q: [-0.6, 0.35, 0] },
  { t: C.insideCup + 2.2, p: [-0.55, 0.22, 3.6], q: [-0.78, 0.14, 0] },
  { t: C.voEnd, p: [-0.45, 0.2, 3.3], q: [-0.78, 0.12, 0] },
];
const L = 300, SPEED = 150;

export default {
  id: "ending",
  to: Infinity,
  render(t, S) {
    const { camera, hp, cabin, bctx: b, fctx: f } = S;
    placeCamera(camera, CAM, t);
    hp.rig.rotation.y = lerp(-0.45, 0, smooth(t, C.insideCup - 0.2, C.insideCup + 2.2));
    cabin.setOpacity(1);
    // studio fades away to reveal the cabin
    studio(f, 1 - smooth(t, T0, T0 + 0.9));

    const cup = hp.left.cup;
    const outer = toScreen(cup, camera, [0.36, 0, 0]), ear = toScreen(cup, camera, [-0.2, 0, 0]);
    const yc = (outer.y + ear.y) / 2, xo = Math.min(outer.x, ear.x), xe = Math.max(outer.x, ear.x);
    const ph = (2 * Math.PI * SPEED * t) / L;
    const A = 70;
    const g = (x) => Math.sin((2 * Math.PI * x) / L - ph);
    // outside: just as loud as ever
    wave(b, -10, xo, yc, (x) => A * g(x), NOISE, 5);
    // behind the cup: noise + its opposite, a flat line, in a bubble the size of your head
    const kin = smooth(t, C.insideCup, C.insideCup + 1.2);
    const xz = xe + 520;
    wave(b, xe, xz, yc, (x) => 0.85 * A * g(x), NOISE, 4, kin * 0.85);
    wave(b, xe, xz, yc, (x) => -0.85 * A * g(x), ANTI, 5, kin);
    line(b, xe, yc, 1930, yc, INK, 5, 1);
    const kb = win(t, C.buildingBubble, C.notSilence + 0.4, 0.8, 0.6);
    if (kb > 0) {
      const cx = xe + 250, r = 250 * oc(seg(t, C.buildingBubble, C.buildingBubble + 1));
      f.save(); f.globalAlpha = kb * 0.12; f.fillStyle = ANTI; f.beginPath(); f.arc(cx, yc, r, 0, Math.PI * 2); f.fill(); f.restore();
      f.save(); f.globalAlpha = kb; f.strokeStyle = ANTI; f.lineWidth = 3; f.beginPath(); f.arc(cx, yc, r, 0, Math.PI * 2); f.stroke(); f.restore();
      text(f, "just for you", cx, yc - r - 24, { size: 36, align: "center", color: ANTI, alpha: kb * smooth(t, C.justYou, C.justYou + 0.5) });
    }
    // listening, predicting, answering
    const words = [[C.listening, "listening"], [C.listening + 0.9, "predicting"], [C.listening + 1.8, "answering"]];
    const kw = win(t, C.listening, C.buildingBubble + 0.2, 0.3, 0.5);
    words.forEach(([c, s], i) => text(f, s, 150, 330 + i * 64, { size: 48, color: i === 2 ? ANTI : INK, alpha: kw * smooth(t, c, c + 0.4) }));

    // the closing line, then the end card
    const card = smooth(t, C.notSilence - 0.2, C.notSilence + 0.8);
    studio(f, card);
    if (card > 0) {
      const y = 470;
      const ka = card * smooth(t, C.secondSound - 0.2, C.secondSound + 0.6);
      wave(f, 360, 1560, y, (x) => 60 * g(x), NOISE, 5, card * (1 - smooth(t, C.opposite + 0.4, C.opposite + 1.6)));
      wave(f, 360, 1560, y, (x) => -60 * g(x), ANTI, 5, ka * (1 - smooth(t, C.opposite + 0.4, C.opposite + 1.6)));
      line(f, 360, y, 1560, y, INK, 5, smooth(t, C.opposite + 0.4, C.opposite + 1.4));
      const kc = smooth(t, C.voEnd + 0.3, C.voEnd + 1.2);
      logoMark(f, 960, 640, 90, smooth(t, C.voEnd + 0.4, C.voEnd + 1.8), kc);
      text(f, "Two Layers Down", 960, 800, { size: 64, align: "center", alpha: kc });
      text(f, "How things actually work, in 3D.", 960, 850, { size: 32, weight: 400, color: SUB, align: "center", alpha: kc });
    }
  },
};
