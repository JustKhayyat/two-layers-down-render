// History places, shared helpers: period clothing for the kit's people (suits, ties, hats, long coats, skirts),
// a period car with a real cabin (see-through glass, seats, a driver) and an opening trunk, a coiled phone cord,
// and small geometry helpers. Everything is built once; per-frame functions only move things.
import { THREE, box, cyl, rod, mulberry32, shadows, deg, clamp } from "../../kit/core.js";
import { person, pose } from "../../kit/people.js";
import { RoundedBoxGeometry } from "../../kit/props.js";

export const M = (color, rough = 0.6, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });

/** A flat quad through four points (any order round the edge), double-sided. */
export function quad(p0, p1, p2, p3, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...p0, ...p1, ...p2, ...p0, ...p2, ...p3], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// ---------- clothing on the kit's people ----------
/** z of the front surface of a scaled capsule (radius r, length len, centre yc, z scale sz) at height y. */
function capZ(y, r, len, yc, sz) {
  const d = Math.abs(y - yc) - len / 2;
  if (d <= 0) return r * sz;
  return d < r ? Math.sqrt(r * r - d * d) * sz : 0;
}
/** A strip lying on the front of a capsule from y0 (top) to y1 (bottom); width(u) with u 0 (top)..1 (bottom). */
function frontStrip(cap, y0, y1, width, mat, n = 10, lift = 0.004) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, y = y0 + (y1 - y0) * u, z = capZ(y, ...cap) + lift, w = width(u) / 2;
    pos.push(-w, y, z, w, y, z);
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = true;
  return m;
}
const TORSO = [0.155, 0.36, 0.3, 0.72], COAT = [0.165, 0.42, 0.25, 0.76];

/**
 * A person in period clothes. o (on top of person()'s options):
 *   suit: jacket + trousers colour (white shirt V and a tie show at the chest)
 *   shirt: shirt colour (default white); tie: tie colour (0 = none)
 *   hat: fedora colour; longCoat: coat colour (to the knee); skirt: skirt colour
 */
export function dressed(o = {}) {
  const base = { ...o };
  const shirt = o.shirt ?? 0xf0eee6;
  if (o.suit !== undefined) { base.jacket = o.suit; base.legs = o.legs ?? o.suit; base.top = shirt; base.sleeves = true; }
  else if (o.shirtTie) { base.top = shirt; base.sleeves = true; }
  if (o.longCoat !== undefined) { base.jacket = o.longCoat; }
  const fig = person(base);
  const spine = fig.root.children[0];
  const tieC = o.tie ?? 0x6e2230;
  if (o.suit !== undefined || o.longCoat !== undefined) {
    // shirt V on the coat front, tie on it
    spine.add(frontStrip(COAT, 0.585, 0.37, (u) => 0.12 * (1 - u), M(shirt, 0.7)));
    if (tieC) spine.add(frontStrip(COAT, 0.57, 0.39, (u) => (u < 0.1 ? 0.026 : 0.03 + 0.02 * u) * (u > 0.92 ? (1 - u) / 0.08 : 1), M(tieC, 0.6), 10, 0.007));
  } else if (o.shirtTie) {
    if (tieC) spine.add(frontStrip(TORSO, 0.585, 0.2, (u) => (u < 0.08 ? 0.026 : 0.03 + 0.025 * u) * (u > 0.92 ? (1 - u) / 0.08 : 1), M(tieC, 0.6), 12, 0.005));
    // a collar
    spine.add(frontStrip(TORSO, 0.6, 0.56, (u) => 0.1 - 0.05 * u, M(shirt, 0.6), 4, 0.008));
  }
  const hem = (color, len, r0, r1) => {
    const g = new THREE.CylinderGeometry(r0, r1, len, 16, 1, true); g.translate(0, -len / 2 + 0.06, 0);
    const m = new THREE.Mesh(g, M(color, 0.8, 0, { side: THREE.DoubleSide })); m.scale.z = 0.8; m.castShadow = true;
    fig.root.add(m); return m;
  };
  if (o.longCoat !== undefined) fig.coatHem = hem(o.longCoat, 0.62, 0.185, 0.25);
  if (o.skirt !== undefined) fig.skirt = hem(o.skirt, 0.52, 0.17, 0.24);
  if (o.hat !== undefined) {
    const hm = M(o.hat, 0.85), band = M(0x1a1a1a, 0.7);
    const crown = cyl(0.086, 0.1, 0.1, hm, 18, 0, 0.255, -0.005);
    const brim = cyl(0.165, 0.165, 0.012, hm, 24, 0, 0.205, -0.005); brim.scale.z = 1.08;
    const b = cyl(0.1, 0.1, 0.022, band, 18, 0, 0.218, -0.005);
    fig.head.add(crown, brim, b);
    shadows(fig.head);
  }
  fig.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return fig;
}

