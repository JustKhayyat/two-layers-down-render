// Set kit: the town. One continuous place for the café, its street, the building across the road with the mast on
// its roof (opened up in place, and see-through for the fibre's run down to the basement), the next roof's 5G panel,
// the road cut away to show what is under it, and the city around it out to about a kilometre for the aerial shots.
//
// Layout (metres): x runs along the main street (east = +x), z across it (south = +z), y up.
//   road z -5..5 · pavements z 5..9 (south, café side) and -9..-5 (north, mast side)
//   café building x -9..9, z 9..27 (ground floor is the café, glass front at z = 9.15)
//   mast building x -11..11, z -30..-9, 7 storeys (roof y = 24.6), mast at (0, roof, -10.6), at the roof's street edge
//   5G building x 14..30, z -28..-9, 8 storeys (roof y = 28)
//   cut-away road: x 20..50, the near half (z -2..9) can be lifted out to show the ground down to 2.5 m
import { THREE, box, cyl, rod, mulberry32, shadows, ORANGE, TEAL, deg } from "./core.js";
import { A, model, surf, flat } from "./load.js";
import { facadeMat, facadeGeo, roofGeo, parapetGeo, fillStrip, flushBuckets, newBuckets, roadTex, roofClutter, mergeGeometries, GROUND, FLOOR } from "./city.js";
import { daySky } from "./sky.js";
import { person, pose, YOU } from "./people.js";
import { phone, coffeeCup, mast, mimoPanel, car, bus, tree, smallCell, MAT } from "./props.js";
import { shell, link, streak, fan, slice } from "./radio.js";

export const ROOF = GROUND + 6 * FLOOR; // 24.6, the mast building
export const ROOF5G = GROUND + 7 * FLOOR; // 28
export const MAST_AT = [0, ROOF, -10.6]; // at the front edge, so the panels clear the parapet and are seen from the street

