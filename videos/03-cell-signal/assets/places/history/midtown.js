// History places: Midtown Manhattan, built once and shown twice: at night in the late 1960s (lit windows, sodium
// street lamps, one transmitter mast on a tall tower serving three car phones, a line of parked cars whose drivers
// wait with dead handsets) and by day on 3 April 1973 (Sixth Avenue by a big hotel, Martin Cooper with the brick
// phone, a radio reporter, passers-by, 1970s traffic and yellow taxis, the base station on a rooftop across the
// avenue, a car with a car phone, the taxi that nearly hit him, and Bell Labs' honeycomb over the city from above).
//
// Layout (metres): x across the avenues (east = +x), z along them (north = -z), y up.
//   Sixth Avenue at x = 0: road x -11..11 (one way, northbound = -z), pavements to +-17. Avenues every 280 m
//   (AV(n) = 280 n), streets every 80 m (ST(m) = 80 m + 40: road +-5.5, pavements to +-9). Rivers past x = +-1415.
//   The hotel: x -82..-17, z -31..31 (a slab tower on a podium); Cooper stands at COOPER on its pavement.
//   The base-station building: x 17..62, z -31..12, roof at ROOF_BS; its antenna near the avenue edge (BS_ANT).
//   The 1960s transmitter: a 62-storey tower at x 30..86, z -346..-294, its mast top W.TX_TOP.
//   Central Park: north of z = -449 between x = -545 and 265.
import { THREE, box, cyl, rod, mulberry32, shadows, ORANGE, TEAL } from "../../kit/core.js";
import { surf, flat } from "../../kit/load.js";
import { facadeTex, facadeMat, facadeGeo, roofGeo, parapetGeo, mergeGeometries, GROUND, FLOOR } from "../../kit/city.js";
import { daySky, nightSky } from "../../kit/sky.js";
import { pose } from "../../kit/people.js";
import { car as kitCar, brickPhone } from "../../kit/props.js";
import { link, honeycomb } from "../../kit/radio.js";
import { M, dressed, periodCar, handset, cord, cellSites, poseDriver, grab, hash } from "./common.js";

export const COOPER = [-13.6, 0.15, 0];
export const ROOF_BS = GROUND + 21 * FLOOR;
export const BS_ANT = [18.3, ROOF_BS + 6.4, -8];
export const BS_SRC = [18.3, ROOF_BS + 5.4, -8]; // where the link leaves the antenna
const AV = (n) => 280 * n, ST = (m) => 80 * m + 40;
const hwA = (n) => (n === 0 ? 17 : 15), rwA = (n) => (n === 0 ? 11 : 10);
const PARK = { x0: -545, x1: 265, z1: -449 };
const inPark = (x, z) => z < PARK.z1 && x > PARK.x0 && x < PARK.x1;
const STYLES = ["office", "concrete", "cream", "brick"];
const NA = [-5, 5], MS = [-34, 13];
const XL = AV(NA[0]) - 15, XR = AV(NA[1]) + 15, Z0 = ST(MS[0]) - 9, Z1 = ST(MS[1]) + 9;
export const LANES = [-5.4, -1.8, 1.8, 5.4];
const LANE_V = [9.6, 10.4, 9.2, 8.6];

