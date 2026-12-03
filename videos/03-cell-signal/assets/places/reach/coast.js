// The coast and the sea (units: m). A small harbour town between two breakwaters, a lattice tower on the headland to
// the west, hills behind; the sea runs south. A block of the sea is cut away east of the harbour mouth (x from XC to
// XC + 500, out to 4 km), so a boat leaving the harbour can be seen above and below the water at once: the water
// column, the hull, the sea floor falling away. Out at sea, 115 km from the tower, a container ship.
// At large scale the land is a painted map (600 x 600 km) and the sea a coloured plane, so the camera can rise
// to 300 km for the 100 km ring.
//
// Handles: W.boat (group; W.boatAt(z)), W.phone (in the skipper's hand: W.phoneWorld()), W.tower ({group, top}),
// W.ring (dashRing 100 km round the tower), W.ship (group), W.out / W.back (pulses: glowTube tower→ship, ship→tower),
// W.rings (teal radio rings from the tower over the sea), XC, TOWER, SHIP, seabed(z).
import { THREE, mulberry32, clamp, box, cyl, rod, shadows, ORANGE, TEAL } from "../../kit/core.js";
import { A, surf, flat, model } from "../../kit/load.js";
import { daySky } from "../../kit/sky.js";
import { person, pose } from "../../kit/people.js";
import { phone, latticeTower, MAT, RoundedBoxGeometry, mergeGeometries } from "../../kit/props.js";
import { ring } from "../../kit/radio.js";
import { facadeGeo, roofGeo, parapetGeo, facadeMat, FLOOR } from "../../kit/city.js";
import { noise2, fbm, sstep, canvasTex, glowTube, dashRing, glowDot, rawColor, hash2 } from "./util.js";

export const XC = 2, PIT = { x0: 2, x1: 502, z0: -4000, z1: -80 };
export const BOAT_X = -12;
export const SHIP = [-30000, 0, -113000];
const BIG = 300000; // half size of the painted map
const nC = noise2(41), nH = noise2(43), nB = noise2(47);

/** The local shoreline (z of the water's edge) at x; the map's coastline far away. */
function coastZ(x) {
  const head = -175 * sstep(-800, -620, x) * (1 - sstep(-300, -200, x));
  const quay = Math.abs(x) < 160 ? 0 : 8 * Math.sin(x / 260) + 6;
  const local = Math.abs(x) < 160 ? 0 : quay + head;
  const w = 1 - sstep(2500, 7000, Math.abs(x));
  const big = 26000 * (fbm(nC, x / 70000 + 3, 1.3, 4) - 0.5) + 5000 * (fbm(nC, x / 9000, 5.1, 3) - 0.5);
  return local * w + big * (1 - w) * sstep(2500, 9000, Math.abs(x));
}
/** Sea floor height (negative) at z (m south of the quay). */
export function seabed(z, x = 0) {
  const d = 3 + 45 * (1 - Math.exp(Math.min(z, 0) / 900));
  return -d + 1.2 * (nB(x / 60, z / 60) - 0.5);
}
/** Land height at (x, z) near the harbour: a flat terrace for the town, hills behind, the headland. */
function landH(x, z) {
  const s = z - coastZ(x);
  if (s < 0) return Math.max(seabed(z, x) - 0.6, s * 0.3);
  const terrace = 2.2;
  const hills = 70 * fbm(nH, x / 900 + 2, z / 900 + 4, 4) * sstep(120, 900, s);
  const headland = 26 * sstep(-760, -600, x) * (1 - sstep(-320, -220, x)) * sstep(0, 90, s);
  const flatTown = Math.abs(x) < 360 && s < 160 ? 1 - sstep(110, 160, s) : 0;
  const h = terrace + Math.min(s * 0.05, 3) + hills + headland;
  return h * (1 - flatTown) + terrace * flatTown;
}

