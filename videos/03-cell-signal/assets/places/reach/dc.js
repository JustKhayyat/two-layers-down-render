// The data centre at the edge of city A (units: m). Outside: a plain windowless box (60 x 36 x 9 m) behind a fence,
// gensets and dry coolers, the street from the city with the fibre's trench along its verge, cut open so the duct shows.
// Inside, the same building is the data hall: a raised floor, ten rows of racks in hot and cold aisles, wire baskets and
// the yellow fibre runner overhead, blinking status LEDs, and a wall screen at the east end.
// The walls and roof can turn see-through (W.see(k)); W.inside(k) dims the daylight for shots inside.
//
// Layout: x east (the city is west, x < -140), z south, y up. Hall floor y = 0.6. Racks stand in three blocks along x
// (x -26..-11.6, -9.2..5.2, 7.6..22). Pair p (0..4): row A z = zp..zp+1.2 (fronts +z), cold aisle zp+1.2..zp+3.0,
// row B zp+3.0..zp+4.2 (fronts -z), zp = -12.9 + 5.4 p. The hero cold aisle is pair 2: z -0.9..0.9.
// Handles: W.see(k), W.inside(k), W.light (kit streak: trench → wall → riser → under the runner → down a rack's front),
// W.lightU[i] (the streak's u at route point i), W.ROUTE, W.card + W.cardAt(p, S, s), W.openDrawer(k),
// W.RACK_CUST / W.RACK_LOC (rack fronts), W.MEET (the rack the light dives into), W.screenLit(k), W.SCREEN, W.LIT.
import { THREE, mulberry32, clamp, box, cyl, rod, shadows, ORANGE } from "../../kit/core.js";
import { A, surf, flat } from "../../kit/load.js";
import { daySky } from "../../kit/sky.js";
import { MAT, mergeGeometries, tree, car } from "../../kit/props.js";
import { streak } from "../../kit/radio.js";
import { facadeGeo, roofGeo, parapetGeo, facadeMat, FLOOR } from "../../kit/city.js";
import { canvasTex, hash2, rawColor, noise2 } from "./util.js";

export const BX = 30, BZ = 18, BH = 9, FL = 0.6, CEIL = 7.6;
export const BLOCKS = [-26, -9.2, 7.6], PER = 24, RW = 0.6, RD = 1.2;
export const zp = (p) => -12.9 + 5.4 * p;
/** Centre of a rack's front face (at mid height): pair p, row "A" (fronts +z) or "B" (fronts -z), block b, index i. */
export function rackFront(p, row, b, i) {
  const x = BLOCKS[b] + (i + 0.5) * RW;
  return row === "A" ? [x, FL + 1.1, zp(p) + RD] : [x, FL + 1.1, zp(p) + 3.0];
}
export const SCREEN = [28.3, 3.6, 0];
export const TZ = -5.6, TW = 1.25, TD = 0.85, TX0 = -700, TX1 = -BX; // the trench: centre z, half width, depth, x from..to

/** UVs counted in metres (surf() tiles them). */
function mUV(g, sx, sy) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return g; }

