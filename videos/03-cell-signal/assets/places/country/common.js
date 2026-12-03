// Shared helpers for the country worlds (farmland, the train line, the pine hillside, downtown, the stadium):
// a patchwork of fields drawn in code, a detail texture for close-ups, merged and instanced trees, a lattice tower
// cheap enough to repeat, the honeycomb of cells with its three-panel sites, and small geometry tools.
import { THREE, mulberry32, deg, clamp, ORANGE, TEAL } from "../../kit/core.js";
import { A } from "../../kit/load.js";
import { mergeGeometries } from "../../kit/props.js";
import { REUSE7 } from "../../kit/radio.js";

export { mergeGeometries };
export const M = (color, rough = 0.7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });

// ---------- geometry baking (merge many parts into one mesh with vertex colours) ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();
/** A geometry copy, non-indexed, moved by (pos, rot [x,y,z] radians, scale), coloured, uv dropped. */
export function bake(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute("uv");
  _e.set(rot[0], rot[1], rot[2]); _q.setFromEuler(_e);
  _m.compose(_p.set(...pos), _q, _s.set(...(Array.isArray(scale) ? scale : [scale, scale, scale])));
  g.applyMatrix4(_m);
  const c = new THREE.Color(color), n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}
/** A rod from a to b (radius r) as baked geometry. */
export function bakeRod(a, b, r, color, seg = 6) {
  const A3 = new THREE.Vector3(...a), B3 = new THREE.Vector3(...b);
  const len = A3.distanceTo(B3);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B3.clone().sub(A3).normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return bake(g, color, A3.clone().add(B3).multiplyScalar(0.5).toArray(), [e.x, e.y, e.z]);
}
export const merged = (geos) => mergeGeometries(geos);
export const vcMat = (rough = 0.8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, ...o });

// ---------- the patchwork of fields ----------
const CROPS = [0x7f9550, 0x75904a, 0x889c58, 0xa9a066, 0xb5a86e, 0x8d7a5c, 0x93845f, 0x9aa86a, 0x6f8a46, 0xa39a62, 0x7c9450];
function clipPoly(poly, nx, nz, d, keepPos) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * nz - d, db = b[0] * nx + b[1] * nz - d;
    const ina = keepPos ? da >= 0 : da <= 0, inb = keepPos ? db >= 0 : db <= 0;
    if (ina) out.push(a);
    if (ina !== inb) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
/**
 * Fields as polygons over [x0,x1] x [z0,z1] (metres): recursive cuts at slight angles, so parcels are 120-700 m.
 * Returns [{ poly: [[x,z]...], color, rows (angle of the crop rows), hedge (bool) }].
 */
export function makeFields(x0, x1, z0, z1, seed = 1, o = {}) {
  const R = mulberry32(seed);
  const out = [];
  const minA = o.minArea ?? 120 * 160, maxSide = o.maxSide ?? 650;
  const split = (poly, depth) => {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...zs) - Math.min(...zs);
    if ((w < maxSide && h < maxSide && (area(poly) < minA * 3 || R() < 0.35)) || depth > 14) {
      out.push({ poly, color: CROPS[Math.floor(R() * CROPS.length)], rows: (w > h ? 0 : 90) + (R() - 0.5) * 20, hedge: R() < 0.7, shade: (R() - 0.5) * 0.12 });
      return;
    }
    const cx = xs.reduce((s, v) => s + v, 0) / xs.length, cz = zs.reduce((s, v) => s + v, 0) / zs.length;
    const along = w > h ? 0 : 90;
    const a = deg(along + (R() - 0.5) * 24);
    const nx = Math.cos(a), nz = Math.sin(a);
    const d = (cx + (R() - 0.5) * w * 0.35) * nx + (cz + (R() - 0.5) * h * 0.35) * nz;
    const A1 = clipPoly(poly, nx, nz, d, true), B1 = clipPoly(poly, nx, nz, d, false);
    if (A1.length < 3 || B1.length < 3 || area(A1) < minA || area(B1) < minA) { out.push({ poly, color: CROPS[Math.floor(R() * CROPS.length)], rows: along, hedge: R() < 0.6, shade: 0 }); return; }
    split(A1, depth + 1); split(B1, depth + 1);
  };
  split([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0);
  return out;
}
/**
 * Paint fields onto a canvas covering [x0,x1] x [z0,z1] (metres), px wide. Returns { canvas, ctx, toPx(x,z) }.
 * The canvas maps x -> u (left to right) and z -> v (top = z0), matching PlaneGeometry rotated flat (see groundPlane).
 */
