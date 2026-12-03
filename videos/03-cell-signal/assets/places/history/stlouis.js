// History places: St. Louis, summer 1946. Brick streets in warm late-afternoon light, 1940s cars, people in hats,
// and the city's one big transmitter: a tall mast on top of a stepped stone tower. The first mobile phone service
// used it for the whole city; the radio gear filled a car's trunk (about 36 kg).
//
// Layout (metres): x along the main street (east = +x), z across (south = +z), y up.
//   main street: road z -6..6 (streetcar tracks in the middle), pavements to +-10; cross streets every 100 m in x
//   the transmitter tower: x 528..572, z -58..-14, about 96 m; the mast on top to about 130 m (MASTTOP)
//   the hero car: parked on the south kerb at x = 12, z = 4.85, facing east; its trunk opens (W.car.lid.open(k))
import { THREE, box, cyl, rod, mulberry32, shadows, ORANGE, TEAL, deg, clamp, lerp, sm } from "../../kit/core.js";
import { surf, flat } from "../../kit/load.js";
import { facadeMat, facadeGeo, roofGeo, parapetGeo, fillStrip, newBuckets, roofClutter, mergeGeometries, GROUND, FLOOR } from "../../kit/city.js";
import { daySky } from "../../kit/sky.js";
import { pose } from "../../kit/people.js";
import { car as kitCar } from "../../kit/props.js";
import { shell, ring } from "../../kit/radio.js";
import { M, dressed, periodCar, handset, hash } from "./common.js";
import { shopDayMat } from "./midtown.js";

export const TOWER = { x: 550, z: -36 };

