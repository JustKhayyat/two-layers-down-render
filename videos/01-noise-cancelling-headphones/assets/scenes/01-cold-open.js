// Scene 1, cold open (film 0 to the surface section). The cabin, the roar as a wave, the headphones go on,
// the quiet behind the cup, the anti-noise, the bubble of quiet, then the brand sting with the two layers.
import { seg, io, oc, lerp, win, smooth, placeCamera, toScreen, mulberry32 } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio, logoMark } from "../lib/draw2d.js";

const C = window.CUES;
const END = C.sections.the_surface_what.start;

const CAM = [
  { t: 0, p: [-0.3, 0.62, 6.9], q: [-0.82, 0.42, 0] },
  { t: C.putOn - 0.4, p: [-0.5, 0.55, 6.2], q: [-0.82, 0.4, 0] },
  { t: C.putOn + 1.6, p: [-0.55, 0.22, 3.6], q: [-0.78, 0.14, 0] },
  { t: C.twoLayers, p: [-0.45, 0.2, 3.35], q: [-0.78, 0.12, 0] },
  { t: END, p: [-0.4, 0.2, 3.2], q: [-0.78, 0.12, 0] },
];
const ROT = [[0, -0.55], [C.putOn - 0.4, -0.32], [C.putOn + 1.6, 0]];
const rotAt = (t) => {
  if (t <= ROT[0][0]) return ROT[0][1];
  for (let i = 0; i < ROT.length - 1; i++) if (t < ROT[i + 1][0]) return lerp(ROT[i][1], ROT[i + 1][1], io(seg(t, ROT[i][0], ROT[i + 1][0])));
  return ROT[ROT.length - 1][1];
};

const L = 300, SPEED = 150; // wave: 300 px long, travelling right at 150 px/s
const rnd = mulberry32(3);
const ticks = Array.from({ length: 40 }, () => rnd());

export default {
  id: "cold-open",
  to: END,
  render(t, S) {
    const { camera, hp, cabin, bctx: b, fctx: f } = S;
    placeCamera(camera, CAM, t);
    hp.rig.rotation.y = rotAt(t);
    cabin.setOpacity(1);

    // where the cup sits on screen: its outer face (noise side) and its ear side
    const cup = hp.left.cup;
    const outer = toScreen(cup, camera, [0.36, 0, 0]);
    const ear = toScreen(cup, camera, [-0.2, 0, 0]);
    const yc = (outer.y + ear.y) / 2;
    const ph = (2 * Math.PI * SPEED * t) / L;
    const A = 70 * oc(seg(t, 0.6, 2.2));
    const on = io(seg(t, C.putOn + 0.25, C.putOn + 1.1)); // headphones on: quiet behind the cup
    const xo = Math.min(outer.x, ear.x), xe = Math.max(outer.x, ear.x);

    // outside: the roar, always full
    wave(b, -10, xo, yc, (x) => A * Math.sin((2 * Math.PI * x) / L - ph), NOISE, 5);
    // behind the cup: the roar fades to a thin leftover as the cups go on
    const leftover = lerp(1, 0.08, on);
    wave(b, xe, 1930, yc, (x) => A * leftover * Math.sin((2 * Math.PI * x) / L - ph), on > 0.5 ? INK : NOISE, lerp(5, 4, on));

    // "They're fighting it, by making more sound": the quiet behind the cup is really two sounds,
    // the noise that gets in (orange) and the anti-noise (teal), adding up to the flat line
    const anti = smooth(t, C.fighting + 0.2, C.moreSound + 0.6) * (1 - smooth(t, C.twoLayers - 0.6, C.twoLayers));
    const xz = xe + 460;
    wave(b, xe, xz, yc, (x) => 0.85 * A * Math.sin((2 * Math.PI * x) / L - ph), NOISE, 4, anti * 0.9);
    wave(b, xe, xz, yc, (x) => -0.85 * A * Math.sin((2 * Math.PI * x) / L - ph), ANTI, 5, anti);
    // "hundreds of thousands of tiny decisions": sample ticks racing along the anti-noise
    const tk = win(t, C.hundreds, C.bubble + 0.4, 0.4, 0.5);
    if (tk > 0) {
      for (let i = 0; i < ticks.length; i++) {
        const x = xe + ((ticks[i] * 300 + t * 600) % (xz - xe));
        const y = yc + 0.85 * A * Math.sin((2 * Math.PI * x) / L - ph);
        line(b, x, y - 16, x, y + 16, ANTI, 2.5, tk * 0.9);
      }
    }

    // "80 dB"
    const db = win(t, C.eighty - 0.1, C.strange, 0.5, 0.6);
    text(f, "80 dB", 150, 300, { size: 150, weight: 900, alpha: db });
    text(f, "a plane cabin at cruise", 156, 352, { size: 34, weight: 400, color: SUB, alpha: db });

    // the bubble of quiet, right at your ear
    const bub = win(t, C.bubble, C.twoLayers, 0.7, 0.5);
    if (bub > 0) {
      const cx = xe + 230, r = 210 * oc(seg(t, C.bubble, C.bubble + 0.8));
      f.save(); f.globalAlpha = bub * 0.12; f.fillStyle = ANTI; f.beginPath(); f.arc(cx, yc, r, 0, Math.PI * 2); f.fill(); f.restore();
      f.save(); f.globalAlpha = bub; f.strokeStyle = ANTI; f.lineWidth = 3; f.beginPath(); f.arc(cx, yc, r, 0, Math.PI * 2); f.stroke(); f.restore();
      text(f, "quiet", cx, yc - r - 22, { size: 34, align: "center", color: ANTI, alpha: bub });
    }

    // the brand sting: the studio covers the cabin, the mark peels, the two layers are listed
    const cover = smooth(t, C.twoLayers - 0.3, C.twoLayers + 0.5);
    studio(f, cover);
    if (cover > 0) {
      const peel = 0.35 * smooth(t, C.trickItself - 0.2, C.trickItself + 0.6) + 0.65 * smooth(t, C.partNobody - 0.2, C.partNobody + 0.9);
      const title = win(t, C.twoLayers + 0.1, C.trickItself + 0.1, 0.5, 0.4);
      const list = smooth(t, C.trickItself - 0.3, C.trickItself + 0.4); // the mark moves left first
      // the mark starts centred above the title, then moves left as the list comes in
      const mx = lerp(960, 520, list), my = lerp(430, 540, list), mr = lerp(120, 150, list);
      logoMark(f, mx, my, mr, peel, cover);
      text(f, "Two Layers Down", 960, 640, { size: 72, align: "center", alpha: title * cover });
      const X = 760;
      const k1 = smooth(t, C.trickItself + 0.35, C.trickItself + 0.85);
      text(f, "Layer one", X, 330, { size: 30, color: SUB, alpha: k1 });
      text(f, "The trick", X, 388, { size: 52, alpha: k1 });
      const k2 = smooth(t, C.partNobody, C.partNobody + 0.5);
      text(f, "Layer two", X, 490, { size: 30, color: SUB, alpha: k2 });
      text(f, "The part almost nobody explains", X, 548, { size: 52, alpha: k2 });
      const items = [[C.someSounds, "Why it only works on some sounds"], [C.pressureEars, "Why it can feel like pressure in your ears"], [C.raceAgainst, "A race against 44 millionths of a second"]];
      items.forEach(([c, s], i) => {
        const k = smooth(t, c, c + 0.5);
        dot(f, X + 8, 622 + i * 56, 6, NOISE, k);
        text(f, s, X + 32, 634 + i * 56, { size: 36, weight: 400, color: INK, alpha: k });
      });
    }
  },
};
