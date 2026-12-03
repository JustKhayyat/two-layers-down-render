// Helpers for the reach worlds (globe, coast, data centre, fibre): seeded value noise, canvas textures, a glowing
// tube whose width stays the same on screen (light in fibre seen from anywhere between 1 km and 20,000 km), and a
// dashed map ring. Everything here is built once; nothing allocates per frame.
import { THREE, mulberry32, clamp } from "../../kit/core.js";

/** A colour whose stored values are the sRGB components themselves: for unlit glow shaders that write straight to the
 *  canvas (no output conversion), so ORANGE shows as #e4570f. */
export const rawColor = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

/** Seeded 2D value noise on a 256 lattice (wraps), smooth-stepped. Returns n(x, y) in 0..1. */
export function noise2(seed = 1) {
  const R = mulberry32(seed), N = 256, P = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) P[i] = R();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % N) + N) % N, y0 = ((yi % N) + N) % N, x1 = (x0 + 1) % N, y1 = (y0 + 1) % N;
    const a = P[y0 * N + x0], b = P[y0 * N + x1], c = P[y1 * N + x0], d = P[y1 * N + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
/** Fractal sum of a noise2: octaves, each half the size and half the weight. 0..1. */
export function fbm(n, x, y, oct = 4) {
  let s = 0, w = 0.5, t = 0;
  for (let i = 0; i < oct; i++) { s += w * n(x, y); t += w; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; w *= 0.5; }
  return s / t;
}
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A canvas texture drawn once. draw(ctx, w, h). */
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d");
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = o.aniso ?? 8;
  t.canvas = c;
  return t;
}

/** Shared shader tail: tone mapping and output colour space, as three's own materials do. */
export const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/**
 * Light running along a curve, drawn as a tube that keeps about the same width on screen: its radius is
 * dist * px (clamped to [wmin, wmax]) at every vertex. Bright head, fading tail, optional base glow along all of it.
 * loop: the curve is closed and the tail wraps round (a lap). set(head, alpha, tail, base).
 */
export function glowTube(curve, color, o = {}) {
  const g = new THREE.TubeGeometry(curve, o.segs ?? 600, 1, o.radial ?? 8, !!o.closed);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      c: { value: rawColor(color) }, a: { value: 1 }, h: { value: 0 }, tl: { value: 0.2 }, base: { value: 0 },
      px: { value: o.px ?? 0.0018 }, wmin: { value: o.wmin ?? 0 }, wmax: { value: o.wmax ?? 1e9 }, loop: { value: o.closed ? 1 : 0 }, hs: { value: o.hs ?? 160 },
    },
    vertexShader: /* glsl */ `
      uniform float px; uniform float wmin; uniform float wmax;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec3 axis = position - normal;
        vec4 wa = modelMatrix * vec4(axis, 1.0);
        float w = clamp(distance(wa.xyz, cameraPosition) * px, wmin, wmax);
        vec4 mv = modelViewMatrix * vec4(axis + normal * w, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 c; uniform float a; uniform float h; uniform float tl; uniform float base; uniform float loop; uniform float hs;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float x = vUv.x;
        float d = loop > 0.5 ? fract(h - x) : h - x;
        float tail = d >= 0.0 ? 1.0 - smoothstep(0.0, tl, d) : 0.0;
        float head = exp(-pow(d * hs, 2.0));
        float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.2);
        float al = a * (base + tail * 0.9 + head) * (0.35 + 0.65 * core);
        gl_FragColor = vec4(c * (1.0 + head * 1.4 + base * 0.2), clamp(al, 0.0, 1.0));
      }`,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = o.order ?? 12;
  m.frustumCulled = false;
  m.curve = curve;
  m.set = (head, a = 1, tail = 0.2, base) => {
    const u = mat.uniforms; u.h.value = head; u.a.value = a; u.tl.value = tail; if (base !== undefined) u.base.value = base;
    m.visible = a > 0.002; return m;
  };
  m.set(0, 0);
  return m;
}

/**
 * A dashed ring lying flat (xz plane) of radius r, drawn by a shader on a disc so its line keeps a screen width
 * (px of the camera distance). Optional soft fill inside. set(alpha, fillAlpha, dashPhase).
 */
export function dashRing(r, color = 0xffffff, o = {}) {
  const g = new THREE.CircleGeometry(r * 1.08, 256);
  g.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: rawColor(color) }, f: { value: rawColor(o.fill ?? color) }, a: { value: 1 }, fa: { value: 0 }, r: { value: r }, px: { value: o.px ?? 0.0025 }, n: { value: o.dashes ?? 120 }, ph: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vL; varying vec3 vW; void main(){ vL = position; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 c; uniform vec3 f; uniform float a; uniform float fa; uniform float r; uniform float px; uniform float n; uniform float ph;
      varying vec3 vL; varying vec3 vW;
      void main() {
        float d = length(vL.xz);
        float w = distance(vW, cameraPosition) * px;
        float line = 1.0 - smoothstep(w * 0.5, w * 0.5 + w * 0.35, abs(d - r));
        float ang = atan(vL.z, vL.x) / 6.2831853;
        float dash = step(0.42, fract(ang * n + ph));
        float fill = fa * (1.0 - smoothstep(r - w, r, d)) * (0.55 + 0.45 * smoothstep(0.0, r, d));
        float al = max(a * line * dash, fill);
        vec3 col = mix(f, c, step(fill + 0.001, a * line * dash));
        if (al < 0.003) discard;
        gl_FragColor = vec4(col, al);
      }`,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = o.order ?? 9;
  m.set = (a, fa = 0, ph = 0) => { mat.uniforms.a.value = a; mat.uniforms.fa.value = fa; mat.uniforms.ph.value = ph; m.visible = a > 0.002 || fa > 0.002; return m; };
  m.set(0);
  return m;
}

/** Glowing dot (a camera-facing disc) that keeps a screen size: px of the camera distance. set(alpha, size multiplier). */
export function glowDot(color, o = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: rawColor(color) }, a: { value: 1 }, px: { value: o.px ?? 0.006 }, s: { value: 1 } },
    vertexShader: /* glsl */ `uniform float px; uniform float s; varying vec2 vUv;
      void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); float w = length(c.xyz) * px * s;
        c.xy += position.xy * w; gl_Position = projectionMatrix * c; }`,
    fragmentShader: /* glsl */ `uniform vec3 c; uniform float a; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; float core = 1.0 - smoothstep(0.25, 0.4, d); float halo = (1.0 - smoothstep(0.3, 1.0, d)) * 0.45;
        float al = a * max(core, halo); if (al < 0.003) discard; gl_FragColor = vec4(mix(c, vec3(1.0), core * 0.5), al); }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.renderOrder = o.order ?? 13; m.frustumCulled = false;
  m.set = (a, s = 1) => { mat.uniforms.a.value = a; mat.uniforms.s.value = s; m.visible = a > 0.002; return m; };
  m.set(0);
  return m;
}

/** Hash of an integer pair to 0..1 (for blinking LEDs, per-instance choices made at frame time). */
export const hash2 = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