// ---------- the shared geometry (built once for both worlds) ----------
let GEO = null;
function cityGeometry() {
  if (GEO) return GEO;
  const R = mulberry32(1973);
  // static geometry in 500 m tiles (one mesh per layer and tile), so the camera and the sun's shadow camera cull it
  const T = {};
  const put = (layer, x, z, g) => { const key = layer + "|" + Math.floor((x + 1500) / 500) + "," + Math.floor((z + 2800) / 500); (T[key] ||= []).push(g); };
  const foot = [];
  const shiftUV = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) + u, a.getY(i) + v); return g; };
  const r8 = () => Math.floor(R() * 8);
  /** Shop storeys: the shop texture holds four different shopfronts side by side; start each building at one. */
  const shopUV = (g, x, z) => { const a = g.attributes.uv, o = Math.floor(hash(x * 7.3, z * 3.1) * 4) / 4; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * 0.25 + o); return g; };
  /** One box building (optional shop storey), or a storey stack from y0. */
  const building = (x, z, w, d, floors, style, o = {}) => {
    const y0 = o.y0 ?? 0, shopH = o.shop ? GROUND : 0;
    const h = y0 + shopH + floors * FLOOR;
    put("fac." + style, x, z, shiftUV(facadeGeo(w, floors * FLOOR, d, x, z, y0 + shopH), r8(), r8()));
    if (shopH) put("shop", x, z, shopUV(facadeGeo(w, shopH, d, x, z, y0, { floor: GROUND, bay: 6 }), x, z));
    put("roof", x, z, roofGeo(w, d, x, z, h));
    if (!o.noPar) put("par", x, z, parapetGeo(w, d, x, z, h, 1.0));
    const f = { x, z, w, d, h };
    foot.push(f);
    return f;
  };
  /** A 1930s setback tower: a podium, then two narrower steps. */
  const stepped = (x, z, w, d, floors, style, shopFirst) => {
    const f1 = Math.round(floors * 0.35), f2 = Math.round(floors * 0.75);
    const a = building(x, z, w, d, f1, style, { shop: shopFirst });
    const b = building(x, z, w * 0.72, d * 0.72, f2 - f1, style, { y0: a.h });
    building(x, z, w * 0.46, d * 0.46, floors - f2, style, { y0: b.h });
  };
  const waterTower = (f) => {
    const x = f.x + (R() - 0.5) * (f.w - 6), z = f.z + (R() - 0.5) * (f.d - 6), y = f.h;
    for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) put("tankLegs", x, z, new THREE.CylinderGeometry(0.1, 0.1, 3.5, 5).translate(x + dx, y + 1.75, z + dz));
    put("tankLegs", x, z, new THREE.BoxGeometry(3.4, 0.2, 3.4).translate(x, y + 3.5, z));
    put("tanks", x, z, new THREE.CylinderGeometry(2.1, 2.1, 4.2, 14).translate(x, y + 5.7, z)); put("tanks", x, z, new THREE.ConeGeometry(2.25, 1.5, 14).translate(x, y + 8.55, z));
  };
  for (let n = NA[0]; n < NA[1]; n++) for (let m = MS[0]; m < MS[1]; m++) {
    let x0 = AV(n) + hwA(n), x1 = AV(n + 1) - hwA(n + 1);
    const z0 = ST(m) + 9, z1 = ST(m + 1) - 9, czm = (z0 + z1) / 2;
    if (inPark((x0 + x1) / 2, czm)) continue;
    // the hero lots are built by hand below
    if (n === -1 && m === -1) x1 = -130;
    if (n === 0 && m === -1) x0 = 96;
    if (n === 0 && m === -5) x0 = 92;
    const far = Math.hypot((x0 + x1) / 2, czm) > 1350;
    const parkEdge = (z0 < PARK.z1 + 100 && z0 > PARK.z1 - 10) || (czm < PARK.z1 && (Math.abs(x0 - PARK.x1) < 40 || Math.abs(x1 - PARK.x0) < 40));
    let x = x0;
    while (x < x1 - 8) {
      let w = Math.min(x1 - x, (far ? 40 : 24) + Math.floor(R() * 5) * 8);
      if (x1 - (x + w) < 14) w = x1 - x;
      const cx = x + w / 2, d = Math.hypot(cx, czm), onAv = x === x0 || x + w >= x1 - 0.5;
      if (far) {
        const dd = (z1 - z0) / 2 - 0.5;
        for (const zc of [z0 + dd / 2, z1 - dd / 2]) building(cx, zc, w - 1, dd, 4 + Math.floor(R() * 10) + (parkEdge ? 8 : 0), STYLES[Math.floor(R() * 4)], { noPar: true });
        x += w; continue;
      }
      let floors = d < 520 ? 10 + Math.floor(R() * 24) : d < 900 ? 6 + Math.floor(R() * 16) : 5 + Math.floor(R() * 10);
      if (onAv) floors += 6;
      if (d < 700 && R() < 0.12) floors = 40 + Math.floor(R() * 18);
      if (parkEdge) floors += 10;
      const style = floors > 28 ? (R() < 0.6 ? "office" : R() < 0.6 ? "concrete" : "cream") : STYLES[Math.floor(R() * 4)];
      const shopFirst = onAv && d < 900 && R() < 0.8;
      if (R() < 0.4 || floors > 28) {
        if (floors > 32 && style !== "office" && R() < 0.6) stepped(cx, czm, w - 1, z1 - z0 - 1, floors, style, shopFirst);
        else { const f = building(cx, czm, w - 1, z1 - z0 - 1, floors, style, { shop: shopFirst }); if (floors < 25 && d < 900 && R() < 0.4) waterTower(f); }
      } else {
        const dd = (z1 - z0) / 2 - 0.5;
        for (const zc of [z0 + dd / 2, z1 - dd / 2]) {
          const fl = Math.max(3, floors - Math.floor(R() * 8)), st = STYLES[Math.floor(R() * 4)];
          const f = building(cx, zc, w - 1, dd, fl, st, { shop: shopFirst });
          if (fl < 25 && d < 900 && R() < 0.45) waterTower(f);
          if (d < 900 && R() < 0.5) put("clutter", cx, zc, new THREE.BoxGeometry(3 + R() * 3, 1.5 + R() * 2, 3 + R() * 3).translate(cx + (R() - 0.5) * (w - 8), f.h + 1, zc + (R() - 0.5) * (dd - 8)));
        }
      }
      x += w;
    }
  }
  // the hotel: a podium along the avenue, a 44-storey slab on it
  const pod = building(-49.5, 0, 65, 62, 4, "concrete", { shop: true });
  building(-51, 0, 22, 56, 44, "office", { y0: pod.h });
  building(-110, -16, 40, 30, 16, "brick"); building(-110, 16, 40, 30, 12, "cream");
  // the base-station building across the avenue, and its neighbours
  building(39.5, -9.5, 45, 43, 21, "concrete", { shop: true });
  building(39.5, 22, 45, 18, 9, "brick", { shop: true });
  building(80, 0, 32, 62, 14, "cream");
  // the 1960s transmitter tower, a low pavilion in front of it
  building(58, -320, 56, 52, 62, "office");
  building(23, -320, 12, 50, 2, "concrete");
  // ---------- streets ----------
  const road = [], pave = [], marks = [];
  const plane = (x0, x1, z0, z1, y, tile = 6) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / tile, uv.getY(i) * (z1 - z0) / tile); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); return g; };
  const slab = (x0, x1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, 0.15, z1 - z0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 2.4, uv.getY(i) * (z1 - z0) / 2.4); return g.translate((x0 + x1) / 2, 0.075, (z0 + z1) / 2); };
  for (let n = NA[0]; n <= NA[1]; n++) {
    const xa = AV(n), za = n === -1 || n === 0 ? ST(-6) - 5.5 : Z0;
    road.push(plane(xa - rwA(n), xa + rwA(n), za, Z1, 0));
    pave.push(slab(xa - hwA(n), xa - rwA(n), za, Z1), slab(xa + rwA(n), xa + hwA(n), za, Z1));
  }
  for (let m = MS[0]; m <= MS[1]; m++) {
    const z = ST(m);
    if (z < PARK.z1) { road.push(plane(XL, PARK.x0, z - 5.5, z + 5.5, 0.005), plane(PARK.x1, XR, z - 5.5, z + 5.5, 0.005)); }
    else road.push(plane(XL, XR, z - 5.5, z + 5.5, 0.005));
    for (let n = NA[0]; n < NA[1]; n++) {
      const xa = AV(n) + hwA(n), xb = AV(n + 1) - hwA(n + 1);
      if (!inPark((xa + xb) / 2, z - 20)) pave.push(slab(xa, xb, z - 9, z - 5.5));
      if (!inPark((xa + xb) / 2, z + 20)) pave.push(slab(xa, xb, z + 5.5, z + 9));
    }
  }
  // Sixth Avenue's lane lines (dashed) and the crosswalks near the hotel
  for (let l = -2; l <= 2; l++) for (let z = ST(-6) + 8; z < 640; z += 12) { if (Math.abs((((z - 40) % 80) + 80) % 80 - 40) > 32) continue; marks.push(new THREE.PlaneGeometry(0.15, 3).rotateX(-Math.PI / 2).translate(l * 3.67, 0.012, z)); }
  for (const zc of [ST(-1), ST(0), ST(-2), ST(1)]) for (const s of [-1, 1]) for (let x = -10.5; x < 11; x += 1.2) marks.push(new THREE.PlaneGeometry(0.6, 3).rotateX(-Math.PI / 2).translate(x, 0.012, zc + s * 7.2));
  // street lamps (a pole with an arm over the road)
  const poles = [], heads = [], lampAt = [];
  const lamp = (x, z, ax, az) => {
    poles.push(new THREE.CylinderGeometry(0.09, 0.13, 8.5, 8).translate(x, 4.25, z));
    const arm = new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6).rotateZ(Math.PI / 2); arm.rotateY(-Math.atan2(az, ax)); arm.translate(x + ax * 1.3, 8.6, z + az * 1.3); poles.push(arm);
    heads.push(new THREE.BoxGeometry(0.75, 0.16, 0.34).rotateY(-Math.atan2(az, ax)).translate(x + ax * 2.55, 8.75, z + az * 2.55));
    lampAt.push([x + ax * 2.55, 8.6, z + az * 2.55]);
  };
  for (let z = -440; z <= 600; z += 32) { if (Math.abs((((z - 40) % 80) + 80) % 80 - 40) > 30) continue; lamp(-11.6, z, 1, 0); lamp(11.6, z + 16, -1, 0); }
  for (let n = -2; n <= 2; n++) for (let m = -6; m <= 7; m++) lamp(AV(n) + hwA(n) + 9, ST(m) - 5.9, 0, 1);
  // traffic signals at the hero intersections
  const sig = [], sigBox = [];
  for (const zc of [ST(-1), ST(0), ST(-2), ST(1)]) for (const [x, s] of [[-11.8, 1], [11.8, -1]]) {
    sig.push(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6).translate(x, 2.1, zc + s * 8.5));
    sigBox.push(new THREE.BoxGeometry(0.35, 1.0, 0.3).translate(x, 3.9, zc + s * 8.5));
  }
  for (const [k, list] of Object.entries(T)) T[k] = mergeGeometries(list);
  GEO = { tiles: T, foot, road, pave, marks, poles, heads, lampAt, sig, sigBox, merged: {} };
  return GEO;
}
const merged = (key) => (GEO.merged[key] ||= mergeGeometries(GEO[key]));