export function buildStLouis(renderer) {
  const R = mulberry32(1946);
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 250, sunEl: 24, sun: 2.7, hemi: 0.4, fogColor: 0x9ba2ae, fogNear: 300, fogFar: 2600, env: 0.75, bg: 0.92 });
  sky.sun.color.set(0xffdcae);
  sky.hemi.color.set(0xf2e2c8); sky.hemi.groundColor.set(0x8a6f55);
  const W = { scene, sun: sky.sun, near: 0.05, far: 6000 };
  const world = new THREE.Group(); scene.add(world);
  const mats = {
    road: surf("asphalt_02", 5, { color: 0x8e8a84 }),
    pave: surf("concrete_pavement", 2.4, { color: 0xd2c8b8 }),
    roof: surf("gravel_concrete", 4, { color: 0xa89f92 }),
    parapet: flat(0x8f6b55, 0.85),
    shop: shopDayMat(),
    clutter: flat(0x8d8378, 0.8),
    ground: flat(0x7a7268, 0.95),
  };
  // ground and streets
  const far = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), mats.ground); far.rotation.x = -Math.PI / 2; far.position.y = -0.05; far.receiveShadow = true; world.add(far);
  const plane = (x0, x1, z0, z1, y, mat, tile) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / tile, uv.getY(i) * (z1 - z0) / tile);
    g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); return g;
  };
  const roads = [], paves = [];
  const XN = 9, ZN = 11;
  const hwz = (m) => (m === 0 ? 10 : 8); // half width of the street at z = 80 m
  for (let m = -ZN; m <= ZN; m++) { const hw = hwz(m), rw = m === 0 ? 6 : 5; roads.push(plane(-XN * 100 - 60, XN * 100 + 60, 80 * m - rw, 80 * m + rw, 0, null, 6)); paves.push(new THREE.BoxGeometry(XN * 200 + 120, 0.15, hw - rw).translate(0, 0.075, 80 * m - (hw + rw) / 2), new THREE.BoxGeometry(XN * 200 + 120, 0.15, hw - rw).translate(0, 0.075, 80 * m + (hw + rw) / 2)); }
  for (let n = -XN; n <= XN; n++) roads.push(plane(100 * n - 5, 100 * n + 5, -ZN * 80 - 60, ZN * 80 + 60, 0.01, null, 6));
  world.add(shadows(new THREE.Mesh(mergeGeometries(roads), mats.road), false, true));
  const pv = new THREE.Mesh(mergeGeometries(paves.map((g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 300, uv.getY(i) * 1.5); return g; })), mats.pave); pv.receiveShadow = true; world.add(pv);
  // streetcar rails down the middle of the main street
  const rails = [];
  // in 20 m pieces: one 1.9 km box, clipped at the camera's near plane, lost depth precision and showed through the car
  for (const zc of [-1.9, 1.9]) for (const s of [-1, 1]) for (let x = -XN * 100 - 60; x < XN * 100 + 60; x += 20) rails.push(new THREE.BoxGeometry(20, 0.03, 0.07).translate(x + 10, 0.02, zc + s * 0.72));
  world.add(shadows(new THREE.Mesh(mergeGeometries(rails), flat(0x9a9894, 0.35, 0.8)), false, true));
  // the blocks: brick buildings, taller near the tower
  const B = newBuckets(); B.clutter = []; const chim = [];
  const foot = [];
  for (let n = -XN; n < XN; n++) for (let m = -ZN; m < ZN; m++) {
    const x0 = 100 * n + 8, x1 = 100 * (n + 1) - 8, z0 = 80 * m + hwz(m), z1 = 80 * (m + 1) - hwz(m + 1);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const dTower = Math.hypot(cx - TOWER.x, cz - TOWER.z), dHero = Math.hypot(cx, cz);
    if (Math.hypot(cx - 250, cz) > 1300) continue;
    if (x0 < TOWER.x && x1 > TOWER.x && z0 < TOWER.z && z1 > TOWER.z) { // the tower's block: low buildings round it
      foot.push(...fillStrip(B, x0, x1, z0, z0 + 14, R, { front: "-z", floors: () => 2, office: false }));
      continue;
    }
    const tall = dTower < 260 ? 5 : dTower < 500 ? 3 : 1;
    const floors = (r) => Math.max(2, Math.round(tall + r() * (tall + 3)));
    const shops = m === 0 || m === -1;
    const sA = fillStrip(B, x0, x1, z0, z0 + 26, R, { front: "-z", floors, office: false, shops: m === 0 });
    const sB = fillStrip(B, x0, x1, z1 - 26, z1, R, { front: "+z", floors, office: false, shops: m === -1 });
    for (const f of [...sA, ...sB]) {
      foot.push(f);
      if (R() < 0.5) roofClutter(B, f, R);
      for (let k = 0; k < 1 + Math.floor(R() * 3); k++) chim.push(new THREE.BoxGeometry(0.8, 2.2, 0.8).translate(f.x + (R() - 0.5) * (f.w - 2), f.h + 1.1, f.z + (R() - 0.5) * (f.d - 2)));
    }
  }
  // shop storeys: the shop texture holds four shopfronts side by side (a quarter of u per 6 m bay)
  B.shop.forEach((g, gi) => { const a = g.attributes.uv, o = Math.floor(hash(gi, 17) * 4) / 4; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * 0.25 + o); });
  // merged in 400 m tiles (not one city-wide mesh each), so the camera and the sun's shadow map can skip what they don't see
  const tiles = {};
  const tileOf = (g) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); return Math.floor((c.x + 2000) / 400) + "," + Math.floor((c.z + 2000) / 400); };
  const putT = (key, mat, geos) => { for (const g of geos || []) { const k = key + "|" + tileOf(g); (tiles[k] ||= { mat, geos: [] }).geos.push(g); } };
  for (const [style, geos] of Object.entries(B.facade)) putT("fac." + style, facadeMat(style), geos);
  putT("shop", mats.shop, B.shop); putT("roof", mats.roof, B.roof); putT("par", mats.parapet, B.parapet);
  putT("clutter", mats.clutter, B.clutter); putT("chim", facadeMat("brick"), chim);
  for (const t of Object.values(tiles)) { const m = new THREE.Mesh(mergeGeometries(t.geos), t.mat); m.castShadow = true; m.receiveShadow = true; world.add(m); }
  W.foot = foot;
  // far off, to the horizon: plain low blocks (one instanced mesh, no shadows), so the haze has a city in it
  {
    const pal = [0x8a5a44, 0x9a8c78, 0x7a6a5a, 0xa89a86, 0x6e5546].map((c) => new THREE.Color(c));
    const list = [];
    for (let n = -26; n < 26; n++) for (let m = -32; m < 32; m++) {
      const cx = 100 * n + 50, cz = 80 * m + 40;
      if (n >= -XN && n < XN && m >= -ZN && m < ZN && Math.hypot(cx - 250, cz) <= 1300) continue; // modelled
      if (Math.hypot(cx - 250, cz) > 2500) continue;
      for (const s of [0, 1]) list.push([cx + (hash(m, n, s) - 0.5) * 16, cz + (s ? -19 : 19), 66 + hash(n, s, m) * 14, 6 + hash(n, m, s) * 22, 24]);
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), list.length);
    const M4 = new THREE.Matrix4();
    list.forEach(([x, z, w, h, d], i) => { M4.makeScale(w, h, d).setPosition(x, 0, z); im.setMatrixAt(i, M4); im.setColorAt(i, pal[i % 5]); });
    world.add(im);
  }
  // ---------- the transmitter tower: a stepped stone tower with a striped lattice mast ----------
  const tw = new THREE.Group(); world.add(tw);
  const stone = facadeMat("cream");
  const steps = [[44, 44, 0, 9], [34, 34, 9, 20], [24, 24, 20, 25], [14, 14, 25, 27]];
  let topY = 0;
  for (const [w, d, f0, f1] of steps) {
    const y0 = f0 === 0 ? 0 : GROUND + (f0 - 1) * FLOOR, y1 = GROUND + (f1 - 1) * FLOOR;
    tw.add(new THREE.Mesh(facadeGeo(w, y1 - y0, d, TOWER.x, TOWER.z, y0, { v0: f0 === 0 ? 0 : 0 }), stone));
    tw.add(new THREE.Mesh(roofGeo(w, d, TOWER.x, TOWER.z, y1), mats.roof), new THREE.Mesh(parapetGeo(w, d, TOWER.x, TOWER.z, y1, 1.1), flat(0xcfc4ae, 0.8)));
    topY = y1;
  }
  shadows(tw);
  // the mast: three legs, red and white bands, a vertical antenna on top
  const mastH = 30, red = [], white = [];
  const legs = [0, 1, 2].map((i) => deg(i * 120 + 30));
  const at = (y, a) => { const r = 2.6 * (1 - y / mastH) + 0.45; return [TOWER.x + r * Math.sin(a), topY + y, TOWER.z + r * Math.cos(a)]; };
  const add = (list, a, b, r) => { const m = rod(a, b, r, null, 6); m.updateMatrix(); list.push(m.geometry.clone().applyMatrix4(m.matrix)); };
  const nb = 10;
  for (let k = 0; k < nb; k++) {
    const y0 = (k / nb) * mastH, y1 = ((k + 1) / nb) * mastH, L = k % 2 ? white : red;
    for (let i = 0; i < 3; i++) {
      const a = legs[i], b = legs[(i + 1) % 3];
      add(L, at(y0, a), at(y1, a), 0.13);
      add(L, at(y0, a), at(y1, b), 0.05); add(L, at(y0, b), at(y1, a), 0.05); add(L, at(y1, a), at(y1, b), 0.06);
    }
  }
  add(red, [TOWER.x, topY + mastH, TOWER.z], [TOWER.x, topY + mastH + 7, TOWER.z], 0.09);
  for (let i = 0; i < 4; i++) { const y = topY + mastH + 1.5 + i * 1.4; add(white, [TOWER.x - 1.1, y, TOWER.z], [TOWER.x + 1.1, y, TOWER.z], 0.04); }
  world.add(shadows(new THREE.Mesh(mergeGeometries(red), flat(0xb3352b, 0.55))), shadows(new THREE.Mesh(mergeGeometries(white), flat(0xeeeae0, 0.55))));
  W.MASTTOP = [TOWER.x, topY + mastH + 6, TOWER.z];
  W.TOWERTOP = topY;
  // ---------- street furniture: lamps, awnings, blade signs ----------
  const furn = new THREE.Group(); world.add(furn);
  // 1940s lamp posts (built in code: an iron post on a fluted base, a glass globe), merged
  const iron = [], globes = [];
  for (let x = -90; x <= 290; x += 28) for (const z of [-6.6, 6.6]) {
    const px = x + (z > 0 ? 14 : 0);
    if (z > 0 && px > -5 && px < 25) continue; // the camera's path beside the hero car
    iron.push(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 10).translate(px, 0.5, z), new THREE.CylinderGeometry(0.055, 0.075, 3.9, 8).translate(px, 2.8, z), new THREE.CylinderGeometry(0.12, 0.09, 0.14, 10).translate(px, 4.8, z), new THREE.ConeGeometry(0.2, 0.18, 10).translate(px, 5.42, z));
    globes.push(new THREE.SphereGeometry(0.2, 14, 10).translate(px, 5.1, z));
  }
  furn.add(new THREE.Mesh(mergeGeometries(iron), flat(0x22262a, 0.5, 0.4)), new THREE.Mesh(mergeGeometries(globes), new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.3, emissive: 0xfff0d0, emissiveIntensity: 0.15 })));
  // a fire hydrant (built in code: a red barrel, a domed bonnet, three outlets)
  {
    const red = flat(0xb8322a, 0.5, 0.2), hyd = new THREE.Group();
    hyd.add(cyl(0.16, 0.17, 0.06, red, 16, 0, 0.03, 0), cyl(0.11, 0.12, 0.5, red, 16, 0, 0.31, 0), cyl(0.135, 0.135, 0.05, red, 16, 0, 0.56, 0));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), red); cap.position.y = 0.585; hyd.add(cap);
    hyd.add(cyl(0.025, 0.035, 0.06, red, 5, 0, 0.71, 0));
    for (const [a, r, y] of [[Math.PI, 0.05, 0.38], [Math.PI / 2, 0.035, 0.42], [-Math.PI / 2, 0.035, 0.42]]) {
      const o = cyl(r, r, 0.1, red, 12, Math.sin(a) * 0.14, y, Math.cos(a) * 0.14); o.rotation.set(Math.PI / 2, 0, 0); o.rotation.y = a; o.rotation.order = "YXZ"; hyd.add(o);
      const c = cyl(r + 0.012, r + 0.012, 0.025, flat(0x8a2620, 0.5, 0.2), 6, Math.sin(a) * 0.19, y, Math.cos(a) * 0.19); c.rotation.order = "YXZ"; c.rotation.set(Math.PI / 2, a, 0); hyd.add(c);
    }
    hyd.position.set(30, 0.15, 6.45); furn.add(hyd);
  }
  const awn = (x, z, w, front, c1, c2) => {
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 32; const x2 = cv.getContext("2d");
    for (let i = 0; i < 8; i++) { x2.fillStyle = i % 2 ? c1 : c2; x2.fillRect(i * 16, 0, 16, 32); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(w / 4, 1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 1.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
    m.position.set(x, 3.3, z - front * 0.85); m.rotation.x = -front * 0.32; m.castShadow = true; furn.add(m);
  };
  const awnC = [["#2f5a3f", "#ece6d6"], ["#8a2f2a", "#ece6d6"], ["#2b4061", "#e4dccb"], ["#7a5a2a", "#efe7d3"]];
  for (let x = -80; x < 300; x += 14) { if (R() < 0.6) { const c = awnC[Math.floor(R() * 4)]; awn(x, 10, 6 + R() * 4, 1, c[0], c[1]); } if (R() < 0.5) { const c = awnC[Math.floor(R() * 4)]; awn(x + 5, -10, 6 + R() * 4, -1, c[0], c[1]); } }
  const blade = (x, z, word, col) => {
    const cv = document.createElement("canvas"); cv.width = 96; cv.height = 384; const c = cv.getContext("2d");
    c.fillStyle = col; c.fillRect(0, 0, 96, 384); c.strokeStyle = "#f1e9d2"; c.lineWidth = 6; c.strokeRect(6, 6, 84, 372);
    c.fillStyle = "#f6eedb"; c.font = "800 58px Georgia, serif"; c.textAlign = "center";
    [...word].forEach((ch, i) => c.fillText(ch, 48, 70 + i * 62));
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4, 1), [flat(0x2b2b2b), flat(0x2b2b2b), flat(0x2b2b2b), flat(0x2b2b2b), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0x000000 }), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })]);
    m.rotation.y = Math.PI / 2; m.position.set(x, 7.5, z); m.castShadow = true; furn.add(m);
  };
  blade(48, 9.3, "HOTEL", "#7a2a24"); blade(-26, -9.3, "DRUGS", "#2b4a3a"); blade(96, 9.3, "CAFE", "#2b3f5a"); blade(150, -9.3, "SHOES", "#6a4a2a");
  shadows(furn);
  // ---------- the hero car: a 1940s sedan with the car phone, its trunk full of radio ----------
  const C = periodCar(0x1f3a2c, "1940s", { whip: true, interior: 0x5a4032, seat: 0x6b4e3a });
  C.group.position.set(12, 0, 4.75); world.add(C.group);
  W.car = C;
  // the radio gear in the trunk: a steel chassis with valves, cans and a front panel facing the opening
  const gear = new THREE.Group();
  const tr = C.trunk, gx = (tr.x0 + tr.x1) / 2, gw = tr.x1 - tr.x0 - 0.06;
  const steel = flat(0x6c7068, 0.45, 0.6), dark = flat(0x2a2c2a, 0.6, 0.3);
  gear.add(box(gw, 0.3, 1.45, steel, gx, tr.y + 0.15, 0));
  gear.add(box(0.02, 0.26, 1.4, dark, tr.x0 + 0.03, tr.y + 0.15, 0));
  for (let i = 0; i < 6; i++) { const k = cyl(0.025, 0.025, 0.02, flat(0x111111, 0.5), 12, tr.x0 + 0.02, tr.y + 0.2, -0.55 + i * 0.22); k.rotation.z = Math.PI / 2; gear.add(k); }
  for (let i = 0; i < 4; i++) { const k = cyl(0.03, 0.03, 0.012, flat(0xe9e1c8, 0.4), 14, tr.x0 + 0.02, tr.y + 0.09, -0.45 + i * 0.3); k.rotation.z = Math.PI / 2; gear.add(k); }
  const glassV = new THREE.MeshStandardMaterial({ color: 0xc9d2d6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false });
  const fil = new THREE.MeshStandardMaterial({ color: 0x552000, emissive: 0xff7a20, emissiveIntensity: 1.4 });
  W.valves = fil;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) {
    const x = tr.x0 + 0.18 + r * ((gw - 0.25) / 2), z = -0.6 + i * 0.2 + (r % 2) * 0.08;
    if (z > 0.66) continue;
    gear.add(cyl(0.028, 0.028, 0.02, dark, 12, x, tr.y + 0.31, z));
    const v = cyl(0.022, 0.022, 0.11, glassV, 12, x, tr.y + 0.375, z); v.castShadow = false; gear.add(v);
    gear.add(cyl(0.006, 0.006, 0.05, fil, 6, x, tr.y + 0.36, z));
  }
  for (let i = 0; i < 4; i++) gear.add(cyl(0.05, 0.05, 0.1, flat(0x9a9c98, 0.4, 0.7), 14, tr.x1 - 0.12, tr.y + 0.35, -0.5 + i * 0.32));
  gear.add(box(0.2, 0.14, 0.3, dark, tr.x1 - 0.14, tr.y + 0.37, 0.5));
  gear.add(rod([tr.x1 - 0.05, tr.y + 0.25, -0.62], [tr.x1 + 0.05, tr.y + 0.5, -0.62], 0.012, flat(0x111111)));
  C.body.add(shadows(gear)); fil && gear.traverse((m) => { if (m.material === glassV) m.castShadow = false; });
  // a handset on the dashboard
  const hs = handset(0x161616); hs.rotation.set(0, 0, Math.PI / 2); hs.position.set(C.dash[0] - 0.05, C.dash[1] + 0.06, 0.15); C.body.add(hs);
  // a man in a hat by the car, a woman walking her way, and people along the pavements
  W.people = [];
  const suits = [0x3b3a36, 0x4a4235, 0x2f3540, 0x5a5246, 0x34302c];
  for (let i = 0; i < 26; i++) {
    const woman = i % 3 === 1;
    const p = woman ? dressed({ seed: 600 + i * 7, skirt: [0x5a2f35, 0x2f4a5a, 0x6a5a3a][i % 3], top: [0xd8cdb8, 0x8a6a5a, 0xb8c0c8][i % 3], legs: 0xd9b89a, hat: i % 2 ? 0x3a2a2a : undefined, longHair: true })
      : dressed({ seed: 600 + i * 7, suit: suits[i % 5], tie: [0x6e2230, 0x2b3a5a, 0x5a4a20][i % 3], hat: [0x3a3530, 0x4a4030, 0x2a2a2c][i % 3] });
    // six lanes (three each side), one direction and one speed per lane, so nobody walks through anybody
    const li = i % 6, k = Math.floor(i / 6);
    p.lane = (li % 2 ? 1 : -1) * (7.3 + (li >> 1) * 0.6);
    p.speed = (1.15 + (li >> 1) * 0.08) * ((li >> 1) % 2 ? 1 : -1);
    p.x0 = -60 + k * 55 + li * 9;
    world.add(p); W.people.push(p);
  }
  // traffic: 1940s cars both ways
  W.cars = [0x1d1d1f, 0x3a4a3a, 0x5a2a24, 0x2a3a5a, 0x6a6458, 0x1d1d1f, 0x4a3a2a, 0x22303a].map((c, i) => { const v = kitCar(c, "1940s"); v.dir = i % 2 ? 1 : -1; v.x0 = -300 + i * 95; world.add(v); return v; });
  W.parked = [-30, -18, 26, 40, 58, 74].map((x, i) => { const v = kitCar([0x1d1d1f, 0x5a5048, 0x2f3a2a, 0x3a2a2a, 0x22303a, 0x1d1d1f][i], "1940s"); v.position.set(x, 0, i % 2 ? 4.8 : -4.8); v.rotation.y = i % 2 ? 0 : Math.PI; world.add(v); return v; });
  // radio: the one wide ring from the mast
  const fx = new THREE.Group(); scene.add(fx);
  W.ring = shell(TEAL); fx.add(W.ring);
  W.ring.material.depthTest = false; // drawn over the buildings, like the honeycomb overlays: from the street the ring would be hidden

  W.flat = ring(TEAL, { width: 0.04 }); fx.add(W.flat);
  /** Hide walkers farther than r metres from point p (and traffic farther than rt): they would be specks in the haze. */
  W.cull = (p, r = 150, rt = 3 * r) => {
    for (const q of W.people) if (q.visible && Math.hypot(q.position.x - p[0], q.position.z - p[2]) > r) q.visible = false;
    for (const v of [...W.cars, ...W.parked]) if (v.visible && Math.hypot(v.position.x - p[0], v.position.z - p[2]) > rt) v.visible = false;
  };
  W.reset = (t) => {
    for (const p of W.people) {
      let x = p.x0 + p.speed * t; x = ((x + 80) % 260 + 260) % 260 - 80;
      p.position.set(x, 0.15, p.lane); p.rotation.y = p.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
      pose(p, "walk", Math.abs(p.speed) * t / 1.45 + p.x0 * 0.31); p.visible = true;
    }
    for (const c of W.cars) {
      let x = c.x0 + c.dir * 9 * t; x = ((x + 400) % 800 + 800) % 800 - 400;
      c.position.set(x, 0, c.dir > 0 ? 2.6 : -2.6); c.rotation.y = c.dir > 0 ? 0 : Math.PI; c.visible = true;
    }
    for (const v of W.parked) v.visible = true;
    C.lid.open(0);
    W.ring.set(1, 0); W.flat.set(1, 0);
    W.sun.focus([20, 5, 0], 70);
  };
  return W;
}
