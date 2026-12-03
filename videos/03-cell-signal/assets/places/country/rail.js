// The train line (layer two: the handoff). Flat farmland with a double-track high-speed line along x (z = 0),
// a station at the edge of Sam's city (x = -7000), and the honeycomb of rural cells laid over it.
//
// The honeycomb: hex size 680 m (cells 1,178 m across, so at 300 km/h the train crosses one every 14 s), 21 x 9
// cells, the track running through the centres of the middle row. Every site is a 40 m lattice tower with three
// panels at the corner where its three cells meet (hexLayout in common.js). The story's handoff is from cell A
// (x -1178..0, served by tower A, 680 m north of the track) to cell B (x 0..1178, served by tower B, 340 m south).
// Signal strength is worked out from distance and each panel's beam, so the meters, the report, the jump and every
// later handoff happen where the numbers say they do.
//
// Train positions (the front tip, x), all from the cues so they move with the voice:
//   S127: at the platform, pulling out.  S129-S135: 30 m/s, the report (B 3 dB above A) on "reports it", the jump
//   on "told to jump".  S136-S137: time-lapse, 300 km/h shown 10x faster, from where the story left off.
import { THREE, mulberry32, deg, clamp, ORANGE, TEAL, M, bake, bakeRod, merged, vcMat, makeFields, paintFields, canvasTex, withDetail, groundPlane, treeGeo, instanced, latticeGeo, hexLayout, hexOverlay, hexOne, ribbon, bakeHouse, noise2, fbm, skyDome, beam, farPole } from "./common.js";
import { daySky } from "../../kit/sky.js";
import { A, surf, flat } from "../../kit/load.js";
import { link, streak, shell } from "../../kit/radio.js";
import { person, pose } from "../../kit/people.js";
import { buildTrain, SAM_SEAT } from "./train.js";

export const HEX = 680, TOWER_H = 40, STATION_X = -7000, TRACK_Z = 2.4, RAIL_Y = 1.0;
export const STORY_V = 30, FAST_V = 300 / 3.6, LAPSE = 10;

