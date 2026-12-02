// Two Layers Down kit: the pin tumbler lock, built in code to real sizes. 1 unit = 1 mm.
// Axes: x runs along the plug from the lock face (x = 0) to the back; y is up (pins on top); z points at the camera.
// The housing and plug are cut in half on the plane z = 0 (the back half is kept), so the camera sees inside.
// Pins, springs and the key are whole. Sizes follow a Schlage-style 5-pin cylinder (see research.md).
import { THREE } from "./core.js";
import { toCreasedNormals } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/utils/BufferGeometryUtils.js/+esm";

const IN = 25.4;
export const D = {
  N: 5,
  PIN_R: 0.115 * IN / 2, // pin diameter 0.115"
  SPACING: 0.156 * IN, // centre to centre
  FIRST: 0.231 * IN, // shoulder to first cut
  R_PLUG: 0.5 * IN / 2, // plug diameter 0.500"
  GAP: 0.09, // plug-to-housing clearance, drawn a little wider than life so the line reads
  R_HOUSE: 9.6,
  TOWER_W: 8.6,
  TOWER_TOP: 21.5,
  CH_TOP: 20.0,
  LEN: 27.4,
  BLADE_T: 2.1,
  BLADE_BOTTOM: -6.25, // the key sits 0.500" below the shear line (Schlage EDP), close to the bottom of the plug
  BLADE_H: 0.343 * IN,
  KEYWAY_BOTTOM: -6.3,
  KEYWAY_TOP: 3.45,
  KEYWAY_HALF: 1.2,
  ROOT0: 0.335 * IN, // depth 0 root, measured from the bottom of the blade
  STEP: 0.015 * IN, // each depth is 0.015" deeper
  FLAT: 0.031 * IN, // flat at the bottom of each cut
  CUT_HALF: (50 * Math.PI) / 180, // 100° cutter
  REST: -1.4, // where an empty lock's key pins hang (below the deepest cut, so every driver still crosses the line)
  DRIVER: 0.165 * IN, // standard Schlage top pin
  KEY_LEN: 27.0,
};
D.SHEAR = D.R_PLUG;
D.R_BORE = D.R_PLUG + D.GAP;
export const chamberX = (i) => D.FIRST + i * D.SPACING;
export const rootY = (d) => D.BLADE_BOTTOM + D.ROOT0 - D.STEP * d; // height of a cut's floor
export const keyPinLen = (d) => D.SHEAR - rootY(d); // the right key puts the top of the key pin exactly on the shear line

// ---------- materials ----------
const DS = THREE.DoubleSide;
function hatch(base, ink, dir) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = ink; g.lineWidth = 5;
  for (let k = -256; k <= 512; k += 32) {
    g.beginPath();
    if (dir > 0) { g.moveTo(k, 256); g.lineTo(k + 256, 0); } else { g.moveTo(k, 0); g.lineTo(k + 256, 256); }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / 5, 1 / 5); // 8 lines per 5 mm
  tex.anisotropy = 8;
  return tex;
}
export const LM = {
  housing: new THREE.MeshStandardMaterial({ color: 0xb8955c, metalness: 1, roughness: 0.42 }),
  housingIn: new THREE.MeshStandardMaterial({ color: 0x9c7c48, metalness: 1, roughness: 0.55, side: DS }),
  housingCut: new THREE.MeshStandardMaterial({ map: hatch("#e6d3a6", "#c9ae78", 1), metalness: 0.15, roughness: 0.6 }),
  plug: new THREE.MeshStandardMaterial({ color: 0xc4a56c, metalness: 1, roughness: 0.4 }),
  plugIn: new THREE.MeshStandardMaterial({ color: 0xa3854f, metalness: 1, roughness: 0.55, side: DS }),
  plugCut: new THREE.MeshStandardMaterial({ map: hatch("#efe0bb", "#d4bb86", -1), metalness: 0.15, roughness: 0.6 }),
  keyPin: new THREE.MeshStandardMaterial({ color: 0xc9a868, metalness: 1, roughness: 0.32 }),
  driver: new THREE.MeshStandardMaterial({ color: 0xb4b9bf, metalness: 1, roughness: 0.3 }),
  spring: new THREE.MeshStandardMaterial({ color: 0x9ea4aa, metalness: 1, roughness: 0.35 }),
  key: new THREE.MeshStandardMaterial({ color: 0xcfcdc4, metalness: 1, roughness: 0.3 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x8d9399, metalness: 1, roughness: 0.38 }),
  grip: new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.6 }),
};
export const mesh = (g, m) => new THREE.Mesh(g, m);