export function buildDC(renderer) {
  const R = mulberry32(9);
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 115, fogNear: 700, fogFar: 4200 });
  const W = { scene, sky, sun: sky.sun, rack: rackFront, SCREEN, zp, BX, BZ, FL };
  const world = new THREE.Group(); scene.add(world); W.env = scene.environment;

  // ---------- ground (with the trench slot left open), the street, the yard ----------
  const SLOT = [TX0, TX1, TZ - TW, TZ + TW];
  const minus = ([x0, x1, z0, z1]) => { // a rectangle minus the slot, as up to 4 rectangles
    const [a0, a1, b0, b1] = SLOT;
    if (x1 <= a0 || x0 >= a1 || z1 <= b0 || z0 >= b1) return [[x0, x1, z0, z1]];
    const out = [];
    if (z0 < b0) out.push([x0, x1, z0, b0]);
    if (z1 > b1) out.push([x0, x1, b1, z1]);
    const m0 = Math.max(z0, b0), m1 = Math.min(z1, b1);
    if (x0 < a0) out.push([x0, a0, m0, m1]);
    if (x1 > a1) out.push([a1, x1, m0, m1]);
    return out;
  };
  // uv: metres (surf tiles them); uv1: 0..1 over the 8 km farmland square (the farm map)
  const strip = (rect, mat, y = 0.02, big = 1400, cx = -150) => {
    for (const [x0, x1, z0, z1] of minus(rect)) {
      const g = mUV(new THREE.PlaneGeometry(x1 - x0, z1 - z0), x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      const pos = g.attributes.position, uv1 = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv1[i * 2] = (pos.getX(i) - cx) / big + 0.5; uv1[i * 2 + 1] = 0.5 - pos.getZ(i) / big; }
      g.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; world.add(m);
    }
  };
  // one opaque ground: the farmland map (fields; mown grass round the site; the town's ground) with grass detail from
  // a photo texture multiplied in at two scales. (Layered see-through ground was slow and fought for depth.)
  const farm = new THREE.MeshStandardMaterial({ map: farmTex(), roughness: 1 }); farm.map.channel = 1; farm.map.anisotropy = 4;
  groundDetail(farm, "sparse_grass");
  const asph = surf("asphalt_02", 6, { color: 0x8a8a8a });
  const pave = surf("concrete_pavement", 2.5, { color: 0xc7c5bf });
  const yard = surf("concrete_floor_02", 4, { color: 0xb3b1ab });
  // heights kept well apart: the software renderer's depth buffer is coarse
  strip([-4000, 4000, -4000, 4000], farm, -0.08, 8000, 0);
  strip([-700, -52, -3.5, 3.5], asph, 0); // the street from the city to the gate
  strip([-700, -60, -8, -3.5], pave, 0.1); strip([-700, -140, 3.5, 8], pave, 0.1); // pavements (the trench runs in the south one)
  strip([-58, 72, -26, 44], yard, 0.04);
  const markM = flat(0xe9e6dc, 0.8, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  for (let x = -690; x < -60; x += 9) world.add(box(4, 0.01, 0.15, markM, x, 0.006, 0));

  // ---------- the trench: soil walls, a concrete end at the building, two ducts; the light runs in the first ----------
  const soil = surf("excavated_soil_wall", 1.5, { color: 0x9c8a74 });
  const tr = new THREE.Group(); world.add(tr);
  const L = TX1 - TX0;
  const tb = mUV(new THREE.PlaneGeometry(L, 2 * TW), L, 2 * TW).rotateX(-Math.PI / 2).translate((TX0 + TX1) / 2, -TD, TZ);
  tr.add(new THREE.Mesh(tb, soil));
  for (const s of [-1, 1]) {
    const g = mUV(new THREE.PlaneGeometry(L, TD + 0.1), L, TD + 0.1);
    if (s > 0) g.rotateY(Math.PI);
    g.translate((TX0 + TX1) / 2, (0.1 - TD) / 2, TZ + s * TW);
    tr.add(new THREE.Mesh(g, soil));
  }
  const endG = mUV(new THREE.PlaneGeometry(2 * TW, TD + 0.6), 2 * TW, TD + 0.6).rotateY(-Math.PI / 2).translate(TX1 - 0.02, -TD / 2 + 0.3, TZ);
  tr.add(new THREE.Mesh(endG, surf("concrete_wall_008", 2, { color: 0xa9a7a2 })));
  tr.add(rod([TX0, -0.5, TZ + 0.18], [TX1 - 0.03, -0.5, TZ + 0.18], 0.055, flat(0x2a2c30, 0.5), 12));
  tr.add(rod([TX0, -0.52, TZ - 0.25], [TX1 - 0.03, -0.52, TZ - 0.25], 0.05, flat(0x3a3c40, 0.55), 12));
  tr.add(box(L, 0.005, 0.2, flat(0xd8c33a, 0.6), (TX0 + TX1) / 2, -TD + 0.01, TZ + 0.75)); // warning tape, laid ready
  shadows(tr);

  // ---------- the building ----------
  const bld = new THREE.Group(); scene.add(bld); W.building = bld;
  const cladMat = new THREE.MeshStandardMaterial({ map: cladTex(), roughness: 0.55, metalness: 0.25, transparent: true });
  const walls = new THREE.Mesh(facadeGeo(2 * BX, BH, 2 * BZ, 0, 0, 0, { floor: BH, bay: 6 }), cladMat); walls.castShadow = walls.receiveShadow = true; bld.add(walls);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9d9e9a, roughness: 0.8, transparent: true });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2 * BX + 0.4, 0.4, 2 * BZ + 0.4), roofMat); roof.position.y = BH; roof.castShadow = true; bld.add(roof);
  const parMat = new THREE.MeshStandardMaterial({ color: 0x8f908c, roughness: 0.7, transparent: true });
  const par = new THREE.Mesh(parapetGeo(2 * BX + 0.4, 2 * BZ + 0.4, 0, 0, BH + 0.2, 1.0, 0.3), parMat); par.castShadow = true; bld.add(par);
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x5d6064, roughness: 0.7, transparent: true });
  bld.add(new THREE.Mesh(facadeGeo(2 * BX + 0.1, 0.6, 2 * BZ + 0.1, 0, 0, 0), plinthMat));
  const detailMat = new THREE.MeshStandardMaterial({ color: 0x6f7378, roughness: 0.5, metalness: 0.5, transparent: true });
  const details = [];
  for (let i = 0; i < 6; i++) details.push(new THREE.BoxGeometry(2.4, 1.6, 0.12).translate(-22 + i * 8.8, 6.2, BZ + 0.06), new THREE.BoxGeometry(2.4, 1.6, 0.12).translate(-22 + i * 8.8, 6.2, -BZ - 0.06));
  details.push(new THREE.BoxGeometry(4.2, 4.6, 0.12).translate(10, 2.3, BZ + 0.06), new THREE.BoxGeometry(4.2, 4.6, 0.12).translate(18, 2.3, BZ + 0.06));
  details.push(new THREE.BoxGeometry(0.12, 2.3, 1.1).translate(-BX - 0.06, 1.15, 9));
  const det = new THREE.Mesh(mergeGeometries(details), detailMat); det.castShadow = true; bld.add(det);
  const fanTex = canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = "#7b7f84"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) {
      const cx = 64 + i * 128; x.fillStyle = "#2a2d31"; x.beginPath(); x.arc(cx, 64, 54, 0, 7); x.fill();
      x.strokeStyle = "#9aa0a6"; x.lineWidth = 3;
      for (let k = 0; k < 8; k++) { x.beginPath(); x.moveTo(cx, 64); x.lineTo(cx + 52 * Math.cos(k * 0.785), 64 + 52 * Math.sin(k * 0.785)); x.stroke(); }
      x.beginPath(); x.arc(cx, 64, 54, 0, 7); x.stroke();
    }
  });
  const cs = flat(0xa6aaae, 0.5, 0.4, { transparent: true }), ct = new THREE.MeshStandardMaterial({ map: fanTex, roughness: 0.5, metalness: 0.3, transparent: true });
  const coolerMat = [cs, cs, ct, cs, cs, cs];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const c = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 2.4), coolerMat); c.position.set(-20 + i * 7.6, BH + 1.0, -6 + j * 9); c.castShadow = true; bld.add(c); }
  W.fadeMats = [cladMat, roofMat, parMat, plinthMat, detailMat, cs, ct];

  // gensets on the east side, a fuel tank, a guard hut, the fence, cars
  const gen = new THREE.Group(); world.add(gen);
  for (let i = 0; i < 4; i++) {
    gen.add(box(2.6, 3.0, 12, flat(0xd9d6cc, 0.5, 0.2), 40 + i * 5, 1.5, 0));
    gen.add(cyl(0.25, 0.25, 2.2, flat(0x6d7174, 0.5, 0.6), 10, 40 + i * 5, 4.1, 4));
  }
  const tank = cyl(1.4, 1.4, 9, flat(0xe6e3da, 0.5, 0.2), 20, 62, 1.6, -14); tank.rotation.x = Math.PI / 2; gen.add(tank);
  shadows(gen);
  world.add(shadows(box(3, 2.8, 2.4, flat(0xd2cfc6, 0.6), -48, 1.4, -12)));
  W.fence = fence(world, [[-55, -24], [70, -24], [70, 42], [-55, 42], [-55, 3.6]], [[-55, -24], [-55, -3.6]]);
  [[-40, 30], [-35, 30], [-30, 30], [-20, 30]].forEach(([x, z], i) => { const c = car([0x5a5f66, 0xc9c4b6, 0x2f4a6d, 0x8a2f2f][i]); c.position.set(x, 0.03, z); c.rotation.y = Math.PI / 2; world.add(c); });

  // ---------- the city's edge (west): blocks of 3-8 storey buildings on a street grid ----------
  {
    const buckets = { brick: [], plaster: [], cream: [], concrete: [], office: [] }, roofs = [], pars = [], styles = Object.keys(buckets);
    for (let bz = -5; bz <= 4; bz++) for (let bx = 0; bx < 5; bx++) {
      const x1 = -140 - bx * 110, x0 = x1 - 96, z0 = bz * 70 + 8, z1 = z0 + 54;
      let x = x0;
      while (x < x1 - 6) {
        const w = Math.min(x1 - x, 9 + Math.floor(R() * 4) * 3.2), d = 18;
        for (const zc of [z0 + d / 2, z1 - d / 2]) {
          const fl = 2 + Math.floor(R() * (bx < 2 ? 4 : 6)), h = fl * FLOOR + (R() < 0.3 ? FLOOR : 0);
          buckets[styles[Math.floor(R() * styles.length)]].push(facadeGeo(w, h, d, x + w / 2, zc, 0));
          roofs.push(roofGeo(w, d, x + w / 2, zc, h)); pars.push(parapetGeo(w, d, x + w / 2, zc, h, 0.7));
        }
        x += w;
      }
    }
    for (const [st, geos] of Object.entries(buckets)) if (geos.length) { const m = new THREE.Mesh(mergeGeometries(geos), facadeMat(st)); m.castShadow = m.receiveShadow = true; world.add(m); }
    world.add(new THREE.Mesh(mergeGeometries(roofs), surf("gravel_concrete", 4, { color: 0xb8b6b0 })), new THREE.Mesh(mergeGeometries(pars), flat(0x9c9a94, 0.85)));
    for (let bz = -5; bz <= 4; bz++) if (bz !== -1) strip([-700, -140, bz * 70 + 64, bz * 70 + 76], asph, 0);
    for (const x of [-250, -360, -470, -580]) strip([x, x + 14, -400, 400], asph, 0.002);
  }
  // trees along the street outside the fence, and a wood east of the site
  for (let i = 0; i < 9; i++) { const t = tree(7 + R() * 3, i); t.position.set(-132 + i * 9 + R() * 2, 0, 9.5 + R()); world.add(t); }
  for (let i = 0; i < 30; i++) { const t = tree(8 + R() * 4, 50 + i); t.position.set(90 + R() * 200, 0, -80 - R() * 200); world.add(t); }

  // ---------- the hall inside ----------
  const hall = new THREE.Group(); scene.add(hall); W.hall = hall;
  buildHall(W, hall, R);

  // ---------- the fibre's light ----------
  // outside: along the duct in the trench to the wall. Inside: up the riser, under the runner over the hero aisle,
  // over the top of a rack and down its front to a patch panel.
  const meet = rackFront(2, "B", 1, 10), mx = meet[0] + 0.22, RZ = zp(2) + 2.55;
  const lineStreak = (pts, r, segs) => {
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1])));
    const m = streak(path, ORANGE, r, { segs }); scene.add(m);
    const lens = path.getCurveLengths(), tot = path.getLength(); m.u = [0, ...lens.map((l) => l / tot)];
    return m;
  };
  W.lightOut = lineStreak([[TX0, -0.5, TZ + 0.18], [-29.7, -0.5, TZ + 0.18]], 0.15, 1400);
  W.lightAtX = (x) => clamp((x - TX0) / (-29.7 - TX0));
  const route = [[-29.7, -0.5, TZ + 0.18], [-28.85, -0.5, TZ + 0.18], [-28.85, 2.98, TZ + 0.18], [-28.85, 2.98, RZ], [mx, 2.98, RZ], [mx, 2.72, 0.96], [mx, 1.75, 0.95]];
  W.light = lineStreak(route, 0.045, 1400);
  W.lightU = W.light.u;
  W.ROUTE = route; W.MEET = meet; W.RZ = RZ;

  // ---------- see-through and inside ----------
  W.see = (k) => {
    W._see = k;
    for (const m of W.fadeMats) { m.opacity = 1 - 0.9 * k; m.depthWrite = k < 0.02; }
    W.innerFade(k);
  };
  W.inside = (k) => {
    W._in = k;
    scene.environmentIntensity = 0.9 - 0.62 * k;
    W.hallLights.forEach((l) => (l.intensity = l.base * (0.5 + 0.5 * k)));
    W.hemiIn.intensity = 0.15 + 0.4 * k;
  };
  W.reset = (t) => {
    W.see(0); W.inside(0);
    W.light.set(0, 0); W.lightOut.set(0, 0);
    W.card.visible = false; W.openDrawer(0); W._lit = 0;
    W.blink(t);
    W.sun.focus([0, 0, 0], 75);
  };
  // fully inside with the walls solid: drop everything outside (and the sun and its shadow pass); it can't be seen
  W.beforeRender = (S) => {
    const shut = W._in > 0.999 && W._see < 0.001;
    world.visible = bld.visible = !shut; W.sun.visible = sky.hemi.visible = !shut;
    hall.visible = W._in > 0.001 || W._see > 0.001; // outside with the walls solid, the hall can't be seen
    W.hallLights.forEach((l) => (l.visible = W._in > 0.001 || W._see > 0.001));
    scene.environment = shut ? null : W.env; W.hemiIn.intensity = shut ? 1.1 : 0.15 + 0.4 * W._in;
    W.applyLit(W._lit);
    if (S && S.camera) W.sortRacks(S.camera.position);
  };
  W.near = 0.12; W.far = 6000; // (the depth buffer is coarse: keep near as large as the shots allow)
  return W;
}

