// Scene 8, how burglars really get in: the US crime victim survey (BJS, 2003-2007). Unlocked door or window
// about 28% of burglaries, a picked lock about 1.7%: sixteen times as often. A lock's real job.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, RULE, line, text, studio } from "../lib/draw2d.js";
import { chapter } from "../lib/kit.js";

const C = window.CUES;
const T0 = C.sections.how_burglars_really.start, END = C.sections.ending.start;

export default {
  id: "burglars",
  drift: true,
  to: END,
  render(t, S) {
    const { fctx: f } = S;
    S.world = null;
    studio(f, 1);
    const fade = Math.min(smooth(t, T0, T0 + 0.5), 1 - smooth(t, END - 0.5, END));
    chapter(f, t, T0, "How burglars really get in", 1, END);
    const chart = fade * (1 - smooth(t, C.realJob - 0.4, C.realJob + 0.2));
    // the twist, before the survey comes in
    const kt = fade * (1 - smooth(t, C.survey - 0.6, C.survey - 0.1));
    text(f, "Here's the twist.", 960, 470, { size: 76, weight: 900, align: "center", alpha: kt * smooth(t, C.twist, C.twist + 0.4) });
    text(f, "Hardly any burglar does any of this.", 960, 560, { size: 44, weight: 400, color: SUB, align: "center", alpha: kt * smooth(t, C.hardly, C.hardly + 0.5) });
    const X0 = 380, PX = 34; // px per percentage point
    const rows = [
      { cue: C.unlocked - 0.3, label: "through an unlocked door or window", v: 28, col: INK },
      { cue: C.underTwo - 0.3, label: "a picked lock (or window)", v: 1.7, col: NOISE },
    ];
    text(f, "US crime victim survey, 3.7 million burglaries a year (2003 to 2007)", 960, 250, { size: 32, weight: 400, color: SUB, align: "center", alpha: chart * smooth(t, C.survey - 0.3, C.survey + 0.3) });
    [rows[1], rows[0]].forEach((r, j) => {
      const y = 430 + j * 190;
      const k = chart * smooth(t, r.cue, r.cue + 0.4);
      const g = oc(seg(t, r.cue + 0.1, r.cue + 1.2));
      text(f, r.label, X0, y - 24, { size: 36, alpha: k });
      f.save(); f.globalAlpha = k; f.fillStyle = r.col; f.fillRect(X0, y, Math.max(6, r.v * PX * g), 64); f.restore();
      const pct = r.v < 2 ? "under 2%" : `about ${Math.round(r.v * g)}%`;
      text(f, pct, X0 + Math.max(6, r.v * PX * g) + 24, y + 48, { size: 44, weight: 900, color: r.col, alpha: k });
    });
    // sixteen times
    const ks = chart * smooth(t, C.sixteen - 0.2, C.sixteen + 0.4);
    text(f, "16×", 1640, 560, { size: 96, weight: 900, color: INK, align: "center", alpha: ks });
    text(f, "as often", 1640, 610, { size: 32, weight: 400, color: SUB, align: "center", alpha: ks });
    text(f, "and plenty of the rest just force their way in", 960, 900, { size: 38, align: "center", alpha: chart * smooth(t, C.forceWay - 0.2, C.forceWay + 0.4) });
    // the lock's real job
    const kj = fade * smooth(t, C.realJob - 0.2, C.realJob + 0.4);
    text(f, "a lock's real job:", 960, 470, { size: 44, weight: 400, color: SUB, align: "center", alpha: kj });
    text(f, "make the easy way in", 960, 580, { size: 76, weight: 900, align: "center", alpha: kj * smooth(t, C.easyWay - 0.2, C.easyWay + 0.4) });
    text(f, "the hard way", 960, 680, { size: 76, weight: 900, color: NOISE, align: "center", alpha: kj * smooth(t, C.easyWay + 0.8, C.easyWay + 1.3) });
  },
};
