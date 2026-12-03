// A generic high-speed train (no maker, no logos): two long-nosed end cars and six middle cars, 208 m, white with a
// blue stripe, dark windows and a dark skirt. Merged into one geometry with vertex colours (one draw call), plus the
// headlights. Its own frame: the front tip at x = 0, the train runs toward +x and extends to -x; y = 0 is the top of
// the rail, z = 0 the track centre. Sam sits in car 4 (index 3), south side (+z), 92 m behind the tip.
import { THREE, bake, merged, vcMat } from "./common.js";

const WHITE = 0xf0f1ef, STRIPE = 0x2d4f7c, SKIRT = 0x3a3e43, BOGIE = 0x2a2c2f, GLASS = 0x161c23, PANTO = 0x8d9195, WIN = 0x1f2730;
// the body section (z across, y up from the rail top): the right half, from the bottom centre up to the roof centre
const HALF = [[0, 0.42], [1.42, 0.42], [1.6, 0.62], [1.67, 1.25], [1.68, 2.0], [1.64, 2.6], [1.52, 3.1], [1.28, 3.5], [0.9, 3.74], [0.42, 3.85], [0, 3.87]];
const segL = [0];
for (let i = 1; i < HALF.length; i++) segL.push(segL[i - 1] + Math.hypot(HALF[i][0] - HALF[i - 1][0], HALF[i][1] - HALF[i - 1][1]));
const LH = segL[segL.length - 1]; // arc length of the half section
/** A point on the closed section at arc s (0 = bottom centre, LH = roof centre, 2 LH = bottom centre again via the left). */
function secAt(s) {
  s = ((s % (2 * LH)) + 2 * LH) % (2 * LH);
  const left = s > LH, a = left ? 2 * LH - s : s;
  let i = 1; while (i < segL.length - 1 && segL[i] < a) i++;
  const t = (a - segL[i - 1]) / (segL[i] - segL[i - 1]);
  const z = HALF[i - 1][0] + (HALF[i][0] - HALF[i - 1][0]) * t, y = HALF[i - 1][1] + (HALF[i][1] - HALF[i - 1][1]) * t;
  // outward normal of the segment
  const dz = HALF[i][0] - HALF[i - 1][0], dy = HALF[i][1] - HALF[i - 1][1], L = Math.hypot(dz, dy);
  let nz = dy / L, ny = -dz / L;
  return left ? [-z, y, -nz, ny] : [z, y, nz, ny];
}
/** arc s on the right side where the section reaches height y (on the side wall, y between 0.62 and 3.1). */
function sOfY(y) { let lo = 1.6, hi = LH; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (secAt(m)[1] < y) lo = m; else hi = m; } return (lo + hi) / 2; }

const NL = 12; // nose length (m)
/** The body shape at a distance d from a nose tip (d >= NL: the full section). */
function shapeAt(d) {
  const u = Math.min(1, d / NL);
  const sz = Math.max(0.015, Math.pow(u, 0.55) * (1 - 0.04 * (1 - u)));
  const top = 1.05 + (3.87 - 1.05) * (1 - Math.pow(1 - u, 2.4));
  return { sz, sy: (top - 0.42) / (3.87 - 0.42), y0: (1 - u) * 0.05 };
}

/**
 * A surface patch over the car: x from xa to xb (nx steps), section arc from s0(x) to s1(x) (ns steps), pushed out by
 * off along the normal. shape(x) gives the section scaling at x. Returns indexed-then-flattened geometry with colour.
 */