// ---------- the hall ----------
function buildHall(W, hall, R) {
  const IN = 0.35;
  const tileTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "#d4d6d4"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#9a9d9c"; x.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); }
  }, { repeat: true, aniso: 2 });
  const floorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.4, metalness: 0.05 });
  const fw = 2 * BX - 2 * IN, fd = 2 * BZ - 2 * IN;
  const fl = new THREE.Mesh(mUV(new THREE.PlaneGeometry(fw, fd), fw / 2.4, fd / 2.4).rotateX(-Math.PI / 2), floorMat);
  fl.position.y = FL; fl.receiveShadow = true; hall.add(fl);
  const perfTex = canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = "#c9cccb"; x.fillRect(0, 0, w, h); x.fillStyle = "#6e7472";
    for (let i = 4; i < 64; i += 6) for (let j = 4; j < 64; j += 6) x.fillRect(i, j, 2.5, 2.5);
    x.strokeStyle = "#9a9d9c"; x.lineWidth = 2; x.strokeRect(0, 0, w, h);
  }, { repeat: true, aniso: 2 });
  const perfMat = new THREE.MeshStandardMaterial({ map: perfTex, roughness: 0.5, metalness: 0.2 });
  const perf = [];
  for (let p = 0; p < 5; p++) for (const b of BLOCKS) perf.push(mUV(new THREE.PlaneGeometry(PER * RW, 1.8), PER * RW / 0.6, 3).rotateX(-Math.PI / 2).translate(b + PER * RW / 2, FL + 0.004, zp(p) + 2.1));
  const perfM = new THREE.Mesh(mergeGeometries(perf), perfMat); perfM.receiveShadow = true; hall.add(perfM);
  // inner walls (light) and ceiling (dark), seen from inside; hidden when the building is see-through
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xdfe1de, roughness: 0.85, side: THREE.BackSide });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x34373b, roughness: 0.9, side: THREE.BackSide });
  const inner = new THREE.Mesh(new THREE.BoxGeometry(fw, CEIL - FL + 0.1, fd), [innerMat, innerMat, ceilMat, innerMat, innerMat, innerMat]);
  inner.position.y = (CEIL + FL - 0.1) / 2; inner.receiveShadow = true; hall.add(inner);
  // the inner walls and ceiling fade with the building (no pop as the camera comes in)
  innerMat.transparent = ceilMat.transparent = true;
  W.innerFade = (k) => { const o = clamp(1 - k / 0.35); innerMat.opacity = ceilMat.opacity = o; innerMat.depthWrite = ceilMat.depthWrite = o > 0.99; inner.visible = o > 0.01; W.stripM.visible = o > 0.5; };

  // racks: one instanced box; front (perforated door over servers) and back (cables) faces
  const blackM = flat(0x17191c, 0.55, 0.3);
  const mats = [blackM, blackM, blackM, blackM, new THREE.MeshStandardMaterial({ map: rackFace(R, false), roughness: 0.5, metalness: 0.3 }), new THREE.MeshStandardMaterial({ map: rackFace(R, true), roughness: 0.6, metalness: 0.2 })];
  const nR = 5 * 2 * BLOCKS.length * PER;
  const racks = new THREE.InstancedMesh(new THREE.BoxGeometry(RW - 0.01, 2.2, RD), mats, nR);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const leds = [], rackAt = [];
  let n = 0;
  for (let p = 0; p < 5; p++) for (const row of ["A", "B"]) for (let b = 0; b < BLOCKS.length; b++) for (let i = 0; i < PER; i++) {
    const x = BLOCKS[b] + (i + 0.5) * RW, z = row === "A" ? zp(p) + 0.6 : zp(p) + 3.6;
    Q.setFromAxisAngle(up, row === "A" ? 0 : Math.PI);
    M.compose(P.set(x, FL + 1.1, z), Q, S1); racks.setMatrixAt(n++, M); rackAt.push([x, z, M.clone()]);
    const fz = row === "A" ? z + 0.603 : z - 0.603, dir = row === "A" ? 1 : -1;
    for (let k = 0; k < 7; k++) leds.push([x - 0.2 * dir + (k % 2) * 0.012 * dir, FL + 0.35 + k * 0.27 + (R() - 0.5) * 0.05, fz, R() < 0.12 ? 2 : R() < 0.5 ? 1 : 0, R()]);
  }
  racks.castShadow = racks.receiveShadow = true; hall.add(racks); W.racks = racks;
  // software GL pays for every hidden pixel: draw the racks first, nearest first, so the depth test skips what's behind
  racks.renderOrder = -2; fl.renderOrder = -1; perfM.renderOrder = -1; inner.renderOrder = 1;
  const order = rackAt.map((_, i) => i), dist = new Float32Array(rackAt.length);
  W.sortRacks = (cam) => {
    for (let i = 0; i < rackAt.length; i++) { const dx = rackAt[i][0] - cam.x, dz = rackAt[i][1] - cam.z; dist[i] = dx * dx + dz * dz; }
    order.sort((a, b) => dist[a] - dist[b]);
    for (let i = 0; i < order.length; i++) racks.setMatrixAt(i, rackAt[order[i]][2]);
    racks.instanceMatrix.needsUpdate = true;
  };
  const ledMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.014, 0.014), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), leds.length);
  leds.forEach(([x, y, z], i) => { M.makeTranslation(x, y, z); ledMesh.setMatrixAt(i, M); ledMesh.setColorAt(i, new THREE.Color(0, 0, 0)); });
  hall.add(ledMesh);
  const LC = [new THREE.Color(0.2, 1.0, 0.35), new THREE.Color(0.25, 0.55, 1.0), new THREE.Color(1.0, 0.6, 0.1)], OFF = new THREE.Color(0.04, 0.05, 0.05);
  W.blink = (t) => {
    for (let i = 0; i < leds.length; i++) {
      const c = leds[i][3], r = leds[i][4];
      const on = c === 2 ? r > 0.5 : r < 0.5 ? true : hash2(i, Math.floor(t * (5 + 9 * r))) > 0.35;
      ledMesh.setColorAt(i, on ? LC[c] : OFF);
    }
    ledMesh.instanceColor.needsUpdate = true;
  };

  // overhead: wire baskets over row A, the yellow fibre runner (an open channel) over row B and along the west wall
  const over = [], run = [];
  for (let p = 0; p < 5; p++) over.push(new THREE.BoxGeometry(51, 0.06, 0.45).translate(-1.5, 2.95, zp(p) + 0.6));
  hall.add(shadows(new THREE.Mesh(mergeGeometries(over), flat(0x8a8f94, 0.5, 0.7))));
  const channel = (x0, x1, z0, z1) => { // along x or along z
    const lx = Math.abs(x1 - x0) || 0.3, lz = Math.abs(z1 - z0) || 0.3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongX = lx > lz;
    run.push(new THREE.BoxGeometry(lx, 0.03, lz).translate(cx, 3.09, cz));
    for (const s of [-1, 1]) run.push(alongX ? new THREE.BoxGeometry(lx, 0.11, 0.02).translate(cx, 3.15, cz + s * 0.14) : new THREE.BoxGeometry(0.02, 0.11, lz).translate(cx + s * 0.14, 3.15, cz));
  };
  for (let p = 0; p < 5; p++) channel(-28.6, 22.8, zp(p) + 2.55, zp(p) + 2.55);
  channel(-28.85, -28.85, -14.5, 13.5);
  for (const s of [-1, 1]) run.push(new THREE.BoxGeometry(0.03, 2.5, 0.05).translate(-28.85, 1.85, TZ + 0.18 + s * 0.2)); // the riser's ladder
  for (let y = 0.9; y < 3; y += 0.3) run.push(new THREE.BoxGeometry(0.03, 0.03, 0.4).translate(-28.85, y, TZ + 0.18));
  hall.add(shadows(new THREE.Mesh(mergeGeometries(run), flat(0xe2b521, 0.5))));
  // ceiling light strips over every aisle (lamps, so unlit), and lights for the room
  const strips = [];
  for (let p = 0; p < 5; p++) for (const dz of [2.1, 4.8]) for (const b of BLOCKS) strips.push(new THREE.BoxGeometry(12, 0.05, 0.14).translate(b + 7.2, 6.0, zp(p) + dz));
  const stripM = new THREE.Mesh(mergeGeometries(strips), new THREE.MeshBasicMaterial({ color: 0xf4f7ff, toneMapped: false })); hall.add(stripM);
  W.stripM = stripM;
  W.hallLights = [];
  for (const x of [-14, 10]) { const l = new THREE.PointLight(0xeef2ff, 70, 40, 1.2); l.base = 70; l.position.set(x, 5.6, 0); hall.add(l); W.hallLights.push(l); }
  W.hemiIn = new THREE.HemisphereLight(0xe8eef8, 0xa9aba8, 0.15); hall.add(W.hemiIn);

  // the wall screen at the east end (faces west, down the hero aisle)
  const scv = document.createElement("canvas"); scv.width = 1280; scv.height = 720;
  const stex = new THREE.CanvasTexture(scv); stex.colorSpace = THREE.SRGBColorSpace; stex.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(7.1, 4.0), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }));
  scr.position.set(...SCREEN); scr.rotation.y = -Math.PI / 2; hall.add(scr);
  hall.add(shadows(box(0.15, 4.3, 7.4, flat(0x15171a, 0.4, 0.3), SCREEN[0] + 0.1, SCREEN[1], SCREEN[2])));
  W.screen = scr;
  const map = screenMap(scv);
  let last = -1;
  W.screenLit = (k) => { W._lit = k; }; // drawn once per frame, in beforeRender
  W.applyLit = (k) => { const q = Math.round(clamp(k) * 12); if (q !== last) { last = q; map.draw(q / 12); stex.needsUpdate = true; } };
  // the screen's right (for someone facing east) is +z
  W.LIT = [SCREEN[0] - 0.02, SCREEN[1] + map.lit[1] * 4.0, SCREEN[2] + map.lit[0] * 7.1];
  for (const dz of [-3, 0, 3]) { // an operations corner in front of it
    hall.add(shadows(box(0.8, 0.05, 1.6, flat(0xd9d4ca, 0.4), 25, FL + 0.74, dz)));
    hall.add(shadows(box(0.6, 0.72, 0.04, flat(0x3a3d40, 0.5, 0.5), 25, FL + 0.37, dz)));
    hall.add(box(0.05, 0.4, 0.65, flat(0x15171a, 0.3, 0.3), 25.3, FL + 1.0, dz));
  }

  // the card ("call → Sam"): faces the camera wherever it is
  const ctex = canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = "#e4570f"; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 34); x.fill();
    x.fillStyle = "#fff"; x.font = '800 88px "Inter", Arial, sans-serif'; x.textAlign = "center"; x.fillText("call → Sam", w / 2, h / 2 + 31);
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: ctex, transparent: true, toneMapped: false, depthWrite: false }));
  card.renderOrder = 14; W.scene.add(card); W.card = card;
  W.cardAt = (p, S, s = 1) => { card.visible = s > 0.01; card.position.set(...p); card.quaternion.copy(S.camera.quaternion); card.scale.setScalar(Math.max(0.01, s)); };

  // the customer rack's drawer, with Sam's entry rising out of it
  const cust = rackFront(2, "B", 1, 6), loc = rackFront(2, "A", 1, 17);
  W.RACK_CUST = cust; W.RACK_LOC = loc;
  const drawer = new THREE.Group(); hall.add(drawer);
  drawer.add(shadows(box(0.5, 0.09, 0.75, flat(0x8a9097, 0.35, 0.7), 0, 0, 0)));
  drawer.add(box(0.5, 0.09, 0.02, flat(0x2c2f33, 0.4, 0.5), 0, 0, -0.385));
  drawer.add(box(0.012, 0.012, 0.012, new THREE.MeshBasicMaterial({ color: 0x33ff66, toneMapped: false }), 0.2, 0, -0.397));
  const etex = canvasTex(512, 384, (x, w, h) => {
    x.fillStyle = "#f1f2f0"; x.beginPath(); x.roundRect(0, 0, w, h, 24); x.fill();
    for (let i = 0; i < 7; i++) {
      const y = 28 + i * 50, hit = i === 3;
      x.fillStyle = hit ? "#e4570f" : "#d9dbd8"; x.beginPath(); x.roundRect(24, y, w - 48, 38, 10); x.fill();
      if (hit) { x.fillStyle = "#fff"; x.font = '800 30px "Inter", Arial, sans-serif'; x.textAlign = "left"; x.fillText("Sam", 44, y + 29); x.fillStyle = "rgba(255,255,255,0.7)"; x.fillRect(170, y + 15, 220, 9); }
      else { x.fillStyle = "#b9bcb8"; x.fillRect(44, y + 15, 90 + ((i * 37) % 60), 9); x.fillRect(170, y + 15, 180 + ((i * 53) % 50), 9); }
    }
  });
  const entry = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.345), new THREE.MeshBasicMaterial({ map: etex, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
  entry.rotation.set(0.25, Math.PI, 0, "YXZ"); drawer.add(entry); W.entry = entry;
  W.openDrawer = (k) => {
    const e = clamp(k), r = clamp((e - 0.35) / 0.5);
    drawer.position.set(cust[0], FL + 1.32, cust[2] + 0.38 - 0.62 * e);
    drawer.visible = e > 0.001;
    entry.visible = r > 0.001; entry.scale.setScalar(Math.max(0.01, r));
    entry.position.set(0, 0.06 + 0.2 * r, -0.2);
  };
  W.drawer = drawer;
}

/** Multiplies a photo texture's brightness (two scales, world x/z in metres) into a material's colour: detail up
 * close without a second layer. Its mean brightness is measured so the average colour stays the material's own. */
function groundDetail(mat, id) {
  const src = A.tex[id].map, dm = src.clone();
  dm.wrapS = dm.wrapT = THREE.RepeatWrapping; dm.anisotropy = 4; dm.repeat.set(1, 1); dm.needsUpdate = true;
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const x = c.getContext("2d"); x.drawImage(src.image, 0, 0, 32, 32);
  const d = x.getImageData(0, 0, 32, 32).data, lin = (v) => Math.pow(v / 255, 2.2);
  let m = 0; for (let i = 0; i < d.length; i += 4) m += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
  const mean = Math.max(m / (d.length / 4), 0.01);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detailMap = { value: dm }; sh.uniforms.detailMean = { value: mean };
    sh.vertexShader = "varying vec2 vWxz;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vWxz = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = "uniform sampler2D detailMap; uniform float detailMean; varying vec2 vWxz;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      float dl1 = dot(texture2D(detailMap, vWxz / 5.0).rgb, vec3(0.2126, 0.7152, 0.0722)) / detailMean;
      float dl2 = dot(texture2D(detailMap, vWxz / 23.0 + 0.37).rgb, vec3(0.2126, 0.7152, 0.0722)) / detailMean;
      diffuseColor.rgb *= clamp(mix(1.0, dl1, 0.7) * mix(1.0, dl2, 0.4), 0.3, 1.8);`);
  };
  mat.customProgramCacheKey = () => "reach-ground-detail";
}
/** Farmland round the town's edge, 8 km square (2048 px): fields in greens and straw, hedges, woods. The middle is grass. */
function farmTex() {
  const R = mulberry32(44), n = noise2(45);
  return canvasTex(2048, 2048, (x, w, h) => {
    x.fillStyle = "#43562d"; x.fillRect(0, 0, w, h);
    const cols = ["#46582e", "#4f5e31", "#5c5c35", "#3f532b", "#67623d", "#495b2f", "#545c33", "#40542a"];
    const split = (x0, y0, ww, hh, d) => {
      if (ww < 40 || hh < 40 || d > 9 || (d > 3 && R() < 0.15)) {
        x.fillStyle = cols[Math.floor(R() * cols.length)]; x.fillRect(x0, y0, ww, hh);
        if (R() < 0.5) { x.strokeStyle = "rgba(45,60,34,0.6)"; x.lineWidth = 2; x.strokeRect(x0 + 1, y0 + 1, ww - 2, hh - 2); }
        return;
      }
      if (ww > hh) { const k = ww * (0.3 + 0.4 * R()); split(x0, y0, k, hh, d + 1); split(x0 + k, y0, ww - k, hh, d + 1); }
      else { const k = hh * (0.3 + 0.4 * R()); split(x0, y0, ww, k, d + 1); split(x0, y0 + k, ww, hh - k, d + 1); }
    };
    split(0, 0, w, h, 0);
    for (let i = 0; i < 70; i++) { // woods
      const cx = R() * w, cy = R() * h, r = 15 + 50 * R();
      x.fillStyle = "rgba(30,44,24,0.92)"; x.beginPath();
      for (let a = 0; a < 6.28; a += 0.3) { const rr = r * (0.6 + 0.6 * n(cx * 0.05 + Math.cos(a) * 2, cy * 0.05 + Math.sin(a) * 2)); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      x.fill();
    }
    // (canvas px = 1024 + 0.256 x, py = 1024 + 0.256 z)
    const P = (v) => 1024 + 0.256 * v;
    // mown grass round the site, soft edged
    // (no canvas filters here: a blur on a 2048 px canvas costs minutes in the software renderer)
    x.fillStyle = "#3c4a2a"; x.fillRect(P(-150), P(-380), P(480) - P(-150), P(380) - P(-380));
    for (let i = 0; i < 4; i++) { x.strokeStyle = `rgba(60,74,42,${0.5 - i * 0.12})`; x.lineWidth = 2; x.strokeRect(P(-150) - i * 2, P(-380) - i * 2, P(480) - P(-150) + i * 4, P(380) - P(-380) + i * 4); }
    for (let i = 0; i < 160; i++) {
      const cx = P(-140 + R() * 610), cy = P(-370 + R() * 740), r = 2 + R() * 8, c = [[66, 79, 44], [54, 67, 42], [74, 79, 51], [58, 74, 43]][i % 4];
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${c},0.6)`); g.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }
    // the town's ground: paving and yards, with gardens
    x.fillStyle = "#5c5f56"; x.fillRect(P(-705), P(-352), P(-138) - P(-705), P(402) - P(-352));
    for (let i = 0; i < 90; i++) { x.fillStyle = R() < 0.5 ? "#4b5d35" : "#53603e"; x.fillRect(P(-700 + R() * 550), P(-350 + R() * 740), 2 + R() * 4, 2 + R() * 4); }
  }, { aniso: 8 });
}