/** Joint angles for a seated driver (legs hidden by the car), left hand on the wheel. */
export function poseDriver(fig, phone = true) {
  pose(fig, "sit");
  fig.legL.hp.visible = fig.legR.hp.visible = false;
  fig.armL.sh.rotation.set(-1.0, 0, -0.05); fig.armL.el.rotation.set(-0.55, 0, 0);
  if (phone) { fig.armR.sh.rotation.set(-0.35, 0.25, 0.55); fig.armR.el.rotation.set(-2.35, 0, 0); fig.head.rotation.z = -0.08; }
  else { fig.armR.sh.rotation.set(-1.0, 0, 0.05); fig.armR.el.rotation.set(-0.55, 0, 0); }
}

/** A phone handset (1940s–70s): a bar with an earpiece and a mouthpiece. Its centre at the origin, along y. */
export function handset(color = 0x1b1b1b) {
  const g = new THREE.Group();
  const m = M(color, 0.35);
  g.add(new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.2, 0.035, 2, 0.012), m));
  for (const s of [-1, 1]) { const c = cyl(0.03, 0.026, 0.045, m, 16, 0, s * 0.095, 0.022); c.rotation.x = Math.PI / 2; g.add(c); }
  g.ear = new THREE.Object3D(); g.ear.position.set(0, 0.095, 0.045); g.add(g.ear);
  g.end = new THREE.Object3D(); g.end.position.set(0, -0.11, 0); g.add(g.end);
  shadows(g);
  return g;
}

/**
 * A coiled phone cord between two points: an instanced chain of short links along a sagging curve with a coil
 * wobble. set(a, b, sag) every frame (no allocation).
 */
export function cord(color = 0x1b1b1b, n = 70, r = 0.006) {
  const mat = M(color, 0.5);
  const geo = new THREE.SphereGeometry(r * 1.6, 6, 4);
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.castShadow = true; m.frustumCulled = false;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), X = new THREE.Matrix4();
  m.set = (a, b, sag = 0.12, coils = 14) => {
    A.set(...a); B.set(...b);
    const d = A.distanceTo(B);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      P.lerpVectors(A, B, u);
      P.y -= sag * 4 * u * (1 - u) * Math.max(0.3, 1 - d);
      const w = 0.008 * Math.sin(u * coils * Math.PI * 2), w2 = 0.008 * Math.cos(u * coils * Math.PI * 2);
      P.x += w; P.z += w2;
      X.makeTranslation(P.x, P.y, P.z);
      m.setMatrixAt(i, X);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  return m;
}

// ---------- the period car ----------
/**
 * A period car facing +x, standing on y = 0, with a real cabin: see-through glass, seats, a dashboard and wheel,
 * an opening trunk lid (C.lid.open(k)), turning wheels (C.roll(metres)) and a body that pitches (C.pitch(rad)).
 * style: "1940s" | "1960s" | "1970s" | "taxi". o: { driver: figure to seat, interior, whip (a whip antenna) }
 * C.seat: [x, y, z] of the driver's hips (left-hand drive: the driver sits on the car's left, -z).
 */
