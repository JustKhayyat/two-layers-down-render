// Set kit: city building blocks. Facade textures drawn in code over Poly Haven surfaces, buildings with UVs in
// metres (one texture tile = one bay x one floor), merged city blocks for wide shots, roads and pavements.
import { THREE, mulberry32, box } from "./core.js";
import { A } from "./load.js";
import { mergeGeometries } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/utils/BufferGeometryUtils.js/+esm";

export const BAY = 3.2, FLOOR = 3.4, GROUND = 4.2;

/** A canvas facade tile (one bay x one floor) over a Poly Haven surface image. style: brick | plaster | cream | concrete | office | shop */
export function facadeTex(style, o = {}) {
  const px = 64; // pixels a metre
  const w = Math.round(BAY * px), h = Math.round((style === "shop" ? GROUND : FLOOR) * px);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const r = document.createElement("canvas"); r.width = w; r.height = h;
  const x = c.getContext("2d"), y = r.getContext("2d");
  const base = { brick: "red_brick_03", plaster: "plastered_wall", cream: "white_plaster_02", concrete: "concrete_wall_008", office: "concrete_wall_008", shop: "concrete_wall_008" }[style];
  const img = A.tex[base] && A.tex[base].map && A.tex[base].map.image;
  if (img) for (let i = 0; i < w; i += 2 * px) for (let j = 0; j < h; j += 2 * px) x.drawImage(img, i, j, 2 * px, 2 * px);
  const tint = { brick: null, plaster: "rgba(214,200,178,0.55)", cream: "rgba(236,226,206,0.35)", concrete: "rgba(150,150,146,0.25)", office: "rgba(120,126,132,0.4)", shop: "rgba(60,62,66,0.6)" }[style];
  if (tint) { x.fillStyle = tint; x.fillRect(0, 0, w, h); }
  if (o.tone) { x.fillStyle = o.tone; x.fillRect(0, 0, w, h); }
  y.fillStyle = "#e0e0e0"; y.fillRect(0, 0, w, h); // walls rough
  const glass = (gx, gy, gw, gh) => {
    const g = x.createLinearGradient(0, gy, 0, gy + gh);
    g.addColorStop(0, "#5d7286"); g.addColorStop(0.55, "#2b3947"); g.addColorStop(1, "#1d2630");
    x.fillStyle = g; x.fillRect(gx, gy, gw, gh);
    y.fillStyle = "#1c1c1c"; y.fillRect(gx, gy, gw, gh);
  };
  if (style === "office") {
    glass(0, 10, w, h - 40);
    x.fillStyle = "#8d949b"; x.fillRect(0, 0, w, 12); x.fillRect(0, h - 32, w, 32); x.fillRect(0, 0, 6, h); x.fillRect(w / 2 - 3, 0, 6, h);
  } else if (style === "shop") {
    glass(14, 78, w - 28, h - 92);
    x.fillStyle = o.sign || "#2f4a5a"; x.fillRect(0, 0, w, 64);
    x.fillStyle = "#3a3d42"; x.fillRect(0, 64, w, 14); x.fillRect(0, 0, 8, h); x.fillRect(w - 8, 0, 8, h);
  } else {
    const ww = 1.5 * px, wh = 1.8 * px, wx = (w - ww) / 2, wy = 0.8 * px;
    x.fillStyle = style === "brick" ? "#d9d2c3" : "#cfc8b8"; x.fillRect(wx - 8, wy - 8, ww + 16, wh + 16); // frame
    x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(wx - 8, wy + wh + 8, ww + 16, 6);
    glass(wx, wy, ww, wh);
    x.fillStyle = "#d9d2c3"; x.fillRect(wx + ww / 2 - 3, wy, 6, wh); x.fillRect(wx, wy + wh * 0.38, ww, 5);
    y.fillStyle = "#808080"; y.fillRect(wx - 8, wy - 8, ww + 16, 8);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  const rough = new THREE.CanvasTexture(r); rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  return { map, rough };
}

const facadeMats = {};
export function facadeMat(style, o = {}) {
  const key = style + (o.tone || "") + (o.sign || "");
  if (!facadeMats[key]) {
    const { map, rough } = facadeTex(style, o);
    facadeMats[key] = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, metalness: 0.0, envMapIntensity: 1.0 });
  }
  return facadeMats[key];
}

/**
 * Facade quads of a box building (no top/bottom) with UVs counted in bays and floors, so the texture repeats per bay.
 * (x, z) centre of the footprint, y0 base height. groundFloor: height of a different first storey (uses v offset).
 */
export function facadeGeo(w, h, d, x = 0, z = 0, y0 = 0, o = {}) {
  const fl = o.floor ?? FLOOR, bay = o.bay ?? BAY;
  const pos = [], uv = [], nor = [], idx = [];
  const quad = (p0, p1, nx, nz, len) => {
    const i = pos.length / 3;
    pos.push(p0[0], y0, p0[1], p1[0], y0, p1[1], p1[0], y0 + h, p1[1], p0[0], y0 + h, p0[1]);
    const u1 = Math.max(1, Math.round(len / bay));
    const v0 = (o.v0 ?? 0), v1 = v0 + h / fl;
    uv.push(0, v0, u1, v0, u1, v1, 0, v1);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  quad([x0, z1], [x1, z1], 0, 1, w);   // +z face
  quad([x1, z1], [x1, z0], 1, 0, d);   // +x
  quad([x1, z0], [x0, z0], 0, -1, w);  // -z
  quad([x0, z0], [x0, z1], -1, 0, d);  // -x
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** A flat roof slab with UVs in metres (for a gravel/concrete surface), at height y. */
export function roofGeo(w, d, x, z, y) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 4, uv.getY(i) * d / 4);
  g.translate(x, y, z);
  return g;
}