export function buildTown(renderer, o = {}) {
  const R = mulberry32(o.seed ?? 11);
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: o.sunAz ?? 115, fogNear: 700, fogFar: 5000 });
  const T = { scene, sky, sun: sky.sun };
  const mats = {
    road: new THREE.MeshStandardMaterial({ map: roadTex(10), roughness: 0.92 }),
    asphalt: surf("asphalt_02", 6, { color: 0x9a9a9a }),
    pave: surf("concrete_pavement", 2.5),
    kerb: flat(0xa8a69f, 0.8),
    roof: surf("gravel_concrete", 4, { color: 0xb8b6b0 }),
    parapet: flat(0x9c9a94, 0.85),
    shop: facadeMat("shop", { sign: "#33475a" }),
    clutter: flat(0xb5b8ba, 0.6, 0.3),
    ground: flat(0x6f716f, 0.95),
    block: surf("concrete_pavement", 3, { color: 0xc9c7c2 }),
  };
  T.mats = mats;
  const world = new THREE.Group(); scene.add(world); T.world = world;

  // ---------- ground: the far city floor, blocks, and the hero street ----------
  // the far floor has a hole where the cut-away road opens (x 20..50, z -2..9), so the trench isn't covered when open
  const farShape = new THREE.Shape([[-3000, -3000], [3000, -3000], [3000, 3000], [-3000, 3000]].map(([x, y]) => new THREE.Vector2(x, y)));
  farShape.holes.push(new THREE.Path([[20, -9], [50, -9], [50, 2], [20, 2]].map(([x, y]) => new THREE.Vector2(x, y)))); // shape y = -z
  const farMap = farGround(mulberry32(5), renderer);
  const far = new THREE.Mesh(new THREE.ShapeGeometry(farShape), new THREE.MeshStandardMaterial({ map: farMap, roughness: 0.95 }));
  far.rotation.x = -Math.PI / 2; far.position.y = -0.05; far.receiveShadow = true; world.add(far);
  // beyond the painted 6 km: plain fields out to the fog, so the floor never shows an edge
  const outerShape = new THREE.Shape([[-40000, -40000], [40000, -40000], [40000, 40000], [-40000, 40000]].map(([x, y]) => new THREE.Vector2(x, y)));
  outerShape.holes.push(new THREE.Path([[-2990, -2990], [2990, -2990], [2990, 2990], [-2990, 2990]].map(([x, y]) => new THREE.Vector2(x, y))));
  const outer = new THREE.Mesh(new THREE.ShapeGeometry(outerShape), flat(0x66733f, 0.95)); outer.rotation.x = -Math.PI / 2; outer.position.y = -0.06; world.add(outer);

  // the hero street, split so the cut-away part can be lifted out
  const CUT = { x0: 20, x1: 50, z0: -2 };
  T.CUT = CUT;
  const roadPiece = (x0, x1, z0, z1) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / 12, (uv.getY(i) * (z1 - z0) + (z0 + 5)) / 10);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const m = new THREE.Mesh(g, mats.road); m.receiveShadow = true; return m;
  };
  const paveSlab = (x0, x1, z0, z1, y = 0.15) => {
    const g = new THREE.BoxGeometry(x1 - x0, y, z1 - z0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 2.5, uv.getY(i) * (z1 - z0) / 2.5);
    g.translate((x0 + x1) / 2, y / 2, (z0 + z1) / 2);
    const m = new THREE.Mesh(g, mats.pave); m.receiveShadow = true; return m;
  };
  const street = new THREE.Group(); world.add(street);
  // main street from x -400 to 400; the cut zone's near half is its own piece
  street.add(roadPiece(-400, CUT.x0, -5, 5), roadPiece(CUT.x1, 400, -5, 5), roadPiece(CUT.x0, CUT.x1, -5, CUT.z0));
  const cutRoad = roadPiece(CUT.x0, CUT.x1, CUT.z0, 5); street.add(cutRoad);
  street.add(paveSlab(-400, 400, -9, -5));
  street.add(paveSlab(-400, CUT.x0, 5, 9), paveSlab(CUT.x1, 400, 5, 9));
  const cutPave = paveSlab(CUT.x0, CUT.x1, 5, 9); street.add(cutPave);
  T.cutLid = [cutRoad, cutPave];

  // ---------- the far city: blocks every 132 m x 80 m, merged ----------
  const B = newBuckets(); B.clutter = [];
  const blocks = [];
  for (let bx = -7; bx <= 7; bx++) {
    for (let bz = -11; bz <= 11; bz++) {
      const x0 = bx * 132 - 60, x1 = bx * 132 + 60;
      const zA = bz * 80 + 9, zB = bz * 80 + 71; // a block between streets at z = 80k and 80(k+1)
      const hero = bz === 0 && Math.abs(bx) <= 0 || (bz === -1 && Math.abs(bx) <= 0);
      if (Math.hypot(bx * 132, bz * 80) > 1100) continue;
      blocks.push([x0, x1, zA, zB]);
      if (hero) continue;
      const dist = Math.hypot(bx * 132, bz * 80);
      const floors = (r) => Math.max(2, Math.round((dist < 400 ? 5 : 3) + r() * (dist < 400 ? 7 : 4)));
      const fsA = fillStrip(B, x0, x1, zA, zA + 29, R, { front: "-z", floors });
      const fsB = fillStrip(B, x0, x1, zB - 29, zB, R, { front: "+z", floors });
      for (const f of [...fsA, ...fsB]) if (R() < 0.6) roofClutter(B, f, R);
    }
  }
  // block pavements (raised slabs)
  const slabGeos = blocks.map(([x0, x1, zA, zB]) => {
    const heroSide = x0 < 0 && x1 > 0 && (zA === 9 || zB === -9); // the hero street has its own pavements (and the cut)
    if (heroSide) { zA += zA === 9 ? 4 : 0; zB -= zB === -9 ? 4 : 0; }
    const g = new THREE.BoxGeometry(x1 - x0 + 8, 0.15, zB - zA + 8);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 3, uv.getY(i) * (zB - zA) / 3);
    return g.translate((x0 + x1) / 2, 0.075, (zA + zB) / 2);
  });
  const slabs = new THREE.Mesh(mergeGeometries(slabGeos), mats.block); slabs.receiveShadow = true; world.add(slabs);

  // ---------- the hero street's own buildings ----------
  const H = newBuckets(); H.clutter = [];
  // north side (mast side): x -60..60 except the mast building and the 5G building
  const north = [
    ...fillStrip(H, -60, -11.5, -38, -9, R, { front: "-z", shops: true, floors: () => 4 + Math.floor(R() * 3), office: false }),
    ...fillStrip(H, 30.5, 60, -38, -9, R, { front: "-z", shops: true, floors: () => 3 + Math.floor(R() * 4), office: false }),
  ];
  const south = [
    ...fillStrip(H, -60, -9.5, 9, 38, R, { front: "+z", shops: true, floors: () => 3 + Math.floor(R() * 3), office: false }),
    ...fillStrip(H, 9.5, 60, 9, 38, R, { front: "+z", shops: true, floors: () => 3 + Math.floor(R() * 4), office: false }),
  ];
  for (const f of [...north, ...south]) roofClutter(H, f, R);
  // the mast building (its own meshes: the facade can turn see-through)
  const mb = new THREE.Group(); world.add(mb); T.mastBuilding = mb;
  const mbFacade = facadeMat("concrete").clone();
  mbFacade.transparent = true;
  const mbUpper = new THREE.Mesh(facadeGeo(22, ROOF - GROUND, 21, 0, -19.5, GROUND), mbFacade);
  const mbShopMat = mats.shop.clone(); mbShopMat.transparent = true;
  const mbShop = new THREE.Mesh(facadeGeo(22, GROUND, 21, 0, -19.5, 0, { floor: GROUND, bay: 6 }), mbShopMat);
  const mbRoof = new THREE.Mesh(roofGeo(22, 21, 0, -19.5, ROOF), mats.roof);
  const mbPar = new THREE.Mesh(parapetGeo(22, 21, 0, -19.5, ROOF, 1.0), mats.parapet);
  mb.add(mbUpper, mbShop, mbRoof, mbPar);
  shadows(mb);
  // its insides (seen when the facade fades): floor slabs, a core, the riser on the street side, a basement
  const inside = new THREE.Group(); mb.add(inside); T.mbInside = inside;
  const slabMat = flat(0x9d9b95, 0.85);
  for (let i = 0; i <= 6; i++) inside.add(box(21.4, 0.3, 20.4, slabMat, 0, i === 0 ? 0 : GROUND + (i - 1) * FLOOR, -19.5));
  inside.add(box(5, ROOF + 3.5, 5, flat(0xb0aea8, 0.8), 3, (ROOF - 3.5) / 2, -22));
  inside.add(box(21.4, 0.3, 20.4, slabMat, 0, -3.5, -19.5)); // basement floor
  inside.add(box(1.0, ROOF + 3.4, 0.25, flat(0x7d8085, 0.5, 0.5), -8, (ROOF - 3.6) / 2, -10.3)); // riser tray
  // people at desks, a few lit ceiling panels, so the floors read as an office
  for (let i = 1; i <= 6; i++) for (let k = 0; k < 4; k++) {
    const y = GROUND + (i - 1) * FLOOR;
    inside.add(box(1.6, 0.75, 0.8, flat(0xcfc6b5, 0.7), -6 + k * 4, y + 0.375 + 0.15, -14 - (k % 2) * 4));
  }
  inside.visible = false;
  shadows(inside);
  T.seeThrough = (k) => {
    mbFacade.opacity = 1 - 0.82 * k; mbShopMat.opacity = 1 - 0.82 * k;
    mbFacade.depthWrite = mbShopMat.depthWrite = k < 0.02;
    inside.visible = k > 0.01;
  };
  T.seeThrough(0);

  // the 5G building
  const b5 = new THREE.Group(); world.add(b5);
  b5.add(new THREE.Mesh(facadeGeo(16, ROOF5G - GROUND, 19, 22, -18.5, GROUND), facadeMat("office")));
  b5.add(new THREE.Mesh(facadeGeo(16, GROUND, 19, 22, -18.5, 0, { floor: GROUND, bay: 6 }), mats.shop));
  b5.add(new THREE.Mesh(roofGeo(16, 19, 22, -18.5, ROOF5G), mats.roof), new THREE.Mesh(parapetGeo(16, 19, 22, -18.5, ROOF5G, 1.0), mats.parapet));
  shadows(b5);

  // the café building (upper floors), its glass front and the café inside
  const cb = new THREE.Group(); world.add(cb); T.cafeBuilding = cb;
  cb.add(new THREE.Mesh(facadeGeo(18, 3 * FLOOR, 18, 0, 18, GROUND), facadeMat("brick")));
  cb.add(new THREE.Mesh(roofGeo(18, 18, 0, 18, GROUND + 3 * FLOOR), mats.roof), new THREE.Mesh(parapetGeo(18, 18, 0, 18, GROUND + 3 * FLOOR, 0.9), mats.parapet));
  shadows(cb);
  buildCafe(T, mats);

  // merge the street's buildings and the far city
  flushBuckets(world, H, mats);
  const far2 = flushBuckets(world, B, mats);
  for (const k of ["clutter"]) {
    const m = new THREE.Mesh(mergeGeometries([...B.clutter, ...H.clutter]), mats.clutter); m.castShadow = m.receiveShadow = true; world.add(m);
  }

  // ---------- street furniture ----------
  const furn = new THREE.Group(); world.add(furn);
  for (let x = -56; x <= 56; x += 16) {
    for (const z of [-6.0, 6.0]) {
      const l = model("street_lamp_01", 1.6); l.position.set(x + (z > 0 ? 8 : 0), 0.15, z + (z > 0 ? 0.3 : -0.3)); l.rotation.y = z > 0 ? Math.PI : 0; furn.add(l);
    }
    for (const z of [-7.6, 7.6]) if (Math.abs(x) > 12 && R() < 0.8) { const t = tree(6.5 + R() * 2, Math.floor(R() * 100)); t.position.set(x + 4, 0.15, z); furn.add(t); }
  }
  const bench = model("modular_street_seating", 1); bench.position.set(-14, 0.43, 7.2); bench.rotation.y = Math.PI; furn.add(bench);
  T.bench = bench;
  const hyd = model("fire_hydrant", 1); hyd.position.set(12, 0.15, -6.0); furn.add(hyd);
  for (const x of [-20, 31]) { const p = model("planter_box_01", 1.5); p.position.set(x, 0.15, 8.2); furn.add(p); }
  // what stands on the cut-away half of the street goes with it when the road opens
  T.cutProps = furn.children.filter((o) => o.position.x > 19 && o.position.x < 51 && o.position.z > -2);
  // a small cell on one lamp post down the street
  const sc = smallCell(); sc.position.set(-40, 5.4, -6.3); furn.add(sc); T.smallCell = sc;
  // the bus stop shelter on the café side
  const stop = new THREE.Group(); furn.add(stop);
  stop.add(box(4, 0.08, 1.6, flat(0x3a3d40, 0.5, 0.6), 0, 2.6, 0), box(0.08, 2.6, 0.08, flat(0x3a3d40, 0.5, 0.6), -1.9, 1.3, 0.7), box(0.08, 2.6, 0.08, flat(0x3a3d40, 0.5, 0.6), 1.9, 1.3, 0.7));
  stop.add(box(3.9, 2.0, 0.04, MAT.glass, 0, 1.4, 0.75));
  stop.position.set(-28, 0.15, 7.6);
  shadows(stop);

  // ---------- the mast and the 5G panel ----------
  const M5 = mast({ h: 6, az: -60, tilt: 4 }); // panel 0 faces +z (south, over the café)
  M5.group.position.set(...MAST_AT); world.add(M5.group);
  T.mast = M5;
  // a roof cabinet the fibre and power run to
  const cab = box(1.2, 1.8, 0.8, flat(0xd8d8d2, 0.5, 0.2), -6, ROOF + 0.9, -12.5); world.add(shadows(cab)); T.cabinet = cab;
  const g5 = mimoPanel(); g5.group.position.set(17, ROOF5G + 2.2, -11); g5.group.rotation.y = Math.PI + deg(-30); world.add(g5.group); T.g5 = g5;
  world.add(shadows(cyl(0.07, 0.07, 3.0, MAT.galv, 10, 17, ROOF5G + 1.5, -11.3)));
  // a technician on the mast roof
  const tech = person({ seed: 77, hiVis: true }); pose(tech, "stand"); tech.position.set(1.9, ROOF, -9.95); tech.rotation.y = -0.9; world.add(tech); T.tech = tech;
  tech.add(shadows(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), flat(0xf2f2ee, 0.4)).translateY(1.76)));

  // ---------- the cut-away under the road ----------
  T.under = buildUnder(T, mats);

  // ---------- life on the street ----------
  T.people = [];
  for (let i = 0; i < 26; i++) {
    const p = person({ seed: 200 + i * 13 });
    const side = i % 2 ? 1 : -1;
    p.lane = side * (6.2 + (i % 3) * 0.8);
    p.speed = (1.1 + (i % 5) * 0.08) * (i % 4 < 2 ? 1 : -1);
    p.x0 = -60 + ((i * 37) % 120);
    p.onPhone = i % 3 === 0;
    world.add(p); T.people.push(p);
  }
  T.bus = bus(0xc8372d); world.add(T.bus);
  T.cars = [0x3a5f8a, 0xb8b8b4, 0x7a2a2a, 0x2c2f33, 0xd2c8a8, 0x4a6b4f].map((c, i) => { const v = car(c); v.dir = i % 2 ? 1 : -1; v.x0 = -200 + i * 70; world.add(v); return v; });
  T.parked = [-46, -34, 26, 40, 52].map((x, i) => { const v = car([0x5a5f66, 0x8a2f2f, 0xc9c4b6, 0x2f4a6d, 0x3a3d40][i]); v.position.set(x, 0, -4.1); v.rotation.y = Math.PI; world.add(v); return v; });

  // ---------- radio and light ----------
  const fx = new THREE.Group(); scene.add(fx); T.fx = fx;
  T.shells = [shell(ORANGE), shell(ORANGE), shell(TEAL), shell(TEAL), shell(TEAL)]; fx.add(...T.shells);
  T.links = Array.from({ length: 40 }, (_, i) => link(i === 0 ? ORANGE : TEAL)); fx.add(...T.links);
  T.beam = fan(TEAL, 65, 6, 260, { layers: 5 }); fx.add(T.beam);
  T.slices = [0, 1, 2].map((i) => { const a = M5.panels[i].azimuth; return slice([0xe4570f, 0x0e8a84, 0x3b6fb6][i], a - 60, a + 60, 220); });
  for (const s of T.slices) { s.position.set(MAST_AT[0], 0.6, MAST_AT[2]); fx.add(s); }
  // the fibre's run: radio → down the mast → cabinet → riser → basement → under the north pavement → east along the street
  const route = [
    [0.14, ROOF + M5.top - 0.4, MAST_AT[2] + 0.05], [0.14, ROOF + 0.3, MAST_AT[2] + 0.05], [-5.4, ROOF + 0.3, -12.5], [-8, ROOF + 0.3, -10.05],
    [-8, -3.0, -10.05], [-8, -1.0, -8.0], [-8, -1.0, -1.39], [60, -1.0, -1.39], [140, -1.0, -1.39], // under the road, inside the orange duct
  ];
  T.fibrePath = new THREE.CurvePath();
  for (let i = 0; i < route.length - 1; i++) T.fibrePath.add(new THREE.LineCurve3(new THREE.Vector3(...route[i]), new THREE.Vector3(...route[i + 1])));
  T.light = streak(T.fibrePath, ORANGE, 0.06, { segs: 900 }); fx.add(T.light);
  // the fibre itself (a yellow cable), visible inside the building and in the duct
  const fib = new THREE.Mesh(new THREE.TubeGeometry(T.fibrePath, 900, 0.03, 6, false), MAT.yellow); fib.visible = false; world.add(fib); T.fibre = fib;

  T.reset = (t) => resetTown(T, t);
  return T;
}

