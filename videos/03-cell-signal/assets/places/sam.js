// Sam's city, 300 km from the café, the same morning: a grid of blocks with a shopping street, rooftop masts spread
// a few hundred metres apart (the group of cells that pages Sam), and Sam's flat: a third-floor room behind a real
// window in a cream block on the shopping street, with Sam's olive jacket over a chair and Sam's phone asleep in
// its pocket. The nearest mast is on the roof across the street, in view from the flat's window.
//
// Layout (metres): x along the shopping street (east = +x), z across it (south = +z), y up.
//   shopping street: road z -6..6, pavements 6..10 and -10..-6
//   Sam's building: x 38.8..61.2, z 10..32, shops on the ground floor + 6 floors; Sam's big window: x 48.85..51.15,
//   y 15.0..17.2 on the street face (z = 10), the flat behind it: x 45..55, z 10..15.5, floor y = 14.4
//   the nearest mast: 8 m tall on the 5-storey roof across the street at (57, 21.2, -19), seen from the window
import { THREE, box, cyl, rod, mulberry32, shadows, ORANGE, TEAL, deg, clamp } from "../kit/core.js";
import { A, model, surf, flat } from "../kit/load.js";
import { facadeMat, facadeGeo, roofGeo, parapetGeo, fillStrip, flushBuckets, newBuckets, roadTex, roofClutter, mergeGeometries, GROUND, FLOOR, BAY } from "../kit/city.js";
import { daySky } from "../kit/sky.js";
import { person, pose, SAM } from "../kit/people.js";
import { phone, drawScreen, mast, car, bus, tree, MAT } from "../kit/props.js";
import { shell, ring, link } from "../kit/radio.js";

export const assets = {
  models: ["dining_chair_02", "sofa_02", "wooden_bookshelf_worn", "side_table_01", "potted_plant_02", "desk_lamp_arm_01", "street_lamp_01"],
  tex: ["asphalt_02", "concrete_pavement", "gravel_concrete", "wood_floor", "plastered_wall", "white_plaster_02", "red_brick_03", "concrete_wall_008"],
  img: { sky: "assets/ph/sky/kloofendal_48d_sky.jpg" },
  hdr: { day: "assets/ph/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr" },
};
export const worlds = { sam: (r) => buildSam(r) };

export const SB = { x0: 38.8, x1: 61.2, z0: 10, z1: 32, floors: 6 }; // Sam's building
const FL = GROUND + 3 * FLOOR; // Sam's floor level (the fourth storey), 14.4 m
export const WIN = { x0: 48.85, x1: 51.15, y0: FL + 0.6, y1: FL + 2.8, z: 10 };  // Sam's big window (outer face)
export const ROOM = { x0: 46.4, x1: 53.6, z0: 10.15, z1: 15.5, y0: FL, y1: FL + 3.25 };
export const NEAR_MAST = [57, GROUND + 5 * FLOOR, -19]; // on the roof across the street (21.2 m), mast 8 m

/** The street face of Sam's building (faces -z) with a real hole for Sam's window; UVs in bays and floors. */
function holedFacade(x0, x1, y0, y1, z, hole, mat, inward = false) {
  const s = new THREE.Shape();
  // shape coords: (-x, y) so that rotating by pi about y puts it at world x, facing -z
  s.moveTo(-x0, y0); s.lineTo(-x1, y0); s.lineTo(-x1, y1); s.lineTo(-x0, y1); s.closePath();
  const h = new THREE.Path();
  h.moveTo(-hole.x0, hole.y0); h.lineTo(-hole.x0, hole.y1); h.lineTo(-hole.x1, hole.y1); h.lineTo(-hole.x1, hole.y0); h.closePath();
  s.holes.push(h);
  const g = new THREE.ShapeGeometry(s);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const xw = -pos.getX(i), y = pos.getY(i); uv.setXY(i, (x1 - xw) / BAY, (y - y0) / FLOOR); }
  g.rotateY(Math.PI);
  g.translate(0, 0, z);
  if (inward) { // the same wall seen from inside: flip it to face +z
    const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; }
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, 1);
  }
  return new THREE.Mesh(g, mat);
}