export function periodCar(color = 0x2c3e50, style = "1970s", o = {}) {
  const old = style === "1940s", taxi = style === "taxi", sixties = style === "1960s";
  const L = old ? 4.9 : 5.3, Wd = old ? 1.86 : 1.96;
  const sill = old ? 0.42 : 0.34, belt = old ? 1.04 : sixties ? 0.96 : 0.92, roofY = old ? 1.66 : sixties ? 1.44 : 1.4;
  const hoodLen = old ? 1.75 : 1.55, trunkLen = old ? 1.0 : 1.2;
  const xF = L / 2, xR = -L / 2, xd = xF - hoodLen, xt = xR + trunkLen;
  const paint = M(taxi ? 0xf0bd2a : color, 0.32, 0.35);
  const dark = M(0x1c1d1f, 0.75), chrome = M(0xd8dadc, 0.18, 1), tyreM = M(0x141414, 0.9), rimM = M(0xb9bcbf, 0.3, 0.8);
  const inter = M(o.interior ?? 0x4a3a2e, 0.85), seatM = M(o.seat ?? 0x6a5040, 0.8);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xa9bccb, roughness: 0.04, metalness: 0.2, transparent: true, opacity: o.glass ?? 0.18, depthWrite: false, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const C = { group: g, body, L, Wd, belt, roofY, sill, xd, xt, paint, glassM };
  const rb = (w, h, d, r, mat, x, y, z) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); body.add(m); return m; };
  // engine and hood
  rb(hoodLen, belt - sill, Wd, old ? 0.2 : 0.06, paint, xF - hoodLen / 2, (sill + belt) / 2, 0);
  if (old) { // a long rounded hood top and the grille
    rb(hoodLen * 0.9, 0.16, Wd * 0.62, 0.08, paint, xF - hoodLen / 2 + 0.05, belt + 0.02, 0);
    body.add(box(0.06, 0.42, 0.5, chrome, xF + 0.01, sill + 0.34, 0));
  } else {
    body.add(box(0.05, 0.22, Wd * 0.8, dark, xF + 0.005, sill + 0.34, 0));
    for (const s of [-1, 1]) for (const k of [0.32, 0.6]) body.add(box(0.03, 0.12, 0.17, M(0xfff6d8, 0.2, 0, { emissive: 0xfff2c0, emissiveIntensity: 0 }), xF + 0.02, sill + 0.34, s * Wd * k * 0.62));
  }
  // cabin: doors, floor, dashboard, seats, wheel
  const cabLen = xd - xt, cx = (xd + xt) / 2;
  for (const s of [-1, 1]) body.add(box(cabLen, belt - sill, 0.07, paint, cx, (sill + belt) / 2, s * (Wd / 2 - 0.035)));
  body.add(box(cabLen, 0.08, Wd - 0.12, dark, cx, sill + 0.04, 0));
  body.add(box(0.3, 0.2, Wd - 0.14, inter, xd - 0.15, belt - 0.06, 0));
  const seatTop = sill + (old ? 0.24 : 0.2);
  const bench = (x) => {
    body.add(box(0.56, 0.16, Wd - 0.22, seatM, x, seatTop - 0.08, 0));
    const back = box(0.13, 0.62, Wd - 0.22, seatM, x - 0.33, seatTop + 0.27, 0); back.rotation.z = 0.16; body.add(back);
  };
  bench(xd - 0.85); bench(xt + 0.62);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 28), dark);
  wheel.position.set(xd - 0.45, belt + 0.02, -0.42); wheel.rotation.y = Math.PI / 2; wheel.rotation.x = 0; wheel.rotateX(-0.45);
  body.add(wheel);
  body.add(rod([xd - 0.2, belt - 0.1, -0.42], [xd - 0.45, belt + 0.02, -0.42], 0.02, dark));
  C.seat = [xd - 0.85, seatTop, -0.42]; C.seat2 = [xd - 0.85, seatTop, 0.42];
  C.dash = [xd - 0.2, belt - 0.02, 0.05];
  // trunk: a hollow box with a lid hinged at its front edge
  const tIn = Wd - 0.1;
  body.add(box(trunkLen, 0.06, tIn, dark, xR + trunkLen / 2, sill + 0.06, 0));
  for (const s of [-1, 1]) body.add(box(trunkLen, belt - sill, 0.05, paint, xR + trunkLen / 2, (sill + belt) / 2, s * (Wd / 2 - 0.025)));
  rb(0.08, belt - sill, Wd, 0.03, paint, xR + 0.04, (sill + belt) / 2, 0);
  body.add(box(0.05, belt - sill, tIn, dark, xt, (sill + belt) / 2, 0));
  const lidP = new THREE.Group(); lidP.position.set(xt, belt, 0); body.add(lidP);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(trunkLen + 0.02, 0.06, Wd, 3, old ? 0.03 : 0.015), paint);
  lid.position.set(-trunkLen / 2, 0, 0); lidP.add(lid);
  C.trunk = { x0: xR + 0.08, x1: xt - 0.03, y: sill + 0.09, w: tIn - 0.06 };
  C.lid = lidP;
  C.lid.open = (k) => { lidP.rotation.z = -deg(old ? 72 : 80) * clamp(k); };
  // greenhouse: windshield, rear window, side glass, pillars, roof
  const ws = old ? 0.42 : 0.62, rw = old ? 0.55 : 0.5, zg = Wd / 2 - 0.08;
  const xa = xd - ws, xc = xt + rw;
  body.add(quad([xd, belt, -zg], [xd, belt, zg], [xa, roofY, zg], [xa, roofY, -zg], glassM));
  body.add(quad([xt, belt, -zg], [xt, belt, zg], [xc, roofY, zg], [xc, roofY, -zg], glassM));
  for (const s of [-1, 1]) body.add(quad([xd - 0.02, belt, s * (zg + 0.02)], [xa, roofY, s * (zg + 0.02)], [xc, roofY, s * (zg + 0.02)], [xt + 0.02, belt, s * (zg + 0.02)], glassM));
  const pil = (a, b) => body.add(rod(a, b, 0.035, paint, 6));
  for (const s of [-1, 1]) {
    pil([xd, belt, s * zg], [xa, roofY, s * zg]);
    pil([xt, belt, s * zg], [xc, roofY, s * zg]);
    pil([(xa + xc) / 2 + 0.1, belt, s * zg], [(xa + xc) / 2 + 0.1, roofY, s * zg]);
  }
  rb(xa - xc + 0.12, 0.07, Wd - 0.1, old ? 0.035 : 0.02, paint, (xa + xc) / 2, roofY + 0.02, 0);
  if (old) { // running boards and round fenders, round headlamps
    for (const s of [-1, 1]) body.add(box(cabLen + 0.3, 0.05, 0.2, dark, cx, sill + 0.02, s * (Wd / 2 + 0.06)));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), paint);
      f.scale.set(1.25, 0.85, 0.52); f.position.set(sx * (L / 2 - 0.82), sill + 0.18, sz * (Wd / 2 - 0.08)); body.add(f);
    }
    for (const sz of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), M(0xfff6d8, 0.2, 0, { emissive: 0xfff2c0, emissiveIntensity: 0 })); h.position.set(xF - 0.32, sill + 0.55, sz * (Wd / 2 - 0.1)); body.add(h); }
  }
  // bumpers, tail lights
  body.add(box(0.1, 0.12, Wd + 0.06, chrome, xF + 0.05, sill + 0.12, 0), box(0.1, 0.12, Wd + 0.06, chrome, xR - 0.05, sill + 0.12, 0));
  for (const s of [-1, 1]) body.add(box(0.03, 0.1, 0.22, M(0x8a1010, 0.4, 0, { emissive: 0x400000, emissiveIntensity: 0.4 }), xR - 0.005, sill + 0.4, s * (Wd / 2 - 0.2)));
  if (taxi) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d");
    x.fillStyle = "#f4eecf"; x.fillRect(0, 0, 256, 64); x.fillStyle = "#1b1b1b"; x.font = "800 44px Arial, sans-serif"; x.textAlign = "center"; x.fillText("TAXI", 128, 48);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xfff0b0, emissiveIntensity: 0.15, emissiveMap: t });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.62), [sm, sm, M(0xf4eecf), M(0xf4eecf), sm, sm]);
    sign.rotation.y = Math.PI / 2; sign.position.set((xa + xc) / 2, roofY + 0.16, 0); body.add(sign);
    // a black checker band on the doors
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) body.add(box(0.12, 0.05, 0.01, dark, xt + 0.1 + i * 0.24, belt - 0.14 + ((i % 2) * 0.05), s * (Wd / 2 + 0.002)));
  }
  if (o.whip) { // a car-phone whip antenna on the rear bumper, behind the trunk lid (which opens clear of it)
    const zw = Wd / 2 - 0.3;
    body.add(cyl(0.022, 0.028, 0.06, chrome, 10, xR - 0.06, sill + 0.21, zw));
    body.add(rod([xR - 0.06, sill + 0.24, zw], [xR - 0.1, sill + 1.75, zw], 0.005, chrome, 5));
  }
  // wheels
  C.wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wg = new THREE.Group(); wg.position.set(sx * (L / 2 - (old ? 0.78 : 0.9)), 0.34, sz * (Wd / 2 - 0.1)); g.add(wg);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20), tyreM); t.rotation.x = Math.PI / 2; wg.add(t);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.25, 14), rimM); r.rotation.x = Math.PI / 2; wg.add(r);
    wg.add(box(0.3, 0.04, 0.255, rimM));
    C.wheels.push(wg);
  }
  C.roll = (dist) => { for (const w of C.wheels) w.rotation.z = -dist / 0.34; };
  C.pitch = (a) => { body.rotation.z = a; body.position.y = Math.abs(a) * 0.6; };
  if (o.driver) {
    const d = o.driver; d.position.set(C.seat[0] + 0.05, C.seat[1] - 0.5, C.seat[2]); d.rotation.y = Math.PI / 2; g.add(d); C.driver = d;
  }
  shadows(g);
  for (const m of [glassM]) g.traverse((x) => { if (x.material === m) { x.castShadow = false; x.renderOrder = 2; } });
  return C;
}