// ---------- the café ----------
function buildCafe(T, mats) {
  const g = new THREE.Group(); T.world.add(g); T.cafe = g;
  const floorM = surf("wood_floor", 2.2), wallM = surf("plastered_wall", 2.5, { color: 0xf3ece0 }), ceilM = flat(0xf0ede6, 0.9);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 17.4), floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.16, 18);
  const uv = fl.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 17.4 / 2.2, uv.getY(i) * 17.4 / 2.2);
  g.add(fl);
  const wall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM); m.position.set(x, y, z); m.rotation.y = ry; const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 2.5, u.getY(i) * h / 2.5); g.add(m); return m; };
  wall(17.4, GROUND, 0, GROUND / 2, 26.7, Math.PI); wall(17.4, GROUND, -8.7, GROUND / 2, 18, Math.PI / 2); wall(17.4, GROUND, 8.7, GROUND / 2, 18, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 17.4), ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, GROUND - 0.05, 18); g.add(ceil);
  // the glass front with its frame
  const frameM = flat(0x23272b, 0.45, 0.6);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xbfd2de, roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0.12, depthWrite: false });
  const front = new THREE.Group(); g.add(front); T.cafeFront = front;
  front.add(box(18, 0.5, 0.3, frameM, 0, GROUND - 0.25, 9.15), box(18, 0.3, 0.3, frameM, 0, 0.3, 9.15));
  for (const x of [-9, -4.5, 0, 4.5, 9]) front.add(box(0.14, GROUND, 0.24, frameM, x, GROUND / 2, 9.15));
  front.add(box(18, 0.08, 0.2, frameM, 0, 3.0, 9.15));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(18, GROUND - 0.6), glassM); glass.position.set(0, GROUND / 2, 9.15); g.add(glass); T.cafeGlass = glass;
  // the sign band above the window
  const sc = document.createElement("canvas"); sc.width = 1024; sc.height = 64; const sx = sc.getContext("2d");
  sx.fillStyle = "#1f3b34"; sx.fillRect(0, 0, 1024, 64); sx.fillStyle = "#efe6d2"; sx.font = "700 40px Inter, sans-serif"; sx.textAlign = "center"; sx.fillText("CAFÉ", 512, 47);
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.1), new THREE.MeshStandardMaterial({ map: st, roughness: 0.6 })); sign.position.set(0, GROUND + 0.6, 9.0); sign.rotation.y = Math.PI; g.add(sign);
  // counter at the back, shelves, a coffee machine
  const wood = flat(0x6b4a33, 0.55), top = flat(0xd9d4ca, 0.3);
  g.add(box(8, 1.05, 0.8, wood, 0, 0.68, 23.5), box(8.2, 0.06, 0.9, top, 0, 1.22, 23.5));
  g.add(box(0.9, 0.55, 0.5, flat(0xb0b3b6, 0.25, 0.9), -2, 1.5, 23.6), box(0.5, 0.3, 0.45, flat(0x23272b, 0.4, 0.6), -2, 1.92, 23.6));
  for (let i = 0; i < 3; i++) g.add(box(6, 0.05, 0.35, wood, 0, 1.9 + i * 0.5, 26.45));
  // tables and chairs; your table is at the window (x = -2, z = 10.6)
  const tables = [[-2, 10.6], [-6.4, 10.8], [3.2, 10.7], [-5, 14.6], [1, 14.4], [5.6, 15], [-1.6, 18.6], [4.2, 19.2]];
  T.tables = [];
  tables.forEach(([x, z], i) => {
    const t = model("round_wooden_table_01", 0.74); t.position.set(x, 0.16, z); g.add(t); T.tables.push(t);
    for (const [dx, dz, ry] of [[0, 0.85, Math.PI], [0, -0.85, 0]]) {
      if (i === 0 && dz < 0) continue; // nothing between you and the window
      const c = model("dining_chair_02", 1); c.position.set(x + dx, 0.16, z + dz); c.rotation.y = ry; g.add(c);
    }
  });
  for (const [x, z] of [[-8, 9.8], [8, 9.8], [-8, 25.8]]) { const p = model("potted_plant_01", 1); p.position.set(x, 0.16, z); g.add(p); }
  for (const [x, z] of [[-2, 10.6], [3.2, 10.7], [-5, 14.6], [1, 14.4], [4.2, 19.2]]) { const l = model("caged_hanging_light", 0.6); l.position.set(x, GROUND - 0.05, z); g.add(l); }
  // warm light inside
  const warm = new THREE.PointLight(0xffd7a8, 18, 14, 1.6); warm.position.set(0, 3.6, 15); g.add(warm);
  const warm2 = new THREE.PointLight(0xffd7a8, 10, 10, 1.6); warm2.position.set(-3, 3.4, 11); g.add(warm2);
  // you: seated at the window table, facing the street (-z)
  const you = person({ ...YOU });
  pose(you, "sit"); you.position.set(-2, 0.16 + 0.03, 11.5); you.rotation.y = Math.PI; g.add(you); T.you = you;
  // your phone and coffee on the table (table top about y = 0.16 + 0.74)
  const P = phone(); T.phone = P;
  P.group.rotation.x = -Math.PI / 2; // screen up
  P.group.position.set(-1.85, 0.16 + 0.746 + 0.004, 10.75);
  g.add(P.group);
  const cup = coffeeCup(); cup.position.set(-2.35, 0.16 + 0.746, 10.55); g.add(cup); T.cup = cup;
  // other customers
  T.customers = [];
  [[-6.4, 11.65, Math.PI, 1], [3.2, 11.55, Math.PI, 2], [3.2, 9.85, 0, 3], [-5, 15.45, Math.PI, 4], [1, 13.55, 0, 5], [4.2, 20.05, Math.PI, 6]].forEach(([x, z, ry, s]) => {
    const c = person({ seed: 300 + s * 11 }); pose(c, s % 3 === 0 ? "phoneLook" : "sit"); if (s % 3 === 0) { pose(c, "sit"); c.armR.sh.rotation.x = -0.6; c.armR.el.rotation.x = -1.1; }
    c.position.set(x, 0.19, z); c.rotation.y = ry; g.add(c); T.customers.push(c);
  });
  const barista = person({ seed: 91, top: 0x2b2b2b }); pose(barista, "stand"); barista.position.set(-1, 0.16, 24.4); barista.rotation.y = Math.PI; g.add(barista); T.barista = barista;
  shadows(g);
  glass.castShadow = false; glass.receiveShadow = false;
}

