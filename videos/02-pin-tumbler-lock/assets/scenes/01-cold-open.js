// Scene 1, cold open: a front door. The right key opens it; a wrong key won't turn; two bent strips of steel
// open it anyway. Then a dive into the keyway ("a few hundredths of a millimetre") and the brand sting.
import { seg, io, oc, lerp, win, smooth, placeCamera, mulberry32 } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, text, dot, studio, logoMark } from "../lib/draw2d.js";
import { push, unpush } from "../lib/kit.js";
import { DOOR } from "../lib/door.js";

const C = window.CUES;
const END = C.sections.the_surface_what.start;
const [bx, by] = DOOR.bolt;
const CLOSE = { p: [bx - 170, by + 45, 215], q: [bx, by, 30] };
const TOOLS = { p: [bx - 160, by - 70, 230], q: [bx, by - 12, 30] };
const CAM = [
  { t: 0, p: [bx - 950, 1320, 3900], q: [bx - 320, 1040, 0] },
  { t: C.everyDay + 0.6, p: [bx - 420, 1200, 1500], q: [bx - 120, 1110, 0] },
  { t: C.rightKey - 0.2, ...CLOSE },
  { t: C.turns1 + 0.8, ...CLOSE },
  { t: C.turns1 + 2.3, p: [bx + 260, 1260, 980], q: [bx - 420, 1150, -900] },
];
const CAM_WRONG = [{ t: C.wrongKey - 0.3, ...CLOSE }, { t: C.watchThis, p: [bx - 100, by + 30, 225], q: [bx, by, 30] }];
const CAM_PICK = [
  { t: C.watchThis - 0.3, ...TOOLS },
  { t: C.opens + 0.9, p: [bx - 140, by - 60, 205], q: [bx, by - 10, 30] },
  { t: C.opens + 3.0, p: [bx - 120, 1360, 2500], q: [bx - 520, 1170, -1500] },
  { t: C.weakness - 0.3, p: [bx - 200, 1340, 2150], q: [bx - 560, 1160, -1600] },
];
const CAM_DIVE = [
  { t: C.weakness - 0.3, p: [bx - 60, by + 18, 150], q: [bx, by, 18] },
  { t: C.errorsFew + 2.6, p: [bx - 16, by + 6, 62], q: [bx, by + 1, 10] },
];
const rnd = mulberry32(11);
const WIG = Array.from({ length: 12 }, () => rnd());

/** Picking jiggle: the hook moves between chambers and lifts, the plug creeps a hair under tension. */
function pickMotion(t) {
  const a = C.strips + 1.0, b = C.opens - 0.15;
  const k = seg(t, a, b);
  const n = Math.floor(k * 10);
  const local = k * 10 - n;
  const z = -6 - 16 * WIG[n % WIG.length];
  const lift = Math.sin(Math.PI * Math.min(1, local * 1.4)) * (1.2 + 1.6 * WIG[(n + 3) % WIG.length]);
  return { z, lift, creep: k };
}