/** Lit windows at night: a canvas of 8 bays x 8 floors in the window layout of a kit facade style. */
function litTex(style, seed) {
  const R = mulberry32(seed);
  const bw = 64, fh = 68, c = document.createElement("canvas"); c.width = bw * 8; c.height = fh * 8;
  const x = c.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    if (R() > (style === "office" ? 0.5 : 0.42)) continue;
    const warm = style === "office" ? R() < 0.3 : R() < 0.8;
    const v = 0.35 + 0.65 * R() * R();
    x.fillStyle = warm ? `rgb(${Math.round(255 * v)},${Math.round(200 * v)},${Math.round(125 * v)})` : `rgb(${Math.round(205 * v)},${Math.round(225 * v)},${Math.round(255 * v)})`;
    if (style === "office") { x.fillRect(i * bw + 2, j * fh + 0.06 * fh, bw / 2 - 4, 0.78 * fh); if (R() < 0.7) x.fillRect(i * bw + bw / 2 + 2, j * fh + 0.06 * fh, bw / 2 - 4, 0.78 * fh); }
    else x.fillRect(i * bw + 0.266 * bw, j * fh + 0.235 * fh, 0.468 * bw, 0.53 * fh);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 8, 1 / 8);
  return t;
}

/** A soft round pool of lamp light lying on the road (night). */
function poolTex() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,190,110,0.9)"); g.addColorStop(0.5, "rgba(255,170,90,0.35)"); g.addColorStop(1, "rgba(255,160,80,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- people ----------
const SUITS = [0x2f3540, 0x4a4540, 0x3b3a36, 0x5a5046, 0x283240, 0x6a6052];
function passerBy(i) {
  const k = i % 5, s = 900 + i * 13;
  if (k === 1) return dressed({ seed: s, longCoat: [0x7a6a50, 0x3a4a5a, 0x6a3a3a, 0xa08a60][i % 4], skirt: 0x3a3a3a, legs: 0xd2b090, longHair: true, top: 0xc8b8a0, tie: 0 });
  if (k === 3) return dressed({ seed: s, skirt: [0x5a3a4a, 0x2f4a5a, 0x7a5a3a][i % 3], top: [0xd8c0a0, 0x9a6a5a, 0xa8b8c8][i % 3], legs: 0xd2b090, longHair: true, sleeves: true });
  if (k === 4) return dressed({ seed: s, longCoat: [0x8a7a5a, 0x4a4a4e][i % 2], legs: SUITS[i % 6], tie: 0x6e2230 });
  return dressed({ seed: s, suit: SUITS[i % 6], tie: [0x6e2230, 0x2b3a5a, 0x5a4a20, 0x3a5a3a][i % 4], hat: i % 7 === 0 ? 0x3a3530 : undefined });
}

/**
 * Daytime shopfronts: four 6 m bays side by side (a sign band, a lit interior with shelves behind the glass, a door,
 * a bulkhead), so street level reads as busy shops rather than dark glass.
 */
export function shopDayMat() {
  const B = 384, H = 269, cv = document.createElement("canvas"), em = document.createElement("canvas"), rc = document.createElement("canvas");
  for (const c of [cv, em, rc]) { c.width = 4 * B; c.height = H; }
  const x = cv.getContext("2d"), e = em.getContext("2d"), r = rc.getContext("2d");
  const R = mulberry32(61);
  e.fillStyle = "#000"; e.fillRect(0, 0, 4 * B, H); r.fillStyle = "#e6e6e6"; r.fillRect(0, 0, 4 * B, H);
  const signs = ["#7a2a22", "#e4d8bc", "#2f5a40", "#24384f"], ink = ["#f1e6cc", "#3a2a1e", "#efe6cf", "#f0d890"];
  const walls = [["#f3e4c4", "#dcc6a0"], ["#eef0ea", "#cfd4cc"], ["#f5dcc0", "#e0b890"], ["#ece2d0", "#cdbfa6"]];
  const goods = ["#b8452e", "#e0b040", "#4a7a9a", "#6a8a4a", "#d8d0c0", "#8a4a6a", "#c07a3a"];
  for (let i = 0; i < 4; i++) {
    const o = i * B, wx0 = o + 18, wx1 = o + B - 18, wy0 = 64, wy1 = 236, door = i % 2 ? [o + 30, o + 98] : [o + B - 98, o + B - 30];
    // stone piers and the bulkhead
    x.fillStyle = "#b9b1a2"; x.fillRect(o, 0, B, H);
    x.fillStyle = "#5c4c3e"; x.fillRect(o + 14, wy1, B - 28, 26);
    x.fillStyle = "#8a8478"; x.fillRect(o, 262, B, 7);
    // the sign band with blocky lettering
    x.fillStyle = signs[i]; x.fillRect(o, 0, B, 52);
    x.fillStyle = "#4a463e"; x.fillRect(o, 52, B, 8);
    let lx = o + 40 + R() * 30; x.fillStyle = ink[i];
    while (lx < o + B - 70) { const lw = 10 + R() * 12; x.fillRect(lx, 17, lw, 18); lx += lw + (R() < 0.2 ? 16 : 5); }
    // the interior: back wall, shelves with goods, a floor; lit (emissive) as well
    for (const g of [x, e]) {
      const grd = g.createLinearGradient(0, wy0, 0, wy1); grd.addColorStop(0, walls[i][0]); grd.addColorStop(1, walls[i][1]);
      g.fillStyle = grd; g.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
      g.fillStyle = "#e8e2d4"; for (let lx2 = wx0 + 30; lx2 < wx1; lx2 += 90) g.fillRect(lx2, wy0, 40, 6); // ceiling lamps
    }
    const R2 = mulberry32(100 + i);
    for (const sy of [112, 152, 192]) {
      for (const g of [x, e]) { g.fillStyle = "#7a5a3e"; g.fillRect(wx0 + 8, sy, wx1 - wx0 - 16, 5); }
      let gx = wx0 + 12;
      while (gx < wx1 - 20) { const gw = 6 + R2() * 14, gh = 10 + R2() * 18, col = goods[Math.floor(R2() * goods.length)]; for (const g of [x, e]) { g.fillStyle = col; g.fillRect(gx, sy - gh, gw, gh); } gx += gw + 2 + R2() * 6; }
    }
    for (const g of [x, e]) { g.fillStyle = "#9a8a74"; g.fillRect(wx0, wy1 - 14, wx1 - wx0, 14); }
    // glass: a faint sky reflection and a diagonal glint (not lit)
    const gl = x.createLinearGradient(0, wy0, 0, wy1); gl.addColorStop(0, "rgba(160,182,205,0.42)"); gl.addColorStop(1, "rgba(120,140,160,0.12)");
    x.fillStyle = gl; x.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    x.fillStyle = "rgba(255,255,255,0.10)"; x.beginPath(); x.moveTo(wx0 + 60, wy0); x.lineTo(wx0 + 130, wy0); x.lineTo(wx0 + 40, wy1); x.lineTo(wx0, wy1); x.closePath(); x.fill();
    r.fillStyle = "#3a3a3a"; r.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    // frames, the door (to the ground) and its glass
    x.fillStyle = "#38332e";
    x.fillRect(wx0 - 4, wy0 - 4, wx1 - wx0 + 8, 6); x.fillRect(wx0 - 4, wy1 - 2, wx1 - wx0 + 8, 6); x.fillRect(wx0 - 4, wy0, 6, wy1 - wy0); x.fillRect(wx1 - 2, wy0, 6, wy1 - wy0);
    x.fillRect(door[0] - 6, wy0, 6, 262 - wy0); x.fillRect(door[1], wy0, 6, 262 - wy0);
    x.fillStyle = "#4a3a2c"; x.fillRect(door[0], wy0, door[1] - door[0], 262 - wy0);
    x.fillStyle = "#c8b896"; x.fillRect(door[0] + 8, wy0 + 10, door[1] - door[0] - 16, 120);
    e.fillStyle = "#000"; e.fillRect(door[0] - 6, wy0, door[1] - door[0] + 12, 262 - wy0);
    e.fillStyle = "#a89878"; e.fillRect(door[0] + 8, wy0 + 10, door[1] - door[0] - 16, 120);
    x.fillStyle = "#c9a640"; x.fillRect(i % 2 ? door[1] - 16 : door[0] + 8, wy0 + 150, 8, 4); // the handle
  }
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  return new THREE.MeshStandardMaterial({ map: tex(cv, true), emissive: 0xffffff, emissiveMap: tex(em, true), emissiveIntensity: 0.32, roughnessMap: tex(rc, false), roughness: 1 });
}

// ---------- holding things to the ear or in the hand ----------
const _n = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const _r = new THREE.Vector3(), _f = new THREE.Vector3();
/** Frame of a figure in world space: right, forward, neck point. */
function figFrame(fig) {
  fig.updateMatrixWorld(true);
  fig.getWorldQuaternion(_q);
  _r.set(-1, 0, 0).applyQuaternion(_q); _f.set(0, 0, 1).applyQuaternion(_q);
  fig.head.getWorldPosition(_n);
}
/** Orient obj (its parent at identity, or the parent's frame = world) with y along yAx and z toward zAx. */
function setAxes(obj, yAx, zAx, at, local) {
  _y.copy(yAx).normalize(); _z.copy(zAx).addScaledVector(_y, -zAx.dot(_y)).normalize(); _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z); obj.quaternion.setFromRotationMatrix(_m);
  obj.position.copy(at).sub(_w.set(...local).applyQuaternion(obj.quaternion));
  obj.updateMatrixWorld(true);
}
/**
 * Put a phone or handset at the figure's ear (side 1 right, -1 left): the point `ear` (in the object's frame) on the
 * ear, its face (+z) against the cheek, its length tilted from the ear down toward the mouth by `tilt` radians.
 */