/** A parapet ring round a roof (box walls), merged geometry. */
export function parapetGeo(w, d, x, z, y, ph = 0.9, t = 0.25) {
  const parts = [
    new THREE.BoxGeometry(w, ph, t).translate(x, y + ph / 2, z + d / 2 - t / 2),
    new THREE.BoxGeometry(w, ph, t).translate(x, y + ph / 2, z - d / 2 + t / 2),
    new THREE.BoxGeometry(t, ph, d).translate(x + w / 2 - t / 2, y + ph / 2, z),
    new THREE.BoxGeometry(t, ph, d).translate(x - w / 2 + t / 2, y + ph / 2, z),
  ];
  return mergeGeometries(parts);
}

const STYLES = ["brick", "plaster", "cream", "concrete", "office"];

/**
 * Fills a rectangle (x0..x1, z0..z1) with buildings fronting the street on the side `front` ("+z" or "-z"),
 * pushing geometry into the shared buckets: buckets.facade[style], buckets.roof, buckets.parapet, buckets.shop.
 * Returns the list of footprints (for placing roof furniture).
 */
export function fillStrip(buckets, x0, x1, z0, z1, R, o = {}) {
  const out = [];
  let x = x0;
  while (x < x1 - 4) {
    const w = Math.min(x1 - x, 9 + Math.floor(R() * 4) * BAY);
    const floors = o.floors ? o.floors(R) : 3 + Math.floor(R() * 6);
    const style = STYLES[Math.floor(R() * (o.office === false ? 4 : 5))];
    const d = z1 - z0 - (R() < 0.3 ? 4 : 0);
    const zc = o.front === "+z" ? z1 - d / 2 : z0 + d / 2;
    const xc = x + w / 2;
    const shopH = o.shops ? GROUND : 0;
    const h = shopH + floors * FLOOR;
    (buckets.facade[style] ||= []).push(facadeGeo(w, h - shopH, d, xc, zc, shopH));
    if (shopH) (buckets.shop ||= []).push(facadeGeo(w, shopH, d, xc, zc, 0, { floor: GROUND, bay: 6 }));
    buckets.roof.push(roofGeo(w, d, xc, zc, h));
    buckets.parapet.push(parapetGeo(w, d, xc, zc, h, 0.8));
    out.push({ x: xc, z: zc, w, d, h, style });
    x += w + (R() < 0.15 ? 2 : 0);
  }
  return out;
}

/** Merge the buckets into meshes (one per material) and add them to group. */
export function flushBuckets(group, buckets, mats) {
  const add = (geos, mat, cast = true) => {
    if (!geos || !geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = cast; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const out = {};
  for (const [style, geos] of Object.entries(buckets.facade)) out[style] = add(geos, facadeMat(style));
  out.shop = add(buckets.shop, mats.shop);
  out.roof = add(buckets.roof, mats.roof);
  out.parapet = add(buckets.parapet, mats.parapet);
  return out;
}
export const newBuckets = () => ({ facade: {}, roof: [], parapet: [], shop: [] });

/** A road surface texture with lane markings (canvas), for a road `width` metres wide, tiled every 12 m along x. */
export function roadTex(width = 10, o = {}) {
  const px = 32;
  const c = document.createElement("canvas"); c.width = 12 * px; c.height = Math.round(width * px);
  const x = c.getContext("2d");
  const img = A.tex.asphalt_02 && A.tex.asphalt_02.map && A.tex.asphalt_02.map.image;
  if (img) for (let i = 0; i < c.width; i += 64) for (let j = 0; j < c.height; j += 64) x.drawImage(img, i, j, 64, 64);
  else { x.fillStyle = "#3a3b3d"; x.fillRect(0, 0, c.width, c.height); }
  x.fillStyle = "rgba(40,41,44,0.35)"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#e9e6dc";
  const mid = c.height / 2;
  for (let i = 0; i < c.width; i += 6 * px) x.fillRect(i, mid - 3, 3 * px, 6); // centre dashes
  if (!o.noEdges) { x.fillRect(0, 1.4 * px, c.width, 4); x.fillRect(0, c.height - 1.4 * px, c.width, 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/** Simple rooftop clutter (AC units, a stair hut, a water tank) on a footprint. */
export function roofClutter(buckets, f, R) {
  const n = 1 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) {
    const w = 1.2 + R() * 1.6, d = 1 + R() * 1.4, h = 0.8 + R() * 1.2;
    buckets.clutter.push(new THREE.BoxGeometry(w, h, d).translate(f.x + (R() - 0.5) * (f.w - w - 2), f.h + h / 2, f.z + (R() - 0.5) * (f.d - d - 2)));
  }
  if (R() < 0.5) buckets.clutter.push(new THREE.BoxGeometry(3, 2.6, 3).translate(f.x + (R() - 0.5) * (f.w - 5), f.h + 1.3, f.z + (R() - 0.5) * (f.d - 5)));
}

export { mergeGeometries };