export function buildRail(renderer) {
  const C = window.CUES;
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 160, fogNear: 1500, fogFar: 9000, hemi: 0.45 });
  const W = { scene, sky, sun: sky.sun, far: 60000, near: 0.3 };
  W.dome = skyDome(scene, sky);
  const world = new THREE.Group(); scene.add(world);
  const R = mulberry32(31);

  // ---------- the honeycomb and its towers ----------
  const lay = hexLayout(HEX, 21, 9, Math.sqrt(3) * HEX / 2, 0);
  W.lay = lay;
  const trackCells = lay.cells.filter((c) => Math.abs(c.z) < 1).sort((a, b) => a.x - b.x);
  W.trackCells = trackCells;
  const cellA = trackCells.find((c) => Math.abs(c.x + lay.w / 2) < 1), cellB = trackCells.find((c) => Math.abs(c.x - lay.w / 2) < 1);
  W.cellA = cellA; W.cellB = cellB;
  const towerA = cellA.site, towerB = cellB.site;
  W.towerA = towerA; W.towerB = towerB;

  // ---------- ground: painted fields, the city patch, outer hills ----------
  const X0 = -18000, X1 = 22000, Z0 = -10000, Z1 = 10000;
  const fields = makeFields(X0, X1, Z0, Z1, 7, { maxSide: 700 });
  const paint = paintFields(fields, X0, X1, Z0, Z1, 4096, 8);
  const g = paint.ctx;
  // the track corridor (ballast-grey strip and a grass verge), farm roads, the city around the station
  const [ux0, vz0] = paint.toPx(X0, -14), [ux1, vz1] = paint.toPx(X1, 14);
  g.fillStyle = "#6f7a5a"; g.fillRect(ux0, vz0, ux1 - ux0, vz1 - vz0);
  g.fillStyle = "#8a8678"; { const [a, b] = paint.toPx(X0, -7), [c, d] = paint.toPx(X1, 7); g.fillRect(a, b, c - a, d - b); }
  const city = { x0: -10600, x1: -6200, z0: -2600, z1: 2600 };
  { const [a, b] = paint.toPx(city.x0, city.z0), [c, d] = paint.toPx(city.x1, city.z1); g.fillStyle = "#8e8c86"; g.fillRect(a, b, c - a, d - b); }
  g.strokeStyle = "#a39a86"; g.lineWidth = Math.max(1, paint.sx * 6);
  const roads = [];
  for (let i = 0; i < 26; i++) { // farm roads: mostly north-south lanes, a few east-west
    const x = X0 + 600 + i * 1500 + (R() - 0.5) * 500;
    const pts = [];
    for (let z = Z0; z <= Z1; z += 500) pts.push([x + Math.sin(z / 1300 + i) * 140, z]);
    roads.push(pts);
    g.beginPath(); pts.forEach(([px, pz], k) => { const [u, v] = paint.toPx(px, pz); k ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke();
  }
  const mainTex = canvasTex(paint.canvas, { aniso: 8 });
  const groundMat = withDetail(new THREE.MeshStandardMaterial({ map: mainTex, roughness: 0.95 }), "sparse_grass", 3, 0.6, 600);
  const ground = groundPlane(X0, X1, Z0, Z1, groundMat);
  world.add(ground);
  // the outer land (rolling hills beyond the farmland, under the fog)
  const n2 = noise2(5);
  const hill = (x, z) => {
    const dx = Math.max(0, Math.abs(x - 2000) - 19000), dz = Math.max(0, Math.abs(z) - 9000);
    const d = Math.hypot(dx, dz);
    return d <= 0 ? -1 : -1 + clamp(d / 6000) * (120 + 380 * fbm(n2, x / 9000, z / 9000, 3));
  };
  const outer = groundPlane(-90000, 90000, -90000, 90000, withDetail(new THREE.MeshStandardMaterial({ color: 0x7c8f58, roughness: 0.95 }), "sparse_grass", 20, 0.4, 3000), 180, 180, hill);
  world.add(outer);

  // ---------- trees along the hedgerows near the line, farmsteads ----------
  const spots = [];
  for (const f of fields) {
    if (!f.hedge) continue;
    for (let i = 0; i < f.poly.length; i++) {
      const a = f.poly[i], b = f.poly[(i + 1) % f.poly.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L; s += 22 + R() * 26) {
        const x = a[0] + (b[0] - a[0]) * (s / L), z = a[1] + (b[1] - a[1]) * (s / L);
        if (Math.abs(z) > 1700 || Math.abs(z) < 30 || x < -9500 || x > 16000) continue;
        if (x < city.x1 + 200 && x > city.x0 - 400 && Math.abs(z) < city.z1 + 300) continue;
        if (R() < 0.45) continue;
        spots.push({ x: x + (R() - 0.5) * 4, z: z + (R() - 0.5) * 4, s: 9 + R() * 9, sx: 8 + R() * 8 });
      }
    }
  }
  // small woods
  for (let i = 0; i < 46; i++) {
    const cx = -5500 + R() * 21000, cz = (R() < 0.5 ? -1 : 1) * (150 + R() * 1500);
    for (let k = 0; k < 16; k++) spots.push({ x: cx + (R() - 0.5) * 140, z: cz + (R() - 0.5) * 110, s: 11 + R() * 8, sx: 10 + R() * 7 });
  }
  W.treeCount = spots.length;
  W.trees = instanced(treeGeo(3, 0x52703a, 2), vcMat(0.9, 0, { flatShading: true }), spots, 4);
  world.add(W.trees);
  const farm = [];
  for (let i = 0; i < 46; i++) {
    const x = -5600 + R() * 25000, z = (R() < 0.5 ? -1 : 1) * (120 + R() * 2600), rot = R() * 3;
    farm.push(bakeHouse(x, z, 10 + R() * 6, 8 + R() * 3, 5 + R() * 2, 0xe2dccd, [0x7a3b2e, 0x5b5f63, 0x8a4a33][i % 3], rot));
    farm.push(bakeHouse(x + 18 * Math.cos(rot), z - 18 * Math.sin(rot), 26 + R() * 8, 13, 6.5, [0x8b3a2b, 0x6a6e70, 0x9a8a6a][i % 3], 0x4f5356, rot));
  }
  const farmMesh = new THREE.Mesh(merged(farm), vcMat(0.85)); farmMesh.castShadow = farmMesh.receiveShadow = true; world.add(farmMesh);

  // ---------- the city around the station ----------
  const cityParts = [];
  for (let bx = city.x0; bx < city.x1; bx += 130) for (let bz = city.z0; bz < city.z1; bz += 110) {
    if (Math.abs(bz + 55) < 120) continue; // keep the railway corridor clear
    const n = 2 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const w = 22 + R() * 30, d = 18 + R() * 26, h = 10 + R() * (Math.hypot(bx + 8400, bz) < 1400 ? 40 : 18);
      const x = bx + 15 + R() * (100 - w), z = bz + 12 + R() * (80 - d);
      cityParts.push(bake(new THREE.BoxGeometry(w, h, d), [0xcfc8b8, 0xb8b4ac, 0xd9d2c3, 0x9ea3a8, 0xc2b49c][Math.floor(R() * 5)], [x + w / 2, h / 2, z + d / 2]));
      cityParts.push(bake(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4), 0x8e8b85, [x + w / 2, h + 0.3, z + d / 2]));
    }
  }
  const cityMesh = new THREE.Mesh(merged(cityParts), withWindows(vcMat(0.8))); cityMesh.castShadow = cityMesh.receiveShadow = true; world.add(cityMesh);

  // ---------- the railway ----------
  const RX0 = -12500, RX1 = 21000, RL = RX1 - RX0;
  const ballast = surf("gravel_concrete", 3, { color: 0x9a968c });
  for (const side of [-1, 1]) { // the sloped sides of the embankment, UVs in metres
    const g = new THREE.PlaneGeometry(RL, 1.6);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * RL, uv.getY(i) * 1.6);
    const m = new THREE.Mesh(g, ballast);
    m.rotation.set(-side * deg(60), side < 0 ? Math.PI : 0, 0);
    m.rotation.order = "YXZ"; m.rotation.set(-deg(60), side < 0 ? Math.PI : 0, 0);
    m.position.set((RX0 + RX1) / 2, 0.4, side * (6.5 + 0.4 / Math.tan(deg(30))));
    m.receiveShadow = true; world.add(m);
  }
  { // sleepers: a texture on the top of the bed, 0.6 m pitch
    const c = document.createElement("canvas"); c.width = 32; c.height = 512; const x = c.getContext("2d");
    x.fillStyle = "#77736b"; x.fillRect(0, 0, 32, 512);
    for (const zc of [-TRACK_Z, TRACK_Z]) { const v0 = (zc + 6.5 - 1.3) / 13 * 512, v1 = (zc + 6.5 + 1.3) / 13 * 512; x.fillStyle = "#b3aea4"; x.fillRect(4, v0, 13, v1 - v0); }
    const t = canvasTex(c, { wrap: true }); t.repeat.set(RL / 0.6, 1);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(RL, 13), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
    top.rotation.x = -Math.PI / 2; top.position.set((RX0 + RX1) / 2, 0.805, 0); top.receiveShadow = true; world.add(top);
  }
  const railMat = M(0xb9bcbe, 0.35, 0.85);
  for (const zc of [-TRACK_Z, TRACK_Z]) for (const s of [-0.7175, 0.7175]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(RL, 0.17, 0.08), railMat); r.position.set((RX0 + RX1) / 2, 0.9, zc + s); r.receiveShadow = true; world.add(r);
  }
  // catenary: masts every 60 m on both sides with an arm over each track, and the wires
  {
    const mast = merged([
      bake(new THREE.BoxGeometry(0.3, 8.2, 0.3), 0x9a9ea2, [0, 4.1 + 0.8, 0]),
      bakeRod([0, 8.0, 0], [0, 8.0, -4.4], 0.06, 0x9a9ea2), bakeRod([0, 6.8, 0], [0, 8.0, -3.2], 0.05, 0x9a9ea2),
      bake(new THREE.BoxGeometry(0.06, 1.2, 0.06), 0x6d7175, [0, 7.35, -3.6]),
    ]);
    const sp = [], sn = [];
    for (let x = RX0; x < RX1; x += 60) { sp.push({ x, y: 0, z: 6.0, s: 1, sx: 1, r: 0 }); sn.push({ x: x + 30, y: 0, z: -6.0, s: 1, sx: 1, r: Math.PI }); }
    const mm = vcMat(0.5, 0.5);
    world.add(instanced(mast, mm, sp, 1, { tint: false }), instanced(mast, mm, sn, 2, { tint: false }));
    const wire = M(0x3b3e42, 0.5, 0.6);
    for (const zc of [-TRACK_Z, TRACK_Z]) for (const y of [6.72, 7.95]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, RL, 4), wire); w.rotation.z = Math.PI / 2; w.position.set((RX0 + RX1) / 2, y, zc); world.add(w);
    }
  }
  // the station: two platforms with canopies, a building, a footbridge
  {
    const sp = [];
    const PL0 = STATION_X - 320, PL1 = STATION_X + 220;
    for (const s of [-1, 1]) {
      sp.push(bake(new THREE.BoxGeometry(PL1 - PL0, 1.1, 5), 0xc9c6bd, [(PL0 + PL1) / 2, 0.55, s * 6.65]));
      sp.push(bake(new THREE.BoxGeometry(PL1 - PL0, 0.06, 0.5), 0xe3c23a, [(PL0 + PL1) / 2, 1.13, s * 4.65])); // the yellow line
      for (let x = PL0 + 20; x < PL1 - 20; x += 12) sp.push(bake(new THREE.BoxGeometry(0.3, 4.2, 0.3), 0x5d6267, [x, 3.1, s * 7.4]));
      sp.push(bake(new THREE.BoxGeometry(PL1 - PL0 - 40, 0.35, 6.5), 0xdfe2e4, [(PL0 + PL1) / 2, 5.3, s * 6.7], [s * deg(4), 0, 0]));
      for (let x = PL0 + 40; x < PL1 - 40; x += 36) { sp.push(bake(new THREE.BoxGeometry(0.12, 1.6, 0.12), 0x3a3d40, [x, 1.9, s * 5.4]), bake(new THREE.BoxGeometry(1.6, 0.5, 0.08), 0x23313d, [x, 2.9, s * 5.4])); }
    }
    sp.push(bake(new THREE.BoxGeometry(70, 9, 22), 0xbfc3c4, [STATION_X - 60, 4.5, -22]));
    sp.push(bake(new THREE.BoxGeometry(72, 0.8, 24), 0x8f9496, [STATION_X - 60, 9.4, -22]));
    sp.push(bake(new THREE.BoxGeometry(66, 3.2, 0.2), 0x2d3a45, [STATION_X - 60, 3.2, -10.95]));
    // footbridge
    sp.push(bake(new THREE.BoxGeometry(4, 2.6, 30), 0xb9bdc0, [STATION_X + 120, 9.6, 0]));
    for (const s of [-1, 1]) sp.push(bake(new THREE.BoxGeometry(4, 9, 4), 0xa9adb0, [STATION_X + 120, 4.5, s * 13]));
    const st = new THREE.Mesh(merged(sp), vcMat(0.6, 0.1)); st.castShadow = st.receiveShadow = true; world.add(st);
    W.platformPeople = [];
    for (let i = 0; i < 5; i++) {
      const p = person({ seed: 600 + i * 17 }); pose(p, i % 3 ? "stand" : "phoneLook");
      p.position.set(STATION_X + 40 + i * 21 + R() * 6, 1.1, (i % 2 ? -1 : 1) * (6.0 + R() * 1.2)); p.rotation.y = (i % 2 ? 0 : Math.PI) + (R() - 0.5) * 1.2;
      world.add(p); W.platformPeople.push(p);
    }
  }

  // ---------- towers at every site ----------
  const tGeo = latticeGeo(TOWER_H);
  const tMat = vcMat(0.55, 0.45);
  const others = lay.sites.filter((s) => s !== towerA && s !== towerB);
  W.towerField = instanced(tGeo, tMat, others.map((s) => ({ x: s.x, y: 0, z: s.z, s: 1, sx: 1, r: 0 })), 9, { tint: false });
  world.add(W.towerField);
  // what the masts look like from kilometres up (the lattice rods are thinner than a pixel there)
  W.poles = farPole(TOWER_H, lay.sites); world.add(W.poles);
  W.leds = [];
  for (const s of [towerA, towerB]) {
    const t = new THREE.Mesh(tGeo, tMat); t.position.set(s.x, 0, s.z); t.castShadow = t.receiveShadow = true; world.add(t);
    s.mesh = t; s.leds = [];
    for (let i = 0; i < 3; i++) {
      const az = deg(i * 120);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x0a2a28, emissive: TEAL, emissiveIntensity: 0.15 }));
      led.position.set(s.x + 0.837 * Math.sin(az) + 0.16 * Math.cos(az), TOWER_H - 2.45, s.z + 0.837 * Math.cos(az) - 0.16 * Math.sin(az));
      led.rotation.y = az; world.add(led); s.leds.push(led);
    }
    // an equipment cabinet and a fence at the foot
    const cab = new THREE.Mesh(merged([bake(new THREE.BoxGeometry(2.2, 2, 1.2), 0xd2d4d0, [5, 1, 4]), bake(new THREE.BoxGeometry(14, 0.12, 14), 0x8f8d86, [0, 0.06, 0])]), vcMat(0.6, 0.2));
    cab.position.set(s.x, 0, s.z); cab.castShadow = cab.receiveShadow = true; world.add(cab);
  }

  // ---------- the honeycomb overlay, highlights, route and ticks ----------
  W.hex = hexOverlay(lay, { y: 1.5, width: 14 }); W.hex.setWidth(0.0026, 0.8); world.add(W.hex);
  W.hiA = hexOne(HEX, { width: 22 }); W.hiA.setWidth(0.0045, 1.6); W.hiA.position.set(cellA.x, 1.7, cellA.z); world.add(W.hiA);
  W.hiB = hexOne(HEX, { width: 22 }); W.hiB.setWidth(0.0045, 1.6); W.hiB.position.set(cellB.x, 1.7, cellB.z); world.add(W.hiB);

  // ---------- signal model (dBm at the phone from a site's panel facing a cell) ----------
  const panelAz = (cell) => [0, 120, 240][cell.panel];
  const power = (cell, x, z = TRACK_Z) => {
    const s = cell.site, dx = x - s.x, dz = z - s.z;
    const d = Math.max(30, Math.hypot(dx, dz)) / 1000;
    let off = Math.abs(((Math.atan2(dx, dz) * 180) / Math.PI - panelAz(cell) + 540) % 360 - 180);
    const gain = -Math.min(12 * (off / 65) ** 2, 22);
    return 46 + 15 - (128.1 + 37.6 * Math.log10(d)) + gain;
  };
  W.power = power;
  // the handoff points: for each pair of neighbouring cells on the track, where the next is 3 dB above the current
  const handoffs = [];
  for (let i = 0; i < trackCells.length - 1; i++) {
    const a = trackCells[i], b = trackCells[i + 1];
    let x = (a.x + b.x) / 2 - 300;
    while (x < b.x && power(b, x) - power(a, x) < 3) x += 2;
    handoffs.push({ x, from: a, to: b, boundary: (a.x + b.x) / 2 });
  }
  W.handoffs = handoffs;
  const hAB = handoffs.find((h) => h.from === cellA);
  W.hAB = hAB;
  const pRef = (() => { let x = hAB.boundary - 200; while (power(cellB, x) < power(cellA, x)) x += 1; return power(cellA, x); })();
  W.meter = (x) => ({ cur: clamp(0.5 + (power(cellA, x) - pRef) / 14, 0.04, 0.97), next: clamp(0.5 + (power(cellB, x) - pRef) / 14, 0.04, 0.97), margin: 3 / 14 });

  // the route behind the train (orange) and the ticks at every handoff
  W.route = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 10), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  W.route.renderOrder = 9; W.route.visible = false; world.add(W.route);
  W.ticks = handoffs.map((h) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(26, 0.3, 140), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 1, depthWrite: false, toneMapped: false }));
    t.position.set(h.x, 2.2, TRACK_Z); t.renderOrder = 10; t.visible = false; world.add(t); return t;
  });

  // ---------- the train ----------
  const T = buildTrain();
  W.train = T.group; W.train.position.set(0, RAIL_Y, TRACK_Z); world.add(W.train);
  W.trainLen = T.length;

  // timeline (front tip x as a function of film time)
  const tRep = C.s131_reports ?? C.S131 + 1.6, tJump = C.s133_jump ?? C.S133 + 0.9;
  const samOff = SAM_SEAT.x; // Sam's seat is 92 m behind the tip
  // the phone reports when Sam's seat reaches the A->B handoff point
  const xRepFront = hAB.x - samOff;
  W.tRep = tRep; W.tJump = tJump;
  const t136 = C.S136;
  const storyX = (t) => xRepFront + STORY_V * (t - tRep);
  const x136 = storyX(t136);
  W.xAt = (t) => {
    if (t < C.S128) { // pulling out of the station: 0.5 m/s^2 from rest, 2 s before the shot
      const tt = Math.max(0, t - (C.S127 - 2.2));
      return STATION_X + 170 + 0.25 * tt * tt;
    }
    if (t < t136) return storyX(t);
    return x136 + FAST_V * LAPSE * (t - t136);
  };
  W.speedAt = (t) => (t < C.S128 ? 0.5 * Math.max(0, t - (C.S127 - 2.2)) : t < t136 ? STORY_V : FAST_V);
  W.phoneAt = (x) => [x + SAM_SEAT.x, RAIL_Y + SAM_SEAT.y, TRACK_Z + SAM_SEAT.z];
  /** which cell the phone is on: the last handoff point it has passed */
  W.servingAt = (px) => { let c = trackCells[0]; for (const h of handoffs) if (px >= h.x) c = h.to; return c; };
  W.handoffsBetween = (a, b) => handoffs.filter((h) => h.x > a && h.x <= b).length;

  /** a panel's world position (the face of panel `panel` at a site) */
  W.panelPos = (site, panel) => { const az = deg(panel * 120); return [site.x + 1.6 * Math.sin(az), TOWER_H - 2, site.z + 1.6 * Math.cos(az)]; };
  W.facing = (site, px, pz) => { const a = (Math.atan2(px - site.x, pz - site.z) * 180 / Math.PI + 360) % 360; let best = 0, bd = 1e9; for (let i = 0; i < 3; i++) { const d = Math.abs(((a - i * 120 + 540) % 360) - 180); if (d < bd) { bd = d; best = i; } } return best; };
  /** the nearest sites to a point (excluding one) */
  W.nearSites = (px, pz, n, skip) => lay.sites.filter((s) => s !== skip).map((s) => ({ s, d: Math.hypot(s.x - px, s.z - pz) })).sort((a, b) => a.d - b.d).slice(0, n).map((o) => o.s);

  // ---------- radio and light ----------
  const fx = new THREE.Group(); scene.add(fx);
  W.links = [beam(ORANGE), beam(ORANGE), beam(TEAL), beam(TEAL), beam(TEAL), beam(TEAL)];
  fx.add(...W.links);
  W.shells = [shell(ORANGE), shell(ORANGE)]; fx.add(...W.shells);
  // the fibre between tower A and tower B: down A's access track to the railway, along it, across to B
  const fpath = [[towerA.x, 0.6, towerA.z], [towerA.x, 0.6, -11], [towerB.x, 0.6, -11], [towerB.x, 0.6, towerB.z]];
  const fcurve = new THREE.CurvePath();
  for (let i = 0; i < fpath.length - 1; i++) fcurve.add(new THREE.LineCurve3(new THREE.Vector3(...fpath[i]), new THREE.Vector3(...fpath[i + 1])));
  W.fibreLight = streak(fcurve, ORANGE, 2.2, { segs: 600 }); fx.add(W.fibreLight);
  W.fibreLine = ribbon(fpath, 2.5, 0x2a2c2f, { opacity: 0.7, order: 6 }); W.fibreLine.position.y = 0.2; world.add(W.fibreLine);
  // the light along the fibre as seen from far away: one screen-width beam per leg of the path (S132)
  W.fibrePath = fpath; W.fibreBeams = [beam(ORANGE), beam(ORANGE), beam(ORANGE)]; fx.add(...W.fibreBeams);
  // gravel access tracks to the two towers (always there)
  const acc = (s) => ribbon([[s.x, 0.25, s.z], [s.x, 0.25, s.z > 0 ? 8 : -8]], 4, 0x9e968a, { opacity: 1, order: 1 });
  for (const s of [towerA, towerB]) { const r = acc(s); r.material.transparent = false; r.material.depthWrite = true; r.renderOrder = 0; world.add(r); }

  W.reset = (t, S) => {
    const x = W.xAt(t);
    W.train.position.set(x, RAIL_Y, TRACK_Z);
    W.hex.setFill(0); W.hex.setLine(0);
    W.hiA.set(0, 0); W.hiB.set(0, 0);
    for (const l of W.links) l.visible = false;
    for (const s of W.shells) s.set(1, 0);
    W.fibreLight.set(0, 0); W.fibreLine.visible = false; for (const b of W.fibreBeams) b.visible = false;
    W.route.visible = false; for (const tk of W.ticks) tk.visible = false;
    for (const s of [towerA, towerB]) for (const l of s.leds) l.material.emissiveIntensity = 0.15;
    W.sun.focus([x - 100, 0, 0], 400);
    for (const p of W.platformPeople) p.visible = true;
  };
  /** fog follows the camera height so aerial views stay clear */
  W.beforeRender = (S) => {
    W.dome.follow(S.camera);
    const h = Math.max(0, S.camera.position.y);
    scene.fog.near = 1500 + h * 2.5; scene.fog.far = 9000 + h * 5;
  };
  return W;
}

/** Windows on plain city boxes: a world-space pattern in the shader (dark panes in rows), so merged blocks read as buildings. */
function withWindows(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        if (abs(vWN.y) < 0.5) {
          float u = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
          float wx = step(0.3, fract(u / 3.2)) * step(fract(u / 3.2), 0.8);
          float wy = step(0.35, fract(vWP.y / 3.3)) * step(fract(vWP.y / 3.3), 0.85) * step(2.5, vWP.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.25), wx * wy * 0.85);
        }`);
  };
  mat.customProgramCacheKey = () => "windows";
  return mat;
}
export { withWindows };