export function toEar(fig, obj, ear, tilt = 0.55, side = 1) {
  figFrame(fig);
  const s = fig.root.scale.x;
  const at = _n.clone().addScaledVector(UP, 0.125 * s).addScaledVector(_r, 0.107 * s * side);
  const yAx = UP.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(_f, -Math.sin(tilt));
  setAxes(obj, yAx, _r.clone().multiplyScalar(-side), at, ear);
}
/**
 * A seated driver with a car-phone handset in his left hand (the side the camera sees), the right hand on the wheel:
 * at his ear (live), or held low in front of him while he looks at it (no channel free). The car's group must be
 * at identity.
 */
function driverPhone(drv, hs, C, live) {
  poseDriver(drv, false);
  if (!live) drv.head.rotation.x = 0.12;
  C.group.updateMatrixWorld(true);
  if (live) toEar(drv, hs, [0, 0.095, 0.045], 0.6, -1);
  else { // no channel free: held up in front of his face, staring at it (above the wheel, against the windscreen)
    figFrame(drv); const s = drv.root.scale.x;
    const at = _n.clone().addScaledVector(UP, 0.05 * s).addScaledVector(_f, 0.3 * s).addScaledVector(_r, -0.1 * s);
    const eye = _n.clone().addScaledVector(UP, 0.13 * s);
    setAxes(hs, _f.clone().multiplyScalar(0.5).add(UP), eye.sub(at), at, [0, 0, 0]);
  }
  holdBack(drv, drv.armL, hs, 0, 0.03, -1, 0.25);
}
/** The figure's hand round the back of a phone or handset (palm on its -z side at local height y). */
export function holdBack(fig, arm, obj, y, back, side = 1, out = 0.6) {
  figFrame(fig);
  const grip = obj.localToWorld(new THREE.Vector3(0, y, -back));
  const palm = new THREE.Vector3(0, 0, 1).applyQuaternion(obj.getWorldQuaternion(new THREE.Quaternion()));
  const pole = _r.clone().multiplyScalar(out * side).addScaledVector(UP, -0.8).addScaledVector(_f, -0.1);
  grab(fig, arm, grip, pole, palm);
  arm.hand.grip(0.85, 0.7);
}
/** Put a phone in the figure's right hand: grip point in the palm, upright (leaning back by `back`), face toward "eyes", "fwd" or a direction. */
export function toHand(fig, obj, face = "eyes", back = 0.0, grip = [0, 0.05, 0]) {
  figFrame(fig);
  const hand = fig.armR.hand; hand.getWorldPosition(_w);
  const palm = _w.clone();
  const dn = new THREE.Vector3(0, -1, 0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
  palm.addScaledVector(dn, 0.045 * fig.root.scale.x);
  const yAx = UP.clone().addScaledVector(_f, -back).normalize();
  let zAx;
  if (face === "eyes") { const eye = _n.clone().addScaledVector(UP, 0.13); zAx = eye.sub(palm).normalize(); }
  else if (face === "fwd") zAx = _f.clone();
  else zAx = new THREE.Vector3(...face).normalize();
  setAxes(obj, yAx, zAx, palm, grip);
}

// ---------- the world ----------
/** Midtown. night: the late-1960s night world; else the 1973 day world. */
export function buildMidtown(renderer, night = false) {
  const G = cityGeometry();
  const scene = new THREE.Scene();
  const W = { scene, near: 0.05, far: 9000, night };
  if (night) {
    const s = nightSky(scene, renderer, { moonDir: [-0.35, 0.75, 0.55], moon: 0.5, env: 0.32, fogNear: 300, fogFar: 3200 });
    W.sun = s.sun; W.hemi = s.hemi; s.hemi.intensity = 0.55;
  } else {
    const s = daySky(scene, renderer, { sunAz: 160, sunEl: 48, sun: 2.5, hemi: 0.4, fogColor: 0xc9d3dc, fogNear: 700, fogFar: 5200, env: 0.85 });
    W.sun = s.sun; W.hemi = s.hemi;
  }
  W.sunDir0 = W.sun.dir.clone(); W.sunCol0 = W.sun.color.getHex(); W.sunI0 = W.sun.intensity;
  const world = new THREE.Group(); scene.add(world); W.world = world;
  // materials
  const mats = {};
  for (const st of STYLES) {
    if (night) {
      const { map, rough } = facadeTex(st);
      mats[st] = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, color: 0x8a8c90, emissive: 0xffffff, emissiveMap: litTex(st, st.length * 31 + 7), emissiveIntensity: 0.95 });
    } else mats[st] = facadeMat(st);
  }
  let shopM;
  if (night) {
    const { map } = facadeTex("shop", { sign: "#2e3a46" });
    const em = document.createElement("canvas"); em.width = 205; em.height = 269; const x = em.getContext("2d");
    x.fillStyle = "#000"; x.fillRect(0, 0, 205, 269); x.fillStyle = "#ffcf8a"; x.fillRect(14, 78, 177, 177); x.fillStyle = "#9fb8d8"; x.fillRect(10, 10, 185, 42);
    const t = new THREE.CanvasTexture(em); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 1); t.repeat.set(4, 1); // shop UVs run a quarter per bay (four shopfronts in the day texture)
    shopM = new THREE.MeshStandardMaterial({ map, color: 0x8a8c90, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.8 });
  } else shopM = shopDayMat();
  const roofM = surf("gravel_concrete", 4, { color: night ? 0x5a5a60 : 0xa8a6a0 }), parM = flat(night ? 0x55555a : 0x9a968e, 0.85);
  const add = (key, mat, cast = true) => { const m = new THREE.Mesh(merged(key), mat); m.castShadow = cast; m.receiveShadow = true; world.add(m); return m; };
  const layerMat = { shop: shopM, roof: roofM, par: parM, clutter: flat(0x9a9c9e, 0.6, 0.3), tanks: flat(night ? 0x4a3e32 : 0x7a6450, 0.85), tankLegs: flat(0x4a4a4c, 0.6, 0.5) };
  for (const st of STYLES) layerMat["fac." + st] = mats[st];
  for (const [key, geo] of Object.entries(G.tiles)) { const m = new THREE.Mesh(geo, layerMat[key.split("|")[0]]); m.castShadow = true; m.receiveShadow = true; world.add(m); }
  add("road", surf("asphalt_02", 6, { color: night ? 0x6a6a6e : 0x8a8a8a }), false);
  add("pave", surf("concrete_pavement", 2.4, { color: night ? 0x9a9690 : 0xcfcac0 }), false);
  add("marks", flat(0xe8e4d8, 0.7), false);
  add("poles", flat(0x4d5250, 0.5, 0.5)); add("sig", flat(0x3d4240, 0.5, 0.5)); add("sigBox", flat(0xc8a020, 0.5, 0.2));
  add("heads", night ? new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xffb060, emissiveIntensity: 2.2 }) : flat(0xb8bcc0, 0.4, 0.5), false);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), flat(night ? 0x24252a : 0x77756f, 0.95)); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; world.add(ground);
  W.foot = G.foot;
  // the rivers either side and the low shores beyond them
  {
    const wm = flat(night ? 0x0d141c : 0x5d7480, 0.18, 0.2);
    for (const [a, b] of [[-5200, XL], [XR, 5200]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 9000), wm); w.rotation.x = -Math.PI / 2; w.position.set((a + b) / 2, -0.03, -1500); world.add(w); }
    const R = mulberry32(11), bx = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const shore = new THREE.InstancedMesh(bx, new THREE.MeshStandardMaterial({ color: night ? 0x3a3a44 : 0xa49e94, roughness: 0.9, emissive: night ? 0xffc890 : 0, emissiveIntensity: night ? 0.06 : 0 }), 1400);
    const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
    for (let i = 0; i < 1400; i++) {
      const side = i % 2 ? 1 : -1, x = side > 0 ? XR + 700 + R() * 1800 : XL - 1300 - R() * 1800, z = -4500 + R() * 6500;
      S.set(20 + R() * 40, 5 + R() * (side > 0 ? 25 : 12), 20 + R() * 40); P.set(x, 0, z); X.compose(P, Q, S); shore.setMatrixAt(i, X);
    }
    shore.receiveShadow = true; world.add(shore);
  }
  // Central Park: grass, the Pond, the Lake, the Reservoir, a low stone wall, trees
  {
    const pk = new THREE.Group(); world.add(pk);
    const len = PARK.z1 - Z0;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(PARK.x1 - PARK.x0, len), flat(night ? 0x1c261b : 0x5d7a45, 0.95)); grass.rotation.x = -Math.PI / 2; grass.position.set((PARK.x0 + PARK.x1) / 2, 0.02, PARK.z1 - len / 2); grass.receiveShadow = true; pk.add(grass);
    const waters = [[180, -530, 70, 40], [-180, -1500, 160, 70], [-110, -2250, 270, 210]];
    const wm = flat(night ? 0x141c28 : 0x5f7a8a, 0.15, 0.2);
    for (const [x, z, a, b] of waters) { const l = new THREE.Mesh(new THREE.CircleGeometry(1, 40), wm); l.rotation.x = -Math.PI / 2; l.scale.set(a, b, 1); l.position.set(x, 0.05, z); pk.add(l); }
    pk.add(new THREE.Mesh(new THREE.BoxGeometry(PARK.x1 - PARK.x0, 1.0, 0.6).translate((PARK.x0 + PARK.x1) / 2, 0.5, PARK.z1 - 0.5), flat(0x8a8274, 0.8)));
    const tg = new THREE.IcosahedronGeometry(1, 1), R = mulberry32(59);
    const trees = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: night ? 0x1b2619 : 0x3f5f2e, roughness: 0.9, flatShading: true }), 1600);
    const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < 6000 && k < 1600; i++) {
      const x = PARK.x0 + 6 + R() * (PARK.x1 - PARK.x0 - 12), z = PARK.z1 - 6 - R() * (len - 12);
      if (waters.some(([wx, wz, a, b]) => ((x - wx) / (a + 8)) ** 2 + ((z - wz) / (b + 8)) ** 2 < 1)) continue;
      const s = 4 + R() * 4; S.set(s, s * 0.85, s); P.set(x, s * 1.1, z); X.compose(P, Q, S); trees.setMatrixAt(k++, X);
    }
    trees.count = k; trees.castShadow = true; trees.receiveShadow = true; pk.add(trees);
  }
  // ---------- the 1960s transmitter's mast (on the tall tower) ----------
  const txTop = 62 * FLOOR, tx = 58, tz = -320;
  {
    const mg = [];
    const M2 = (a, b, r) => { const m = rod(a, b, r, null, 6); m.updateMatrix(); mg.push(m.geometry.clone().applyMatrix4(m.matrix)); };
    M2([tx, txTop, tz], [tx, txTop + 32, tz], 0.35);
    for (let i = 0; i < 6; i++) { const y = txTop + 10 + i * 3.6; M2([tx - 2.2, y, tz], [tx + 2.2, y, tz], 0.08); M2([tx, y, tz - 2.2], [tx, y, tz + 2.2], 0.08); }
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) M2([tx + dx, txTop, tz + dz], [tx, txTop + 14, tz], 0.06);
    world.add(shadows(new THREE.Mesh(mergeGeometries(mg), flat(night ? 0x9a9a9c : 0xb0b2b4, 0.5, 0.6))));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: night ? 3 : 0.4 }));
    beacon.position.set(tx, txTop + 32.4, tz); world.add(beacon);
  }
  W.TX_TOP = [tx, txTop + 28, tz];
  // ---------- the 1973 base station on the rooftop across the avenue ----------
  {
    const bs = new THREE.Group(); world.add(bs);
    const galv = flat(0x9a9c9e, 0.4, 0.7);
    bs.add(cyl(0.07, 0.08, 4.4, galv, 10, BS_ANT[0], ROOF_BS + 2.2, BS_ANT[2]));
    bs.add(cyl(0.035, 0.05, 2.0, flat(0xeeeee8, 0.5), 10, BS_ANT[0], ROOF_BS + 5.4, BS_ANT[2]));
    for (const [dx, dz] of [[1.3, -1.1], [1.3, 1.1], [1.6, 0]]) bs.add(rod([BS_ANT[0], ROOF_BS + 3.0, BS_ANT[2]], [BS_ANT[0] + dx, ROOF_BS + 0.05, BS_ANT[2] + dz], 0.014, flat(0x777777, 0.5, 0.6)));
    const bx = new THREE.Group();
    bx.add(box(0.8, 1.7, 1.4, flat(0xb8bab2, 0.5, 0.3), 0, 0.85, 0), box(0.82, 0.06, 1.42, flat(0x8a8c86, 0.5, 0.3), 0, 1.72, 0));
    for (let i = 0; i < 6; i++) bx.add(box(0.05, 0.9, 0.012, flat(0x8a8c86), -0.42, 0.9, -0.5 + i * 0.2));
    bx.position.set(BS_ANT[0] + 3.4, ROOF_BS, BS_ANT[2] + 1.6); bs.add(bx);
    bs.add(rod([BS_ANT[0] + 3.0, ROOF_BS + 0.12, BS_ANT[2] + 1.6], [BS_ANT[0] + 0.1, ROOF_BS + 0.12, BS_ANT[2] + 0.05], 0.035, flat(0x2a2a2a, 0.6)));
    bs.add(box(2.6, 2.8, 2.4, flat(0x9a968e, 0.8), 30, ROOF_BS + 1.4, -20)); // stair hut
    shadows(bs);
    W.bsBox = bx;
  }
  // ---------- traffic on Sixth Avenue (northbound), on the cross streets, people ----------
  W.traffic = [];
  const tCols = [0x2a3a5a, 0x8a2a24, 0xd2c8a8, 0x3a4a3a, 0x5a4a3a, 0x9a9a92, 0x1d1d1f, 0x6a3a2a];
  for (let li = 0; li < 4; li++) for (let k = 0; k < 8; k++) {
    const i = li * 8 + k, taxi = (i * 7) % 5 < 3;
    const v = kitCar(taxi ? 0xf0bd2a : tCols[i % 8], taxi ? "taxi" : "1970s");
    v.lane = LANES[li]; v.speed = LANE_V[li]; v.z0 = -500 + k * 125 + li * 41 + (k % 2) * 17;
    if (night) v.lights.emissiveIntensity = 2.5;
    world.add(v); W.traffic.push(v);
  }
  W.cross = [];
  for (let i = 0; i < 6; i++) { const v = kitCar(i % 2 ? 0xf0bd2a : tCols[i], i % 2 ? "taxi" : "1970s"); v.zs = [ST(-1), ST(0), ST(-2), ST(1), ST(-3), ST(2)][i] + (i % 2 ? 2.6 : -2.6); v.dir = i % 2 ? 1 : -1; v.x0 = -300 + i * 110; if (night) v.lights.emissiveIntensity = 2.5; world.add(v); W.cross.push(v); }
  W.people = [];
  const EAST = [13.4, 14.0, 14.6, 15.2, 15.8, 16.4], WEST = [15.3, 15.9, 16.5];
  let pi = 0;
  for (const [side, lanes] of [[1, EAST], [-1, WEST]]) lanes.forEach((lx, li) => {
    for (let k = 0; k < 4; k++) {
      const p = passerBy(pi++);
      p.lane = side * lx; p.speed = (1.22 + (li % 3) * 0.08) * (li % 2 ? 1 : -1); p.z0 = -120 + k * 60 + li * 13 + (side > 0 ? 0 : 29);
      world.add(p); W.people.push(p);
    }
  });
  // ---------- the honeycomb over the city (S156): on the ground, drawn over the city like a map ----------
  const size = 260;
  const hc = honeycomb(size, 9, 11); hc.position.set(-90, 1.2, -170);
  hc.traverse((o) => { if (o.material) o.material.depthTest = false; });
  world.add(hc); W.hc = hc; W.hcSize = size;
  W.sites = cellSites(hc, size);
  const roofAt = (x, z) => { let h = 0; for (const f of G.foot) if (Math.abs(x - f.x) < f.w / 2 && Math.abs(z - f.z) < f.d / 2) h = Math.max(h, f.h); return h; };
  {
    const smg = [], mk = [];
    for (const s of W.sites) {
      const x = s.x + hc.position.x, z = s.z + hc.position.z, y = roofAt(x, z);
      s.world = [x, y, z];
      mk.push(new THREE.CircleGeometry(14, 18).rotateX(-Math.PI / 2).translate(s.x, 0.2, s.z));
      if (x < XL || x > XR) continue; // no masts in the rivers
      smg.push(new THREE.CylinderGeometry(0.5, 0.7, 14, 8).translate(x, y + 7, z));
      for (const c of s.cells) { const a = Math.atan2(c.x - s.x, c.z - s.z); smg.push(new THREE.BoxGeometry(1.4, 4.4, 0.7).rotateY(a).translate(x + 1.3 * Math.sin(a), y + 11.5, z + 1.3 * Math.cos(a))); }
    }
    W.siteMasts = new THREE.Mesh(mergeGeometries(smg), flat(0xc8ccd0, 0.45, 0.4)); W.siteMasts.castShadow = true; world.add(W.siteMasts);
    // a small white dot on the map where three hexagons meet (where each mast stands)
    W.siteMarks = new THREE.Mesh(mergeGeometries(mk), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false }));
    W.siteMarks.renderOrder = 9; hc.add(W.siteMarks);
  }
  // ---------- night: lamp light on the streets, and the line of waiting car-phone cars ----------
  if (night) {
    const pm = new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, toneMapped: false });
    const pg = [];
    for (const [x, , z] of G.lampAt) pg.push(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(x, 0.2, z));
    const pools = new THREE.Mesh(mergeGeometries(pg), pm); pools.renderOrder = 3; world.add(pools);
    for (const z of [-30, -52, -74]) { const l = new THREE.PointLight(0xffb870, 80, 30, 1.6); l.position.set(10.5, 7.5, z); scene.add(l); }
    W.parked = [];
    const cols = [0x2a3440, 0x5a2a28, 0x3a4a3a, 0xc8c0a8, 0x22262a, 0x4a3a5a, 0x6a5a40];
    for (let i = 0; i < 7; i++) {
      const drv = dressed({ seed: 300 + i * 11, suit: SUITS[(i + 2) % 6], tie: [0x6e2230, 0x2b3a5a, 0x5a4a20][i % 3], hat: i % 3 === 1 ? 0x3a3530 : undefined });
      const C = periodCar(cols[i], "1960s", { driver: drv, whip: true, glass: 0.12 });
      const hs = handset(0x1b1b1b); C.group.add(hs);
      driverPhone(drv, hs, C, false); // all waiting for a free channel
      drv.head.rotation.y = [0.1, -0.15, 0.05, -0.1, 0.15, -0.05, 0][i]; drv.head.rotation.x += [0, 0.1, 0.05, 0.12, 0, 0.08, 0.04][i];
      const cd = cord(0x1b1b1b, 60, 0.005); C.group.add(cd);
      cd.set(hs.end.getWorldPosition(new THREE.Vector3()).toArray(), [C.dash[0] - 0.05, C.dash[1] - 0.12, C.dash[2] - 0.25], 0.2, 12);
      C.group.position.set(9.3, 0, -84 + i * 6.6); C.group.rotation.y = Math.PI / 2;
      world.add(C.group); W.parked.push(C);
    }
  }
  // ---------- day: Cooper, the reporters, watchers, the car with a car phone, the taxi ----------
  if (!night) heroDay(W, world, scene);
  W.links = [link(TEAL), link(TEAL), link(TEAL), link(ORANGE)]; W.links.forEach((l) => scene.add(l));
  // at night the three channels are drawn over the towers (radio goes through walls): from down in the avenue the
  // links would otherwise be hidden behind the buildings for most of their length
  if (night) for (const l of W.links.slice(0, 3)) l.material.depthTest = false;
  W.reset = (t) => resetMidtown(W, t);
  /** Hide traffic (and walkers) within r metres of (x, z). */
  W.clear = (x, z, r, peopleToo = false) => {
    for (const v of W.traffic) if (Math.hypot(v.position.x - x, v.position.z - z) < r) v.visible = false;
    if (peopleToo) for (const p of W.people) if (Math.hypot(p.position.x - x, p.position.z - z) < r) p.visible = false;
  };
  /** Hide walkers farther than r metres from point p (and traffic farther than rt, 3r by default): they would be specks. */
  W.cull = (p, r = 80, rt = 3 * r) => {
    for (const q of W.people) if (q.visible && Math.hypot(q.position.x - p[0], q.position.z - p[2]) > r) q.visible = false;
    for (const v of [...W.traffic, ...W.cross]) if (v.visible && Math.hypot(v.position.x - p[0], v.position.z - p[2]) > rt) v.visible = false;
  };
  /** z of traffic car v at time t. */
  W.trafficZ = (v, t) => { const z = v.z0 - v.speed * t; return ((z + 500) % 1000 + 1000) % 1000 - 500; };
  return W;
}

