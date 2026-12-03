// A pine hillside on Colorado's Front Range (S087): dry grass, ponderosa-like pines, rocks, the mountains behind, and a
// monopine (a cell tower dressed as a pine, the kit's generic one, not a copy of the 1992 original) in a small fenced
// compound in a clearing. The monopine stands at (0, y, 0); the slope rises toward -x; the mountains are to the
// south-west (-z, -x), where the camera ends looking out (S088 pulls back from here to space).
import { THREE, mulberry32, deg, clamp, M, bake, bakeRod, merged, vcMat, pineGeo, instanced, noise2, fbm, skyDome } from "./common.js";
import { daySky } from "../../kit/sky.js";
import { A, surf, model } from "../../kit/load.js";
import { monopine } from "../../kit/props.js";

export const PINE_H = 22;

export function buildPines(renderer) {
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 215, fogNear: 1800, fogFar: 26000, hemi: 0.5, fogColor: 0xcad8e6 });
  const W = { scene, sky, sun: sky.sun, near: 0.1, far: 90000 };
  W.dome = skyDome(scene, sky);
  const R = mulberry32(71);
  const n = noise2(17);
  const world = new THREE.Group(); scene.add(world);
  // the hillside: rises toward -x near the compound; the Rampart Range to the west and a big peak to the south-west
  const local = (x, z) => -90 * Math.tanh(x / 700) + 16 * (fbm(n, x / 260 + 4, z / 260 + 9, 3) - 0.5) + 50 * (fbm(n, x / 1900 + 1, z / 1900 + 5, 2) - 0.5);
  const mount = (x, z) => {
    const ramp = 700 * clamp((-x - 5000) / 7000) * (0.55 + 0.45 * fbm(n, x / 3000 + 2, z / 3000 + 8, 3));
    const d2 = (x + 21000) ** 2 + (z + 21000) ** 2;
    return ramp + 2300 * Math.exp(-d2 / (2 * 7500 * 7500)) * (0.85 + 0.3 * fbm(n, x / 4000, z / 4000, 3));
  };
  const height = (x, z) => local(x, z) + mount(x, z);
  W.height = height;
  const y0 = height(0, 0);
  W.baseY = y0;

  // ---------- ground: one plane out to the mountains, fine near the compound ----------
  const N = 300, S0 = 45000;
  const g = new THREE.PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, uv = g.attributes.uv, cols = [];
  const warp = (u) => Math.sign(u) * S0 * (0.0067 * Math.abs(u) + 0.9933 * Math.pow(Math.abs(u), 3));
  const cRock = new THREE.Color(1.05, 1.0, 0.95), cForest = new THREE.Color(0.42, 0.55, 0.38), cSnow = new THREE.Color(2.4, 2.45, 2.6), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = warp(pos.getX(i)), z = warp(pos.getZ(i)), y = height(x, z), m = mount(x, z), d = Math.hypot(x, z);
    pos.setXYZ(i, x, y, z); uv.setXY(i, x / 4, z / 4);
    const forest = clamp((d - 2500) / 2500) * clamp(fbm(n, x / 1500 + 3, z / 1500, 3) * 2.2 - 0.6) * (1 - clamp((m - 900) / 500));
    c.setRGB(1, 1, 1).lerp(cForest, forest).lerp(cRock, clamp((m - 1000) / 400)).lerp(cSnow, clamp((m - 1750) / 300));
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  const grass = surf("sparse_grass", 4, { color: 0xd8c690 });
  grass.vertexColors = true;
  for (const k of ["map", "normalMap", "roughnessMap"]) if (grass[k]) grass[k].repeat.set(1, 1);
  const ground = new THREE.Mesh(g, grass); ground.receiveShadow = true; ground.frustumCulled = false; world.add(ground);
  // the gravel pad and the access track
  const gravel = surf("gravel_concrete", 2.5, { color: 0xb7ab94 });
  {
    const pts = [], uvs = [];
    const path = []; for (let s = 0; s <= 60; s++) { const z = 10 + s * 12; path.push([6 + 30 * Math.sin(s / 9), z]); }
    let along = 0;
    for (let i = 0; i < path.length; i++) {
      const [x, z] = path[i], [x2, z2] = path[Math.min(i + 1, path.length - 1)], [x1, z1] = path[Math.max(i - 1, 0)];
      const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      for (const s of [-1, 1]) { const px = x + s * 1.8 * nx, pz = z + s * 1.8 * nz; pts.push(px, height(px, pz) + 0.05, pz); uvs.push(s * 0.7, along / 2.5); }
      if (i) along += Math.hypot(x - path[i - 1][0], z - path[i - 1][1]);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    const idx = []; for (let i = 0; i < path.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, gravel); m.receiveShadow = true; world.add(m);
    W.track = path;
  }
  // the pad: a level gravel square
  {
    const pg = new THREE.BoxGeometry(14, 1.2, 14); const u = pg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14 / 2.5, u.getY(i) * 14 / 2.5);
    const pad = new THREE.Mesh(pg, gravel); pad.position.set(0, y0 - 0.5, 0); pad.receiveShadow = true; world.add(pad);
  }

  // ---------- the monopine and its compound ----------
  const mp = monopine(PINE_H, 5);
  mp.group.position.set(0, y0 + 0.1, 0); mp.group.rotation.y = deg(20); world.add(mp.group);
  W.mono = mp;
  // the kit's crown is a stack of thin discs that reads as plates, and its panels poke out between them: hide it and
  // dress the pole in a crown like the real pines' (a little too regular, as monopines are), deep enough to hide the panels
  mp.branches.visible = false;
  const crownMat = vcMat(0.85, 0, { flatShading: true, transparent: true });
  const crown = new THREE.Mesh(pineGeo(41, 0x35532f, 14), crownMat);
  crown.scale.set(PINE_H * 0.86, PINE_H * 1.1, PINE_H * 0.86); crown.castShadow = crown.receiveShadow = true; mp.group.add(crown);
  W.monoSee = (k) => { mp.see(k); crownMat.opacity = 1 - 0.86 * k; crownMat.depthWrite = k < 0.05; };
  mp.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // the coax and the climbing pegs show through when it turns see-through: a cable run up the trunk
  const inner = merged([
    bakeRod([0.22, 0.4, 0.0], [0.16, PINE_H * 0.8 - 1.0, 0.0], 0.05, 0x1d1f22, 6),
    bakeRod([-0.2, 0.4, 0.08], [-0.14, PINE_H * 0.8 - 1.0, 0.06], 0.035, 0x1d1f22, 6),
    bakeRod([0.0, 0.4, 0.22], [0.0, PINE_H * 0.8 - 1.0, 0.16], 0.03, 0xe2b521, 6),
  ]);
  W.cables = new THREE.Mesh(inner, vcMat(0.6)); mp.group.add(W.cables);
  const comp = [];
  comp.push(bake(new THREE.BoxGeometry(2.2, 2.0, 1.1), 0xc9c4b4, [4.0, 1.0, 3.0]), bake(new THREE.BoxGeometry(1.4, 1.6, 0.9), 0xc1bcac, [4.2, 0.8, 0.6]));
  comp.push(bake(new THREE.BoxGeometry(0.6, 0.12, 4.2), 0x8d9094, [2.0, 2.4, 1.8]));
  const fencePts = [[-6.5, -6.5], [6.5, -6.5], [6.5, 6.5], [-6.5, 6.5]];
  for (let i = 0; i < 4; i++) { const a = fencePts[i], b = fencePts[(i + 1) % 4]; for (let k = 0; k <= 6; k++) { const x = a[0] + (b[0] - a[0]) * k / 6, z = a[1] + (b[1] - a[1]) * k / 6; comp.push(bake(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 5), 0x7d8287, [x, 1.15, z])); } comp.push(bakeRod([a[0], 2.25, a[1]], [b[0], 2.25, b[1]], 0.025, 0x7d8287, 4)); }
  const cm = new THREE.Mesh(merged(comp), vcMat(0.6, 0.35)); cm.position.set(0, y0, 0); cm.castShadow = cm.receiveShadow = true; world.add(cm);
  const meshTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.strokeStyle = "rgba(150,156,160,1)"; x.lineWidth = 3; for (let i = -64; i < 128; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); x.beginPath(); x.moveTo(i + 64, 0); x.lineTo(i, 64); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 4.6); return t; })();
  const fence = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 2.2, 4, 1, true), new THREE.MeshStandardMaterial({ map: meshTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5 }));
  fence.rotation.y = Math.PI / 4; fence.position.set(0, y0 + 1.1, 0); world.add(fence);

  // ---------- real pines all round (instanced, two shapes), a clearing round the compound ----------
  const spotsA = [], spotsB = [];
  for (let i = 0; i < 2600; i++) {
    const r = 12 + Math.pow(R(), 0.8) * 900, a = R() * Math.PI * 2;
    const x = r * Math.cos(a), z = r * Math.sin(a);
    const rr = Math.hypot(x, z); if (rr < 16 || (rr > 26 && rr < 42)) continue; // the clearing, and a ring kept open for the S087 orbit
    if (W.track.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 5)) continue;
    // thinner on the open meadow down the slope (+x), denser up the hill
    if (x > 120 && R() < 0.7) continue;
    const h = 13 + R() * 9;
    (R() < 0.5 ? spotsA : spotsB).push({ x, y: height(x, z) - 0.3, z, s: h, sx: h * (0.78 + R() * 0.3) });
  }
  // a few close to the compound so the fake one stands "among real ones"
  for (const [x, z, h] of [[-15, 6, 19], [-11, -13, 21], [9, -16, 18], [17, 9, 17], [-19, -4, 23], [2, 19, 16], [14, -9, 20]]) spotsA.push({ x, y: height(x, z) - 0.3, z, s: h, sx: h * 0.9 });
  W.pinesA = instanced(pineGeo(11, 0x2f4a2a, 10), vcMat(0.85, 0, { flatShading: true }), spotsA, 12);
  W.pinesB = instanced(pineGeo(23, 0x34502c, 9), vcMat(0.85, 0, { flatShading: true }), spotsB, 13);
  world.add(W.pinesA, W.pinesB);
  // forest further out as a darker band (cheap): bigger instanced pines on the far slopes
  const far = [];
  for (let i = 0; i < 2600; i++) { const r = 900 + R() * 2500, a = R() * Math.PI * 2; const x = r * Math.cos(a), z = r * Math.sin(a); if (x > 400 && R() < 0.6) continue; const h = 16 + R() * 8; far.push({ x, y: height(x, z) - 0.5, z, s: h, sx: h * 0.9 }); }
  W.pinesFar = instanced(pineGeo(31, 0x2b4428, 5), vcMat(0.9, 0, { flatShading: true }), far, 14, { cast: false });
  world.add(W.pinesFar);
  // rocks
  if (A.model.rock_07) for (const [x, z, s, r] of [[-9, 10, 2.4, 1], [12, 14, 1.8, 2], [-14, -10, 3.0, 3], [22, -3, 2.0, 4], [-26, 16, 3.6, 5], [7, -24, 2.6, 0.5]]) {
    const m = model("rock_07", s); m.position.set(x, height(x, z) - 0.3 * s, z); m.rotation.y = r; world.add(m);
  }

  W.reset = (t, S) => {
    W.monoSee(0);
    W.cables.visible = false;
    W.sun.focus([0, y0 + 10, 0], 45);
  };
  W.beforeRender = (S) => { W.dome.follow(S.camera); };
  return W;
}
