// Two Layers Down set kit: core. Renderer, easing, seeded random, camera moves, screen projection.
// Everything is a pure function of the film time t; nothing reads the wall clock.
// Reused by every film in the invisible-tech series (copy assets/kit/ into the next video).
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.184.0/+esm";
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/environments/RoomEnvironment.js/+esm";

export { THREE };
export const W = 1920, H = 1080;
export const ORANGE = 0xe4570f, TEAL = 0x0e8a84, INKC = 0x15171a;

// ---------- timing ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => (b === a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
export const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const oc = (x) => 1 - Math.pow(1 - x, 3);
export const ic = (x) => x * x * x;
export const sm = (x) => x * x * (3 - 2 * x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (t, a, b) => io(seg(t, a, b));
/** An ease that never stops: half linear, half ease-in-out, so the camera is still moving at a cut. */
export const glide = (k) => 0.45 * k + 0.55 * sm(clamp(k));
/** 0 before a, rises over [a, a+fi], holds, falls over [b-fo, b], 0 after b. */
export const win = (t, a, b, fi = 0.4, fo = 0.4) => Math.min(oc(seg(t, a, a + fi)), 1 - io(seg(t, b - fo, b)));
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const deg = (d) => (d * Math.PI) / 180;

// ---------- renderer ----------
export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.setClearColor(0x000000, 0);
  r.autoClear = false;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

/** Soft studio reflections (the channel's studio): a dimmed RoomEnvironment plus two tall light strips. */
export function studioEnv(r, dim = 0.45) {
  const pmrem = new THREE.PMREMGenerator(r);
  const studio = new THREE.Scene();
  const room = new RoomEnvironment();
  room.traverse((o) => {
    if (o.isLight) o.intensity *= dim;
    if (o.material && o.material.emissiveIntensity) o.material.emissiveIntensity *= dim;
  });
  studio.add(room);
  for (const [d, intensity] of [[-40, 4], [125, 7]]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 8), new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: intensity, side: THREE.DoubleSide }));
    const a = deg(d);
    strip.position.set(6 * Math.sin(a), 1, 6 * Math.cos(a));
    strip.lookAt(0, 1, 0);
    studio.add(strip);
  }
  return pmrem.fromScene(studio, 0.03).texture;
}

/** Key + rim lights in the house studio style. */
export function addStudioLights(scene, k = 1) {
  const key = new THREE.DirectionalLight(0xfff2e2, 2.1 * k);
  key.position.set(-3, 4.5, 5);
  const rim = new THREE.DirectionalLight(0xe2ecff, 1.7 * k);
  rim.position.set(4, 2.5, -4);
  scene.add(key, rim);
  return { key, rim };
}

/**
 * A sun with a shadow box that can be moved to wherever the shot is (so shadows stay sharp in close-ups and
 * still exist in wide shots). dir: direction the light comes FROM.
 */
export function makeSun(scene, dir, color = 0xfff1de, intensity = 2.6, mapSize = 2048) {
  const sun = new THREE.DirectionalLight(color, intensity);
  const d = new THREE.Vector3(...dir).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  sun.focus = (center, radius = 30) => {
    const c = new THREE.Vector3(...center);
    sun.target.position.copy(c);
    sun.position.copy(c).addScaledVector(d, radius * 4 + 50);
    const cam = sun.shadow.camera;
    cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
    cam.near = 1; cam.far = radius * 8 + 120;
    cam.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  };
  sun.dir = d;
  return sun;
}

// ---------- camera ----------
/** Put the camera at p looking at q (both [x,y,z]), with fov and roll (radians). */
export function aim(camera, p, q, fov = 40, roll = 0) {
  camera.position.set(p[0], p[1], p[2]);
  camera.up.set(0, 1, 0);
  camera.lookAt(q[0], q[1], q[2]);
  if (roll) camera.rotateZ(roll);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}

/**
 * A camera move as a function of k (0..1 across the shot), eased with glide() so it never stops.
 * move({p:[from,to], q:[from,to], fov:[a,b]}) or with single values for things that stay put.
 * p/q may also be arrays of 3+ points: the path runs through them (Catmull-Rom).
 */
export function move(spec) {
  const pts = (v) => (Array.isArray(v[0]) ? v : [v, v]);
  const P = pts(spec.p), Q = pts(spec.q || spec.p.map(() => [0, 0, 0]));
  const fov = spec.fov === undefined ? [40, 40] : Array.isArray(spec.fov) ? spec.fov : [spec.fov, spec.fov];
  const roll = spec.roll === undefined ? [0, 0] : Array.isArray(spec.roll) ? spec.roll : [spec.roll, spec.roll];
  const ease = spec.ease || glide;
  const path = (A) => (A.length > 2 ? new THREE.CatmullRomCurve3(A.map((a) => new THREE.Vector3(...a)), false, "centripetal") : null);
  const cp = path(P), cq = path(Q);
  return (k) => {
    const e = ease(clamp(k));
    const at = (A, c) => (c ? c.getPoint(e).toArray() : L3(A[0], A[1], e));
    return { p: at(P, cp), q: at(Q, cq), fov: lerp(fov[0], fov[1], e), roll: lerp(roll[0], roll[1], e) };
  };
}

/** An orbit round centre c: radius r, height h above c, from angle a0 to a1 (degrees, 0 = +z, 90 = +x). */
export function orbit(c, r, h, a0, a1, o = {}) {
  const r1 = o.r1 ?? r, h1 = o.h1 ?? h, fov = o.fov ?? 40, fov1 = o.fov1 ?? fov;
  const q0 = o.q || c, q1 = o.q1 || q0;
  const ease = o.ease || glide;
  return (k) => {
    const e = ease(clamp(k));
    const a = deg(lerp(a0, a1, e)), rr = lerp(r, r1, e), hh = lerp(h, h1, e);
    return { p: [c[0] + rr * Math.sin(a), c[1] + hh, c[2] + rr * Math.cos(a)], q: L3(q0, q1, e), fov: lerp(fov, fov1, e), roll: 0 };
  };
}

/** Screen position (px) of a world point, or of a point in an object's frame. */
const _v = new THREE.Vector3();
export function toScreen(camera, p, obj = null) {
  _v.set(p[0], p[1], p[2]);
  if (obj) { obj.updateWorldMatrix(true, false); _v.applyMatrix4(obj.matrixWorld); }
  _v.project(camera);
  return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, z: _v.z, on: _v.z < 1 && Math.abs(_v.x) < 1.2 && Math.abs(_v.y) < 1.2 };
}
/** World position of a point in an object's frame. */
export function worldOf(obj, p = [0, 0, 0]) {
  obj.updateWorldMatrix(true, false);
  return new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(obj.matrixWorld).toArray();
}

// ---------- small geometry helpers ----------
export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
export function cyl(rt, rb, h, mat, seg = 16, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
/** A mesh along the segment a→b with a given radius (pipes, cables, poles). */
export function rod(a, b, r, mat, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}
/** Turn shadows on for every mesh under obj. */
export function shadows(obj, cast = true, receive = true) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return obj;
}