function heroDay(W, world, scene) {
  // Martin Cooper: dark suit, tie; the brick phone (no logo)
  const coop = dressed({ seed: 4, suit: 0x34373d, tie: 0x7a2a2a, hair: 0x2a1e16, skin: 0xd6a27c, h: 1.8 });
  world.add(coop); W.cooper = coop;
  const brick = brickPhone(); scene.add(brick); W.brick = brick;
  // the radio reporter: a tape recorder on a shoulder strap, a microphone
  const rep = dressed({ seed: 77, suit: 0x7a6448, tie: 0x2b3a5a, hair: 0x4a3420, skin: 0xe0b08c });
  const bag = new THREE.Group(); bag.add(box(0.09, 0.2, 0.3, M(0x5a4632, 0.7), 0, 0, 0), box(0.095, 0.03, 0.12, M(0xb8bab8, 0.3, 0.8), 0, 0.09, 0.05));
  bag.position.set(0.25, -0.05, 0.02); rep.root.add(bag);
  const strap = box(0.035, 0.62, 0.01, M(0x3a2a1a, 0.8), 0.035, 0.29, 0.118); strap.rotation.z = 0.52; rep.root.children[0].add(strap);
  shadows(bag);
  world.add(rep); W.reporter = rep;
  const mic = new THREE.Group();
  mic.add(cyl(0.016, 0.012, 0.17, M(0x2a2a2a, 0.4, 0.5), 10, 0, -0.085, 0), new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), M(0x3a3a3a, 0.9)));
  shadows(mic); scene.add(mic); W.mic = mic;
  // two more reporters for later in the day: a notebook, a camera
  const rep2 = dressed({ seed: 91, longCoat: 0x8a7458, skirt: 0x4a3a30, legs: 0xd2b090, longHair: true, hair: 0x6a4a2a, tie: 0 });
  rep2.armL.wrist.add(box(0.1, 0.14, 0.012, M(0xf2efe4, 0.8), 0, -0.1, 0.03));
  const rep3 = dressed({ seed: 93, suit: 0x4a4e44, tie: 0x5a4a20, hair: 0x1a1612 });
  const cam = new THREE.Group(); cam.add(box(0.14, 0.09, 0.08, M(0x1a1a1a, 0.5, 0.3)));
  const lens = cyl(0.03, 0.03, 0.07, M(0x222222, 0.4, 0.4), 12, 0, 0, 0.06); lens.rotation.x = Math.PI / 2; cam.add(lens);
  cam.position.set(0, 0.12, 0.15); rep3.head.add(cam);
  world.add(rep2, rep3); W.reporters = [rep, rep2, rep3];
  // two people stopping to watch
  W.watchers = [dressed({ seed: 120, suit: 0x5a5046, tie: 0x3a5a3a, hat: 0x3a3530 }), dressed({ seed: 121, longCoat: 0x6a3a3a, skirt: 0x2a2a2a, legs: 0xd2b090, longHair: true, tie: 0 })];
  W.watchers.forEach((w) => world.add(w));
  // the car with a car phone (S150): a 1970s sedan, the driver on the phone, a whip antenna on the trunk
  const drv = dressed({ seed: 333, suit: 0x3a3f46, tie: 0x6e2230, hair: 0x5a4a3a });
  const cp = periodCar(0x2e4a3e, "1970s", { driver: drv, whip: true, glass: 0.1, interior: 0x3a2a22, seat: 0x5a4030 });
  const hs = handset(0x2a2a2a); cp.group.add(hs);
  driverPhone(drv, hs, cp, true);
  const cd = cord(0x2a2a2a, 60, 0.005); cp.group.add(cd);
  cd.set(hs.end.getWorldPosition(new THREE.Vector3()).toArray(), [cp.dash[0] - 0.05, cp.dash[1] - 0.12, cp.dash[2] - 0.25], 0.2, 12);
  world.add(cp.group); W.carPhone = cp;
  // the taxi (S155)
  const taxiDrv = dressed({ seed: 444, shirtTie: true, tie: 0, shirt: 0x8a9aa8, hair: 0x1a1612 });
  const tx = periodCar(0xf0bd2a, "taxi", { driver: taxiDrv, glass: 0.14 });
  poseDriver(taxiDrv, false);
  world.add(tx.group); W.taxi = tx;
  W.hero = { reset: (t) => resetHero(W, t) };
}