/** A rack's face: perforated door over server faces (front), or cables and power supplies (back). */
function rackFace(R, back) {
  return canvasTex(128, 470, (x, w, h) => {
    x.fillStyle = "#121315"; x.fillRect(0, 0, w, h);
    const u = h / 44;
    for (let k = 2; k < 42;) {
      const sz = R() < 0.6 ? 1 : R() < 0.7 ? 2 : 4, y = h - (k + sz) * u;
      x.fillStyle = back ? "#1d1f22" : ["#2a2d31", "#33373c", "#24272b", "#3a3e44"][Math.floor(R() * 4)];
      x.fillRect(8, y + 1, w - 16, sz * u - 2);
      if (!back) { x.fillStyle = "#4a4f55"; for (let i = 14; i < w - 20; i += 7) x.fillRect(i, y + 3, 3, sz * u - 6); x.fillStyle = "#8d949b"; x.fillRect(w - 22, y + 3, 8, 3); }
      else { x.strokeStyle = ["#2f5f8a", "#d6a21e", "#1d1f22", "#3a6b4f"][Math.floor(R() * 4)]; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(20 + i * 22, y + 4); x.quadraticCurveTo(30 + i * 22, y + sz * u, 10 + i * 24, y + sz * u + 10); x.stroke(); } }
      if (R() < 0.12) k += 1;
      k += sz;
    }
    x.fillStyle = "rgba(255,255,255,0.05)"; for (let i = 0; i < w; i += 4) x.fillRect(i, 0, 1, h);
    x.fillStyle = "#e9e7e0"; x.fillRect(30, 6, 68, 10);
    x.strokeStyle = "#2c2f33"; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
  }, { aniso: 2 });
}

