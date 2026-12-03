// Scene 9, ending: back at the front door, then through the deadbolt into the cutaway: the key slides in,
// every joint lands on the shear line, the plug turns. "Pick only locks you own." The end card.
import { seg, io, oc, lerp, win, smooth, placeCamera } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, line, text, dot, studio, logoMark } from "../lib/draw2d.js";
import { DOOR } from "../lib/door.js";
import { D } from "../lib/lock.js";
import { sp, sideCam, seat, push, unpush, caption } from "../lib/kit.js";
import { events } from "../events.js";

const C = window.CUES;
const E = events(C);
const T0 = C.sections.ending.start;
const [bx, by] = DOOR.bolt;
const CAM = [
  { t: T0 - 0.2, p: [bx - 900, 1250, 3300], q: [bx - 280, 1060, 0] },
  { t: C.checksAll - 0.6, p: [bx - 60, by + 18, 150], q: [bx, by, 18] },
];
const INTO = C.checksAll - 0.6; // through the keyway into the cutaway
const CARD = C.nextTime + 0.4;

export default {
  id: "ending",
  to: Infinity,
  render(t, S) {
    const { camera, lock, key, fctx: f } = S;
    studio(f, 1 - smooth(t, T0, T0 + 0.5));
    if (t < INTO) {
      S.world = "door";
      placeCamera(camera, CAM, t);
    } else if (t < CARD + 0.4) {
      S.world = "lock";
      sideCam(S, lerp(0.15, 0.3, seg(t, INTO, CARD)), 0);
      for (const st of lock.stacks) S.tint(st, 1, 1);
      key.group.visible = true;
      const xk = lerp(-34, 0, io(seg(t, E.endKeyIn[0], E.endKeyIn[1])));
      key.group.position.x = xk;
      seat(S, S.BIT, xk);
      lock.plug.rotation.x = -0.55 * io(seg(t, E.endTurn, E.endTurn + 1.2));
      const kl = smooth(t, C.hiddenLine - 0.2, C.hiddenLine + 1.0);
      const a = sp(S, -1.5, D.SHEAR, 0.1), b = sp(S, D.LEN + 1.5, D.SHEAR, 0.1);
      line(f, a.x, a.y, lerp(a.x, b.x, kl), lerp(a.y, b.y, kl), NOISE, 4, kl);
      lock.stacks.forEach((st, i) => {
        const p = sp(S, st.x, D.SHEAR, D.PIN_R + 0.2);
        dot(f, p.x, p.y, 9, INK, smooth(t, C.fiveHeights + 0.3 + i * 0.15, C.fiveHeights + 0.6 + i * 0.15) * smooth(t, E.endKeyIn[1] - 0.2, E.endKeyIn[1]));
      });
      caption(f, "nothing is ever made perfectly", 1000, { size: 40, align: "center", alpha: win(t, C.nothingPerfect, C.pickOnly - 0.1, 0.4, 0.3) });
      caption(f, "Pick only locks you own.", 1000, { size: 44, weight: 900, align: "center", alpha: win(t, C.pickOnly, CARD, 0.4, 0.4) });
      // the cut through the keyway into the studio
      studio(f, win(t, INTO - 0.35, INTO + 0.3, 0.3, 0.3));
    }
    // the end card
    const k = smooth(t, CARD, CARD + 0.6);
    if (k > 0) {
      studio(f, k);
      if (k > 0.999) S.world = null;
      push(f, t, CARD, 601, 0.05);
      logoMark(f, 960, 430, 130, lerp(0, 1, io(seg(t, CARD + 0.2, CARD + 1.6))), k);
      text(f, "Two Layers Down", 960, 650, { size: 72, weight: 900, align: "center", alpha: k });
      text(f, "How a lock actually works", 960, 720, { size: 36, weight: 400, color: SUB, align: "center", alpha: k * smooth(t, CARD + 0.6, CARD + 1.2) });
      unpush(f);
    }
  },
};