/**
 * Cooper's pose. o.body: stand | walk | talk (the free arm gestures); o.phone: show (held up, face outward) | look
 * (held up to his eyes, dialling with the left hand) | ear; o.ph: walk/talk phase; o.dial: time for the key presses;
 * o.grin 0..1: chin up, a small turn (the faceless figure's grin); o.lean: leaning back (the near miss).
 */
export function cooperPose(W, o = {}) {
  const c = W.cooper, body = o.body ?? "stand", phone = o.phone ?? "show", ph = o.ph ?? 0;
  pose(c, body === "walk" ? "walk" : "stand", ph);
  const l = c.armL;
  c.armR.wrist.rotation.set(0, 0, 0); l.wrist.rotation.set(0, 0, 0);
  if (body === "talk") { l.sh.rotation.set(-0.45 - 0.18 * Math.sin(ph * 6.28), -0.15, -0.12 - 0.08 * Math.sin(ph * 3.1)); l.el.rotation.set(-0.95 - 0.25 * Math.sin(ph * 6.28 + 1), 0, 0); }
  if (phone === "look") c.head.rotation.x = 0.4;
  if (phone === "ear") c.head.rotation.z = 0.05;
  if (o.grin) { c.head.rotation.x = -0.2 * o.grin; c.head.rotation.y = 0.14 * o.grin; c.root.children[0].rotation.x = -0.05 * o.grin; }
  if (o.lean) { c.root.children[0].rotation.x = -0.16 * o.lean; l.sh.rotation.set(-0.9 * o.lean, 0, -0.35 * o.lean); l.el.rotation.set(-0.8 * o.lean, 0, 0); c.head.rotation.x = -0.1 * o.lean; }
  c.updateMatrixWorld(true);
  figFrame(c);
  const s = c.root.scale.x, B = W.brick;
  if (phone === "ear") toEar(c, B, [0, 0.2, 0.046], 0.5);
  else if (phone === "look") { // held in front of his chest, its face tipped up to his eyes
    const at = _n.clone().addScaledVector(UP, -0.3 * s).addScaledVector(_f, 0.3 * s).addScaledVector(_r, 0.05 * s);
    const eye = _n.clone().addScaledVector(UP, 0.13 * s);
    setAxes(B, UP.clone().addScaledVector(_f, -0.3), eye.sub(at), at, [0, 0, 0]);
  } else { // "show": raised in front of his right shoulder, its face outward
    const at = _n.clone().addScaledVector(UP, -0.13 * s).addScaledVector(_f, 0.3 * s).addScaledVector(_r, 0.19 * s);
    setAxes(B, UP.clone().addScaledVector(_f, -0.12), o.face ? new THREE.Vector3(...o.face) : _f.clone(), at, [0, 0, 0]);
  }
  holdBack(c, c.armR, B, 0.075, 0.057, 1, phone === "ear" ? 0.25 : 0.6); // at the ear the elbow hangs down, not out
  if (phone === "look") { // the left forefinger on the keys
    figFrame(c);
    const z = new THREE.Vector3(0, 0, 1).applyQuaternion(B.quaternion);
    const key = B.localToWorld(new THREE.Vector3(0, 0.1, 0.045 + 0.055 + 0.012 * Math.max(0, Math.sin((o.dial ?? 0) * 18))));
    grab(c, l, key, _r.clone().multiplyScalar(-0.6).addScaledVector(UP, -0.8), z.negate());
    l.hand.grip(0.45, 0.6);
  }
}