// ---------- geometry helpers ----------
/** Extrude a cross-section drawn in (u = -z, v = y) along +x, drop the faces on the cut plane z = 0, smooth the curves. */
function extrudeX(shape, len, x0 = 0) {
  let g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 72 });
  g.rotateY(Math.PI / 2); // local (u, v, d) -> world (d, v, -u)
  g.translate(x0, 0, 0);
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position.array;
  const keep = [];
  for (let i = 0; i < p.length; i += 9) {
    if (Math.abs(p[i + 2]) < 1e-4 && Math.abs(p[i + 5]) < 1e-4 && Math.abs(p[i + 8]) < 1e-4) continue;
    for (let k = 0; k < 9; k++) keep.push(p[i + k]);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3));
  return toCreasedNormals(out, 0.6);
}
/** A flat face on the cut plane (facing the camera), from a list of polygons in (x, y). */
function cutFace(polys) {
  const shapes = polys.map((pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ShapeGeometry(shapes);
}
/** The back half of a vertical bore (radius r, y from y0 to y1) seen from inside. */
function halfBore(r, y0, y1) {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, 40, 1, true, Math.PI / 2, Math.PI);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
function halfDisc(r, y, down = true) {
  const g = new THREE.CircleGeometry(r, 40, Math.PI, Math.PI); // the z < 0 half
  g.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}
const lathe = (pts, segs = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);

// ---------- pins and springs ----------
const R = D.PIN_R;
/** Key pin: a bullet nose at the bottom that rides on the key. y = 0 is the tip. */
export function keyPinGeo(len) {
  return lathe([[0, 0], [0.42, 0.06], [0.82, 0.26], [1.12, 0.56], [1.32, 0.9], [R, 1.25], [R, len - 0.1], [R - 0.08, len], [0, len]]);
}
export function driverGeo(len = D.DRIVER) {
  return lathe([[0, 0], [R - 0.12, 0], [R, 0.12], [R, len - 0.12], [R - 0.12, len], [0, len]]);
}
/** Spool: full width at both ends, a narrow waist between them. */
export function spoolGeo(len = D.DRIVER) {
  const w = R * 0.62;
  return lathe([[0, 0], [R - 0.12, 0], [R, 0.12], [R, 1.0], [w, 1.45], [w, len - 1.45], [R, len - 1.0], [R, len - 0.12], [R - 0.12, len], [0, len]]);
}
/** Serrated: a row of shallow grooves. */
export function serratedGeo(len = D.DRIVER) {
  const pts = [[0, 0], [R - 0.12, 0], [R, 0.12]];
  for (let y = 0.7; y < len - 0.6; y += 0.62) pts.push([R, y], [R - 0.22, y + 0.2], [R, y + 0.4]);
  pts.push([R, len - 0.12], [R - 0.12, len], [0, len]);
  return lathe(pts);
}
/** Mushroom: a full head, then a narrow neck that flares back out. */
export function mushroomGeo(len = D.DRIVER) {
  const w = R * 0.6;
  return lathe([[0, 0], [R - 0.12, 0], [R, 0.12], [R, 0.6], [w * 0.92, 0.75], [w * 0.92, 1.2], [R * 0.97, len - 0.8], [R, len - 0.7], [R, len - 0.12], [R - 0.12, len], [0, len]]);
}

const springCache = new Map();
/** A coil spring of a given length (geometries cached per 0.05 mm). */
export function springGeo(len) {
  const q = Math.max(1.5, Math.round(len * 20) / 20);
  if (springCache.has(q)) return springCache.get(q);
  const coils = 9, cr = R - 0.32, wire = 0.17;
  const curve = new THREE.Curve();
  curve.getPoint = (u, target = new THREE.Vector3()) => {
    const a = u * coils * Math.PI * 2;
    // flat, closed end coils
    const yy = u < 0.06 ? (u / 0.06) * 0.35 : u > 0.94 ? q - ((1 - u) / 0.06) * 0.35 : 0.35 + ((u - 0.06) / 0.88) * (q - 0.7);
    return target.set(cr * Math.cos(a), yy, cr * Math.sin(a));
  };
  const g = new THREE.TubeGeometry(curve, coils * 24, wire, 6, false);
  springCache.set(q, g);
  return g;
}

// ---------- the lock ----------
/**
 * stacks[i]: { x, keyPin, driver, spring, len, setPins(keyBottom, driverBottom?) }.
 * The plug group turns about x; the key pins ride in it. Drivers and springs stay in the housing.
 */
export function buildLock(bitting = [3, 6, 2, 8, 4]) {
  const group = new THREE.Group();
  const housing = new THREE.Group();
  const plug = new THREE.Group();
  group.add(housing, plug);
  const L = D.LEN, RH = D.R_HOUSE, RB = D.R_BORE, RP = D.R_PLUG, TW = D.TOWER_W / 2, TT = D.TOWER_TOP;

  // housing: a round body with a tower on top, cut in half
  const yJoin = Math.sqrt(RH * RH - TW * TW);
  const hs = new THREE.Shape();
  hs.moveTo(0, TT);
  hs.lineTo(TW - 1.6, TT);
  hs.quadraticCurveTo(TW, TT, TW, TT - 1.6);
  hs.lineTo(TW, yJoin);
  hs.absarc(0, 0, RH, Math.atan2(yJoin, TW), -Math.PI / 2, true);
  hs.lineTo(0, -RB);
  hs.absarc(0, 0, RB, -Math.PI / 2, Math.PI / 2, false);
  hs.lineTo(0, TT);
  housing.add(mesh(extrudeX(hs, L), LM.housing));
  // its cut face: a strip under the bore, and the tower with the pin chambers as slots
  const tower = [[0, RB], [0, TT]];
  const top = [[L, TT], [L, RB]];
  const slots = [];
  for (let i = D.N - 1; i >= 0; i--) {
    const x = chamberX(i);
    slots.push([x + R, RB], [x + R, D.CH_TOP], [x - R, D.CH_TOP], [x - R, RB]);
  }
  housing.add(mesh(cutFace([[[0, -RH], [L, -RH], [L, -RB], [0, -RB]], [...tower, ...top, ...slots]]), LM.housingCut));
  for (let i = 0; i < D.N; i++) {
    const w = mesh(halfBore(R, RB, D.CH_TOP), LM.housingIn);
    w.position.x = chamberX(i);
    const c = mesh(halfDisc(R, D.CH_TOP), LM.housingIn);
    c.position.x = chamberX(i);
    housing.add(w, c);
  }

  // plug: a cylinder with the keyway slot and five chambers, cut in half
  const KB = D.KEYWAY_BOTTOM, KT = D.KEYWAY_TOP, KH = D.KEYWAY_HALF;
  const ps = new THREE.Shape();
  ps.moveTo(0, RP);
  ps.absarc(0, 0, RP, Math.PI / 2, -Math.PI / 2, true);
  ps.lineTo(0, KB);
  ps.lineTo(KH, KB);
  ps.lineTo(KH, KB + 2.2); ps.lineTo(KH - 0.45, KB + 2.7); ps.lineTo(KH - 0.45, KB + 3.6); ps.lineTo(KH, KB + 4.1); // a ward
  ps.lineTo(KH, KT - 0.4);
  ps.lineTo(KH - 0.4, KT);
  ps.lineTo(0, KT);
  ps.lineTo(0, RP);
  const FL = 0.9; // front lip
  plug.add(mesh(extrudeX(ps, L + FL, -FL), LM.plug));
  const lip = new THREE.Shape();
  lip.moveTo(0, RP + 1.3);
  lip.absarc(0, 0, RP + 1.3, Math.PI / 2, -Math.PI / 2, true);
  lip.lineTo(0, -RP);
  lip.absarc(0, 0, RP, -Math.PI / 2, Math.PI / 2, false);
  lip.lineTo(0, RP + 1.3);
  plug.add(mesh(extrudeX(lip, FL, -FL), LM.plug));
  const pTop = [[-FL, KT], [-FL, RP + 1.3], [0, RP + 1.3], [0, RP]];
  const pSlots = [];
  for (let i = 0; i < D.N; i++) {
    const x = chamberX(i);
    pSlots.push([x - R, RP], [x - R, KT], [x + R, KT], [x + R, RP]);
  }
  plug.add(mesh(cutFace([
    [[-FL, -RP - 1.3], [0, -RP - 1.3], [0, -RP], [L, -RP], [L, KB], [-FL, KB]],
    [...pTop, ...pSlots, [L, RP], [L, KT]],
  ]), LM.plugCut));
  for (let i = 0; i < D.N; i++) {
    const w = mesh(halfBore(R, KT, RP), LM.plugIn);
    w.position.x = chamberX(i);
    plug.add(w);
  }

  // pin stacks
  const stacks = bitting.map((d, i) => {
    const x = chamberX(i), len = keyPinLen(d);
    const keyPin = mesh(keyPinGeo(len), LM.keyPin.clone());
    const driver = mesh(driverGeo(), LM.driver.clone());
    const spring = mesh(springGeo(8), LM.spring);
    keyPin.position.x = driver.position.x = spring.position.x = x;
    plug.add(keyPin);
    housing.add(driver, spring);
    const st = { i, x, d, len, keyPin, driver, spring, driverLen: D.DRIVER };
    /** keyBottom: y of the key pin's tip. driverBottom (optional): hold the driver higher, e.g. on the plug ledge. */
    st.setPins = (keyBottom, driverBottom = keyBottom + st.len) => {
      keyPin.position.y = keyBottom;
      driver.position.y = Math.max(driverBottom, keyBottom + st.len);
      const top = driver.position.y + st.driverLen;
      spring.geometry = springGeo(D.CH_TOP - top);
      spring.position.y = top;
    };
    st.setDriverGeo = (g, len = D.DRIVER) => { driver.geometry = g; st.driverLen = len; };
    st.setPins(D.REST);
    return st;
  });
  return { group, housing, plug, stacks, bitting };
}

// ---------- the key ----------
/** Height of the key's top edge at x (key coordinates: x = 0 at the shoulder). */
export function keyTop(x, bitting) {
  if (x < -0.01 || x > D.KEY_LEN) return -Infinity;
  let y = D.BLADE_BOTTOM + D.BLADE_H;
  y = Math.min(y, D.BLADE_BOTTOM + 2.4 + (D.KEY_LEN - x) * 1.15); // the tip
  const k = 1 / Math.tan(D.CUT_HALF);
  bitting.forEach((d, i) => {
    const dx = Math.max(0, Math.abs(x - chamberX(i)) - D.FLAT / 2);
    y = Math.min(y, rootY(d) + dx * k);
  });
  return y;
}
/** Where a key pin's tip rests when the key's shoulder sits at xKey (0 = fully in). */
export function pinRest(stack, bitting, xKey) {
  if (!bitting) return D.REST;
  return Math.max(D.REST, keyTop(stack.x - xKey, bitting));
}

/** The key: a cut blade plus a bow. Its group's x is the shoulder position. */
export function buildKey(bitting = [3, 6, 2, 8, 4], mat = LM.key) {
  const group = new THREE.Group();
  const s = new THREE.Shape();
  const B = D.BLADE_BOTTOM, T = B + D.BLADE_H;
  s.moveTo(-0.5, B);
  s.lineTo(D.KEY_LEN - 2.6, B);
  s.lineTo(D.KEY_LEN, B + 2.0);
  for (let x = D.KEY_LEN; x >= -0.5; x -= 0.04) s.lineTo(x, Math.max(B + 2.0, keyTop(Math.max(0, x), bitting)));
  s.lineTo(-0.5, T);
  const blade = mesh(new THREE.ExtrudeGeometry(s, { depth: D.BLADE_T, bevelEnabled: false }), mat);
  blade.geometry.translate(0, 0, -D.BLADE_T / 2);
  blade.geometry = toCreasedNormals(blade.geometry.index ? blade.geometry.toNonIndexed() : blade.geometry, 0.5);
  group.add(blade);
  // a milled groove down each side of the blade, as on a real key
  for (const side of [-1, 1]) {
    const gr = mesh(new THREE.BoxGeometry(D.KEY_LEN - 3.5, 0.9, 0.3), LM.steel);
    gr.position.set((D.KEY_LEN - 3.5) / 2 - 0.3, B + 3.0, side * (D.BLADE_T / 2 - 0.1));
    group.add(gr);
  }
  // shoulder and bow
  const bow = new THREE.Shape();
  bow.moveTo(-0.5, B - 0.6);
  bow.lineTo(-0.5, T + 1.6);
  bow.lineTo(-3.5, T + 1.6);
  bow.bezierCurveTo(-8, T + 9, -30, T + 12, -32, (B + T) / 2);
  bow.bezierCurveTo(-30, B - 12, -8, B - 9, -3.5, B - 0.6);
  bow.lineTo(-0.5, B - 0.6);
  const hole = new THREE.Path();
  hole.absarc(-25, (B + T) / 2, 3.2, 0, Math.PI * 2, true);
  bow.holes.push(hole);
  const bowG = new THREE.ExtrudeGeometry(bow, { depth: 2.6, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 3, curveSegments: 40 });
  bowG.translate(0, 0, -1.3);
  group.add(mesh(bowG, mat));
  return { group, bitting };
}

// ---------- picking tools ----------
/** Tension wrench: a flat L of spring steel. The short leg goes in the bottom of the keyway. */
export function buildTension() {
  const group = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-1, 0); s.lineTo(9, 0); s.lineTo(9, 1.3); s.lineTo(0.3, 1.3); s.lineTo(0.3, 30); s.lineTo(-1, 30); s.lineTo(-1, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false });
  g.translate(0, 0, -0.45);
  group.add(mesh(g, LM.steel));
  return { group };
}
/** Hook pick: a long thin shaft with a small upturned hook, and a handle. Tip at the origin. */
export function buildPick() {
  const group = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.2, -1.6, -1.2, -1.9);
  s.lineTo(-60, -1.9);
  s.lineTo(-60, -3.0);
  s.lineTo(-1.3, -3.0);
  s.quadraticCurveTo(1.6, -2.8, 1.1, 0.2);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: 16 });
  g.translate(0, 0, -0.3);
  group.add(mesh(g, LM.steel));
  const h = mesh(new THREE.BoxGeometry(48, 5.5, 3.2), LM.grip);
  h.position.set(-84, -2.4, 0);
  group.add(h);
  return { group };
}