/** Light grey cladding: vertical panels with seams (one tile = 6 m x 9 m). */
function cladTex() {
  const n = noise2(3);
  return canvasTex(384, 576, (x, w, h) => {
    x.fillStyle = "#c3c6c6"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { const v = 186 + Math.round(10 * n(i * 1.7, 2)); x.fillStyle = `rgb(${v},${v + 2},${v + 3})`; x.fillRect(i * 64 + 1, 0, 62, h); }
    x.fillStyle = "rgba(0,0,0,0.25)"; for (let i = 0; i <= 6; i++) x.fillRect(i * 64 - 1, 0, 2, h);
    x.fillStyle = "rgba(0,0,0,0.12)"; for (let j = 1; j < 3; j++) x.fillRect(0, j * 192, w, 2);
    x.fillStyle = "rgba(255,255,255,0.08)"; for (let i = 0; i < 6; i++) x.fillRect(i * 64 + 30, 0, 3, h);
    const g = x.createLinearGradient(0, h - 60, 0, h); g.addColorStop(0, "rgba(60,58,52,0)"); g.addColorStop(1, "rgba(60,58,52,0.22)"); x.fillStyle = g; x.fillRect(0, h - 60, w, 60);
  });
}

/** The wall screen: a map of Sam's city (streets, a river, the cells), one group of cells lit. */
function screenMap(cv) {
  const x = cv.getContext("2d"), w = cv.width, h = cv.height;
  const R = mulberry32(12);
  const size = 46, cols = 16, rows = 11, hw = Math.sqrt(3) * size, hh = 1.5 * size;
  const cells = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push([60 + i * hw + (j % 2 ? hw / 2 : 0), 40 + j * hh]);
  const litC = [w * 0.6, h * 0.45];
  const lit = cells.filter(([cx, cy]) => Math.hypot(cx - litC[0], cy - litC[1]) < size * 2.1);
  const streets = [];
  for (let i = 0; i < 26; i++) streets.push([R() * w, R() * h, R() * Math.PI]);
  const hex = (cx, cy, s) => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; x.lineTo(cx + s * Math.cos(a), cy + s * Math.sin(a)); } x.closePath(); };
  const draw = (k) => {
    x.fillStyle = "#121a22"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#2b3a46"; x.lineWidth = 3;
    for (const [sx, sy, a] of streets) { x.beginPath(); x.moveTo(sx - 900 * Math.cos(a), sy - 900 * Math.sin(a)); x.lineTo(sx + 900 * Math.cos(a), sy + 900 * Math.sin(a)); x.stroke(); }
    x.strokeStyle = "#1f4f6a"; x.lineWidth = 14; x.beginPath(); x.moveTo(0, h * 0.75); x.bezierCurveTo(w * 0.3, h * 0.6, w * 0.5, h * 0.95, w, h * 0.7); x.stroke();
    for (const [cx, cy] of cells) { hex(cx, cy, size * 0.98); x.strokeStyle = "rgba(160,190,200,0.28)"; x.lineWidth = 2; x.stroke(); x.fillStyle = "rgba(200,210,215,0.85)"; x.beginPath(); x.arc(cx, cy, 3.5, 0, 7); x.fill(); }
    if (k > 0) for (const [cx, cy] of lit) { hex(cx, cy, size * 0.98); x.fillStyle = `rgba(14,138,132,${0.6 * k})`; x.fill(); x.strokeStyle = `rgba(160,240,232,${0.9 * k})`; x.lineWidth = 3; x.stroke(); }
    x.fillStyle = "rgba(255,255,255,0.06)"; x.fillRect(0, 0, w, 3);
  };
  draw(0);
  return { draw, lit: [litC[0] / w - 0.5, 0.5 - litC[1] / h] };
}

