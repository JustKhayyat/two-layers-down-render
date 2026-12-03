// The globe (units: km). NASA Blue Marble by day, Black Marble lights on the night side, a thin atmosphere at the
// limb (sunlight in air), and a sky that turns from blue to space with height. For the flight between the cities a
// detailed patch of land (about 600 x 430 km) replaces the globe's own pixels: it is made from the same Blue Marble
// crop, with fields, woods, rivers, roads, villages, the motorway the fibre follows and the two cities added.
// The two cities are fictional, 300 km apart, in the same time zone; it is morning in both.
//
// Handles: W.sunAt(lat, lon) (the subsolar point), W.route (the fibre route from city A to city B: glowTube),
// W.equator (a closed glowTube round the equator), W.dotA / W.dotB (glowing dots on the cities), W.ll(lat, lon, h),
// W.frame(lat, lon) -> {e, n, u} (east, north, up), W.regionOn(on), W.CITY_A, W.CITY_B, W.R.
import { THREE, mulberry32, clamp, ORANGE } from "../../kit/core.js";
import { A } from "../../kit/load.js";
import { noise2, fbm, sstep, canvasTex, OUT, glowTube, glowDot } from "./util.js";

export const RE = 6371;
const D2R = Math.PI / 180;
export const ll = (lat, lon, h = 0) => { const p = lat * D2R, l = lon * D2R, r = RE + h; return [r * Math.cos(p) * Math.cos(l), r * Math.sin(p), -r * Math.cos(p) * Math.sin(l)]; };
export function frame(lat, lon) {
  const p = lat * D2R, l = lon * D2R;
  return {
    e: new THREE.Vector3(-Math.sin(l), 0, -Math.cos(l)),
    n: new THREE.Vector3(-Math.sin(p) * Math.cos(l), Math.cos(p), Math.sin(p) * Math.sin(l)),
    u: new THREE.Vector3(Math.cos(p) * Math.cos(l), Math.sin(p), -Math.cos(p) * Math.sin(l)),
  };
}
/** A point east/north (km) of a place, h km up. */
export function offset(lat, lon, east, north, h = 0) {
  const f = frame(lat, lon), c = new THREE.Vector3(...ll(lat, lon));
  return c.addScaledVector(f.e, east).addScaledVector(f.n, north).addScaledVector(f.u, h).toArray();
}

export const REG = { lat0: 44.6, lat1: 50.0, lon0: -0.7, lon1: 4.9 };
export const CITY_A = [46.0, 1.6], CITY_B = [48.6, 2.6];
/** Subsolar point for 9:30 in the morning at the cities (about 2° E). */
export const SUN_MORNING = [-10, 39.6];
// the fibre route (and the motorway it runs beside), lat/lon waypoints from city A to city B
// It starts at the data centre on city A's north edge and ends at city B's south edge.
export const DC_A = [46.0 + 2.9 / 111.19, 1.6 + 0.4 / (111.19 * Math.cos(46 * Math.PI / 180))];
export const EDGE_B = [48.6 - 3.7 / 111.19, 2.6 - 0.3 / (111.19 * Math.cos(48.6 * Math.PI / 180))];
const WAY = [DC_A, [46.3, 1.71], [46.66, 1.93], [47.02, 2.03], [47.38, 1.99], [47.76, 2.16], [48.12, 2.41], [48.4, 2.53], EDGE_B];
const KM_DEG = RE * D2R, KM_LAT = KM_DEG, LATC = (REG.lat0 + REG.lat1) / 2, KM_LON = KM_DEG * Math.cos(LATC * D2R);

