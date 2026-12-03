// Scene 2, the surface: the lock, cut in half in the studio. The plug slides out and turns, slides back,
// the five shafts light up, then one stack is named part by part, with real sizes.
import { seg, io, oc, lerp, win, smooth, placeCamera } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, text, label, studio, line } from "../lib/draw2d.js";
import { D, chamberX } from "../lib/lock.js";
import { sp, dim } from "../lib/kit.js";

const C = window.CUES;
const T0 = C.sections.the_surface_what.start, END = C.sections.layer_one_the.start;
const X2 = chamberX(2);
const CAM = [
  { t: T0, p: [-44, 40, 96], q: [8, 4, 0] },
  { t: C.plugIn - 0.3, p: [-48, 32, 98], q: [2, 4, 0] },
  { t: C.thirteen + 1.5, p: [-62, 18, 78], q: [-14, 2, 0] },
  { t: C.drilled + 0.6, p: [-22, 26, 86], q: [10, 6, 0] },
  { t: C.stack + 0.4, p: [4, 16, 52], q: [X2, 9.5, 0] },
  { t: C.slot + 1.5, p: [6, 12, 46], q: [X2, 7, 0] },
  { t: C.under3 + 0.2, p: [9, 9, 36], q: [X2, 5.5, 0] },
  { t: C.diffLengths, p: [12, 6, 74], q: [13, 1.5, 0] },
  { t: END, p: [12, 6, 70], q: [13, 1.5, 0] },
];
const REAL = (d) => ((0.165 + 0.015 * d) * 25.4).toFixed(2);

export default {
  id: "surface",
  to: END,
  render(t, S) {
    const { camera, lock, fctx: f, bctx: b } = S;
    S.world = "lock";
    placeCamera(camera, CAM, t);
    studio(f, 1 - smooth(t, T0, T0 + 0.5));

    // the plug slides out, spins once, slides back
    const out = io(seg(t, C.plugIn, C.plugIn + 1.4)) * (1 - io(seg(t, C.drilled - 0.6, C.drilled + 0.8)));
    lock.plug.position.x = -34 * out;
    lock.plug.rotation.x = -2 * Math.PI * io(seg(t, C.plugTurns0, C.plugTurns0 + 2.4));
    // with the plug out, the drivers are drawn waiting at the edge of the bore (as a locksmith's follower holds them)
    if (out > 0) for (const st of lock.stacks) st.setPins(D.REST, lerp(D.REST + st.len, D.SHEAR + 0.02, Math.min(1, out * 1.5)));

    // colour the pins as they are named, and keep it from here on
    const kd = smooth(t, C.driverPin, C.driverPin + 0.5), kk = smooth(t, C.keyPin, C.keyPin + 0.5);
    for (const st of lock.stacks) S.tint(st, kk, kd);

    // labels
    const hTop = sp(S, 1.5, D.TOWER_TOP - 2, 0);
    label(f, "housing", hTop.x, hTop.y, hTop.x - 40, hTop.y - 150, win(t, C.housing, C.plugIn + 0.2, 0.6, 0.4));
    const pl = sp(S, lock.plug.position.x + 4, -D.R_PLUG + 1, 0);
    label(f, "plug", pl.x, pl.y, pl.x - 60, pl.y + 170, win(t, C.plugIn + 1.0, C.drilled - 0.4, 0.6, 0.4));
    // 12.7 mm across the plug's front
    const kd2 = win(t, C.thirteen - 0.2, C.drilled - 0.5, 0.6, 0.4);
    if (kd2 > 0) {
      const xF = lock.plug.position.x - 3.5;
      const a = sp(S, xF, D.R_PLUG, 0), c = sp(S, xF, -D.R_PLUG, 0);
      dim(f, a.x, a.y, c.x, c.y, "12.7 mm", kd2, { side: 1, off: 90 });
    }
    // the five shafts
    const ks = win(t, C.fiveShafts - 0.2, C.stack + 0.6, 0.3, 0.5);
    if (ks > 0) {
      for (let i = 0; i < D.N; i++) {
        const k = smooth(t, C.fiveShafts - 0.2 + i * 0.18, C.fiveShafts + 0.3 + i * 0.18) * ks;
        const x = chamberX(i);
        const pts = [[x - D.PIN_R, D.KEYWAY_TOP], [x + D.PIN_R, D.KEYWAY_TOP], [x + D.PIN_R, D.CH_TOP], [x - D.PIN_R, D.CH_TOP]].map(([px, py]) => sp(S, px, py, 0.05));
        f.save(); f.globalAlpha = k; f.strokeStyle = NOISE; f.lineWidth = 4;
        f.beginPath(); pts.forEach((p, j) => (j ? f.lineTo(p.x, p.y) : f.moveTo(p.x, p.y))); f.closePath(); f.stroke(); f.restore();
      }
    }
    // one stack, part by part
    const st = lock.stacks[2];
    const sprM = sp(S, X2 + D.PIN_R, st.spring.position.y + (D.CH_TOP - st.spring.position.y) * 0.5, 0);
    const drvM = sp(S, X2 + D.PIN_R, st.driver.position.y + D.DRIVER / 2, 0);
    const keyM = sp(S, X2 + D.PIN_R, st.keyPin.position.y + st.len * 0.55, 0);
    const kw = sp(S, X2 + 3, D.KEYWAY_BOTTOM + 1.8, 0);
    const kl = (c) => win(t, c, C.under3 - 0.2, 0.5, 0.4);
    const lx = sp(S, D.LEN + 1, 0, 0).x + 60; // labels sit to the right of the lock, on the studio
    label(f, "spring", sprM.x, sprM.y, lx, sprM.y - 40, kl(C.springTop), { align: "left" });
    label(f, "driver pin", drvM.x, drvM.y, lx, drvM.y + 10, kl(C.driverPin), { align: "left", color: ANTI });
    label(f, "key pin", keyM.x, keyM.y, lx, keyM.y + 50, kl(C.keyPin), { align: "left", color: NOISE });
    label(f, "keyway, where the key goes", kw.x, kw.y, lx, Math.min(kw.y + 150, 990), kl(C.slot), { align: "left", color: INK });
    // under three millimetres
    const ku = win(t, C.under3, C.diffLengths, 0.6, 0.4);
    if (ku > 0) {
      const y = st.keyPin.position.y - 0.6;
      const a = sp(S, X2 - D.PIN_R, y, D.PIN_R), c = sp(S, X2 + D.PIN_R, y, D.PIN_R);
      dim(f, a.x, a.y, c.x, c.y, "2.92 mm", ku, { side: 1, off: 56, size: 40 });
    }
    // all different lengths
    const kL = win(t, C.diffLengths, END, 0.5, 0.4);
    if (kL > 0) {
      lock.stacks.forEach((s, i) => {
        const p = sp(S, s.x, -D.R_HOUSE, 0);
        const k = kL * smooth(t, C.diffLengths + i * 0.15, C.diffLengths + 0.4 + i * 0.15);
        line(f, p.x, p.y + 12, p.x, p.y + 40, NOISE, 3, k);
        text(f, `${REAL(S.BIT[i])}`, p.x, p.y + 84, { size: 36, align: "center", color: NOISE, alpha: k });
      });
      const p0 = sp(S, -2.5, -D.R_HOUSE, 0);
      text(f, "key pins (mm)", p0.x, p0.y + 84, { size: 32, align: "right", color: SUB, alpha: kL });
    }
  },
};