/** Deterministic hash of integers to 0..1. */
export const hash = (...a) => { let h = 2166136261; for (const v of a) { h ^= Math.floor(v) + 0x9e3779b9; h = Math.imul(h, 16777619); h ^= h >>> 13; } return ((h >>> 0) % 100000) / 100000; };

/**
 * The cell layout used throughout the film for honeycomb()'s grid: masts where three hexagons meet, each panel
 * serving one of the three cells round it (AMPS-style). A mast sits at the -z corner of every cell with
 * (q - r) mod 3 == 0 (q = i - (j - (j & 1)) / 2, r = j), and serves that cell and the two cells above it.
 * Returns [{ x, z, cells: [c0, c1, c2] }] in honeycomb space (before any group transform).
 */
export function cellSites(hc, size) {
  const by = new Map(hc.cells.map((c) => [c.i + "," + c.j, c]));
  const out = [];
  for (const c of hc.cells) {
    const q = c.i - (c.j - (c.j & 1)) / 2, r = c.j;
    if ((((q - r) % 3) + 3) % 3 !== 0) continue;
    // the two cells in the row above (j - 1) that share this corner
    const up = c.j - 1, off = c.j & 1;
    const left = by.get((c.i - 1 + off) + "," + up), right = by.get((c.i + off) + "," + up);
    out.push({ x: c.x, z: c.z - size, cells: [c, left, right].filter(Boolean) });
  }
  return out;
}
/** The site (from cellSites) that serves a cell. */
export function siteOf(sites, cell) { return sites.find((s) => s.cells.includes(cell)); }