export default {
  id: "cold-open",
  to: END,
  render(t, S) {
    const { camera, door, dkey, dwrong, dtension, dpick, fctx: f } = S;
    S.world = "door";
    const fadeA = (c) => win(t, c - 0.35, c + 0.3, 0.3, 0.3); // a quick fade through the studio colour

    if (t < C.wrongKey - 0.05) {
      // the right key: in, turn, the door swings open
      placeCamera(camera, CAM, t);
      dkey.group.visible = t > C.rightKey - 1.0;
      dkey.group.position.z = lerp(75, 1.05, io(seg(t, C.rightKey - 0.7, C.rightKey + 1.2)));
      door.bolt.plug.rotation.z = -(Math.PI / 2) * io(seg(t, C.turns1, C.turns1 + 0.7));
      door.swing.rotation.y = 0.95 * io(seg(t, C.turns1 + 0.7, C.turns1 + 2.3));
    } else if (t < C.watchThis - 0.05) {
      // a wrong key goes in and won't turn
      placeCamera(camera, CAM_WRONG, t);
      dwrong.group.visible = true;
      dwrong.group.position.z = lerp(45, 1.05, io(seg(t, C.wrongKey, C.wrongKey + 0.7)));
      const j = seg(t, C.wrongKey + 0.85, C.wrongKey + 1.75);
      door.bolt.plug.rotation.z = -0.06 * Math.abs(Math.sin(j * Math.PI * 2));
    } else if (t < C.weakness - 0.05) {
      // no key: a tension wrench and a hook pick
      placeCamera(camera, CAM_PICK, t);
      dtension.group.visible = t > C.noKey - 0.5;
      dtension.group.position.set(0, -4.55, lerp(45, 2.3, io(seg(t, C.noKey - 0.3, C.noKey + 0.7))));
      dpick.group.visible = t > C.strips - 0.5;
      const m = pickMotion(t);
      const inZ = lerp(55, -10, io(seg(t, C.strips - 0.3, C.strips + 0.9)));
      const pz = t < C.strips + 1.0 ? inZ : m.z;
      dpick.group.position.set(0, -2.3 + (t < C.strips + 1.0 ? 0 : m.lift), pz);
      const turn = io(seg(t, C.opens - 0.1, C.opens + 0.7));
      door.bolt.plug.rotation.z = -(0.03 * Math.min(1, m.creep * 1.5) + (Math.PI / 2 - 0.03) * turn);
      door.swing.rotation.y = 1.3 * io(seg(t, C.opens + 0.9, C.opens + 3.0));
    } else {
      // the dive into the keyway
      placeCamera(camera, CAM_DIVE, t);
      const k = smooth(t, C.errorsFew, C.errorsFew + 0.7) * (1 - smooth(t, C.twoLayers - 0.7, C.twoLayers - 0.3));
      f.save(); f.globalAlpha = 0.9 * k; f.fillStyle = "#f1f2f0"; f.beginPath(); f.roundRect(560, 846, 800, 128, 18); f.fill(); f.restore();
      text(f, "0.025 mm", 960, 896, { size: 34, align: "center", color: NOISE, alpha: k });
      text(f, "a few hundredths of a millimetre", 960, 948, { size: 44, align: "center", color: INK, alpha: k });
    }
    // fades between the takes
    studio(f, Math.max(fadeA(C.wrongKey), fadeA(C.watchThis), fadeA(C.weakness)));
    // opening fade from the studio
    studio(f, 1 - smooth(t, 0, 0.8));

    // the brand sting: the studio covers the door, the mark peels, the two layers are listed
    const cover = smooth(t, C.twoLayers - 0.35, C.twoLayers + 0.4);
    studio(f, cover);
    if (cover > 0) {
      S.world = cover > 0.999 ? null : "door";
      push(f, t, C.twoLayers, END);
      const out = 1 - smooth(t, END - 0.6, END);
      const peel = 0.35 * smooth(t, C.oneIdea - 0.2, C.oneIdea + 0.6) + 0.65 * smooth(t, C.partNobody - 0.2, C.partNobody + 0.9);
      const title = win(t, C.twoLayers + 0.1, C.oneIdea + 0.1, 0.5, 0.4);
      const list = smooth(t, C.oneIdea - 0.3, C.oneIdea + 0.4);
      const mx = lerp(960, 520, list), my = lerp(430, 540, list), mr = lerp(120, 150, list);
      logoMark(f, mx, my, mr, peel, cover * out);
      text(f, "Two Layers Down", 960, 640, { size: 72, align: "center", alpha: title * cover });
      const X = 760;
      const k1 = smooth(t, C.shearLine0, C.shearLine0 + 0.5) * out;
      text(f, "Layer one", X, 400, { size: 30, color: SUB, alpha: k1 });
      text(f, "The shear line", X, 458, { size: 52, alpha: k1 });
      const k2 = smooth(t, C.partNobody, C.partNobody + 0.5) * out;
      text(f, "Layer two", X, 590, { size: 30, color: SUB, alpha: k2 });
      text(f, "Why it can be picked", X, 648, { size: 52, alpha: k2 });
      const k3 = smooth(t, C.madeWell, C.madeWell + 0.6) * out;
      dot(f, X + 8, 712, 6, NOISE, k3);
      text(f, "Made well enough to trust", X + 32, 724, { size: 36, weight: 400, alpha: k3 });
      const k4 = smooth(t, C.stopPicker - 0.8, C.stopPicker - 0.2) * out;
      dot(f, X + 8, 768, 6, NOISE, k4);
      text(f, "never perfectly enough to stop a picker", X + 32, 780, { size: 36, weight: 400, alpha: k4 });
      unpush(f);
    }
  },
};