export function paintFields(fields, x0, x1, z0, z1, px, seed = 2, o = {}) {
  const R = mulberry32(seed);
  const pw = px, ph = Math.round(px * (z1 - z0) / (x1 - x0));
  const c = document.createElement("canvas"); c.width = pw; c.height = ph;
  const g = c.getContext("2d");
  const sx = pw / (x1 - x0), sz = ph / (z1 - z0);
  const toPx = (x, z) => [(x - x0) * sx, (z - z0) * sz];
  g.fillStyle = o.base ?? "#6f8a42"; g.fillRect(0, 0, pw, ph);
  for (const f of fields) {
    const col = new THREE.Color(f.color); col.offsetHSL(0, 0, f.shade);
    g.fillStyle = "#" + col.getHexString();
    g.beginPath(); f.poly.forEach(([x, z], i) => { const [u, v] = toPx(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.closePath(); g.fill();
    // crop rows
    g.save(); g.clip();
    const xs = f.poly.map((p) => toPx(...p));
    const mx = xs.reduce((s, p) => s + p[0], 0) / xs.length, my = xs.reduce((s, p) => s + p[1], 0) / xs.length;
    g.translate(mx, my); g.rotate(deg(f.rows));
    const dark = col.clone().offsetHSL(0, 0.02, -0.06);
    g.strokeStyle = "#" + dark.getHexString(); g.lineWidth = Math.max(1, sx * 2.2); g.globalAlpha = 0.55;
    const span = 2000 * sx;
    for (let i = -span; i < span; i += Math.max(2.5, sx * 6)) { g.beginPath(); g.moveTo(-span, i); g.lineTo(span, i); g.stroke(); }
    g.restore();
  }
  // hedgerows along the parcel edges
  g.lineJoin = "round";
  for (const f of fields) {
    if (!f.hedge) continue;
    g.strokeStyle = "rgba(52,74,36,0.85)"; g.lineWidth = Math.max(1.5, sx * 5);
    g.beginPath(); f.poly.forEach(([x, z], i) => { const [u, v] = toPx(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.closePath(); g.stroke();
  }
  return { canvas: c, ctx: g, toPx, sx, sz };
}
/** A canvas texture with good filtering. */
export function canvasTex(canvas, o = {}) {
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = o.aniso ?? 8; t.wrapS = t.wrapT = o.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/**
 * Add a fine detail texture to a material (multiplies the albedo by a tiled grey detail), so big painted grounds still
 * have grain up close. scale: detail repeats across the map's 0..1 UV range. Fades out with distance.
 */
export function withDetail(mat, detailId = "sparse_grass", tile = 4, strength = 0.55, fadeFar = 900) {
  const dt = A.tex[detailId] && A.tex[detailId].map;
  if (!dt) return mat;
  const tex = dt.clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detailMap = { value: tex };
    sh.uniforms.detailTile = { value: tile };
    sh.uniforms.detailStrength = { value: strength };
    sh.uniforms.detailFar = { value: fadeFar };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vDetXZ;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvDetXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D detailMap; uniform float detailTile; uniform float detailStrength; uniform float detailFar; varying vec2 vDetXZ;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        {
          vec3 dc = texture2D(detailMap, vDetXZ / detailTile).rgb;
          vec3 dc2 = texture2D(detailMap, vDetXZ / (detailTile * 7.3) + 0.37).rgb;
          float dl = dot(dc, vec3(0.333)) / 0.36;
          float dl2 = dot(dc2, vec3(0.333)) / 0.36;
          float fade = 1.0 - smoothstep(detailFar * 0.4, detailFar, length(vViewPosition));
          diffuseColor.rgb *= mix(1.0, clamp(dl, 0.35, 1.8), detailStrength * fade) * mix(1.0, clamp(dl2, 0.6, 1.4), 0.5 * detailStrength * (1.0 - smoothstep(detailFar * 2.0, detailFar * 5.0, length(vViewPosition))));
        }`);
  };
  mat.customProgramCacheKey = () => "detail-" + detailId + tile + strength;
  return mat;
}

/** A flat ground plane over [x0,x1] x [z0,z1] whose UVs match paintFields (u = x, v = z, top of the canvas = z0). */
export function groundPlane(x0, x1, z0, z1, mat, segX = 1, segZ = 1, heightFn = null) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, segX, segZ);
  g.rotateX(-Math.PI / 2); // plane's +y (top) -> -z; uv v=1 at the top -> z0
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const uv = g.attributes.uv, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    uv.setXY(i, (x - x0) / (x1 - x0), 1 - (z - z0) / (z1 - z0));
    if (heightFn) pos.setY(i, heightFn(x, z));
  }
  if (heightFn) g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
  return m;
}

// ---------- trees ----------
/** A merged broadleaf tree (trunk + crown blobs), about 1 m tall at scale 1, with vertex colours. */
export function treeGeo(seed = 1, leaf = 0x52703a, blobs = 3) {
  const R = mulberry32(seed);
  const parts = [bake(new THREE.CylinderGeometry(0.035, 0.055, 0.5, 6), 0x4d3a2a, [0, 0.25, 0])];
  for (let i = 0; i < (blobs ?? 3); i++) {
    const s = 0.22 + 0.08 * R();
    const c = new THREE.Color(leaf).offsetHSL((R() - 0.5) * 0.03, 0, (R() - 0.5) * 0.08);
    parts.push(bake(new THREE.IcosahedronGeometry(s, 0), c, [(R() - 0.5) * 0.3, 0.58 + 0.25 * R(), (R() - 0.5) * 0.3]));
  }
  return merged(parts);
}
/** A merged conifer (stacked jittered cones), 1 m tall at scale 1. */
export function pineGeo(seed = 1, needle = 0x2f4a2a, layers = 9) {
  const R = mulberry32(seed);
  const parts = [bake(new THREE.CylinderGeometry(0.012, 0.024, 0.8, 6), 0x5a4030, [0, 0.4, 0])]; // the trunk ends inside the crown
  for (let i = 0; i < layers; i++) {
    const y = 0.22 + 0.74 * (i / layers), r = 0.17 * (1 - (y - 0.15) * 0.92) + 0.015;
    const c = new THREE.Color(needle).offsetHSL((R() - 0.5) * 0.02, 0, (R() - 0.5) * 0.07);
    parts.push(bake(new THREE.ConeGeometry(r * (0.85 + 0.3 * R()), 0.13 + 0.04 * R(), 7), c, [(R() - 0.5) * 0.02, y, (R() - 0.5) * 0.02], [0, R() * 6, (R() - 0.5) * 0.1]));
  }
  return merged(parts);
}
/**
 * An InstancedMesh of a geometry at the given spots [{x, y, z, s (height m), r (yaw), sx? (width scale)}].
 * Colour variety per instance through instanceColor (mild).
 */
export function instanced(geo, mat, spots, seed = 5, o = {}) {
  const R = mulberry32(seed);
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  spots.forEach((s, i) => {
    Q.setFromAxisAngle(Y, s.r ?? R() * 6.28);
    const w = s.sx ?? s.s;
    M4.compose(P.set(s.x, s.y ?? 0, s.z), Q, S.set(w, s.s, w));
    m.setMatrixAt(i, M4);
    if (o.tint !== false) { const v = 0.88 + 0.24 * R(); m.setColorAt(i, C.setRGB(v, v * (0.97 + 0.06 * R()), v)); }
  });
  m.count = spots.length;
  m.castShadow = o.cast ?? true; m.receiveShadow = true;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}

// ---------- towers ----------
/**
 * A lattice tower merged into one geometry (legs, bracing, a head frame, three grey panels at 120 deg facing
 * azimuths 0, 120, 240 (0 = +z), each with its radio box behind it). h metres. For repeating across a landscape.
 */
export function latticeGeo(h = 40, o = {}) {
  const parts = [];
  const galv = o.galv ?? 0xa7abae, panel = 0xcdcfcb, radio = 0xb2b5b7;
  const legs = [0, 1, 2].map((i) => deg(i * 120 + 60));
  const at = (y, a) => { const r = 3.0 * (1 - y / h) + 0.55; return [r * Math.sin(a), y, r * Math.cos(a)]; };
  for (const a of legs) parts.push(bakeRod(at(0, a), at(h, a), 0.13, galv, 6));
  const n = Math.round(h / 3.2);
  for (let k = 0; k < n; k++) {
    const y0 = (k / n) * h, y1 = ((k + 1) / n) * h;
    for (let i = 0; i < 3; i++) {
      const a = legs[i], b = legs[(i + 1) % 3];
      parts.push(bakeRod(at(y0, a), at(y1, b), 0.045, galv, 4), bakeRod(at(y1, a), at(y1, b), 0.045, galv, 4));
    }
  }
  // the head frame and the panels
  for (let i = 0; i < 3; i++) {
    const az = deg(i * 120);
    const px = 1.35 * Math.sin(az), pz = 1.35 * Math.cos(az);
    parts.push(bake(new THREE.BoxGeometry(0.31, 1.85, 0.18), panel, [px, h - 2, pz], [deg(-3), az, 0]));
    parts.push(bake(new THREE.BoxGeometry(0.3, 0.45, 0.14), radio, [px * 0.62, h - 2.6, pz * 0.62], [0, az, 0]));
    parts.push(bakeRod([0, h - 1.2, 0], [px * 0.9, h - 1.2, pz * 0.9], 0.04, galv, 4), bakeRod([0, h - 2.8, 0], [px * 0.9, h - 2.8, pz * 0.9], 0.04, galv, 4));
  }
  parts.push(bakeRod([0, h - 3.3, 0], [0, h + 0.6, 0], 0.08, galv, 6));
  // a lightning rod and the cable ladder
  parts.push(bakeRod([0, h + 0.6, 0], [0, h + 2.2, 0], 0.025, galv, 4));
  return merged(parts);
}
/** The world position of a lattice tower's panel face (panel i at azimuth i*120 + rotY deg), for links. */
export function panelPoint(site, i, h = 40) {
  const az = deg(i * 120 + (site.rot ?? 0));
  return [site.x + 1.55 * Math.sin(az), (site.y ?? 0) + h - 2, site.z + 1.55 * Math.cos(az)];
}

// ---------- the honeycomb and its sites ----------
/**
 * The same honeycomb as kit/radio.js honeycomb(): pointy-topped hexes, size = centre-to-corner, cols x rows centred on
 * the origin, odd rows shifted by half a cell, colour c = (q + 3r) mod 7 (never next to itself).
 * Sites: a three-panel site at the top corner (toward -z) of every cell with (q - r) mod 3 = 0. Each site covers
 * exactly three cells that meet at that corner: its own cell (panel facing azimuth 0, +z), the cell up-left (240)
 * and the cell up-right (120). So every cell is served by exactly one panel of one site.
 */
export function hexLayout(size, cols, rows, ox = 0, oz = 0) {
  const w = Math.sqrt(3) * size, h = 1.5 * size;
  const cells = [];
  const key = (q, r) => q + "," + r;
  const byQR = new Map();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i - (cols - 1) / 2) * w + (j % 2 ? w / 2 : 0) + ox, z = (j - (rows - 1) / 2) * h + oz;
    const q = i - (j - (j & 1)) / 2, r = j;
    const c = (((q + 3 * r) % 7) + 7) % 7;
    const cell = { x, z, q, r, c, i, j, color: REUSE7[c] };
    cells.push(cell); byQR.set(key(q, r), cell);
  }
  // every cell's site: t = (q - r) mod 3. t = 0: its own top corner, panel 0 (azimuth 0).
  // t = 1: its lower-right corner (the top corner of cell (q, r+1)); the cell is that site's up-left cell, panel 2 (240).
  // t = 2: its lower-left corner (the top corner of cell (q-1, r+1)); the cell is the site's up-right cell, panel 1 (120).
  const siteMap = new Map(), sites = [];
  for (const cell of cells) {
    const t = (((cell.q - cell.r) % 3) + 3) % 3;
    const sx = t === 0 ? cell.x : t === 1 ? cell.x + w / 2 : cell.x - w / 2;
    const sz = t === 0 ? cell.z - size : cell.z + size / 2;
    const k = Math.round(sx) + "," + Math.round(sz);
    let s = siteMap.get(k);
    if (!s) { s = { x: sx, z: sz, cells: [null, null, null], rot: 0 }; siteMap.set(k, s); sites.push(s); }
    cell.site = s; cell.panel = t === 0 ? 0 : t === 1 ? 2 : 1;
    s.cells[cell.panel] = cell;
  }
  const nearCell = (x, z) => { let b = cells[0], bd = 1e18; for (const c of cells) { const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; b = c; } } return b; };
  return { size, w, h, cells, sites, nearCell, byQR, key };
}
/** A hexagon's corner k (0..5) of a cell (pointy-topped: corner at angle 30 + 60k in the xy plane, mapped z = -y). */
export function hexCorner(cell, size, k) {
  const a = deg(30 + 60 * k);
  return [cell.x + size * Math.cos(a), cell.z - size * Math.sin(a)];
}
/**
 * Ribbon width for hex outlines: inner vertices carry `inw` (unit vector toward the cell centre); the vertex shader
 * moves them in by hw = fixed width, or by max(min, distance * k) once setWidth(k, min) is called, so a line keeps
 * about the same width on screen near and far.
 */
function hexWidthMat(mat, fixed) {
  const u = { hwk: { value: 0 }, hwMin: { value: 0 }, hwFix: { value: fixed } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 inw;\nuniform float hwk, hwMin, hwFix;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec3 hwp = (modelMatrix * vec4(transformed, 1.0)).xyz; float hw = hwFix > 0.0 ? hwFix : max(hwMin, distance(cameraPosition, hwp) * hwk); transformed.xz += inw * hw; }");
  };
  mat.customProgramCacheKey = () => "hexw";
  return u;
}
/** one hexagon's edge ribbon into arrays: outer corners at `size`, inner ones flagged with their inward unit vector */
function hexRing(cx, cz, size, Y, lp, li, yy) {
  for (let k = 0; k < 6; k++) {
    const a0 = deg(30 + 60 * k), a1 = deg(30 + 60 * (k + 1));
    const ax = cx + size * Math.cos(a0), az = cz - size * Math.sin(a0), bx = cx + size * Math.cos(a1), bz = cz - size * Math.sin(a1);
    const ia = [-Math.cos(a0), Math.sin(a0)], ib = [-Math.cos(a1), Math.sin(a1)];
    lp.push(ax, Y(ax, az) + yy, az, bx, Y(bx, bz) + yy, bz, bx, Y(bx, bz) + yy, bz, ax, Y(ax, az) + yy, az, bx, Y(bx, bz) + yy, bz, ax, Y(ax, az) + yy, az);
    li.push(0, 0, 0, 0, ...ib, 0, 0, ...ib, ...ia);
  }
}
/**
 * The honeycomb as two merged meshes: fills (vertex colours, one opacity) and edge ribbons, at height y (or draped
 * with heightFn). setFill(a), setLine(a), setWidth(k, min) (screen-constant; the default is o.width metres).
 * Fills are drawn at 0.985 of the size.
 */
export function hexOverlay(layout, o = {}) {
  const { size } = layout;
  const y = o.y ?? 0.5, wid = o.width ?? 6, hf = o.heightFn ?? null;
  const Y = (x, z) => (hf ? hf(x, z) + y : y);
  const fp = [], fc = [], lp = [], li = [];
  const col = new THREE.Color();
  for (const c of layout.cells) {
    col.set(o.colorOf ? o.colorOf(c) : c.color);
    const cs = [];
    for (let k = 0; k < 6; k++) { const [x, z] = hexCorner(c, size * (o.shrink ?? 0.985), k); cs.push([x, z]); }
    for (let k = 0; k < 6; k++) {
      const a = cs[k], b = cs[(k + 1) % 6];
      fp.push(c.x, Y(c.x, c.z), c.z, b[0], Y(b[0], b[1]), b[1], a[0], Y(a[0], a[1]), a[1]);
      for (let v = 0; v < 3; v++) fc.push(col.r, col.g, col.b);
    }
    // edge ribbons (each edge drawn by both neighbours, each inside its own cell)
    hexRing(c.x, c.z, size, Y, lp, li, 0.15);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute("color", new THREE.Float32BufferAttribute(fc, 3));
  const fmat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: o.fog ?? true });
  const fill = new THREE.Mesh(fg, fmat); fill.renderOrder = 7; fill.frustumCulled = false;
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute("inw", new THREE.Float32BufferAttribute(li, 2));
  const lmat = new THREE.MeshBasicMaterial({ color: o.line ?? 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: o.fog ?? true });
  const wu = hexWidthMat(lmat, wid / 2);
  const line = new THREE.Mesh(lg, lmat); line.renderOrder = 8; line.frustumCulled = false;
  const grp = new THREE.Group(); grp.add(fill, line);
  grp.setFill = (a) => { fmat.opacity = a; fill.visible = a > 0.002; };
  grp.setLine = (a) => { lmat.opacity = a; line.visible = a > 0.002; };
  /** k: inset metres per metre of distance (0.003 is about 3 px at fov 50); min: the smallest inset; k = 0 goes back to the fixed width */
  grp.setWidth = (k, min = 0) => { wu.hwk.value = k; wu.hwMin.value = min; wu.hwFix.value = k > 0 ? 0 : wid / 2; };
  grp.setFill(0); grp.setLine(0);
  grp.fill = fill; grp.line = line;
  return grp;
}
/** One hexagon (fill + outline ribbon) for highlighting a cell. set(fill, line, color), setWidth(k, min) as above. */
export function hexOne(size, o = {}) {
  const grp = new THREE.Group();
  const shape = new THREE.Shape();
  for (let k = 0; k < 6; k++) { const a = deg(30 + 60 * k); const x = size * 0.985 * Math.cos(a), y = size * 0.985 * Math.sin(a); k ? shape.lineTo(x, y) : shape.moveTo(x, y); }
  const fg = new THREE.ShapeGeometry(shape); fg.rotateX(-Math.PI / 2);
  const fmat = new THREE.MeshBasicMaterial({ color: o.color ?? TEAL, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(fg, fmat); fill.renderOrder = 8;
  const lp = [], li = [];
  hexRing(0, 0, size, () => 0, lp, li, 0.2);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute("inw", new THREE.Float32BufferAttribute(li, 2));
  const lmat = new THREE.MeshBasicMaterial({ color: o.line ?? 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const wu = hexWidthMat(lmat, o.width ?? 10);
  const line = new THREE.Mesh(lg, lmat); line.renderOrder = 9; line.frustumCulled = false;
  grp.add(fill, line);
  grp.set = (fa, la, color = null) => { fmat.opacity = fa; lmat.opacity = la; if (color !== null) { fmat.color.set(color); lmat.color.set(color); } fill.visible = fa > 0.002; line.visible = la > 0.002; grp.visible = fill.visible || line.visible; };
  grp.setWidth = (k, min = 0) => { wu.hwk.value = k; wu.hwMin.value = min; wu.hwFix.value = k > 0 ? 0 : (o.width ?? 10); };
  grp.set(0, 0);
  return grp;
}
/**
 * What a lattice mast looks like from far away: a thin tapered pole with the antenna head on top, widened with
 * distance so it never drops below about 2-3 px, and collapsed to nothing closer than n0 (the real lattice shows there).
 * spots: [{x, y, z}] gives instanced poles; otherwise one pole at the origin. Returns a Group.
 */
export function farPole(h = 40, spots = null, o = {}) {
  const k = o.k ?? 0.0011, n0 = o.n0 ?? 260, n1 = o.n1 ?? 520;
  const mk = (geo, u) => {
    const mat = new THREE.MeshStandardMaterial({ color: o.color ?? 0xa3a8ab, roughness: 0.55, metalness: 0.25 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float fpR, fpK, fpN0, fpN1, fpYc, fpH, fpKH;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
          vec4 fpW = modelMatrix * instanceMatrix * vec4(0.0, fpH > 0.0 ? fpYc : position.y, 0.0, 1.0);
          #else
          vec4 fpW = modelMatrix * vec4(0.0, fpH > 0.0 ? fpYc : position.y, 0.0, 1.0);
          #endif
          float fd = distance(cameraPosition, fpW.xyz);
          float fs = max(fpR, fd * fpK) * smoothstep(fpN0, fpN1, fd);
          transformed.xz *= fs;
          if (fpH > 0.0) transformed.y = fpYc + position.y * max(fpH, fd * fpKH) * step(0.001, fs);
        }`);
    };
    mat.customProgramCacheKey = () => "farpole";
    const m = spots ? instanced(geo, mat, spots.map((s) => ({ x: s.x, y: s.y ?? 0, z: s.z, s: 1, sx: 1, r: 0 })), 3, { tint: false, cast: false }) : new THREE.Mesh(geo, mat);
    m.castShadow = false; m.frustumCulled = false;
    return m;
  };
  const pole = new THREE.CylinderGeometry(0.45, 1, h, 6, 1, true); pole.translate(0, h / 2, 0);
  const head = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false);
  const grp = new THREE.Group();
  grp.add(mk(pole, { fpR: { value: 1.0 }, fpK: { value: k }, fpN0: { value: n0 }, fpN1: { value: n1 }, fpYc: { value: 0 }, fpH: { value: 0 }, fpKH: { value: 0 } }));
  grp.add(mk(head, { fpR: { value: 1.5 }, fpK: { value: k * 1.7 }, fpN0: { value: n0 }, fpN1: { value: n1 }, fpYc: { value: h - 2 }, fpH: { value: 2.8 }, fpKH: { value: k * 3.4 } }));
  return grp;
}
/** A flat ribbon following points [[x,y,z]...] (a route line on the map), width w, as a mesh with a basic colour. */
export function ribbon(points, w, color, o = {}) {
  const pos = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1;
    const nx = (-dz / L) * w / 2, nz = (dx / L) * w / 2;
    pos.push(a[0] + nx, a[1], a[2] + nz, b[0] + nx, b[1], b[2] + nz, b[0] - nx, b[1], b[2] - nz, a[0] + nx, a[1], a[2] + nz, b[0] - nx, b[1], b[2] - nz, a[0] - nx, a[1], a[2] - nz);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o.opacity ?? 1, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: o.fog ?? true }));
  m.renderOrder = o.order ?? 9; m.frustumCulled = false;
  return m;
}