export function buildGlobe(renderer) {
  const scene = new THREE.Scene();
  const W = { scene, R: RE, ll, frame, offset, CITY_A, CITY_B, DC_A, EDGE_B, REG };
  const sun = new THREE.Vector3(...ll(...SUN_MORNING)).normalize();

  // ---------- the regional land texture (built once from the Blue Marble crop) ----------
  const reg = regionTexture();
  const det = detailTexture();
  const day = A.img.blueMarble, night = A.img.blackMarble;
  for (const t of [day, night]) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; }

  const U = {
    day: { value: day }, night: { value: night }, reg: { value: reg }, det: { value: det },
    sun: { value: sun }, regB: { value: new THREE.Vector4(REG.lat0 * D2R, REG.lat1 * D2R, REG.lon0 * D2R, REG.lon1 * D2R) },
    kmr: { value: new THREE.Vector2(KM_LON / D2R, KM_LAT / D2R) }, regOn: { value: 1 }, isPatch: { value: 0 },
    detAmt: { value: 1 }, haze: { value: 0 }, hazeCol: { value: new THREE.Color(0.62, 0.71, 0.84) }, space: { value: 1 },
    nightGain: { value: 1.6 }, dayGain: { value: 2.6 }, amb: { value: 0.12 },
    cityA: { value: new THREE.Vector4(CITY_A[0] * D2R, CITY_A[1] * D2R, 2.6, 1) }, mapA: { value: null }, mapB: { value: null },
    cityB: { value: new THREE.Vector4(CITY_B[0] * D2R, CITY_B[1] * D2R, 3.4, 1) },
  };
  W.U = U;
  const vs = /* glsl */ `
    varying vec3 vN; varying vec3 vW; varying vec2 vUv;
    void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const fs = /* glsl */ `
    uniform sampler2D day; uniform sampler2D night; uniform sampler2D reg; uniform sampler2D det;
    uniform vec3 sun; uniform vec4 regB; uniform vec2 kmr; uniform float regOn; uniform float isPatch;
    uniform float detAmt; uniform float haze; uniform vec3 hazeCol; uniform float space; uniform float nightGain; uniform float dayGain; uniform float amb;
    uniform vec4 cityA; uniform vec4 cityB; uniform sampler2D mapA; uniform sampler2D mapB;
    varying vec3 vN; varying vec3 vW; varying vec2 vUv;
    // the city floor: a street grid of 150 m blocks (the same grid the 3D buildings stand on)
    vec3 urban(vec4 c, sampler2D map, float lat, float lon, inout float m) {
      vec2 q = vec2((lon - c.y) * kmr.x * cos(c.x) / cos(${(LATC * D2R).toFixed(6)}), (lat - c.x) * kmr.y);
      float r = length(q);
      float mm = 1.0 - smoothstep(c.z * 0.75, c.z * 1.1, r);
      m = max(m, mm);
      vec2 g = fract(q / 0.15);
      vec2 cell = floor(q / 0.15);
      vec4 mp = texture2D(map, (cell + c.w + 0.5) / (2.0 * c.w));
      float street = 1.0 - step(0.13, min(g.x, g.y));
      float blk = 0.30 + 0.06 * fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      vec3 col = vec3(blk) * vec3(1.0, 0.98, 0.95);
      col = mix(col, vec3(0.17, 0.26, 0.12), mp.r);
      m *= 1.0 - mp.g;
      return mix(col, vec3(0.16), street * (1.0 - mp.g));
    }
    void main() {
      vec3 N = normalize(vN);
      float lat = asin(clamp(N.y, -1.0, 1.0));
      float lon = atan(-N.z, N.x);
      vec2 ru = vec2((lon - regB.z) / (regB.w - regB.z), (lat - regB.x) / (regB.y - regB.x));
      bool inR = ru.x >= 0.0 && ru.x <= 1.0 && ru.y >= 0.0 && ru.y <= 1.0;
      if (isPatch < 0.5 && regOn > 0.5 && inR) discard;
      vec2 uvg = isPatch > 0.5 ? vec2(lon / 6.2831853 + 0.5, lat / 3.1415927 + 0.5) : vUv;
      vec3 dc = texture2D(day, uvg).rgb;
      float dist = distance(vW, cameraPosition);
      if (isPatch > 0.5) {
        vec3 rc = texture2D(reg, clamp(ru, 0.0, 1.0)).rgb;
        vec2 km = vec2((lon - regB.z) * kmr.x, (lat - regB.x) * kmr.y);
        float um = 0.0;
        vec3 ua = urban(cityA, mapA, lat, lon, um);
        float umA = um; um = 0.0;
        vec3 ub = urban(cityB, mapB, lat, lon, um);
        float umB = um;
        float f = detAmt * (1.0 - smoothstep(18.0, 120.0, dist)) * (1.0 - max(umA, umB));
        vec3 d1 = texture2D(det, km / 6.0).rgb * 2.0;
        vec3 d2 = texture2D(det, mat2(0.8, -0.6, 0.6, 0.8) * km / 19.0 + 0.37).rgb * 2.0;
        rc *= mix(vec3(1.0), d1 * mix(vec3(1.0), d2, 0.4), f);
        float uf = 1.0 - smoothstep(6.0, 40.0, dist);
        rc = mix(rc, ua * vec3(0.55, 0.55, 0.52), umA * uf * 0.85);
        rc = mix(rc, ub * vec3(0.55, 0.55, 0.52), umB * uf * 0.85);
        float e = smoothstep(0.0, 0.08, min(min(ru.x, 1.0 - ru.x), min(ru.y, 1.0 - ru.y)));
        dc = mix(dc, rc, e);
      }
      float d = dot(N, sun);
      vec3 V = normalize(cameraPosition - vW);
      float lit = smoothstep(-0.06, 0.12, d);
      vec3 col = dc * dayGain * (max(d, 0.0) + amb * lit);
      float ocean = smoothstep(0.004, 0.02, dc.b - max(dc.r, dc.g)) * (1.0 - smoothstep(0.03, 0.08, dc.g));
      vec3 H = normalize(sun + V);
      float nh = max(dot(N, H), 0.0);
      col += (vec3(1.0, 0.95, 0.85) * pow(nh, 140.0) * 0.7 + vec3(0.55, 0.7, 1.0) * pow(nh, 10.0) * 0.04) * ocean * lit;
      // night lights, softened a little so single bright texels don't show as squares close up
      vec2 tx = vec2(0.75 / 5400.0, 0.75 / 2700.0);
      vec3 nl = 0.4 * texture2D(night, uvg).rgb + 0.15 * (texture2D(night, uvg + tx).rgb + texture2D(night, uvg - tx).rgb + texture2D(night, uvg + vec2(tx.x, -tx.y)).rgb + texture2D(night, uvg + vec2(-tx.x, tx.y)).rgb);
      float dark = 1.0 - smoothstep(-0.12, 0.05, d);
      float nlum = dot(nl, vec3(0.3, 0.5, 0.2));
      col += nl * nightGain * dark * mix(0.3, 1.0, smoothstep(0.12, 0.4, nlum));
      float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      col = mix(col, vec3(0.30, 0.52, 0.95) * (0.12 + 0.6 * lit), fr * 0.6 * space * lit);
      col = mix(col, hazeCol * (0.25 + 0.75 * lit), haze * 0.6 * (1.0 - exp(-dist / 350.0)));
      gl_FragColor = vec4(col, 1.0);
      ${OUT}
    }`;
  const earthMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(RE, 512, 256), earthMat);
  scene.add(earth); W.earth = earth;
  // the patch: a fine lat/lon grid over the region (with a short skirt so no crack shows at its edge)
  const patchMat = new THREE.ShaderMaterial({ uniforms: { ...U, isPatch: { value: 1 } }, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide });
  const patch = regionPatch(); patch.material = patchMat;
  scene.add(patch); W.patch = patch;

  // ---------- the sky (blue near the ground, space higher up) and the atmosphere at the limb ----------
  const skyU = { up: { value: new THREE.Vector3(0, 1, 0) }, sun: { value: sun }, space: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position, 0.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 up; uniform vec3 sun; uniform float space; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float e = dot(d, up);
        vec3 zen = vec3(0.16, 0.34, 0.72), hor = vec3(0.66, 0.76, 0.90);
        vec3 c = mix(hor, zen, pow(clamp(e + 0.02, 0.0, 1.0), 0.5));
        float s = max(dot(d, sun), 0.0);
        c += vec3(1.0, 0.92, 0.75) * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.12);
        vec3 sp = vec3(0.008, 0.012, 0.026) + vec3(0.01, 0.016, 0.03) * (1.0 - abs(e));
        c = mix(c, sp, space);
        gl_FragColor = vec4(c, 1.0);
        ${OUT} }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); W.sky = sky;
  const atmoU = { sun: { value: sun }, a: { value: 1 }, Re: { value: RE }, Ha: { value: 55 } };
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(RE + 420, 128, 64), new THREE.ShaderMaterial({
    uniforms: atmoU, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 sun; uniform float a; uniform float Re; uniform float Ha; varying vec3 vW;
      void main(){ vec3 ro = cameraPosition; vec3 rd = normalize(vW - ro);
        float tc = -dot(ro, rd); vec3 pc = ro + rd * tc; float h = length(pc);
        float g = h > Re ? exp(-(h - Re) / Ha) : exp(-(Re - h) / (Ha * 2.5)) * 0.55;
        float s = smoothstep(-0.35, 0.45, dot(normalize(pc), sun));
        vec3 col = mix(vec3(0.22, 0.45, 1.0), vec3(0.7, 0.85, 1.0), g * 0.5) * g * s * 0.9;
        gl_FragColor = vec4(col * a, 1.0); }`,
  }));
  atmo.renderOrder = 5; scene.add(atmo); W.atmo = atmo;

  // ---------- lights for the solid things (the city buildings) ----------
  const dl = new THREE.DirectionalLight(0xfff1de, 2.4); scene.add(dl, dl.target); W.dl = dl;
  const hemi = new THREE.HemisphereLight(0xcfdcf0, 0x6d6a60, 0.7); scene.add(hemi); W.hemi = hemi;

  // ---------- the two cities ----------
  W.cityB = cityMesh(CITY_B, 3.4, 61, 1.0); scene.add(W.cityB);
  W.cityA = cityMesh(CITY_A, 2.6, 17, 0.8); scene.add(W.cityA);
  U.mapA.value = W.cityA.map; U.cityA.value.w = W.cityA.cells; U.mapB.value = W.cityB.map; U.cityB.value.w = W.cityB.cells;

  // ---------- the fibre route, the equator lap, the city dots ----------
  const origin = new THREE.Vector3(...ll(...DC_A));
  const pts = routePoints().map(([la, lo]) => new THREE.Vector3(...ll(la, lo, 0.03)).sub(origin));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  W.routeKm = curve.getLength();
  W.route = glowTube(curve, ORANGE, { segs: 1400, px: 0.0028, wmin: 0.008, hs: 220 });
  W.route.position.copy(origin); scene.add(W.route);
  W.routeAt = (u) => curve.getPointAt(clamp(u)).add(origin).toArray();
  W.routeWidth = (px) => { W.route.material.uniforms.px.value = px; };
  const eq = new THREE.CatmullRomCurve3(Array.from({ length: 360 }, (_, i) => new THREE.Vector3(...ll(0, i, 25))), true, "centripetal");
  W.equator = glowTube(eq, ORANGE, { segs: 900, closed: true, px: 0.0034, hs: 60 }); scene.add(W.equator);
  W.dotA = glowDot(ORANGE, { px: 0.009 }); W.dotA.position.set(...ll(...DC_A, 0.05)); scene.add(W.dotA);
  W.dotB = glowDot(ORANGE, { px: 0.009 }); W.dotB.position.set(...ll(...EDGE_B, 0.05)); scene.add(W.dotB);

  W.sunAt = (lat, lon) => {
    sun.set(...ll(lat, lon)).normalize();
    dl.position.copy(sun).multiplyScalar(1000); dl.target.position.set(0, 0, 0);
    return W;
  };
  W.regionOn = (on) => { U.regOn.value = on ? 1 : 0; patch.visible = !!on; };
  W.reset = () => {
    W.sunAt(...SUN_MORNING);
    W.regionOn(true);
    W.route.set(0, 0, 0.2, 0); W.equator.set(0, 0, 0.3, 0);
    W.cityA.visible = W.cityB.visible = true;
    W.dotA.set(0); W.dotB.set(0); W.routeWidth(0.0028);
    U.nightGain.value = 1.6; U.dayGain.value = 2.6;
  };
  W.beforeRender = (S) => {
    const cam = S.camera;
    const r = cam.position.length(), alt = r - RE;
    // near/far follow the height, so depth stays precise from 1 km up to 30,000 km
    const hor = Math.sqrt(Math.max(r * r - RE * RE, 1));
    cam.near = clamp(alt * 0.4, 0.01, 2000); cam.far = hor * 1.4 + 200; cam.updateProjectionMatrix(); // nothing is nearer than the ground below
    const space = sstep(40, 700, alt);
    U.space.value = space; skyU.space.value = space;
    U.haze.value = 1 - sstep(20, 160, alt);
    U.amb.value = 0.12 + 0.12 * U.haze.value;
    skyU.up.value.copy(cam.position).normalize();
    sky.position.copy(cam.position); sky.scale.setScalar(cam.far * 0.7);
    atmoU.a.value = sstep(120, 600, alt);
    atmo.visible = atmoU.a.value > 0.003;
    for (const c of [W.cityA, W.cityB]) if (alt > 60 || cam.position.distanceTo(c.position) > 24) c.visible = false;
  };
  W.near = 1; W.far = 60000;
  return W;
}

