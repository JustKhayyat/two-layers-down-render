// Scene 6, two mics, two jobs: feedforward (outer mic, ahead of the noise, never checks),
// feedback (inner mic, checks, a hair behind), hybrid (both, the reductions stack), and tuning on the fly.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, line, text, dot, studio } from "../lib/draw2d.js";
import { section } from "../lib/section.js";
import { chapterTwo } from "./05-race.js";

const C = window.CUES;
const T0 = C.sections.two_mics_two.start, END = C.sections.why_only_low.start;
const CX = 560, CY = 560, S = 6.2;

/** An arrow along a polyline, drawn up to fraction k, with a head at the tip. */
function arrow(f, pts, color, k, width = 5, alpha = 1) {
  if (k <= 0 || alpha <= 0) return;
  const segs = [];
  let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(d); L += d; }
  let left = L * k;
  f.save(); f.globalAlpha = alpha; f.strokeStyle = color; f.fillStyle = color; f.lineWidth = width; f.lineCap = "round"; f.lineJoin = "round";
  f.beginPath(); f.moveTo(...pts[0]);
  let tip = pts[0], dir = [1, 0];
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = segs[i - 1], u = Math.min(1, left / d);
    const p = [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)];
    f.lineTo(...p); tip = p; dir = [(pts[i][0] - pts[i - 1][0]) / d, (pts[i][1] - pts[i - 1][1]) / d]; left -= d;
  }
  f.stroke();
  const h = 18, w = 10;
  f.beginPath(); f.moveTo(tip[0] + dir[0] * 4, tip[1] + dir[1] * 4);
  f.lineTo(tip[0] - dir[0] * h - dir[1] * w, tip[1] - dir[1] * h + dir[0] * w);
  f.lineTo(tip[0] - dir[0] * h + dir[1] * w, tip[1] - dir[1] * h - dir[0] * w); f.closePath(); f.fill();
  f.restore();
}