export function buildCoast(renderer) {
  const R = mulberry32(5);
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 140, fogNear: 1500, fogFar: 9000, map: 2048 });
  const W = { scene, sky, sun: sky.sun, XC, PIT, SHIP, BOAT_X, seabed };
  const world = new THREE.Group(); scene.add(world);

  // ---------- the painted map: land (with a hole where the detailed land is) and the sea's colour ----------
  const { land, sea } = mapTextures();
  const bigLand = new THREE.Mesh(new THREE.PlaneGeometry(2 * BIG, 2 * BIG).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: land, alphaTest: 0.5, roughness: 0.95 }));
  bigLand.position.y = 0.4; bigLand.receiveShadow = false; world.add(bigLand); W.bigLand = bigLand;

  // ---------- the sea surface (a hole over the cut-away block) ----------
  const waterN = waterNormals();
  const seaMat = new THREE.MeshStandardMaterial({ map: sea, normalMap: waterN, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.08, metalness: 0.0, envMapIntensity: 1.0 });
  waterN.channel = 1;
  const seaRect = (x0, x1, z0, z1) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv, uv1 = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv.setXY(i, (p.getX(i) + BIG) / (2 * BIG), 1 - (p.getZ(i) + BIG) / (2 * BIG)); uv1[i * 2] = p.getX(i) / 36; uv1[i * 2 + 1] = p.getZ(i) / 36; }
    g.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));
    const m = new THREE.Mesh(g, seaMat); m.receiveShadow = true; return m;
  };
  world.add(seaRect(-BIG, PIT.x0, -BIG, BIG), seaRect(PIT.x1, BIG, -BIG, BIG), seaRect(PIT.x0, PIT.x1, -BIG, PIT.z0), seaRect(PIT.x0, PIT.x1, PIT.z1, BIG));
  W.waterN = waterN;

  // ---------- the cut: water faces round the block, the sea floor ----------
  const faceMat = new THREE.ShaderMaterial({
    uniforms: { deep: { value: 48 } },
    vertexShader: /* glsl */ `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float deep; varying float vY;
      void main(){ float d = clamp(-vY / deep, 0.0, 1.0);
        vec3 c = mix(vec3(0.16, 0.5, 0.56), vec3(0.03, 0.14, 0.26), pow(d, 0.7));
        float edge = smoothstep(-0.35, 0.0, vY);
        c = mix(c, vec3(0.75, 0.9, 0.92), edge * 0.6);
        gl_FragColor = vec4(c, mix(0.62, 0.9, d)); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const faceAlongZ = (x) => { // a face at x, from z0 to z1, sea floor to surface
    const n = 200, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const z = PIT.z0 + ((PIT.z1 - PIT.z0) * i) / n; pos.push(x, 0, z, x, seabed(z, x), z); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, faceMat); m.renderOrder = 3; return m;
  };
  const faceAlongX = (z) => {
    const n = 40, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const x = PIT.x0 + ((PIT.x1 - PIT.x0) * i) / n; pos.push(x, 0, z, x, seabed(z, x), z); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, faceMat); m.renderOrder = 3; return m;
  };
  W.faces = [faceAlongZ(PIT.x0), faceAlongZ(PIT.x1), faceAlongX(PIT.z1), faceAlongX(PIT.z0)];
  world.add(...W.faces);
  // the water line along the cut (a thin bright edge, so the cut reads)
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe6f2f2 });
  world.add(box(0.12, 0.08, PIT.z1 - PIT.z0, lineMat, PIT.x0, 0, (PIT.z0 + PIT.z1) / 2), box(0.12, 0.08, PIT.z1 - PIT.z0, lineMat, PIT.x1, 0, (PIT.z0 + PIT.z1) / 2));
  world.add(box(PIT.x1 - PIT.x0, 0.08, 0.12, lineMat, (PIT.x0 + PIT.x1) / 2, 0, PIT.z1));
  // the sea floor: sand, with rocks near the shore
  const bedMat = surf("coast_sand_01", 4, { color: 0xb9b39f });
  {
    const nx = 120, nz = 200, x0 = -1600, x1 = 1600, z0 = -4300, z1 = -20;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { p.setY(i, seabed(p.getZ(i), p.getX(i))); uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); }
    g.computeVertexNormals();
    const bed = new THREE.Mesh(g, bedMat); bed.receiveShadow = true; world.add(bed); W.bed = bed;
  }
  // a few rocks and weed on the floor inside the cut
  const rockMat = surf("rock_face", 3, { color: 0x8d8a82 });
  {
    const geos = [];
    for (let i = 0; i < 60; i++) {
      const g = new THREE.IcosahedronGeometry(0.6 + R() * 1.8, 1);
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.8 + 0.4 * R()), p.getY(k) * (0.5 + 0.3 * R()), p.getZ(k) * (0.8 + 0.4 * R()));
      const x = PIT.x0 - 60 + R() * 560, z = -90 - Math.pow(R(), 2) * 700;
      g.translate(x, seabed(z, x) + 0.2, z); geos.push(g);
    }
    const m = new THREE.Mesh(mergeGeometries(geos), rockMat); shadows(m); world.add(m);
  }

  // ---------- the land near the harbour ----------
  {
    const x0 = -2600, x1 = 2600, z0 = -260, z1 = 2600, nx = 260, nz = 143;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const edge = Math.min(x - x0, x1 - x, z1 - z) / 400;
      let h = landH(x, z);
      if (edge < 1 && z - coastZ(x) > 50) h = 0.4 + (h - 0.4) * clamp(edge);
      p.setY(i, h);
      uv.setXY(i, x / 6, z / 6);
      const s = z - coastZ(x);
      const sand = 1 - sstep(4, 22, s), rock = sstep(10, 30, h) * (0.4 + 0.6 * nH(x / 70, z / 70));
      const wood = sstep(0.55, 0.62, fbm(nH, x / 300 + 9, z / 300, 3)) * sstep(60, 160, s);
      let c = [0.55, 0.66, 0.36];
      c = c.map((v, k) => v + ([0.42, 0.52, 0.3][k] - v) * wood);
      c = c.map((v, k) => v + ([0.62, 0.6, 0.55][k] - v) * rock * 0.7);
      c = c.map((v, k) => v + ([0.92, 0.85, 0.68][k] - v) * sand);
      col.set(c, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const grass = surf("sparse_grass", 6, { vertexColors: true });
    const m = new THREE.Mesh(g, grass); m.receiveShadow = true; m.castShadow = true; world.add(m); W.land = m;
  }
  // trees on the hills (instanced), keeping clear of the town
  {
    const tg = new THREE.IcosahedronGeometry(1, 1); tg.scale(1, 1.3, 1); tg.translate(0, 1.6, 0);
    const trunk = new THREE.CylinderGeometry(0.15, 0.2, 1.6, 6); trunk.translate(0, 0.8, 0);
    const pts = [];
    for (let i = 0; i < 2600 && pts.length < 900; i++) {
      const x = -2400 + R() * 4800, z = 120 + R() * 2300;
      if (Math.abs(x) < 420 && z < 330) continue;
      if (fbm(nH, x / 300 + 9, z / 300, 3) < 0.5 && R() < 0.85) continue;
      pts.push([x, landH(x, z), z, 2.2 + R() * 2.5]);
    }
    const crown = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), pts.length);
    const stem = new THREE.InstancedMesh(trunk, flat(0x4d3a2a, 0.9), pts.length);
    const M = new THREE.Matrix4(), C = new THREE.Color();
    pts.forEach(([x, y, z, s], i) => { M.makeScale(s, s, s).setPosition(x, y, z); crown.setMatrixAt(i, M); stem.setMatrixAt(i, M); C.setRGB(0.22 + 0.08 * R(), 0.34 + 0.1 * R(), 0.16); crown.setColorAt(i, C); });
    crown.castShadow = stem.castShadow = true; world.add(crown, stem);
  }

  // ---------- the harbour ----------
  const conc = surf("concrete_floor_02", 3, { color: 0xc9c6bd });
  world.add(shadows(box(320, 2.6, 8, conc, 0, 0.9, -2))); // the quay
  for (let x = -150; x <= 150; x += 12) world.add(shadows(cyl(0.18, 0.22, 0.6, MAT.black, 10, x, 2.5, -5.4))); // bollards
  // breakwaters of piled rock
  {
    const geos = [];
    const pile = (a, b, n) => {
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1), x = a[0] + (b[0] - a[0]) * k + (R() - 0.5) * 3, z = a[1] + (b[1] - a[1]) * k + (R() - 0.5) * 3;
        const g = new THREE.IcosahedronGeometry(1.4 + R() * 1.4, 1);
        const p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setXYZ(j, p.getX(j) * (0.8 + 0.5 * R()), p.getY(j) * (0.6 + 0.4 * R()), p.getZ(j) * (0.8 + 0.5 * R()));
        g.translate(x, -1 + R() * 3.2, z); geos.push(g);
      }
    };
    pile([-160, -2], [-120, -40], 40); pile([-120, -40], [-62, -70], 50);
    pile([160, -2], [120, -45], 40); pile([120, -45], [58, -72], 50);
    const m = new THREE.Mesh(mergeGeometries(geos), rockMat); shadows(m); world.add(m);
    // a walkway along the west breakwater, a lighthouse on its end
    const lh = new THREE.Group(); world.add(lh);
    lh.add(cyl(1.6, 2.0, 11, flat(0xf2f0ea, 0.6), 20, 0, 5.5, 0), cyl(1.7, 1.7, 0.5, flat(0x2a2c30, 0.5), 20, 0, 11.2, 0));
    lh.add(cyl(1.1, 1.1, 2.0, flat(0xb8302a, 0.5), 16, 0, 12.4, 0), cyl(1.3, 0.2, 1.2, flat(0xb8302a, 0.5), 16, 0, 14.0, 0));
    for (let i = 0; i < 2; i++) lh.add(box(3.3, 0.6, 3.3, flat(0xb8302a, 0.5), 0, 3 + i * 4, 0));
    lh.position.set(-62, 1.5, -71); shadows(lh);
  }
  // the town on the terrace behind the quay (merged facades with the kit's materials)
  {
    const buckets = { brick: [], plaster: [], cream: [], concrete: [] }, roofs = [], pars = [];
    const styles = Object.keys(buckets);
    for (const [z0, z1, front] of [[8, 26, -1], [40, 58, -1], [62, 80, 1], [96, 112, -1]]) {
      let x = -330;
      while (x < 330) {
        const w = 7 + Math.floor(R() * 3) * 3.2, fl = 2 + Math.floor(R() * 3), d = z1 - z0 - (R() < 0.4 ? 4 : 0);
        const zc = front < 0 ? z0 + d / 2 : z1 - d / 2, h = 3.4 + fl * FLOOR;
        buckets[styles[Math.floor(R() * styles.length)]].push(facadeGeo(w, h, d, x + w / 2, zc, 2.2));
        roofs.push(roofGeo(w, d, x + w / 2, zc, 2.2 + h)); pars.push(parapetGeo(w, d, x + w / 2, zc, 2.2 + h, 0.7));
        x += w + (R() < 0.2 ? 6 : 0);
      }
    }
    for (const [st, geos] of Object.entries(buckets)) if (geos.length) world.add(shadows(new THREE.Mesh(mergeGeometries(geos), facadeMat(st))));
    world.add(shadows(new THREE.Mesh(mergeGeometries(roofs), surf("gravel_concrete", 4, { color: 0x9a7d6c }))));
    world.add(shadows(new THREE.Mesh(mergeGeometries(pars), flat(0x9c9a94, 0.85))));
  }
  // moored boats in the basin
  for (const [x, z, r, c] of [[-90, -14, 0.1, 0x2f5f8a], [-70, -12, -0.05, 0xe8e4da], [70, -13, 0.08, 0xb8402f], [96, -14, -0.1, 0xe8e4da], [-30, -12, 0, 0x3a6b4f]]) {
    const b = smallBoat(c); b.position.set(x, 0, z); b.rotation.y = Math.PI / 2 + r; world.add(b);
  }

  // ---------- the tower on the headland ----------
  const TX = -470, TZ = -60, TY = landH(TX, TZ);
  const tower = latticeTower(40); tower.group.position.set(TX, TY, TZ); world.add(tower.group);
  world.add(shadows(box(2.4, 2.2, 1.6, flat(0xd8d8d2, 0.5, 0.2), TX + 6, TY + 1.1, TZ + 3)));
  W.tower = tower; W.TOWER = [TX, TY + 38, TZ]; W.TOWER_BASE = [TX, TY, TZ];
  W.rings = [0, 1, 2].map(() => { const r = ring(TEAL, { width: 0.04 }); r.position.set(TX, 0.6, TZ); scene.add(r); return r; });
  W.ring = dashRing(100000, 0xffffff, { fill: TEAL, px: 0.0022, dashes: 160 }); W.ring.position.set(TX, 30, TZ); scene.add(W.ring);

  // ---------- the boat leaving the harbour, a skipper with a phone ----------
  const boat = new THREE.Group(); world.add(boat); W.boat = boat;
  boat.add(speedBoat());
  const skip = person({ seed: 23, top: 0x2f4a6d, jacket: 0xc8372d });
  pose(skip, "phoneLook"); skip.armL.sh.rotation.x = -0.2; skip.armL.el.rotation.x = -0.3; skip.head.rotation.x = 0.35;
  skip.position.set(0, 0.56, 0.15); skip.rotation.y = Math.PI; boat.add(skip); W.skipper = skip;
  const P = phone(); P.group.rotation.set(-Math.PI / 2 + 0.9, 0, 0);
  skip.armR.wrist.add(P.group); P.group.position.set(0.02, -0.09, 0.03);
  W.phone = P;
  W.phoneWorld = () => { P.group.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(P.group.matrixWorld).toArray(); };
  // the wake: a white V of foam behind the boat (a flat strip with a soft texture)
  const wakeTex = canvasTex(64, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,255,255,${0.3 * R()})`; x.fillRect(R() * w, R() * h, 2, 3); }
  });
  const wakeMat = new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, depthWrite: false, opacity: 0.75 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 40).rotateX(-Math.PI / 2).translate(0, 0.05, 20), wakeMat);
    m.rotation.y = s * 0.2; m.position.set(s * 0.8, 0, 3.2); boat.add(m);
  }
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 30).rotateX(-Math.PI / 2).translate(0, 0.04, 15), wakeMat); trail.position.z = 3.4; boat.add(trail);
  W.boatAt = (z, t = 0) => {
    boat.position.set(BOAT_X, 0.05 * Math.sin(t * 2.1), z);
    boat.rotation.set(-0.03 + 0.012 * Math.sin(t * 1.7), 0, 0.015 * Math.sin(t * 1.3));
  };

  // ---------- the ship, 115 km out ----------
  const ship = containerShip(R); ship.position.set(...SHIP); ship.rotation.y = 0.5; world.add(ship); W.ship = ship;
  const top = [TX, TY + 38, TZ], shipTop = [SHIP[0], 30, SHIP[2]];
  W.out = glowTube(new THREE.LineCurve3(new THREE.Vector3(...top), new THREE.Vector3(...shipTop)), TEAL, { segs: 200, px: 0.0022, hs: 40 });
  W.back = glowTube(new THREE.LineCurve3(new THREE.Vector3(...shipTop), new THREE.Vector3(...top)), ORANGE, { segs: 200, px: 0.0022, hs: 40 });
  W.shipDot = glowDot(TEAL, { px: 0.012 }); W.shipDot.position.set(...shipTop);
  W.towerDot = glowDot(ORANGE, { px: 0.012 }); W.towerDot.position.set(...top);
  scene.add(W.out, W.back, W.shipDot, W.towerDot);
  W.SHIP_TOP = shipTop;

  W.reset = (t) => {
    W.boatAt(-60, t);
    waterN.offset.set((t * 0.013) % 1, (t * 0.021) % 1);
    W.rings.forEach((r) => r.set(1, 0));
    W.ring.set(0); W.out.set(0, 0); W.back.set(0, 0); W.shipDot.set(0); W.towerDot.set(0);
    W.sun.focus([0, 0, -80], 160);
  };
  W.beforeRender = (S) => {
    const cam = S.camera, alt = Math.max(cam.position.y, 1);
    cam.near = clamp(alt * 0.2, 0.2, 1e5); cam.far = clamp(alt * 30, 30000, 2.5e6); cam.updateProjectionMatrix();
    scene.fog.near = 1500 + alt * 3; scene.fog.far = 9000 + alt * 14;
    // from high up the sea is a dark, soft blue, not a mirror of the clouds
    const hi = sstep(120, 4000, alt);
    seaMat.roughness = 0.08 + 0.5 * hi; seaMat.envMapIntensity = 1 - 0.7 * hi; seaMat.normalScale.setScalar(0.35 * (1 - 0.8 * hi));
    // from high up the harbour land's grass texture averages to brown; tint it to match the painted map around it
    const far = sstep(150, 1500, alt);
    W.land.material.color.setRGB(1 + 1.2 * far, 1 + 2.8 * far, 1 + 2.8 * far);
    // the map's land sits just above the sea; from far up the coarse depth buffer would let the sea win, so lift it with height
    W.bigLand.position.y = Math.max(0.4, alt * 0.002);
  };
  W.near = 0.3; W.far = 60000;
  return W;
}