// ---------- the route ----------
function routePoints() {
  const curve = new THREE.CatmullRomCurve3(WAY.map(([a, b]) => new THREE.Vector3(b, a, 0)), false, "centripetal");
  return curve.getSpacedPoints(400).map((v) => [v.y, v.x]);
}

// ---------- the patch geometry ----------
function regionPatch() {
  const nx = 220, ny = 220, skirt = 2;
  const pos = [], nor = [], uv = [], idx = [];
  const centre = new THREE.Vector3(...ll(LATC, (REG.lon0 + REG.lon1) / 2));
  // rows: a skirt row, the grid, a skirt row (and the same for columns)
  const lats = [REG.lat0, ...Array.from({ length: ny + 1 }, (_, j) => REG.lat0 + ((REG.lat1 - REG.lat0) * j) / ny), REG.lat1];
  const lons = [REG.lon0, ...Array.from({ length: nx + 1 }, (_, i) => REG.lon0 + ((REG.lon1 - REG.lon0) * i) / nx), REG.lon1];
  for (let j = 0; j < lats.length; j++) for (let i = 0; i < lons.length; i++) {
    const edge = j === 0 || j === lats.length - 1 || i === 0 || i === lons.length - 1;
    const p = ll(lats[j], lons[i], edge ? -skirt : 0), n = ll(lats[j], lons[i]);
    pos.push(p[0] - centre.x, p[1] - centre.y, p[2] - centre.z);
    const L = Math.hypot(...n); nor.push(n[0] / L, n[1] / L, n[2] / L);
    uv.push(0, 0);
  }
  const C = lons.length;
  for (let j = 0; j < lats.length - 1; j++) for (let i = 0; i < C - 1; i++) {
    const a = j * C + i, b = a + 1, c = a + C, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g);
  m.position.copy(centre);
  m.frustumCulled = false;
  return m;
}

