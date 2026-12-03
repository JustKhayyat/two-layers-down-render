// The studio: the two logo stings (S018, S019) and the "two layers down" cutaway of the antenna's physics (S044–S047).
import { move, orbit, clamp, io, oc, seg, TEAL } from "../kit/core.js";

const TAU = Math.PI * 2;
/** the chapter title beside the logo: kicker in orange, title in ink */
function title(S, kicker, name, a) {
  if (a <= 0.001) return;
  const { text } = S.UI;
  const e = oc(clamp(a));
  text(S.f, kicker, 250 - (1 - e) * 30, 500, { size: 34, weight: 700, color: "#e4570f", alpha: e, track: 5 });
  text(S.f, name, 250 - (1 - e) * 30, 590, { size: 92, weight: 800, color: "#15171a", alpha: e });
}

export default [
  { id: "S018", place: "studio",
    cam: orbit([0, 1.25, 0], 4.6, 0.55, -32, 2, { r1: 3.9, h1: 0.3, q: [-0.75, 1.3, 0], q1: [-0.95, 1.25, 0], fov: 38 }),
    do(S, W, k) { W.show("logo"); W.logoPeels(seg(k, 0.4, 0.85), 0, 0); },
    after(S, W, k) { title(S, "LAYER ONE", "The cell", seg(k, 0.6, 0.75) * (1 - seg(k, 0.97, 1))); } },
  { id: "S019", place: "studio",
    cam: orbit([0, 1.25, 0], 3.9, 0.3, 2, 30, { r1: 3.5, h1: 0.15, q: [-0.95, 1.25, 0], q1: [-1.0, 1.2, 0], fov: 38 }),
    do(S, W, k) { W.show("logo"); W.logoPeels(1, seg(k, 0.25, 0.65), seg(k, 0.55, 0.95)); },
    after(S, W, k) { title(S, "LAYER TWO", "The handoff", seg(k, 0.45, 0.6) * (1 - seg(k, 0.96, 1))); } },
  { id: "S044", place: "studio",
    cam: orbit([0, 1.3, 0], 2.6, 0.35, -50, 15, { r1: 2.1, h1: 0.15, fov: 42 }),
    do(S, W, k, t) { W.show("cross"); W.crossWaves(t - S.t0, S.in(0.2, 0.5, 0, 0.1)); W.cross.glow(0.25, 0.25); } },
  { id: "S045", place: "studio",
    cam: move({ p: [[5.4, 1.9, 0.9], [5.2, 1.75, 3.6]], q: [[0, 1.6, 2.1], [0, 1.6, 3.3]], fov: 52 }),
    do(S, W, k, t) {
      W.show("column");
      W.field.set(S.in(0.1, 0.8, 0, 0.1), -TAU * 1.1 * (t - S.t0));
      for (const e of W.elements) e.glow(0, 0.35);
    } },
  { id: "S046", place: "studio",
    cam: move({ p: [[4.6, 2.2, 3.4], [3.0, 4.5, 4.6], [1.4, 7.2, 4.4]], q: [[0, 1.6, 2.8], [0, 1.6, 3.0], [0, 1.6, 3.2]], fov: 50 }),
    do(S, W, k, t) {
      W.show("column");
      W.field.set(0.9 * (1 - seg(k, 0.1, 0.5)), -TAU * 1.1 * (t - S.t0));
      W.beam.set(0.95 * seg(k, 0.15, 0.45), 0.05 + 0.95 * io(seg(k, 0.15, 0.7)));
      for (const e of W.elements) e.glow(0, 0.35);
    } },
  { id: "S047", place: "studio",
    cam: move({ p: [[1.2, 7.4, 4.5], [4.5, 5.2, 4.8], [7.2, 1.75, 3.6]], q: [[0, 1.6, 3.2], [0, 1.6, 3.3], [0, 1.6, 3.4]], fov: 50 }),
    do(S, W) { W.show("column"); W.beam.set(0.95, 1); for (const e of W.elements) e.glow(0, 0.35); },
    after(S, W, k) { S.badge("65° wide · ≈ 6° thick", "", S.in(0.6)); } },
  // ---------- the end card, after the last line: the logo opens two layers down; the name on the left, and the lower
  // left kept clear for YouTube's end-screen buttons (a video and Subscribe, added in Studio) ----------
  { id: "END", at: "voEnd", off: 0.7, place: "studio",
    cam: orbit([0, 1.25, 0], 4.3, 0.45, -18, 4, { r1: 4.0, h1: 0.35, q: [-0.85, 1.28, 0], q1: [-0.95, 1.25, 0], fov: 38 }),
    do(S, W, k) { W.show("logo"); W.logoPeels(seg(k, 0.05, 0.3), seg(k, 0.2, 0.45), seg(k, 0.35, 0.6)); },
    after(S, W, k) {
      const e = oc(seg(k, 0.15, 0.4)), { text } = S.UI;
      if (e <= 0.001) return;
      text(S.f, "Two Layers Down", 150 - (1 - e) * 30, 250, { size: 84, weight: 800, color: "#15171a", alpha: e });
      text(S.f, "How things actually work, in 3D.", 150 - (1 - e) * 30, 320, { size: 36, weight: 600, color: "#e4570f", alpha: e });
    } },
];