/** A chain-link fence along a polyline (posts every 3 m, a see-through mesh, a top rail). */
function fence(world, pts, gate) {
  const meshTex = canvasTex(64, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.strokeStyle = "rgba(170,176,180,0.95)"; x.lineWidth = 2.4;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke();
  }, { repeat: true });
  const mm = new THREE.MeshStandardMaterial({ map: meshTex, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
  const postG = [], meshG = [];
  const run = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3));
    for (let i = 0; i <= n; i++) { const k = i / n; postG.push(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6).translate(a[0] + (b[0] - a[0]) * k, 1.3, a[1] + (b[1] - a[1]) * k)); }
    const g = mUV(new THREE.PlaneGeometry(L, 2.4), L / 0.1, 2.4 / 0.1);
    g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2, 1.25, (a[1] + b[1]) / 2); meshG.push(g);
    const r = rod([a[0], 2.5, a[1]], [b[0], 2.5, b[1]], 0.02, MAT.galv, 6); r.updateMatrix(); postG.push(r.geometry.clone().applyMatrix4(r.matrix));
  };
  for (let i = 0; i < pts.length - 1; i++) run(pts[i], pts[i + 1]);
  run(...gate);
  const posts = new THREE.Mesh(mergeGeometries(postG), MAT.galv); posts.castShadow = true; world.add(posts);
  world.add(new THREE.Mesh(mergeGeometries(meshG), mm));
  return { posts };
}