// ---------- reaching: two-bone arm IK for the kit/people.js figures ----------
const _iq = new THREE.Quaternion(), _im = new THREE.Matrix4();
const V = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(...p));
/**
 * Put the wrist of `arm` (fig.armL / fig.armR) at world point `target`, the elbow bending toward world direction
 * `pole`; with `palm` (a world direction) the hand turns about the forearm so its palm (the side the fingers curl
 * to) faces it. Out of reach, the arm points straight at the target. Returns the palm centre (world).
 */
export function reach(fig, arm, target, pole, palm) {
  const spine = arm.sh.parent;
  fig.updateMatrixWorld(true);
  const a = Math.abs(arm.el.position.y), b = Math.abs(arm.wrist.position.y);
  const S = arm.sh.position.clone(), T = spine.worldToLocal(V(target));
  spine.getWorldQuaternion(_iq).invert();
  const P = V(pole).applyQuaternion(_iq);
  const D = T.clone().sub(S), dn = D.clone().normalize();
  const d = clamp(D.length(), Math.abs(a - b) + 0.02, a + b - 0.002);
  const al = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const n = P.clone().addScaledVector(dn, -P.dot(dn));
  if (n.lengthSq() < 1e-8) n.set(0, -1, 0).addScaledVector(dn, dn.y);
  n.normalize();
  const U = dn.clone().multiplyScalar(Math.cos(al)).addScaledVector(n, Math.sin(al));
  const E = S.clone().addScaledVector(U, a);
  const F = S.clone().addScaledVector(dn, d).sub(E).normalize();
  const be = Math.acos(clamp(U.dot(F), -1, 1));
  const Z = F.clone().addScaledVector(U, -F.dot(U));
  if (Z.lengthSq() < 1e-8) Z.copy(n);
  Z.normalize();
  const Y = U.clone().negate(), X = new THREE.Vector3().crossVectors(Y, Z);
  arm.sh.quaternion.setFromRotationMatrix(_im.makeBasis(X, Y, Z));
  arm.el.rotation.set(-be, 0, 0);
  arm.wrist.rotation.set(0, 0, 0);
  fig.updateMatrixWorld(true);
  if (palm) {
    arm.el.getWorldQuaternion(_iq).invert();
    const w = V(palm).applyQuaternion(_iq);
    arm.wrist.rotation.set(0, Math.atan2(-w.x, -w.z), 0);
    fig.updateMatrixWorld(true);
  }
  return arm.hand.localToWorld(new THREE.Vector3(0, -0.04, 0));
}
/** Like reach, but puts the palm centre (not the wrist) on `grip`. */
export function grab(fig, arm, grip, pole, palm) {
  const g = V(grip);
  const p = reach(fig, arm, g, pole, palm), w = arm.wrist.getWorldPosition(new THREE.Vector3());
  return reach(fig, arm, g.clone().sub(p).add(w), pole, palm); // wrist = grip - (palm - wrist)
}