/** Box-building facades without the -z face (that one is built with a hole). */
function facade3(w, h, d, x, z, y0, o = {}) {
  const fl = o.floor ?? FLOOR, bay = o.bay ?? BAY;
  const pos = [], uv = [], nor = [], idx = [];
  const quad = (p0, p1, nx, nz, len) => {
    const i = pos.length / 3;
    pos.push(p0[0], y0, p0[1], p1[0], y0, p1[1], p1[0], y0 + h, p1[1], p0[0], y0 + h, p0[1]);
    const u1 = Math.max(1, Math.round(len / bay)), v1 = h / fl;
    uv.push(0, 0, u1, 0, u1, v1, 0, v1);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  quad([x0, z1], [x1, z1], 0, 1, w); quad([x1, z1], [x1, z0], 1, 0, d); quad([x0, z0], [x0, z1], -1, 0, d);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Sam's olive jacket hung over a chair back by its shoulders, front facing out (the chair's -z side): lapels,
 *  buttons, two flap pockets; Sam's phone is in the right-hand pocket (as you look at it). top: the chair back's
 *  top rail height, in the chair's frame. Returns the group and its handles. */
function jacketOnChair(top) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: SAM.jacket, roughness: 0.9, transparent: true, opacity: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x46522a, roughness: 0.92, transparent: true, opacity: 1 });
  const lining = new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.7, transparent: true, opacity: 1 });
  const L = 0.66, Wp = 0.245, zf = -0.085; // panel length, panel width, the front's z
  // shoulders rolled over the rail, and the back panel on the chair's other side
  const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.36, 4, 12), mat); sh.rotation.z = Math.PI / 2; sh.position.set(0, top + 0.01, -0.02); g.add(sh);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.02), mat); back.position.set(0, top - 0.25, 0.05); g.add(back);
  // inside the V: the lining
  const lin = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), lining); lin.position.set(0, top - 0.15, zf + 0.012); lin.rotation.y = Math.PI; g.add(lin);
  // the two front panels, each with a V cut at the neck (shape in x, y; extruded a little in z)
  const panel = (side) => {
    const sh2 = new THREE.Shape();
    const xo = side * Wp, xi = side * -0.012;
    sh2.moveTo(xi, -L); sh2.lineTo(xo, -L); sh2.lineTo(xo, -0.02); sh2.lineTo(side * 0.08, 0.0); sh2.lineTo(xi, -0.3); sh2.closePath();
    const geo = new THREE.ExtrudeGeometry(sh2, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
    const m = new THREE.Mesh(geo, mat); m.position.set(0, top, zf - 0.011); m.rotation.y = Math.PI; g.add(m);
    // the lapel: a darker folded strip along the V
    const lp = new THREE.Shape(); lp.moveTo(side * 0.08, 0); lp.lineTo(xi + side * 0.01, -0.3); lp.lineTo(side * 0.1, -0.2); lp.lineTo(side * 0.14, -0.02); lp.closePath();
    const lm = new THREE.Mesh(new THREE.ExtrudeGeometry(lp, { depth: 0.008, bevelEnabled: false }), dark); lm.position.set(0, top, zf - 0.036); lm.rotation.y = Math.PI; g.add(lm);
    // a flap pocket at the hip
    const flap = box(0.15, 0.035, 0.012, dark, -side * 0.125, top - 0.44, zf - 0.04); g.add(flap);
    return m;
  };
  panel(1); panel(-1);
  for (let i = 0; i < 3; i++) g.add(cyl(0.011, 0.011, 0.006, flat(0x2a2418, 0.5), 12, 0.0, top - 0.34 - i * 0.1, zf - 0.038).rotateX(Math.PI / 2));
  // sleeves hanging down the sides, a little forward
  for (const sx of [-1, 1]) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 4, 12), mat); s.position.set(sx * 0.27, top - 0.3, zf + 0.02); s.rotation.z = sx * 0.07; s.rotation.x = 0.05; g.add(s); }
  // the phone in the right-hand pocket (as you look at the jacket): behind the cloth, screen facing out (-z)
  const pocket = new THREE.Object3D(); pocket.position.set(-0.125, top - 0.5, zf - 0.045); g.add(pocket);
  const P = phone();
  P.group.rotation.set(0, Math.PI, 0);
  P.group.position.set(-0.125, top - 0.52, zf + 0.012);
  g.add(P.group);
  const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.3), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xcfe6ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  glow.position.set(-0.125, top - 0.52, zf - 0.05); glow.rotation.y = Math.PI; glow.renderOrder = 20; g.add(glow); // after the (transparent) cloth
  shadows(g);
  glow.castShadow = false;
  return { group: g, mats: [mat, dark, lining], pocket, P, glow, phoneRest: P.group.position.clone() };
}