// ---------- the painted map ----------
function mapTextures() {
  const N = 2048, px = (2 * BIG) / N;
  const nL = noise2(61), nT = noise2(67);
  const land = canvasTex(N, N, (x) => {
    const im = x.createImageData(N, N), D = im.data;
    const cz = new Float32Array(N);
    for (let i = 0; i < N; i++) cz[i] = coastZ(-BIG + (i + 0.5) * px);
    for (let j = 0; j < N; j++) {
      const Z = BIG - (j + 0.5) * px; // row j is world z (the plane's v, flipY off): row 0 = far inland (+z)
      for (let i = 0; i < N; i++) {
        const X = -BIG + (i + 0.5) * px;
        const s = Z - cz[i];
        const k = (j * N + i) * 4;
        const nearHarbour = Math.abs(X) < 2550 && Z > -250 && Z < 2550;
        if (s < 0 || nearHarbour) { D[k + 3] = 0; continue; }
        const f = fbm(nL, X / 20000, Z / 20000, 4), g = fbm(nT, X / 4000, Z / 4000, 3), f2 = fbm(nL, X / 5000 + 9, Z / 5000, 3);
        const wood = Math.max(sstep(0.55, 0.62, f), 0.8 * sstep(0.6, 0.66, f2)), dry = g;
        // fields: each about 1 km, its own crop (green to straw), with slightly wobbly edges
        const fh = hash2(Math.floor(X / 1150 + 0.35 * f2), Math.floor(Z / 820 + 0.35 * g)), crop = fh < 0.55 ? fh / 0.55 * 0.5 : 0.5 + (fh - 0.55) / 0.45 * 0.5;
        const dd = 0.55 * dry + 0.45 * crop;
        let r = 74 + 46 * dd, gg = 94 + 26 * dd, b = 50 + 16 * dd;
        r += (44 - r) * wood; gg += (62 - gg) * wood; b += (38 - b) * wood;
        const beach = 1 - sstep(0, 500, s);
        r += (214 - r) * beach * 0.7; gg += (200 - gg) * beach * 0.7; b += (162 - b) * beach * 0.7;
        const hill = sstep(0.45, 0.8, fbm(nT, X / 60000 + 4, Z / 60000, 3)) * sstep(20000, 80000, s);
        r += (150 - r) * hill * 0.5; gg += (140 - gg) * hill * 0.5; b += (120 - b) * hill * 0.5;
        D[k] = r; D[k + 1] = gg; D[k + 2] = b; D[k + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0);
    // towns along the coast and inland
    const R = mulberry32(3);
    for (let i = 0; i < 260; i++) {
      const X = -BIG + R() * 2 * BIG, s = R() < 0.4 ? R() * 4000 : R() * 150000, Z = coastZ(X) + s;
      if (Math.abs(X) < 3000 && Z < 3000) continue;
      const cx = (X + BIG) / px, cy = (BIG - Z) / px, r = 0.8 + Math.pow(R(), 3) * 4;
      if (Z - coastZ(X) < 200) continue;
      x.fillStyle = "rgba(118,112,104,0.8)"; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    }
  });
  land.flipY = false;
  const sea = canvasTex(512, 512, (x, w, h) => {
    const im = x.createImageData(w, h), D = im.data, sp = (2 * BIG) / w;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = -BIG + (i + 0.5) * sp, Z = -(BIG - (j + 0.5) * sp);
      const s = coastZ(X) - Z; // metres out to sea
      const sh = Math.exp(-Math.max(s, 0) / 9000);
      const k = (j * w + i) * 4;
      D[k] = 20 + 30 * sh; D[k + 1] = 58 + 62 * sh; D[k + 2] = 84 + 40 * sh; D[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  });
  return { land, sea };
}

/** Tileable water normals (a sum of waves), 512 px. */
function waterNormals() {
  const N = 256;
  const H = new Float32Array(N * N);
  const waves = [[3, 1, 0.5, 0.3], [-2, 4, 0.35, 1.1], [7, -3, 0.18, 2.0], [-9, -8, 0.1, 0.4], [13, 5, 0.07, 2.7], [4, 15, 0.06, 1.7]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let h = 0; for (const [a, b, amp, ph] of waves) h += amp * Math.sin(((a * i + b * j) / N) * Math.PI * 2 + ph);
    H[j * N + i] = h;
  }
  return canvasTex(N, N, (x) => {
    const im = x.createImageData(N, N), D = im.data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const dx = H[j * N + ((i + 1) % N)] - H[j * N + ((i - 1 + N) % N)], dy = H[((j + 1) % N) * N + i] - H[((j - 1 + N) % N) * N + i];
      const nx = -dx * 2.2, ny = -dy * 2.2, nz = 1, L = Math.hypot(nx, ny, nz), k = (j * N + i) * 4;
      D[k] = (nx / L * 0.5 + 0.5) * 255; D[k + 1] = (ny / L * 0.5 + 0.5) * 255; D[k + 2] = (nz / L * 0.5 + 0.5) * 255; D[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  }, { repeat: true, srgb: false });
}

/** A fast open boat (about 8 m), bow toward -z, waterline at y = 0. */
function speedBoat() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-1.25, 4); s.lineTo(1.25, 4); s.lineTo(1.3, 0.5); s.quadraticCurveTo(1.1, -2.6, 0, -4.2); s.quadraticCurveTo(-1.1, -2.6, -1.3, 0.5); s.closePath();
  const hullG = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2, curveSegments: 14 });
  hullG.rotateX(Math.PI / 2); hullG.translate(0, 0.7, 0); // deck at y = 0.7, keel at -0.6
  const p = hullG.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = clamp((0.7 - y) / 1.3); p.setX(i, p.getX(i) * (1 - 0.55 * k * k)); }
  hullG.computeVertexNormals();
  const hull = new THREE.Mesh(hullG, flat(0xf2f1ec, 0.35)); g.add(hull);
  g.add(box(2.66, 0.18, 7.6, flat(0x2f5f8a, 0.4), 0, 0.42, 0.1)); // a stripe
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), flat(0xd9d3c3, 0.8, 0, { side: THREE.DoubleSide })); deck.scale.set(0.92, 1, 0.92); deck.position.y = 0.56; g.add(deck);
  g.add(box(1.1, 0.95, 0.8, flat(0xe9e7e0, 0.4), 0, 1.0, -0.9)); // console
  const ws = box(1.2, 0.45, 0.05, MAT.glass, 0, 1.68, -1.25); ws.rotation.x = -0.35; g.add(ws);
  g.add(box(1.6, 0.55, 0.7, flat(0x2a2c30, 0.6), 0, 0.85, 2.6)); // the outboard's cowl seat
  g.add(box(0.55, 1.1, 0.6, flat(0x2a2c30, 0.4), 0, 0.5, 4.25));
  shadows(g);
  return g;
}