// ---------- under the road ----------
function buildUnder(T, mats) {
  const { x0, x1, z0 } = T.CUT;
  const g = new THREE.Group(); T.world.add(g);
  const len = x1 - x0, depth = 2.5;
  // the cut face (z = z0), layered: asphalt, base, soil
  const fc = document.createElement("canvas"); fc.width = 2048; fc.height = 256; const f = fc.getContext("2d");
  const soil = A.tex.excavated_soil_wall.map.image, grav = A.tex.gravel_concrete.map.image, asp = A.tex.asphalt_02.map.image;
  for (let i = 0; i < 2048; i += 128) { f.drawImage(soil, i, 0, 128, 128); f.drawImage(soil, i, 128, 128, 128); }
  for (let i = 0; i < 2048; i += 40) f.drawImage(grav, i, 12, 40, 26);
  for (let i = 0; i < 2048; i += 40) f.drawImage(asp, i, 0, 40, 12);
  f.fillStyle = "rgba(0,0,0,0.25)"; f.fillRect(0, 11, 2048, 2);
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const faceM = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(len, depth), faceM); face.position.set((x0 + x1) / 2, -depth / 2, z0 + 0.001); g.add(face);
  // the trench floor and the far ends
  const soilM = surf("excavated_soil_wall", 2, { color: 0x9a8c7a });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(len, 9 - z0), soilM); fl.rotation.x = -Math.PI / 2; fl.position.set((x0 + x1) / 2, -depth, (z0 + 9) / 2); g.add(fl);
  for (const x of [x0, x1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(9 - z0, depth), soilM); e.position.set(x, -depth / 2, (z0 + 9) / 2); e.rotation.y = x === x0 ? Math.PI / 2 : -Math.PI / 2; g.add(e); }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(len, depth), soilM); back.position.set((x0 + x1) / 2, -depth / 2, 9); back.rotation.y = Math.PI; g.add(back);
  // services, laid along the street in the opened half: water main (blue), power (red duct), the fibre ducts (orange/black)
  const water = rod([x0, -1.6, z0 + 2.2], [x1, -1.6, z0 + 2.2], 0.15, flat(0x2f5f9a, 0.45)); g.add(water);
  const power = rod([x0, -0.9, z0 + 4.4], [x1, -0.9, z0 + 4.4], 0.07, flat(0xb83a2a, 0.5)); g.add(power);
  const ducts = [];
  for (let i = 0; i < 3; i++) { const d = rod([x0, -1.0, z0 + 0.35 + i * 0.26], [x1, -1.0, z0 + 0.35 + i * 0.26], 0.05, flat(i === 1 ? 0xd56a1a : 0x222326, 0.45)); g.add(d); ducts.push(d); }
  // the handhole lid in the north pavement, with its box under it
  const lc = document.createElement("canvas"); lc.width = 256; lc.height = 400; const l = lc.getContext("2d");
  l.fillStyle = "#6d6e6a"; l.fillRect(0, 0, 256, 400); l.strokeStyle = "#57585a"; l.lineWidth = 10; l.strokeRect(5, 5, 246, 390);
  for (let i = 0; i < 12; i++) { l.strokeStyle = "rgba(0,0,0,0.15)"; l.lineWidth = 3; l.beginPath(); l.moveTo(20, 40 + i * 28); l.lineTo(236, 40 + i * 28); l.stroke(); }
  l.fillStyle = "#e8e4d8"; l.font = "700 30px Inter, sans-serif"; l.textAlign = "center"; l.save(); l.translate(128, 200); l.rotate(-Math.PI / 2); l.fillText("FIBER OPTICS", 0, 10); l.restore();
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 1.22), [flat(0x5d5e5a), flat(0x5d5e5a), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.8 }), flat(0x5d5e5a), flat(0x5d5e5a), flat(0x5d5e5a)]);
  lid.position.set(30, 0.165, -7.4); lid.rotation.y = -Math.PI / 2; T.world.add(lid); T.lid = lid; // the words read from the kerb
  shadows(g);
  g.visible = false;
  return { group: g, face, water, power, ducts, depth };
}