// ---------- the sky as a dome ----------
/**
 * The kit's daySky draws the sky photo as scene.background. In headless Chrome (SwiftShader) the background box comes
 * out as flat blue panels whenever the camera pitches down a little, so the country worlds draw the same photo on a
 * dome that follows the camera instead (same image, same turn, so the sun in the picture matches the light).
 * Call dome.follow(camera) before rendering (the worlds' beforeRender does).
 */
export function skyDome(scene, sky, o = {}) {
  const img = scene.background;
  if (!img || !img.isTexture) return { follow() {} };
  const tex = img.clone(); tex.mapping = THREE.UVMapping; tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1; tex.offset.x = 1; tex.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true }));
  m.rotation.y = sky.rotY ?? 0;
  m.renderOrder = -100; m.frustumCulled = false;
  m.material.color.setScalar(o.bright ?? scene.backgroundIntensity ?? 1);
  scene.add(m);
  scene.background = null;
  m.follow = (camera) => { m.position.copy(camera.position); m.scale.setScalar(Math.max(camera.near * 4, camera.far * 0.5)); };
  return m;
}

/**
 * A radio link drawn with about the same width on screen along its whole length (the kit's link() is a cylinder of
 * one radius, so a link from a phone near the camera to a tower kilometres away is either fat up close or invisible
 * at the far end). set(a, b, alpha, pulse = -1 or 0..1 (a bright spot travelling a -> b), k = radius per metre of
 * distance from the camera, min = smallest radius in metres).
 */
