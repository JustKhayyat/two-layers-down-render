# How video 3 is built (and the set kit for the invisible-tech series)

The film is one HyperFrames page (`../index.html`) that draws every frame with Three.js. `main.js` is the director:
it loads the place modules, builds each world once, and on every frame hands the time `t` to the shot that owns it.

```
assets/
  main.js          the director (don't edit unless you own it)
  cues.js          generated: window.CUES (shot start times etc.), from the narration's word timings
  kit/             the set kit, shared by the whole series: core, load, ui, radio, people, props, city, sky, town
  places/          the place modules (index.js lists them); each builds one or more worlds
  shots/           the shot files (index.js lists them); each exports an array of shots
  ph/  nasa/       CC0 Poly Haven models/textures/HDRI, NASA Blue Marble and Black Marble (public domain)
```

## A place module (`places/<name>.js`)
```js
export const assets = { models: ["poly_haven_id"], tex: ["id"], img: { key: "assets/..." }, hdr: { key: "assets/..." } };
export const worlds = { myworld: (renderer) => buildMyWorld(renderer) };
```
A module may hold several worlds (name them freely, e.g. `stlouis`, `manhattan`) and add more at any time; a shot
names its world in `place`. A **world** is an object: `{ scene, reset(t, S), near?, far?, beforeRender?(S), ...handles }`.
- `reset(t, S)` runs **every frame before the shot**. It must put everything back to its default state for time `t`
  (moving traffic, walkers, clocks, see-through amounts 0, glows hidden...). Shots then change what they need.
  Never keep state between frames: frames render out of order, in 40 parallel chunks.
- `near` and `far` are the camera's clip planes: never use those names for handles.
- Handles are whatever the shots need: named objects, points, `open(k)`, `see(k)` functions, paths.
- Build everything once in the builder. No allocation per frame beyond trivial.

## A shot (`shots/<owner>.js`)
```js
import { move, orbit } from "../kit/core.js";
export default [
  { id: "S070", place: "oldcity",
    cam: move({ p: [[x,y,z], [x,y,z]], q: [[x,y,z], [x,y,z]], fov: [40, 36] }),   // or orbit(...), or (k,t,S,W) => ({p,q,fov})
    do(S, W, k, t) { /* change the world for this moment */ },
    after(S, W, k, t) { S.place("St. Louis, 1946", S.in(0.4)); S.badge("≈ 36 kg", "the car's radio", S.in(1.0)); } },
];
```
- A shot starts on its cue `CUES[id]` (the first word of its narration in `shots.md`) and ends where the next shot
  starts. `k` runs 0..1 across it; `S.t0`, `S.t1`, `S.dur` are its times; `t` is the film clock.
- `cam(k, t, S, W)` returns `{ p, q, fov, roll?, near?, far? }`. `move()` (straight or through 3+ points) and
  `orbit()` in `kit/core.js` ease with `glide`, which **never stops**: the camera is always moving.
- `do()` runs before the 3D render, `after()` after it (2D labels go in `after`).
- `S.in(a, fi, b, fo)`: a 0..1 envelope inside the shot (in `a` s after the start, over `fi` s; out `b` s before the end).
- `S.tag(text, target, dx, dy, k, {color})`: a label pill with a leader line to a world point (or `[point, object]`).
- `S.badge(big, small, a)`: the number badge, top right. `S.place(name, a, sub)`: the place name, bottom left.
- `S.at(p)`: screen position of a world point. `S.UI`: the 2D kit (`kit/ui.js`: bars, meters, timer, arrow, cross, sting).
- `S.view(world, cam, [x, y, w, h], fn)`: render a world into part of the frame (split screens, montages); a shot
  that uses it has `render(S, k, t)` instead of `cam`.
- For an action timed to a word inside a shot, add a named phrase to **your own** `cues.extra.<owner>.json`
  (`{ "s072_trunk": "filled the trunk" }`, `"phrase#2"` for its 2nd time), then run
  `node tools/shot-cues.mjs videos/03-cell-signal && node tools/cues.mjs videos/03-cell-signal 1.5` from the YouTube
  folder and read `S.C.s072_trunk` (also `S.C.s072_trunk_end`). The timings are **estimates** until Nate voices the
  script; every cue moves with the real voice, so never hard-code seconds.

## The look (Fadi's rules, decided 2026-12-04)
- **Real, lit places.** Most of the film happens in places with ground, sky or walls, light and shadow. No empty
  dark backgrounds (a night scene in a real place is fine). No decorative particles.
- **The camera always moves** (dolly, orbit, push, crane, track). Nothing holds still for more than about 2 s.
- **Explain in place:** open the object inside its own set, float its parts up, see-through "x-ray" walls, cut away
  the ground or the sea.
- **Colours:** our call is orange `#e4570f` (`ORANGE`), everything else on the network teal `#0e8a84` (`TEAL`),
  labels and badges ink `#15171a` with white text.
- **Glow only for things that carry energy** (radio rings and beams, light in fibre, current): use `kit/radio.js`
  (`shell`, `ring`, `link`, `fan`, `streak`, `slice`, `honeycomb`, `tiles`). Everything else is solid and lit.
- Labels and badges say exactly what `shots.md` says. Facts come from `research.md` and `script.md`.
- Logic: nothing passes through anything, leaders point at the right part, doors open onto rooms, numbers match the
  narration, text never overlaps. People are simple and faceless (`kit/people.js`), no real logos or brands. The two
  characters always look the same: `person({ ...YOU })` and `person({ ...SAM })` (Sam's olive jacket) from `kit/people.js`.
- The 1973 phone has no maker's logo; patent drawings and memos are our own drawings with the real titles/dates only.

## Speed (every frame is rendered on a CPU: SwiftShader, on GitHub runners)
- Aim for ≤ 3 s a frame on Fadi's laptop (`tools/look.mjs` prints the time per view; the first view is slower).
- One shadow-casting light per world (`makeSun`, map ≤ 2048, `sun.focus(centre, radius)` per shot). At most ~4
  point/spot lights. No post-processing passes. `MeshStandardMaterial` (not Physical).
- Merge static geometry (`mergeGeometries`), use `InstancedMesh` for repeats (crowds of seats, fields of crops).
- Textures 1k (2k only for hero surfaces seen up close). Keep each world's build under a few seconds.

## Determinism
No `Math.random()` (use `mulberry32(seed)`), no `Date`, no timers, no network. Everything visible is a function of
`t`. `reset(t)` puts the world back every frame.

## Assets
- Already here: see `places/town.js` and `ph/` (models, textures, the day HDRI and its sky picture), `nasa/`.
- More CC0 from Poly Haven only: `python -I tools/ph_get.py videos/03-cell-signal/assets/ph <models,csv> <tex@1k,csv> <hdri@2k,csv>`
  (from the YouTube folder). Keep a model under ~10 MB; check its size on polyhaven.com first. Nothing paid, nothing
  that needs an account, no other sites.
- Procedural (built in code) is fine and often better: the kit's props are all procedural.

## Checking your work (one render at a time on this laptop: the tools wait for each other)
- Any world from any camera: `node tools/look.mjs videos/03-cell-signal <views.json> <out folder> --sheet name.jpg`
  with `[{ "name", "world", "p", "q", "fov", "t", "js" }]` (`js` runs after reset with `S, W, t, THREE`).
- Shots: `node tools/frames.mjs videos/03-cell-signal <out folder> S070@0.1 S070@0.9 ... --worlds oldcity,bell --sheet name.jpg`.
- Put check output under `videos/03-cell-signal/.hyperframes/dev/<owner>/`.
- **Look at every image you render** and fix what's wrong before calling a shot done.