function patch(xa, xb, nx, s0, s1, ns, shape, color, off = 0) {
  const P = [], I = [];
  for (let i = 0; i <= nx; i++) {
    const x = xa + (xb - xa) * (i / nx), sh = shape(x);
    const a = s0(x), b = s1(x);
    for (let j = 0; j <= ns; j++) {
      const [z, y, nz, ny] = secAt(a + (b - a) * (j / ns));
      const yy = 0.42 + (y - 0.42) * sh.sy + sh.y0, zz = z * sh.sz;
      const nn = Math.hypot(nz * sh.sy, ny * sh.sz) || 1;
      P.push(x, yy + (ny * sh.sz / nn) * off, zz + (nz * sh.sy / nn) * off);
    }
  }
  const w = ns + 1;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ns; j++) {
    const a = i * w + j, b = (i + 1) * w + j;
    I.push(a, b + 1, b, a, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  // make the winding face outward whichever way x runs
  if (xb > xa) g.setIndex(I.map((v, k) => I[k - (k % 3) + [0, 2, 1][k % 3]]));
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  const c = new THREE.Color(color), n = out.attributes.position.count, col = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return out;
}

/** One car: front end at x0, length L, nose: "front" | "rear" | null. */
function car(x0, L, nose) {
  const parts = [];
  const tip = nose === "front" ? x0 : nose === "rear" ? x0 - L : null;
  const shape = (x) => (tip === null ? { sz: 1, sy: 1, y0: 0 } : shapeAt(Math.abs(x - tip)));
  const xa = x0, xb = x0 - L;
  // stations: fine along the nose, coarse elsewhere
  const body = (sa, sb, color, off, nxBody = 2) => {
    if (nose === "front") { parts.push(patch(xa, xa - NL, 30, () => sa, () => sb, 28, shape, color, off)); parts.push(patch(xa - NL, xb, nxBody, () => sa, () => sb, 28, shape, color, off)); }
    else if (nose === "rear") { parts.push(patch(xa, xb + NL, nxBody, () => sa, () => sb, 28, shape, color, off)); parts.push(patch(xb + NL, xb, 30, () => sa, () => sb, 28, shape, color, off)); }
    else parts.push(patch(xa, xb, nxBody, () => sa, () => sb, 28, shape, color, off));
  };
  body(0, 2 * LH, WHITE, 0);
  // the dark skirt and the blue stripe, both sides (bands of the section, following the nose down to the tip)
  const sSk = sOfY(0.66), sSt0 = sOfY(1.4), sSt1 = sOfY(1.56);
  for (const side of [0, 1]) {
    const m = (s) => (side ? 2 * LH - s : s);
    const band = (s0, s1, color, off) => {
      const a = Math.min(m(s0), m(s1)), b = Math.max(m(s0), m(s1));
      const xs = nose === "front" ? [[xa, xa - NL, 30], [xa - NL, xb, 2]] : nose === "rear" ? [[xa, xb + NL, 2], [xb + NL, xb, 30]] : [[xa, xb, 2]];
      for (const [p, q, n] of xs) parts.push(patch(p, q, n, () => a, () => b, 4, shape, color, off));
    };
    band(0.0001, sSk, SKIRT, 0.006);
    band(sSt0, sSt1, STRIPE, 0.008);
  }
  // windows: one per seat bay on the middle stretch; a wraparound windscreen on a nose
  const s0 = sOfY(1.8), s1 = sOfY(2.42);
  const wx0 = x0 - (nose === "front" ? NL + 1.2 : 2.6), wx1 = x0 - L + (nose === "rear" ? NL + 1.2 : 2.6);
  const nW = Math.floor((wx0 - wx1) / 1.95);
  for (let k = 0; k < nW; k++) {
    const c = wx0 - (k + 0.5) * ((wx0 - wx1) / nW);
    for (const side of [0, 1]) {
      const a = side ? 2 * LH - s1 : s0, b = side ? 2 * LH - s0 : s1;
      parts.push(patch(c + 0.7, c - 0.7, 2, () => a, () => b, 2, shape, WIN, 0.01));
    }
  }
  // doors near the car ends (a darker panel with a window)
  for (const dx of nose === "front" ? [xb + 1.7] : nose === "rear" ? [xa - 1.7] : [xa - 1.7, xb + 1.7]) {
    for (const side of [0, 1]) {
      const d0 = sOfY(0.7), d1 = sOfY(2.55);
      const a = side ? 2 * LH - d1 : d0, b = side ? 2 * LH - d0 : d1;
      parts.push(patch(dx + 0.55, dx - 0.55, 1, () => a, () => b, 4, shape, 0xc9cdd0, 0.008));
      const w0 = sOfY(1.85), w1 = sOfY(2.35);
      parts.push(patch(dx + 0.3, dx - 0.3, 1, () => (side ? 2 * LH - w1 : w0), () => (side ? 2 * LH - w0 : w1), 2, shape, WIN, 0.014));
    }
  }
  if (tip !== null) {
    const dir = nose === "front" ? -1 : 1;
    const ua = 0.5, ub = 0.79;
    const hw = (x) => { const t = Math.min(1, Math.max(0, (Math.abs(x - tip) / NL - ua) / (ub - ua))); return (0.85 + 1.3 * t) * Math.sqrt(Math.max(0.0001, 1 - Math.pow(2 * t - 1, 8))); };
    parts.push(patch(tip + dir * ua * NL, tip + dir * ub * NL, 18, (x) => LH - hw(x), (x) => LH + hw(x), 16, shape, GLASS, 0.012));
  }
  // bogies with wheels, and the under-floor equipment
  for (const bx of [x0 - (nose === "front" ? 6.5 : 3.2), x0 - L + (nose === "rear" ? 6.5 : 3.2)]) {
    parts.push(bake(new THREE.BoxGeometry(3.0, 0.5, 2.3), BOGIE, [bx, 0.42, 0]));
    for (const wx of [-1.25, 1.25]) for (const wz of [-0.72, 0.72]) parts.push(bake(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 14), 0x3c3f43, [bx + wx, 0.46, wz], [Math.PI / 2, 0, 0]));
  }
  parts.push(bake(new THREE.BoxGeometry(L * 0.42, 0.36, 2.5), SKIRT, [x0 - L / 2, 0.58, 0]));
  return parts;
}

