// S125, the seven flashes: "Phone, roof, street, core, fibre, roof, pocket." One flash per word, each a slice of the
// film's own shot of that place (S.replay), so the orange light is where it was and the camera keeps its move.
// Each flash starts on its word (cues.extra.montage.json); the last one holds until S126.
import { lerp, clamp } from "../kit/core.js";

const FLASHES = [
  ["S125", "S005", 0.25, 0.6],     // phone: the ring leaves your phone in the café
  ["m_roof", "S008", 0.45, 0.8],   // roof: the ring reaches the panel
  ["m_street", "S011", 0.3, 0.7],  // street: the light in the duct under the road
  ["m_core", "S012", 0.45, 0.85],  // core: the data hall, the light dives into a rack
  ["m_fibre", "S113", 0.15, 0.6],  // fibre: the line racing across the map
  ["m_roof2", "S014", 0.0, 0.25],  // roof: Sam's nearest mast sends it on
  ["m_pocket", "S015", 0.15, 0.75], // pocket: Sam's phone lights through the jacket
];

export default [
  { id: "S125", place: "town",
    render(S, k, t) {
      const at = FLASHES.map(([cue], i) => (i === 0 ? S.t0 : S.C[cue] - 0.06));
      let i = at.length - 1;
      while (i > 0 && t < at[i]) i--;
      const t1 = i + 1 < at.length ? at[i + 1] : S.t1;
      const [, id, k0, k1] = FLASHES[i];
      S.replay(id, lerp(k0, k1, clamp((t - at[i]) / (t1 - at[i]))));
    } },
];