// ---------- the regional texture: the Blue Marble crop upscaled, with land detail drawn on top ----------
function regionTexture() {
  const Wc = 1536, Hc = 2048;
  const img = A.img.blueMarble.image;
  const IW = img.width, IH = img.height, ppd = IW / 360;
  const sx = Math.floor((REG.lon0 + 180) * ppd) - 2, sy = Math.floor((90 - REG.lat1) * ppd) - 2;
  const sw = Math.ceil((REG.lon1 - REG.lon0) * ppd) + 5, sh = Math.ceil((REG.lat1 - REG.lat0) * ppd) + 5;
  const cc = document.createElement("canvas"); cc.width = sw; cc.height = sh;
  const cx = cc.getContext("2d"); cx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const src = cx.getImageData(0, 0, sw, sh).data;
  const samp = (fx, fy, ch) => {
    const x0 = clamp(Math.floor(fx), 0, sw - 2), y0 = clamp(Math.floor(fy), 0, sh - 2), u = clamp(fx - x0), v = clamp(fy - y0);
    const i = (y0 * sw + x0) * 4 + ch;
    return src[i] * (1 - u) * (1 - v) + src[i + 4] * u * (1 - v) + src[i + sw * 4] * (1 - u) * v + src[i + sw * 4 + 4] * u * v;
  };
  const n1 = noise2(5), n2 = noise2(9), n3 = noise2(13);
  return canvasTex(Wc, Hc, (x) => {
    const im = x.createImageData(Wc, Hc), D = im.data;
    for (let py = 0; py < Hc; py++) {
      const lat = REG.lat1 - ((py + 0.5) / Hc) * (REG.lat1 - REG.lat0);
      const Y = (lat - LATC) * KM_LAT;
      for (let px = 0; px < Wc; px++) {
        const lon = REG.lon0 + ((px + 0.5) / Wc) * (REG.lon1 - REG.lon0);
        const X = (lon - (REG.lon0 + REG.lon1) / 2) * KM_LON;
        const fx = (lon + 180) * ppd - sx - 0.5, fy = (90 - lat) * ppd - sy - 0.5;
        let r = samp(fx, fy, 0), g = samp(fx, fy, 1), b = samp(fx, fy, 2);
        const wood = sstep(0.6, 0.67, fbm(n1, X / 22, Y / 22, 4) + 0.12 * (n3(X / 1.6, Y / 1.6) - 0.5));
        const farm = fbm(n2, X / 7, Y / 7, 3);
        // farmland: from green to dry tan; woods: darker and greener
        const fr = r * (0.92 + 0.22 * farm), fg = g * (1.02 + 0.08 * (farm - 0.5)), fb = b * (0.85 + 0.15 * farm);
        r = fr + (r * 0.55 - fr) * wood; g = fg + (g * 0.78 - fg) * wood; b = fb + (b * 0.5 - fb) * wood;
        const i = (py * Wc + px) * 4;
        D[i] = r; D[i + 1] = g; D[i + 2] = b; D[i + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0);
    const toPx = (la, lo) => [((lo - REG.lon0) / (REG.lon1 - REG.lon0)) * Wc, ((REG.lat1 - la) / (REG.lat1 - REG.lat0)) * Hc];
    const R = mulberry32(31);
    // rivers: a few meanders across the region
    const river = (la0, lo0, heading, len, w) => {
      let la = la0, lo = lo0, h = heading;
      x.beginPath(); x.moveTo(...toPx(la, lo));
      for (let i = 0; i < len; i++) { h += (n3(i * 0.08, heading * 7) - 0.5) * 0.5; la += Math.cos(h) * 0.012; lo += Math.sin(h) * 0.017; x.lineTo(...toPx(la, lo)); }
      x.strokeStyle = "rgba(34,48,52,0.9)"; x.lineWidth = w * 0.6; x.lineJoin = "round"; x.stroke();
    };
    river(44.7, 0.2, 0.55, 520, 2.6); river(49.9, 1.4, 2.4, 420, 2.2); river(47.2, 4.8, -1.75, 470, 2.4); river(45.3, 3.9, 0.2, 300, 1.6);
    // a river through each city
    river(46.05, 1.2, 1.25, 80, 2.0); river(48.45, 2.0, 0.9, 110, 2.2);
    // roads: the motorway along the fibre route, and a net of smaller roads
    x.strokeStyle = "rgba(140,136,126,0.18)"; x.lineWidth = 0.5;
    for (let k = 0; k < 60; k++) {
      let la = REG.lat0 + R() * (REG.lat1 - REG.lat0), lo = REG.lon0 + R() * (REG.lon1 - REG.lon0), h = R() * 6.3;
      x.beginPath(); x.moveTo(...toPx(la, lo));
      for (let i = 0; i < 60; i++) { h += (R() - 0.5) * 0.35; la += Math.cos(h) * 0.01; lo += Math.sin(h) * 0.014; x.lineTo(...toPx(la, lo)); }
      x.stroke();
    }
    // villages and towns: small grey-beige patches
    for (let k = 0; k < 420; k++) {
      const [px, py] = [R() * Wc, R() * Hc], s = 0.8 + Math.pow(R(), 3) * 3.5;
      const gr = x.createRadialGradient(px, py, 0, px, py, s);
      gr.addColorStop(0, "rgba(112,106,98,0.75)"); gr.addColorStop(1, "rgba(112,106,98,0)");
      x.fillStyle = gr; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill();
    }
    // the two cities (their street grid is drawn by the shader up close)
    // (ragged, not a disc: many small soft patches inside a noisy edge, and suburbs strung along the roads out)
    for (const [c, rad] of [[CITY_A, 2.6], [CITY_B, 3.4]]) {
      const [px, py] = toPx(...c), rp = (rad / ((REG.lon1 - REG.lon0) * KM_LON)) * Wc;
      for (let k = 0; k < 260; k++) {
        const a = R() * 6.283, rr = rp * Math.sqrt(R()) * (0.85 + 0.3 * n3(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 9));
        const bx = px + Math.cos(a) * rr, by = py + Math.sin(a) * rr, s = rp * (0.12 + 0.12 * R());
        const gr = x.createRadialGradient(bx, by, 0, bx, by, s);
        gr.addColorStop(0, "rgba(86,82,76,0.5)"); gr.addColorStop(1, "rgba(86,82,76,0)");
        x.fillStyle = gr; x.beginPath(); x.arc(bx, by, s, 0, 7); x.fill();
      }
      for (let k = 0; k < 5; k++) {
        const a = R() * 6.283;
        for (let j = 0; j < 9; j++) {
          const rr = rp * (1.0 + j * 0.28), bx = px + Math.cos(a + 0.1 * (R() - 0.5)) * rr, by = py + Math.sin(a + 0.1 * (R() - 0.5)) * rr, s = rp * (0.1 + 0.06 * R()) * (1 - j / 12);
          const gr = x.createRadialGradient(bx, by, 0, bx, by, s);
          gr.addColorStop(0, "rgba(96,90,82,0.45)"); gr.addColorStop(1, "rgba(96,90,82,0)");
          x.fillStyle = gr; x.beginPath(); x.arc(bx, by, s, 0, 7); x.fill();
        }
      }
    }
  }, { aniso: 8 });
}

// ---------- the field patchwork (tileable, about 6 km a tile): colour multipliers around 1 (stored as half) ----------
// Fields are made by splitting the tile again and again (so they tile exactly), as real field systems look from the air.
function detailTexture() {
  const N = 1024;
  const R = mulberry32(77);
  const rects = [];
  const split = (x, y, w, h, d) => {
    const min = 22 + R() * 34;
    const canW = w >= min * 2, canH = h >= min * 2;
    if ((!canW && !canH) || d > 14 || (d > 4 && R() < 0.12)) { rects.push([x, y, w, h]); return; }
    const vert = canW && (!canH || (w > h ? R() < 0.8 : R() < 0.25));
    if (vert) { const k = w * (0.28 + 0.44 * R()); split(x, y, k, h, d + 1); split(x + k, y, w - k, h, d + 1); }
    else { const k = h * (0.28 + 0.44 * R()); split(x, y, w, k, d + 1); split(x, y + k, w, h - k, d + 1); }
  };
  split(0, 0, N, N, 0);
  const pal = [[0.86, 1.06, 0.84], [1.1, 1.0, 0.84], [1.14, 1.08, 0.88], [0.94, 1.04, 0.9], [1.05, 1.05, 0.98], [1.18, 1.02, 0.8], [0.9, 1.0, 0.86]];
  const c255 = (m) => `rgb(${Math.round(m[0] * 127.5)},${Math.round(m[1] * 127.5)},${Math.round(m[2] * 127.5)})`;
  return canvasTex(N, N, (x) => {
    for (const [rx, ry, rw, rh] of rects) {
      const wood = R() < 0.07;
      const m = wood ? [0.66, 0.8, 0.6] : pal[Math.floor(R() * pal.length)];
      x.fillStyle = c255(m); x.fillRect(rx, ry, rw, rh);
      if (!wood && R() < 0.55) { // plough lines
        x.save(); x.beginPath(); x.rect(rx, ry, rw, rh); x.clip();
        x.strokeStyle = c255(m.map((v) => v * 0.94)); x.lineWidth = 1;
        const along = rw > rh;
        for (let k = 2; k < (along ? rh : rw); k += 4) { x.beginPath(); if (along) { x.moveTo(rx, ry + k); x.lineTo(rx + rw, ry + k); } else { x.moveTo(rx + k, ry); x.lineTo(rx + k, ry + rh); } x.stroke(); }
        x.restore();
      }
      if (R() < 0.45) { x.strokeStyle = "rgba(70,86,62,0.55)"; x.lineWidth = 1.6; x.strokeRect(rx + 0.8, ry + 0.8, rw - 1.6, rh - 1.6); }
    }
    for (let k = 0; k < 26; k++) { x.fillStyle = "rgb(132,128,124)"; x.fillRect(R() * N, R() * N, 3 + R() * 3, 2 + R() * 3); }
  }, { repeat: true, srgb: false, aniso: 8 });
}

// ---------- a city: buildings on a grid of 150 m blocks, tallest in the middle; roofs, street trees and parks ----------
// The shader draws the same grid on the ground (streets, blocks, parks from W.cityX.map), so the 3D sits on it.
function cityMesh([lat, lon], radius, seed, tall) {
  const R = mulberry32(seed), n = noise2(seed);
  const f = frame(lat, lon);
  const B = 0.15, cells = Math.ceil(radius * 1.15 / B), M = cells * 2;
  const map = new Uint8Array(M * M * 4);
  const items = [], trees = [];
  for (let j = -cells; j < cells; j++) for (let i = -cells; i < cells; i++) {
    const cx = (i + 0.5) * B, cz = (j + 0.5) * B, r = Math.hypot(cx, cz);
    const mi = ((j + cells) * M + (i + cells)) * 4;
    if (r > radius * (0.8 + 0.35 * n(i * 0.15 + 3, j * 0.15 + 7))) { map[mi + 1] = 255; continue; }
    if (n(i * 0.4 + 11, j * 0.4 + 2) < 0.2) { // a park
      map[mi] = 255;
      for (let k = 0; k < 14; k++) trees.push([i * B + 0.025 + R() * 0.11, j * B + 0.025 + R() * 0.11, 0.006 + 0.004 * R()]);
      continue;
    }
    for (let k = 0; k < 4; k++) {
      if (R() < 0.15) continue;
      const w = 0.03 + 0.025 * R(), d = 0.03 + 0.025 * R();
      const x = i * B + 0.0195 + (k % 2) * 0.065 + w / 2 + 0.003, z = j * B + 0.0195 + Math.floor(k / 2) * 0.065 + d / 2 + 0.003;
      const core = Math.exp(-r / 1.1);
      const h = 0.009 + 0.012 * R() + tall * 0.07 * core * Math.pow(R(), 1.6);
      items.push([x, z, w, h, d, core]);
    }
    if (r > 0.8) for (let k = 0; k < 3; k++) if (R() < 0.6) trees.push([i * B + 0.008 + R() * 0.004, j * B + 0.02 + R() * 0.12, 0.004 + 0.002 * R()]);
  }
  const grp = new THREE.Group();
  const basis = new THREE.Matrix4().makeBasis(f.e, f.u, f.n.clone().negate());
  const Mx = new THREE.Matrix4(), S = new THREE.Matrix4(), T = new THREE.Matrix4(), C = new THREE.Color();
  const put = (mesh, i, x, y, z, sx, sy, sz) => { T.makeTranslation(x, y, -z); S.makeScale(sx, sy, sz); Mx.copy(basis).multiply(T).multiply(S); mesh.setMatrixAt(i, Mx); };
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
  const walls = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), items.length);
  const roofs = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), items.length);
  const ROOF = [[0.6, 0.34, 0.25], [0.52, 0.3, 0.22], [0.36, 0.37, 0.39], [0.7, 0.69, 0.66], [0.27, 0.27, 0.28], [0.56, 0.55, 0.52]];
  items.forEach(([x, z, w, h, d, core], i) => {
    put(walls, i, x, 0, z, w, h, d);
    const v = 0.66 + 0.26 * R(); C.setRGB(v, v * (0.95 + 0.04 * R()), v * (0.88 + 0.08 * R())); walls.setColorAt(i, C);
    put(roofs, i, x, h, z, w * 1.04, 0.0018, d * 1.04);
    const rc = core > 0.35 && h > 0.03 ? ROOF[3 + Math.floor(R() * 3)] : ROOF[Math.floor(R() * ROOF.length)];
    C.setRGB(...rc); roofs.setColorAt(i, C);
  });
  const tg = new THREE.IcosahedronGeometry(1, 0); tg.translate(0, 1, 0);
  const tm = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), trees.length);
  trees.forEach(([x, z, s], i) => { put(tm, i, x, 0, z, s, s * 1.1, s); C.setRGB(0.2 + 0.08 * R(), 0.32 + 0.1 * R(), 0.14 + 0.05 * R()); tm.setColorAt(i, C); });
  for (const m of [walls, roofs, tm]) { m.frustumCulled = false; grp.add(m); }
  grp.position.set(...ll(lat, lon));
  const tex = new THREE.DataTexture(map, M, M); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  grp.map = tex; grp.cells = cells;
  return grp;
}