export default {
  id: "two-mics",
  drift: true,
  to: END,
  render(t, Sx) {
    const { hp, fctx: f } = Sx;
    hp.rig.visible = false;
    studio(f, 1);
    chapterTwo(f, t, T0 - 10);
    const k0 = Math.min(smooth(t, T0, T0 + 0.6), 1 - smooth(t, END - 0.5, END));
    const ff = smooth(t, C.ffw - 0.2, C.ffw + 1.4), fb = smooth(t, C.fb - 0.2, C.fb + 1.4);
    const hyb = smooth(t, C.both, C.both + 0.6);
    const ffOn = Math.max(ff * (1 - smooth(t, C.fb - 0.6, C.fb)), hyb);
    const fbOn = Math.max(fb * (1 - smooth(t, C.both - 0.6, C.both)), hyb);
    const P = section(f, CX, CY, S, { alpha: k0, hi: { outerMic: ffOn > 0.5, innerMic: fbOn > 0.5, chip: ffOn > 0.5 || fbOn > 0.5 } });
    const o = P.outerMic, c = P.chip, s = P.speaker, m = P.innerMic;
    // feedforward: outer mic -> chip -> speaker, ahead of the noise
    arrow(f, [[o.x - 140, o.y], [o.x - 30, o.y]], NOISE, k0 * ff, 5, k0 * Math.max(ffOn, 0.25));
    arrow(f, [[o.x + 10, o.y - 20], [c.x - 10, c.y + 40], [c.x + 10, c.y - 20], [s.x - 40, s.y - 90], [s.x - 8, s.y - 120]], NOISE, ff, 5, k0 * Math.max(ffOn, 0.25));
    // feedback: inner mic -> chip -> speaker -> back to the inner mic (a loop)
    const loop = [[m.x + 10, m.y + 20], [m.x - 30, m.y + 150], [c.x - 20, c.y + 200], [c.x + 6, c.y + 60], [s.x - 30, s.y + 40], [s.x + 30, s.y + 70], [m.x + 26, m.y + 8]];
    arrow(f, loop, ANTI, fb, 5, k0 * Math.max(fbOn, 0.25));
    // pulses travelling along each path while it's the one being talked about
    const flow = (pts, color, on, speed) => {
      if (on <= 0.05) return;
      const lens = []; let tot = 0;
      for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(d); tot += d; }
      for (let n = 0; n < 4; n++) {
        let d = ((t * speed + n * tot / 4) % tot);
        for (let i = 1; i < pts.length; i++) {
          if (d <= lens[i - 1]) { const u = d / lens[i - 1]; dot(f, lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u), 9, color, k0 * on); break; }
          d -= lens[i - 1];
        }
      }
    };
    flow([[o.x - 140, o.y], [o.x + 10, o.y - 20], [c.x - 10, c.y + 40], [c.x + 10, c.y - 20], [s.x - 40, s.y - 90], [s.x - 8, s.y - 120]], NOISE, ff * ffOn, 260);
    flow(loop, ANTI, fb * fbOn, 220);
    const X = 1060;
    // captions on the right
    const kf = k0 * ffOn;
    text(f, "Feedforward", X, 330, { size: 52, color: NOISE, alpha: k0 * ff * Math.max(ffOn, 0.35) });
    text(f, "hears the noise before it gets in", X, 380, { size: 32, weight: 400, alpha: k0 * smooth(t, C.beforeIn, C.beforeIn + 0.6) * Math.max(ffOn, 0.35) });
    text(f, "but never checks its own work", X, 424, { size: 32, weight: 400, color: SUB, alpha: k0 * smooth(t, C.never, C.never + 0.6) * Math.max(ffOn, 0.35) });
    text(f, "Feedback", X, 560, { size: 52, color: ANTI, alpha: k0 * fb * Math.max(fbOn, 0.35) });
    text(f, "hears what you hear, nudges it to zero", X, 610, { size: 32, weight: 400, alpha: k0 * smooth(t, C.hearsYou, C.hearsYou + 0.6) * Math.max(fbOn, 0.35) });
    text(f, "but always a hair behind", X, 654, { size: 32, weight: 400, color: SUB, alpha: k0 * smooth(t, C.behind, C.behind + 0.6) * Math.max(fbOn, 0.35) });
    // hybrid: the two reductions stack
    const kh = k0 * smooth(t, C.hybrid, C.hybrid + 0.6);
    text(f, "Hybrid: both", X, 790, { size: 52, alpha: kh });
    const ks = k0 * smooth(t, C.stack, C.stack + 1.2);
    const bw = 230 * ks;
    f.save(); f.globalAlpha = kh; f.fillStyle = NOISE; f.fillRect(X, 830, bw, 30); f.fillStyle = ANTI; f.fillRect(X + bw, 830, bw, 30); f.restore();
    text(f, "the quiet adds up", X, 900, { size: 30, weight: 400, color: SUB, alpha: ks });
    // tuning itself, 200 times a second: a dial that keeps adjusting
    const kt = k0 * smooth(t, C.tune, C.tune + 0.6);
    if (kt > 0) {
      const dx = 1640, dy = 840, r = 54;
      f.save(); f.globalAlpha = kt; f.strokeStyle = INK; f.lineWidth = 3; f.beginPath(); f.arc(dx, dy, r, 0, Math.PI * 2); f.stroke();
      const a = -Math.PI / 2 + 0.6 * Math.sin(t * 9) + 0.3 * Math.sin(t * 23);
      f.strokeStyle = ANTI; f.lineWidth = 5; f.beginPath(); f.moveTo(dx, dy); f.lineTo(dx + Math.cos(a) * (r - 8), dy + Math.sin(a) * (r - 8)); f.stroke(); f.restore();
      text(f, "200× a second", dx, dy + r + 46, { size: 30, align: "center", alpha: k0 * smooth(t, C.k200, C.k200 + 0.6) });
    }
  },
};