function pantograph(x) {
  const parts = [];
  parts.push(bake(new THREE.BoxGeometry(2.4, 0.18, 1.4), PANTO, [x, 3.95, 0]));
  const rod = (a, b, r = 0.035) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); const e = new THREE.Euler().setFromQuaternion(q); return bake(g, PANTO, A.add(B).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z]); };
  for (const z of [-0.45, 0.45]) { parts.push(rod([x - 0.9, 4.05, z], [x + 0.4, 4.9, z]), rod([x + 0.4, 4.9, z], [x - 0.2, 5.68, z])); }
  parts.push(bake(new THREE.BoxGeometry(0.12, 0.06, 1.9), 0x2b2d30, [x - 0.2, 5.72, 0]));
  return parts;
}

export const CARS = [27, 25, 25, 25, 25, 25, 25, 27];
export const GAP = 0.6;
export const SAM_SEAT = { x: -92, y: 2.3, z: 1.1 }; // Sam's phone, in the train's frame (car 4, window seat, south side)

/** The whole train. Returns { group, mesh, length }. */
export function buildTrain() {
  const geos = [];
  let x = 0;
  CARS.forEach((L, i) => {
    geos.push(...car(x, L, i === 0 ? "front" : i === CARS.length - 1 ? "rear" : null));
    if (i === 2 || i === 5) geos.push(...pantograph(x - L / 2));
    if (i < CARS.length - 1) geos.push(bake(new THREE.BoxGeometry(GAP + 0.3, 3.1, 2.8), 0x2a2d31, [x - L - GAP / 2, 2.0, 0]));
    x -= L + GAP;
  });
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(merged(geos), vcMat(0.32, 0.12));
  mesh.castShadow = true; mesh.receiveShadow = true;
  g.add(mesh);
  // headlights (front pair white; the rear pair red)
  const end = x + GAP;
  for (const [tx, dir, col] of [[0, -1, 0xfff4dc], [end, 1, 0xd8342c]]) for (const z of [-0.42, 0.42]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2 }));
    const sh = shapeAt(1.3); h.position.set(tx + dir * 1.3, 0.42 + (0.95 - 0.42) * sh.sy * 1.6, z); h.scale.set(1, 0.7, 1.4); g.add(h);
  }
  g.length = -end;
  return { group: g, mesh, length: g.length };
}
