// Downtown (S085, S086): tall buildings on a street grid, small cells drawn on the streets (hexagons about 250 m
// across, the same 7-colour reuse), and a lamp post with a small cell (a grey canister) on the hero street.
// The hero street runs along x at z = 0 (road z -7..7, pavements to +-11). Blocks are 110 m x 70 m between streets
// 22 m wide. The lamp post with the small cell stands on the north pavement at (LAMP.x, LAMP.z).
import { THREE, mulberry32, deg, clamp, ORANGE, TEAL, M, bake, merged, vcMat, hexLayout, hexOverlay, skyDome, instanced } from "./common.js";
import { daySky } from "../../kit/sky.js";
import { surf, flat, model, A } from "../../kit/load.js";
import { facadeMat, facadeGeo, roofGeo, parapetGeo, fillStrip, flushBuckets, newBuckets, roadTex, roofClutter, mergeGeometries, GROUND, FLOOR } from "../../kit/city.js";
import { smallCell, car, tree } from "../../kit/props.js";
import { person, pose } from "../../kit/people.js";

export const LAMP = { x: 6, z: -9.2 }, CELL_TOP = 4.35; // the top of the small cell, on the pole just under the lantern's arms
const BX = 110, BZ = 70, ST = 22;

export function buildDowntown(renderer) {
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 140, fogNear: 600, fogFar: 4200, hemi: 0.5 });
  const W = { scene, sky, sun: sky.sun, near: 0.1, far: 9000 };
  W.dome = skyDome(scene, sky);
  const R = mulberry32(91);
  const world = new THREE.Group(); scene.add(world);
  const mats = {
    road: new THREE.MeshStandardMaterial({ map: roadTex(14), roughness: 0.92 }),
    pave: surf("concrete_pavement", 2.5),
    roof: surf("gravel_concrete", 4, { color: 0xb8b6b0 }),
    parapet: flat(0x9c9a94, 0.85),
    shop: facadeMat("shop", { sign: "#2c3e50" }),
    clutter: flat(0xb5b8ba, 0.6, 0.3),
  };
  // ---------- the ground: roads everywhere, raised pavement slabs round each block ----------
  const far = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), surf("asphalt_02", 6, { color: 0x8a8a8a }));
  far.rotation.x = -Math.PI / 2; far.receiveShadow = true; world.add(far);
  // the hero street with lane markings (x -700..700)
  {
    const gg = new THREE.PlaneGeometry(1400, 14); gg.rotateX(-Math.PI / 2);
    const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1400 / 12, uv.getY(i));
    const m = new THREE.Mesh(gg, mats.road); m.position.y = 0.01; m.receiveShadow = true; world.add(m);
  }
  const slabs = [], B = newBuckets(); B.clutter = [];
  const blocks = [];
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    const x0 = i * (BX + ST) + ST / 2 - (BX + ST) / 2, z0 = j * (BZ + ST) + 11 - (j <= -1 ? 0 : 0);
    const zz0 = j >= 0 ? j * (BZ + ST) + 11 : j * (BZ + ST) + 11 - 0;
    const bz0 = zz0, bz1 = bz0 + BZ;
    const cx = x0 + BX / 2, cz = (bz0 + bz1) / 2;
    const dist = Math.hypot(cx, cz);
    if (dist > 900) continue;
    blocks.push([x0, x0 + BX, bz0, bz1]);
    // pavement slab 4 m round the block
    const sg = new THREE.BoxGeometry(BX + 8, 0.15, BZ + 8); const su = sg.attributes.uv; for (let k = 0; k < su.count; k++) su.setXY(k, su.getX(k) * (BX + 8) / 2.5, su.getY(k) * (BZ + 8) / 2.5);
    slabs.push(sg.translate(cx, 0.075, cz));
    const tall = dist < 420;
    const floors = (r) => Math.max(4, Math.round(tall ? 10 + r() * 30 * (1 - dist / 600) + r() * 8 : 5 + r() * 9));
    const hero = j === 0 || j === -1;
    const fA = fillStrip(B, x0, x0 + BX, bz0, bz0 + 30, R, { front: "-z", floors, shops: hero && j === 0 });
    const fB = fillStrip(B, x0, x0 + BX, bz1 - 30, bz1, R, { front: "+z", floors, shops: hero && j === -1 });
    for (const f of [...fA, ...fB]) if (R() < 0.6) roofClutter(B, f, R);
  }
  W.blocks = blocks;
  const sm = new THREE.Mesh(mergeGeometries(slabs), mats.pave); sm.receiveShadow = true; world.add(sm);
  const built = flushBuckets(world, B, mats);
  const cl = new THREE.Mesh(mergeGeometries(B.clutter), mats.clutter); cl.castShadow = cl.receiveShadow = true; world.add(cl);

  // ---------- the small cells on the streets: hexagons 250 m across (size 144 m), 7-colour reuse ----------
  const lay = hexLayout(144, 9, 9, 40, -30);
  W.lay = lay;
  W.hex = hexOverlay(lay, { y: 0.32, width: 3.2 }); W.hex.setWidth(0.0028, 0.6);
  W.hex.line.material.depthTest = false; // the outlines read over the roofs from above; the fills stay on the streets
  world.add(W.hex);

  // ---------- street furniture on the hero street ----------
  const furn = new THREE.Group(); world.add(furn);
  W.lamps = [];
  // the Poly Haven lamp is 30,600 triangles and the renderer is software: the real model within 40 m of the hero
  // lamp, a simple one of the same size and colour (about 150 triangles) further off
  const simple = [];
  for (let x = -154; x <= 160; x += 32) for (const z of [-9.2, 9.2]) {
    if (x > -60 && x < 60 && Math.abs(x - LAMP.x) < 2 && z < 0) continue;
    const lx = x + (z > 0 ? 16 : 0);
    if (Math.hypot(lx - LAMP.x, z - LAMP.z) > 40) { simple.push({ x: lx, y: 0.15, z, s: 1, sx: 1, r: z > 0 ? Math.PI : 0 }); continue; }
    const l = model("street_lamp_01", 1.6); l.position.set(lx, 0.15, z); l.rotation.y = z > 0 ? Math.PI : 0; furn.add(l);
  }
  {
    const c = 0x1d2024, parts = [
      bake(new THREE.CylinderGeometry(0.17, 0.21, 0.9, 8), c, [0, 0.45, 0]), bake(new THREE.CylinderGeometry(0.06, 0.1, 4.3, 8), c, [0, 3.0, 0]),
      bake(new THREE.BoxGeometry(0.9, 0.05, 0.05), c, [0, 4.42, 0]), bake(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 6), c, [0, 4.95, 0]),
      bake(new THREE.CylinderGeometry(0.3, 0.19, 0.75, 6), 0x2a2e33, [0, 5.5, 0]), bake(new THREE.ConeGeometry(0.36, 0.38, 6), c, [0, 6.05, 0]),
      bake(new THREE.SphereGeometry(0.07, 6, 4), c, [0, 6.32, 0]),
    ];
    furn.add(instanced(merged(parts), vcMat(0.45, 0.6), simple, 3, { tint: false }));
  }
  // the hero lamp post (same model) with the small cell on its pole
  const hero = model("street_lamp_01", 1.6); hero.position.set(LAMP.x, 0.15, LAMP.z); furn.add(hero);
  const sc = smallCell(); sc.position.set(LAMP.x, CELL_TOP - 0.35, LAMP.z); furn.add(sc); W.smallCell = sc;
  // its feed: a short conduit down the pole and a little power box
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 0.22), M(0x7f8386, 0.5, 0.3)); box.position.set(LAMP.x, 2.8, LAMP.z - 0.2); box.castShadow = true; furn.add(box);
  for (let x = -150; x <= 150; x += 22) for (const z of [-10.4, 10.4]) { if (Math.abs(x - LAMP.x) < 6 && z < 0) continue; if (R() < 0.35) continue; const t = tree(6 + R() * 2, Math.floor(R() * 100)); t.position.set(x + 7, 0.15, Math.sign(z) * 7.9); furn.add(t); }
  // cars on the hero street (moving), people on the pavements
  W.cars = [];
  const colors = [0x3a5f8a, 0xb8b8b4, 0x232528, 0x8a2d2d, 0xd7d2c4, 0x4a5a4a, 0x5d6d7d];
  for (let i = 0; i < 12; i++) { const c = car(colors[i % colors.length]); c.lane = i % 2 ? 1 : -1; c.x0 = -400 + i * 67 + R() * 20; c.v = 7 + R() * 4; furn.add(c); W.cars.push(c); }
  W.people = [];
  for (let i = 0; i < 16; i++) { const p = person({ seed: 300 + i * 13 }); p.side = i % 2 ? 1 : -1; p.x0 = -60 + i * 9 + R() * 5; p.v = (R() < 0.5 ? -1 : 1) * (1.1 + R() * 0.4); p.zz = p.side * (8.0 + R() * 1.6); furn.add(p); W.people.push(p); }

  W.reset = (t, S) => {
    W.hex.setFill(0); W.hex.setLine(0);
    for (const c of W.cars) {
      const L = 900, x = (((c.x0 + c.lane * c.v * t) % L) + L) % L - L / 2;
      c.position.set(x, 0.01, c.lane * 3.4); c.rotation.y = c.lane > 0 ? 0 : Math.PI;
    }
    for (const p of W.people) {
      const L = 200, x = (((p.x0 + p.v * t) % L) + L) % L - 100;
      p.position.set(x, 0.15, p.zz); p.rotation.y = p.v > 0 ? Math.PI / 2 : -Math.PI / 2; pose(p, "walk", (x * Math.sign(p.v)) / 1.4);
      p.visible = !(Math.abs(x - LAMP.x) < 1.2 && Math.abs(p.zz - LAMP.z) < 1.2);
    }
    W.sun.focus([LAMP.x, 4, LAMP.z], 40);
  };
  W.beforeRender = (S) => { W.dome.follow(S.camera); };
  return W;
}