export function standFacing(fig, x, z, tx, tz, y = 0.15) { fig.position.set(x, y, z); fig.rotation.y = Math.atan2(tx - x, tz - z); }

function resetHero(W, t) {
  standFacing(W.cooper, COOPER[0], COOPER[2], COOPER[0] + 0.86, COOPER[2] + 0.5);
  cooperPose(W, { phone: "show" });
  const [rep, rep2, rep3] = W.reporters;
  standFacing(rep, -12.68, -0.1, COOPER[0], COOPER[2]); // in front of him, on his left: the phone (right hand) stays clear
  pose(rep, "stand"); rep.armR.sh.rotation.set(-1.05, 0.25, 0.12); rep.armR.el.rotation.set(-0.35, 0, 0); rep.armR.hand.grip(0.9, 0.7);
  rep.visible = true; rep2.visible = rep3.visible = false;
  standFacing(W.watchers[0], -14.5, -1.7, COOPER[0], COOPER[2]); pose(W.watchers[0], "stand");
  standFacing(W.watchers[1], -15.2, 1.5, COOPER[0], COOPER[2]); pose(W.watchers[1], "stand");
  W.watchers.forEach((w) => { w.visible = true; });
  placeMic(W);
  // the car with a car phone drives north in the east kerb lane; the taxi waits out of sight
  const cp = W.carPhone; const z = 120 - 9 * t; cp.group.position.set(9.0, 0, ((z + 300) % 600 + 600) % 600 - 300); cp.group.rotation.y = Math.PI / 2; cp.roll(9 * t); cp.group.visible = true;
  const tx = W.taxi; tx.group.position.set(-9.0, 0, 400); tx.group.rotation.y = Math.PI / 2; tx.pitch(0); tx.group.visible = false;
  W.sun.dir.copy(W.sunDir0); W.sun.color.setHex(W.sunCol0); W.sun.intensity = W.sunI0;
}