export function buildSam(renderer, o = {}) {
  const R = mulberry32(o.seed ?? 303);
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 115, fogNear: 700, fogFar: 5000 });
  const W = { scene, sky, sun: sky.sun, near: 0.02, far: 8000 };
  const mats = {
    road: new THREE.MeshStandardMaterial({ map: roadTex(12), roughness: 0.92 }),
    pave: surf("concrete_pavement", 2.5),
    roof: surf("gravel_concrete", 4, { color: 0xb8b6b0 }),
    parapet: flat(0x9c9a94, 0.85),
    shop: facadeMat("shop", { sign: "#5a3b2a" }),
    clutter: flat(0xb5b8ba, 0.6, 0.3),
    ground: flat(0x6c6e6c, 0.95),
    block: surf("concrete_pavement", 3, { color: 0xc9c7c2 }),
  };
  const world = new THREE.Group(); scene.add(world);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), mats.ground); far.rotation.x = -Math.PI / 2; far.position.y = -0.05; far.receiveShadow = true; world.add(far);
  // the shopping street's road surface
  const road = new THREE.Mesh(new THREE.PlaneGeometry(900, 12), mats.road); road.rotation.x = -Math.PI / 2; road.position.y = 0.0;
  { const uv = road.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 900 / 12, uv.getY(i)); }
  road.receiveShadow = true; world.add(road);

  // ---------- the blocks: streets every 120 m (x) and 100 m (z), the shopping street at z = 0 ----------
  const B = newBuckets(); B.clutter = [];
  const blocks = [];
  for (let i = -6; i <= 5; i++) for (let j = -7; j <= 6; j++) {
    const x0 = i * 120 + 8, x1 = (i + 1) * 120 - 8;
    const zA = j * 100 + 10, zB = (j + 1) * 100 - 10;
    const cx = (x0 + x1) / 2, cz = (zA + zB) / 2;
    if (Math.hypot(cx, cz) > 780) continue;
    blocks.push([x0, x1, zA, zB]);
    const dist = Math.hypot(cx, cz);
    const shopping = j === 0 || j === -1;
    const floors = (r) => Math.max(2, Math.round((dist < 350 ? 4 : 3) + r() * (dist < 350 ? 6 : 4)));
    const strip = (xa, xb, za, zb, front) => fillStrip(B, xa, xb, za, zb, R, { front, floors, shops: shopping && ((front === "-z" && j === 0) || (front === "+z" && j === -1)) });
    const fsA = i === 0 && j === 0 // Sam's block: a gap for Sam's building
      ? [...strip(x0, SB.x0 - 0.4, zA, zA + 26, "-z"), ...strip(SB.x1 + 0.4, x1, zA, zA + 26, "-z")]
      : strip(x0, x1, zA, zA + 26, "-z");
    const fsB = i === 0 && j === -1 // the mast building's block: a gap for it
      ? [...strip(x0, 43.6, zB - 26, zB, "+z"), ...strip(66.4, x1, zB - 26, zB, "+z")]
      : strip(x0, x1, zB - 26, zB, "+z");
    const fs = [...fsA, ...fsB];
    for (const f of fs) if (R() < 0.55) roofClutter(B, f, R);
  }
  const slabGeos = blocks.map(([x0, x1, zA, zB]) => {
    const g = new THREE.BoxGeometry(x1 - x0 + 8, 0.15, zB - zA + 8);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 3, uv.getY(i) * (zB - zA) / 3);
    return g.translate((x0 + x1) / 2, 0.075, (zA + zB) / 2);
  });
  const slabs = new THREE.Mesh(mergeGeometries(slabGeos), mats.block); slabs.receiveShadow = true; world.add(slabs);
  flushBuckets(world, B, mats);
  { const m = new THREE.Mesh(mergeGeometries(B.clutter), mats.clutter); m.castShadow = m.receiveShadow = true; world.add(m); }

  // ---------- Sam's building: cream, shops on the ground floor, a real window into Sam's flat ----------
  const sb = new THREE.Group(); world.add(sb); W.building = sb;
  const H = GROUND + SB.floors * FLOOR, w = SB.x1 - SB.x0, d = SB.z1 - SB.z0, cx = (SB.x0 + SB.x1) / 2, cz = (SB.z0 + SB.z1) / 2;
  const cream = facadeMat("cream");
  sb.add(holedFacade(SB.x0, SB.x1, GROUND, H, SB.z0, WIN, cream));
  sb.add(new THREE.Mesh(facade3(w, H - GROUND, d, cx, cz, GROUND), cream));
  { // the ground floor shops all round (bay 6)
    const g = new THREE.BufferGeometry().copy(facade3(w, GROUND, d, cx, cz, 0, { floor: GROUND, bay: 5.6 }));
    sb.add(new THREE.Mesh(g, mats.shop));
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, GROUND), mats.shop); front.position.set(cx, GROUND / 2, SB.z0 - 0.001); front.rotation.y = Math.PI;
    { const uv = front.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i)); }
    sb.add(front);
  }
  sb.add(new THREE.Mesh(roofGeo(w, d, cx, cz, H), mats.roof), new THREE.Mesh(parapetGeo(w, d, cx, cz, H, 0.9), mats.parapet));
  shadows(sb);

  // ---------- the flat ----------
  const flatG = new THREE.Group(); world.add(flatG); W.flat = flatG;
  {
    const plaster = new THREE.MeshStandardMaterial({ color: 0xebe4d8, roughness: 0.93 });
    const floorM = surf("wood_floor", 2.0);
    const { x0, x1, z0, z1, y0, y1 } = ROOM;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floorM); fl.rotation.x = -Math.PI / 2; fl.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2);
    { const uv = fl.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 2, uv.getY(i) * (z1 - z0) / 2); }
    flatG.add(fl);
    const wall = (wd, ht, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, ht), plaster); m.position.set(x, y, z); m.rotation.y = ry; const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * wd / 2.5, u.getY(i) * ht / 2.5); flatG.add(m); return m; };
    wall(x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2, z1, Math.PI);           // back wall (faces -z)
    wall(z1 - z0, y1 - y0, x0, (y0 + y1) / 2, (z0 + z1) / 2, Math.PI / 2);        // left wall (faces +x)
    wall(z1 - z0, y1 - y0, x1, (y0 + y1) / 2, (z0 + z1) / 2, -Math.PI / 2);       // right wall (faces -x)
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), flat(0xf3f0ea, 0.9)); ceil.rotation.x = Math.PI / 2; ceil.position.set((x0 + x1) / 2, y1, (z0 + z1) / 2); flatG.add(ceil);
    // the inside of the street wall, with the same window hole
    const inner = holedFacade(x0, x1, y0, y1, z0, WIN, plaster, true);
    { const uv = inner.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * BAY / 2.5, uv.getY(i) * FLOOR / 2.5); }
    flatG.add(inner);
    // window reveal (the wall's thickness), frame, sill, glass
    const frameM = flat(0xf2f2ee, 0.5);
    const wy = (WIN.y0 + WIN.y1) / 2, wx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0;
    flatG.add(box(ww, 0.02, 0.17, plaster, wx, WIN.y0 - 0.01, (WIN.z + z0) / 2), box(ww, 0.02, 0.17, plaster, wx, WIN.y1 + 0.01, (WIN.z + z0) / 2));
    flatG.add(box(0.02, wh, 0.17, plaster, WIN.x0 - 0.01, wy, (WIN.z + z0) / 2), box(0.02, wh, 0.17, plaster, WIN.x1 + 0.01, wy, (WIN.z + z0) / 2));
    flatG.add(box(ww + 0.12, 0.04, 0.24, frameM, wx, WIN.y0 + 0.02, z0 + 0.09)); // sill inside
    for (const fx of [WIN.x0 + 0.03, wx, WIN.x1 - 0.03]) flatG.add(box(0.06, wh, 0.06, frameM, fx, wy, WIN.z + 0.04));
    for (const fy of [WIN.y0 + 0.03, WIN.y0 + wh * 0.62, WIN.y1 - 0.03]) flatG.add(box(ww, 0.06, 0.06, frameM, wx, fy, WIN.z + 0.04));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshStandardMaterial({ color: 0xcfe0ea, roughness: 0.03, transparent: true, opacity: 0.1, depthWrite: false }));
    glass.position.set(wx, wy, WIN.z + 0.05); flatG.add(glass); W.glass = glass;
    // furniture: the chair by the window with the jacket, a sofa, shelves, a side table and lamp, a rug, a plant
    const chair = model("dining_chair_02", 1); chair.position.set(50.9, y0, 11.35); chair.rotation.y = deg(200); flatG.add(chair); W.chair = chair;
    const J = jacketOnChair(0.93);
    chair.add(J.group); J.group.position.set(0, 0, -0.2); // the back rail of dining_chair_02 is at about z -0.2, y 0.93
    W.jacket = J;
    const sofa = model("sofa_02", 1); sofa.position.set(47.4, y0, 13.3); sofa.rotation.y = Math.PI / 2; flatG.add(sofa);
    const shelf = model("wooden_bookshelf_worn", 1); shelf.position.set(52.2, y0, z1 - 0.25); shelf.rotation.y = Math.PI; flatG.add(shelf);
    const side = model("side_table_01", 1); side.position.set(47.2, y0, 11.1); flatG.add(side);
    const lamp = model("desk_lamp_arm_01", 1); lamp.position.set(47.2, y0 + 0.55, 11.1); flatG.add(lamp);
    const plant = model("potted_plant_02", 1); plant.position.set(53.0, y0, 10.7); flatG.add(plant);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), flat(0x8a5a44, 0.95)); rug.rotation.x = -Math.PI / 2; rug.position.set(49.4, y0 + 0.005, 13.2); flatG.add(rug);
    const warm = new THREE.PointLight(0xffdcb4, 9, 10, 1.5); warm.position.set(49, y1 - 0.4, 13.5); flatG.add(warm);
    const fill = new THREE.PointLight(0xe8f0ff, 5, 8, 1.5); fill.position.set(50, y0 + 2.2, 10.8); flatG.add(fill); // daylight bouncing in from the window
    shadows(flatG);
    glass.castShadow = false;
  }
  // Sam: standing by the chair (hidden until a shot shows Sam)
  const sam = person({ ...SAM, jacket: undefined }); sam.position.set(51.7, ROOM.y0, 12.1); sam.rotation.y = deg(225); world.add(sam); W.sam = sam;
  W.pocketAt = () => { const v = new THREE.Vector3(); W.jacket.pocket.getWorldPosition(v); return v.toArray(); };
  W.phoneAt = () => { const v = new THREE.Vector3(); W.jacket.P.group.getWorldPosition(v); return v.toArray(); };
  W.windowAt = [(WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, WIN.z];

  // ---------- the towers: the nearest on the roof across the street, the rest of the group a few hundred metres out ----------
  const mb = new THREE.Group(); world.add(mb);
  { // the mast building across the street (concrete, 7 floors)
    const H2 = GROUND + 5 * FLOOR;
    mb.add(new THREE.Mesh(facadeGeo(22.4, H2 - GROUND, 26, 55, -23, GROUND), facadeMat("concrete")));
    mb.add(new THREE.Mesh(facadeGeo(22.4, GROUND, 26, 55, -23, 0, { floor: GROUND, bay: 5.6 }), mats.shop));
    mb.add(new THREE.Mesh(roofGeo(22.4, 26, 55, -23, H2), mats.roof), new THREE.Mesh(parapetGeo(22.4, 26, 55, -23, H2, 1.0), mats.parapet));
    shadows(mb);
  }
  const towerSpots = [NEAR_MAST, [-250, 0, -170], [-60, 0, 280], [300, 0, 170], [320, 0, -240], [-330, 0, 160], [40, 0, -360]];
  W.towers = towerSpots.map((p, i) => {
    const M = mast({ h: i === 0 ? 8 : 7, az: [-30, 10, 40, -20, 25, -45, 5][i], tilt: 4 });
    let y = p[1];
    if (i > 0) { // a plain tall block under each of the others
      const hh = GROUND + (7 + (i % 3)) * FLOOR;
      const blk = new THREE.Group();
      blk.add(new THREE.Mesh(facade3(24, hh, 24, p[0], p[2], 0, {}), facadeMat(i % 2 ? "concrete" : "office")));
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(24, hh), facadeMat(i % 2 ? "concrete" : "office")); fr.position.set(p[0], hh / 2, p[2] - 12); fr.rotation.y = Math.PI;
      { const uv = fr.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 7.5, uv.getY(k) * hh / FLOOR); } blk.add(fr);
      blk.add(new THREE.Mesh(roofGeo(24, 24, p[0], p[2], hh), mats.roof), new THREE.Mesh(parapetGeo(24, 24, p[0], p[2], hh, 1.0), mats.parapet));
      shadows(blk); world.add(blk);
      y = hh;
    }
    M.group.position.set(p[0], y, p[2]); world.add(M.group);
    const at = [p[0], y + M.top, p[2]];
    const rg = ring(TEAL, { width: 0.11 }); rg.position.set(p[0], y + 1.5, p[2]); rg.material.depthTest = false; scene.add(rg); // drawn over the roofs: seen from above
    const sh = shell(TEAL); sh.position.set(...at); scene.add(sh);
    return { M, at, ring: rg, shell: sh, base: [p[0], y, p[2]] };
  });
  W.nearest = W.towers[0]; // (not W.near: that is the camera near plane)

  // ---------- life on the shopping street ----------
  W.people = [];
  for (let i = 0; i < 34; i++) {
    const p = person({ seed: 600 + i * 17 });
    p.lane = (i % 2 ? 1 : -1) * (7.0 + (i % 3) * 0.9);
    p.speed = (1.0 + (i % 5) * 0.09) * (i % 4 < 2 ? 1 : -1);
    p.x0 = -20 + ((i * 41) % 140);
    p.onPhone = i % 4 === 0;
    world.add(p); W.people.push(p);
  }
  const furn = new THREE.Group(); world.add(furn);
  for (let x = -16; x <= 120; x += 18) for (const z of [-6.4, 6.4]) { const l = model("street_lamp_01", 1.6); l.position.set(x + (z > 0 ? 9 : 0), 0.15, z + (z > 0 ? 0.3 : -0.3)); l.rotation.y = z > 0 ? Math.PI : 0; furn.add(l); }
  for (let x = -12; x <= 120; x += 22) for (const z of [-8.4, 8.4]) if (Math.abs(x - 50) > 8) { const t = tree(6 + R() * 2, Math.floor(R() * 100)); t.position.set(x, 0.15, z); furn.add(t); }
  W.cars = [0x8a8f96, 0x2f4a6d, 0xb8b8b4, 0x6a2a2a, 0x2c2f33].map((c, i) => { const v = car(c); v.dir = i % 2 ? 1 : -1; v.x0 = -150 + i * 80; world.add(v); return v; });
  W.bus = bus(0x2f6f9a); world.add(W.bus);

  // ---------- radio for the shots ----------
  const fx = new THREE.Group(); scene.add(fx);
  W.shells = [shell(ORANGE), shell(ORANGE), shell(TEAL), shell(TEAL)]; fx.add(...W.shells);
  W.links = [link(ORANGE), link(TEAL)]; fx.add(...W.links);

  /** the phone in the pocket: "dark" | "blink" (a brief look for its name) | "lit" | "incoming"; light 0..1 */
  W.phoneState = (mode, light = 1) => {
    const P = W.jacket.P;
    if (mode === "dark") drawScreen(P, { mode: "dark" });
    else if (mode === "blink") P.screen.draw("lock", (c, w, h) => { // the lock screen, just the time
      c.fillStyle = "#0b0e14"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#e8ecf2"; c.font = "300 150px Inter, sans-serif"; c.textAlign = "center"; c.fillText("9:41", w / 2, 300);
    });
    else drawScreen(P, { mode: "incoming", name: "You", bars: 4 });
    W.jacket.glow.material.opacity = mode === "dark" ? 0 : mode === "blink" ? 0.3 * light : 0.9 * light;
    P.screen.face.material.color.setScalar(mode === "blink" ? 0.15 + 0.85 * light : 1);
  };
  /** the jacket turns see-through so the pocket's phone shows (k 0..1) */
  W.pocketSee = (k) => { for (const m of W.jacket.mats) { m.opacity = 1 - 0.75 * k; m.depthWrite = k < 0.02; } };
  /** the phone buzzing: a fast small shake of phone and jacket while on */
  W.buzz = (t, on) => {
    const s = on ? Math.sin(t * 2 * Math.PI * 28) * 0.0025 * (Math.sin(t * Math.PI * 2 * 0.8) > 0 ? 1 : 0) : 0;
    W.jacket.group.position.x = s * 0.5; W.jacket.P.group.position.x = W.jacket.phoneRest.x + s;
  };

  W.reset = (t, S) => {
    for (const p of W.people) {
      let x = p.x0 + p.speed * t; x = ((x + 20) % 140 + 140) % 140 - 20;
      p.position.set(x, 0.15, p.lane); p.rotation.y = p.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
      pose(p, "walk", Math.abs(x) / 1.4);
      if (p.onPhone) { p.armR.sh.rotation.x = -0.55; p.armR.el.rotation.x = -1.15; p.head.rotation.x = 0.35; }
    }
    for (const c of W.cars) { let x = c.x0 + c.dir * 10 * t; x = ((x + 300) % 600 + 600) % 600 - 300; c.position.set(x, 0, c.dir > 0 ? 2.6 : -2.6); c.rotation.y = c.dir > 0 ? 0 : Math.PI; }
    W.bus.position.set(((t * 8 + 200) % 520) - 260, 0, -2.6); W.bus.rotation.y = Math.PI;
    for (const T of W.towers) { T.ring.set(1, 0); T.ring.material.depthTest = false; T.ring.position.y = T.base[1] + 1.5; T.shell.set(1, 0); T.shell.material.side = THREE.FrontSide; }
    for (const s of W.shells) { s.set(1, 0); s.material.side = THREE.FrontSide; }
    for (const l of W.links) l.visible = false;
    W.phoneState("dark"); W.pocketSee(0); W.buzz(t, false);
    W.sam.visible = false; pose(W.sam, "stand");
    W.jacket.P.group.position.copy(W.jacket.phoneRest); W.jacket.P.group.rotation.set(0, Math.PI, 0);
    if (W.jacket.P.group.parent !== W.jacket.group) W.jacket.group.add(W.jacket.P.group);
    W.sun.focus([50, 10, 0], 70);
  };
  W.reset(0);
  return W;
}