export function beam(color = ORANGE) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 10, 160, true); g.translate(0, 0.5, 0);
  const u = { A: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3(0, 1, 0) }, k: { value: 0.0016 }, wmin: { value: 0.02 }, c: { value: new THREE.Color(color) }, a: { value: 1 }, p: { value: -1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: /* glsl */ `
      uniform vec3 A; uniform vec3 B; uniform float k; uniform float wmin; varying float vY; varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 axis = mix(A, B, position.y);
        vec3 dir = normalize(B - A);
        vec3 up = abs(dir.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 s = normalize(cross(dir, up)), t = cross(dir, s);
        vec3 n = s * position.x + t * position.z;
        float r = max(wmin, distance(cameraPosition, axis) * k);
        vec3 wp = axis + n * r;
        vY = position.y; vN = n; vV = normalize(cameraPosition - wp);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 c; uniform float a; uniform float p; varying float vY; varying vec3 vN; varying vec3 vV;
      void main() {
        float core = pow(abs(dot(normalize(vN), vV)), 1.5);
        float puls = p < 0.0 ? 0.0 : exp(-pow((vY - p) * 14.0, 2.0)) * 1.6;
        gl_FragColor = vec4(c * (1.0 + puls), clamp(a * (0.3 + 0.7 * core) + a * puls * core, 0.0, 1.0));
      }`,
  });
  mat.fragmentShader = mat.fragmentShader.replace(/\}\s*$/, "  #include <colorspace_fragment>\n}"); // colours in sRGB on the way out
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 12; m.visible = false;
  m.set = (a, b, alpha = 1, pulse = -1, k = 0.0016, min = 0.02) => {
    u.A.value.set(a[0], a[1], a[2]); u.B.value.set(b[0], b[1], b[2]); u.a.value = alpha; u.p.value = pulse; u.k.value = k; u.wmin.value = min;
    m.visible = alpha > 0.002; return m;
  };
  m.color = (c) => { u.c.value.set(c); return m; };
  return m;
}