/** A small moored boat (6 m), bow toward -z. */
function smallBoat(color) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.1, 6, 2, 0.35), flat(color, 0.45)); hull.position.y = 0.2; g.add(hull);
  g.add(box(1.4, 1.0, 1.6, flat(0xeeeeea, 0.5), 0, 1.2, 0.6));
  g.add(rod([0, 1.7, -0.2], [0, 5.5, -0.2], 0.05, MAT.alu));
  shadows(g);
  return g;
}

/** A container ship, about 180 m, bow toward -z. */
function containerShip(R) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-14, 88); s.lineTo(14, 88); s.lineTo(14, -50); s.quadraticCurveTo(12, -80, 0, -92); s.quadraticCurveTo(-12, -80, -14, -50); s.closePath();
  const hg = new THREE.ExtrudeGeometry(s, { depth: 16, bevelEnabled: false, curveSegments: 10 }); hg.rotateX(Math.PI / 2); hg.translate(0, 9, 0);
  g.add(new THREE.Mesh(hg, flat(0x26313b, 0.6)));
  g.add(box(28.3, 1.0, 150, flat(0x9b2b24, 0.6), 0, 0.3, 0));
  const cg = new THREE.BoxGeometry(2.4, 2.6, 12);
  const n = 10 * 8 * 3, cm = new THREE.InstancedMesh(cg, flat(0xffffff, 0.7), n);
  const M = new THREE.Matrix4(), C = new THREE.Color(), cols = [0xb8402f, 0x2f5f8a, 0x3a6b4f, 0xd6a21e, 0x8a8f94, 0x7a2f35, 0xe0ddd4];
  let i = 0;
  for (let a = 0; a < 10; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 3; c++) {
    if (R() < 0.12) { M.makeScale(0, 0, 0); cm.setMatrixAt(i++, M); continue; }
    M.makeTranslation(-9.8 + b * 2.8, 10.4 + c * 2.65, -66 + a * 12.8); cm.setMatrixAt(i, M); C.set(cols[Math.floor(R() * cols.length)]); cm.setColorAt(i, C); i++;
  }
  g.add(cm);
  g.add(box(24, 14, 10, flat(0xe9e7e0, 0.5), 0, 16, 72), box(26, 1, 12, flat(0x3a3d40, 0.5), 0, 23.5, 72), box(2, 6, 2, flat(0x2a2c30, 0.5), 0, 27, 76));
  shadows(g);
  return g;
}