// ---------- the land around the city, seen from the air: suburbs, then fields, lanes and villages ----------
// One 6 km canvas on the far floor (the city's own floor in the middle stays the plain ground grey).
function farGround(R, renderer) {
  const N = 4096, M = 6000, c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d"), s = N / M, X = (x) => (x + M / 2) * s, Y = (z) => (z + M / 2) * s;
  const pick = (a) => a[Math.floor(R() * a.length)];
  // fields: a jittered patchwork
  g.fillStyle = "#66733f"; g.fillRect(0, 0, N, N);
  const FIELDS = ["#6e8240", "#8c8a4a", "#5f7438", "#9c8a58", "#7a8c48", "#566b34", "#8f7a4c", "#7a7442", "#5a6f36"];
  for (let z = -M / 2; z < M / 2; z += 160) for (let x = -M / 2; x < M / 2; x += 140 + R() * 120) {
    const w = 120 + R() * 140, h = 120 + R() * 70;
    g.fillStyle = pick(FIELDS); g.fillRect(X(x), Y(z + (R() - 0.5) * 30), w * s, h * s);
    if (R() < 0.35) { g.strokeStyle = "rgba(60,80,45,0.55)"; g.lineWidth = 5 * s; g.strokeRect(X(x), Y(z), w * s, h * s); } // a hedge
  }
  // woods
  for (let i = 0; i < 70; i++) {
    const x = (R() - 0.5) * M, z = (R() - 0.5) * M; if (Math.hypot(x, z) < 1900) continue;
    g.fillStyle = pick(["#4f6338", "#56693c", "#475a33"]);
    for (let j = 0; j < 14; j++) { g.beginPath(); g.arc(X(x + (R() - 0.5) * 260), Y(z + (R() - 0.5) * 180), (30 + R() * 50) * s, 0, Math.PI * 2); g.fill(); }
  }
  // roads out of the city, and lanes between the fields
  g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + R() * 0.3; let x = Math.cos(a) * 1000, z = Math.sin(a) * 1000;
    g.strokeStyle = "#8d8f8c"; g.lineWidth = 9 * s; g.beginPath(); g.moveTo(X(x), Y(z));
    for (let k = 0; k < 40; k++) { const b = a + (R() - 0.5) * 0.25; x += Math.cos(b) * 120; z += Math.sin(b) * 120; g.lineTo(X(x), Y(z)); }
    g.stroke();
  }
  g.strokeStyle = "#a29d88"; g.lineWidth = 4 * s;
  for (let i = 0; i < 60; i++) {
    let x = (R() - 0.5) * M, z = (R() - 0.5) * M; if (Math.hypot(x, z) < 1500) continue;
    const a = Math.floor(R() * 4) * Math.PI / 2; g.beginPath(); g.moveTo(X(x), Y(z));
    x += Math.cos(a) * (300 + R() * 600); z += Math.sin(a) * (300 + R() * 600); g.lineTo(X(x), Y(z)); g.stroke();
  }
  // villages: a few dozen roofs round a crossroads
  const ROOFS = ["#a35f48", "#9a8f86", "#b0a69a", "#8c8c88", "#c2b8a8", "#8e4f3c"];
  for (let i = 0; i < 26; i++) {
    const x = (R() - 0.5) * M * 0.9, z = (R() - 0.5) * M * 0.9; if (Math.hypot(x, z) < 2000) continue;
    for (let j = 0; j < 40; j++) { g.fillStyle = pick(ROOFS); g.fillRect(X(x + (R() - 0.5) * 220), Y(z + (R() - 0.5) * 160), (8 + R() * 6) * s, (8 + R() * 5) * s); }
  }
  // suburbs: a street grid of small houses that thins out from the city's edge (1.1 km) to 1.9 km
  for (let z = -2000; z < 2000; z += 60) for (let x = -2000; x < 2000; x += 70) {
    const r = Math.hypot(x, z), d = Math.min(1, 1 - (r - 1150) / 750); if (r < 950 || d <= 0) continue;
    g.fillStyle = "rgba(112,114,110," + (0.8 * Math.min(1, d * 1.5)).toFixed(2) + ")"; g.fillRect(X(x), Y(z) , 70 * s, 7 * s); g.fillRect(X(x), Y(z), 7 * s, 60 * s); // the streets
    for (let h = 0; h < 8; h++) if (R() < d) {
      g.fillStyle = R() < 0.5 ? pick(ROOFS) : "#6d8a4d";
      g.fillRect(X(x + 9 + (h % 4) * 15 + R() * 2), Y(z + 10 + Math.floor(h / 4) * 24 + R() * 3), 10 * s, 9 * s);
    }
  }
  // the city's own floor: each block and half its streets, so the land meets the city's stepped edge
  g.fillStyle = "#6f716f";
  for (let bx = -7; bx <= 7; bx++) for (let bz = -11; bz <= 11; bz++) {
    if (Math.hypot(bx * 132, bz * 80) > 1100) continue;
    g.fillRect(X(bx * 132 - 66), Y(bz * 80), 132 * s, 80 * s);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / M, 1 / M); t.offset.set(0.5, 0.5); // ShapeGeometry's uv is the shape's own (x, -z) in metres
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