// ---------- simple buildings ----------
/** A farmhouse or barn: box walls and a gable roof, baked. (x, z) centre, w along x, d along z, wall height h. */
export function bakeHouse(x, z, w, d, h, wall = 0xd8cfbf, roof = 0x7a3b2e, rot = 0, y0 = 0) {
  const parts = [bake(new THREE.BoxGeometry(w, h, d), wall, [0, h / 2, 0])];
  const rh = Math.min(w, d) * 0.38;
  const tri = new THREE.Shape(); tri.moveTo(-d / 2 - 0.3, 0); tri.lineTo(d / 2 + 0.3, 0); tri.lineTo(0, rh); tri.closePath();
  const rg = new THREE.ExtrudeGeometry(tri, { depth: w + 0.6, bevelEnabled: false });
  rg.translate(0, 0, -(w + 0.6) / 2); rg.rotateY(Math.PI / 2);
  parts.push(bake(rg, roof, [0, h, 0]));
  const g = merged(parts);
  g.rotateY(rot); g.translate(x, y0, z);
  return g;
}

/** Smooth value noise (deterministic) for terrain. */
export function noise2(seed = 1) {
  const R = mulberry32(seed);
  const N = 256, perm = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) perm[i] = R();
  const at = (i, j) => perm[((i % N) + N) % N + (((j % N) + N) % N) * N];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = s(x - i), fy = s(y - j);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
export const fbm = (n, x, y, oct = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { v += a * n(x * f, y * f); a *= 0.5; f *= 2.03; } return v / (1 - Math.pow(0.5, oct)); };

export { THREE, mulberry32, deg, clamp, ORANGE, TEAL, REUSE7 };