/** The reporter's microphone: in his right hand, held about 20 cm from Cooper's mouth and pointing at it. */
export function placeMic(W, rep = W.reporter) {
  const c = W.cooper;
  rep.updateMatrixWorld(true); c.updateMatrixWorld(true);
  const mouth = c.head.localToWorld(new THREE.Vector3(0, 0.07, 0.09));
  const sh = rep.armR.sh.getWorldPosition(new THREE.Vector3());
  const toRep = sh.clone().sub(mouth).setY(0).normalize();
  const head = mouth.clone().addScaledVector(toRep, 0.2).add(new THREE.Vector3(0, -0.06, 0));
  const dir = mouth.clone().sub(head).normalize();
  figFrame(rep);
  let want = head.clone().addScaledVector(dir, -0.13);
  const far = 0.52 * rep.root.scale.x; // out of comfortable reach: hold it out toward him instead
  if (want.distanceTo(sh) > far) want = sh.clone().add(want.sub(sh).setLength(far));
  const palm = grab(rep, rep.armR, want, _r.clone().multiplyScalar(0.7).addScaledVector(UP, -0.7), _r.clone().negate());
  rep.armR.hand.grip(0.9, 0.7);
  const d2 = mouth.clone().sub(palm).normalize();
  W.mic.position.copy(palm).addScaledVector(d2, 0.13);
  W.mic.quaternion.setFromUnitVectors(UP, d2);
  W.mic.visible = rep.visible;
}

function resetMidtown(W, t) {
  for (const v of W.traffic) { v.position.set(v.lane, 0, W.trafficZ(v, t)); v.rotation.y = Math.PI / 2; v.visible = true; }
  for (const v of W.cross) { let x = v.x0 + v.dir * 10 * t; x = ((x + 600) % 1200 + 1200) % 1200 - 600; v.position.set(x, 0, v.zs); v.rotation.y = v.dir > 0 ? 0 : Math.PI; v.visible = true; }
  for (const p of W.people) {
    let z = p.z0 - p.speed * t; z = ((z + 120) % 240 + 240) % 240 - 120;
    p.position.set(p.lane, 0.15, z); p.rotation.y = p.speed > 0 ? Math.PI : 0;
    pose(p, "walk", Math.abs(p.speed) * t / 1.45 + p.z0 * 0.37); p.visible = true;
  }
  W.hc.visible = false; W.hc.setAll(0, 0); W.siteMarks.material.opacity = 0; W.siteMasts.visible = false;
  for (const l of W.links) l.visible = false;
  if (W.hero) W.hero.reset(t);
  W.sun.focus([0, 10, 0], 90);
}