// ---------- every frame ----------
function resetTown(T, t) {
  // the street goes about its morning
  for (const p of T.people) {
    let x = p.x0 + p.speed * t;
    x = ((x + 60) % 120 + 120) % 120 - 60;
    p.position.set(x, 0.15, p.lane);
    p.rotation.y = p.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
    pose(p, "walk", Math.abs(x) / 1.4);
    if (p.onPhone) { p.armR.sh.rotation.x = -0.35; p.armR.sh.rotation.z = 0.55; p.armR.el.rotation.x = -2.35; }
    p.visible = true;
  }
  // the bus: eastbound in the south lane, 9 m/s, every 60 s it comes past
  const bx = ((t * 9) % 540) - 270;
  T.bus.position.set(bx, 0, 2.4); T.bus.rotation.y = 0; T.bus.visible = true;
  for (const c of T.cars) {
    let x = c.x0 + c.dir * 11 * t; x = ((x + 300) % 600 + 600) % 600 - 300;
    c.position.set(x, 0, c.dir > 0 ? 2.2 : -2.2); c.rotation.y = c.dir > 0 ? 0 : Math.PI; c.visible = true;
  }
  for (const s of T.shells) s.set(1, 0);
  for (const l of T.links) l.visible = false;
  T.beam.set(0);
  for (const s of T.slices) s.set(0);
  T.light.set(0, 0);
  T.fibre.visible = false;
  T.seeThrough(0);
  T.under.group.visible = false;
  for (const m of T.cutLid) m.visible = true;
  for (const m of T.cutProps) m.visible = true;
  T.mast.panels.forEach((P) => { P.open(0); P.lowX.concat(P.highX).forEach((x) => x.arms.forEach((a) => a.material.color.set(0xd7d9db))); });
  T.g5.see(0);
  T.phone.explode(0);
  T.phone.group.position.set(-1.85, 0.16 + 0.746 + 0.004, 10.75);
  T.phone.group.rotation.set(-Math.PI / 2, 0, 0);
  T.phone.antennas.forEach((a) => a.material.color.set(0x7d838a));
  T.phone.antennas.forEach((a) => a.material.emissive && a.material.emissive.set(0x000000));
  pose(T.you, "sit");
  if (T.you.userData.cut) { T.you.traverse((o) => { if (o.isMesh) o.visible = true; }); T.you.userData.cut = false; } // see onlyHand()
  T.you.armR.sh.rotation.x = -0.9; T.you.armR.el.rotation.x = -0.6; // resting on the table
  T.you.armL.sh.rotation.x = -0.9; T.you.armL.el.rotation.x = -0.6;
  T.sun.focus([0, 10, 0], 60);
}
