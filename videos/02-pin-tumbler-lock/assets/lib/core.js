// Two Layers Down kit: core. Renderer, studio light, easing, seeded random, camera paths.
// Everything here is a pure function of the film time t; nothing reads the wall clock.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.184.0/+esm";
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/environments/RoomEnvironment.js/+esm";

export { THREE };
export const W = 1920, H = 1080;

// ---------- timing helpers ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => (b === a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
export const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); // ease in-out cubic
export const oc = (x) => 1 - Math.pow(1 - x, 3); // ease out cubic
export const ic = (x) => x * x * x;
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (t, a, b) => io(seg(t, a, b));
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

// ---------- renderer and light ----------
export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.15;
  r.setClearColor(0x000000, 0);
  r.autoClear = false;
  return r;
}

/** Soft studio reflections: a dimmed RoomEnvironment plus two tall light strips. */
export function studioEnv(r, dim = 0.45) {
  const pmrem = new THREE.PMREMGenerator(r);
  const studio = new THREE.Scene();
  const room = new RoomEnvironment();
  room.traverse((o) => {
    if (o.isLight) o.intensity *= dim;
    if (o.material && o.material.emissiveIntensity) o.material.emissiveIntensity *= dim;
  });
  studio.add(room);
  for (const [deg, intensity] of [[-40, 4], [125, 7]]) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 8),
      new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: intensity, side: THREE.DoubleSide }),
    );
    const a = THREE.MathUtils.degToRad(deg);
    strip.position.set(6 * Math.sin(a), 1, 6 * Math.cos(a));
    strip.lookAt(0, 1, 0);
    studio.add(strip);
  }
  return pmrem.fromScene(studio, 0.03).texture;
}

/** Key + rim lights in the house style. */
export function addStudioLights(scene, k = 1) {
  const key = new THREE.DirectionalLight(0xfff2e2, 2.1 * k);
  key.position.set(-3, 4.5, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xe2ecff, 1.7 * k);
  rim.position.set(4, 2.5, -4);
  scene.add(rim);
  return { key, rim };
}

// ---------- camera paths ----------
/**
 * keys: [{ t, p: [x,y,z], q: [x,y,z] (look-at), roll?, fov? }] sorted by t.
 * Moves between keys on ease in-out; holds before the first and after the last.
 */
export function placeCamera(camera, keys, t) {
  let a = keys[0], b = keys[0], k = 0;
  if (t > keys[0].t) {
    a = b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (t < keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; k = io(seg(t, a.t, b.t)); break; }
    }
  }
  const L = (i, arr) => lerp(a[arr][i], b[arr][i], k);
  camera.position.set(L(0, "p"), L(1, "p"), L(2, "p"));
  camera.lookAt(L(0, "q"), L(1, "q"), L(2, "q"));
  const roll = lerp(a.roll || 0, b.roll || 0, k);
  if (roll) camera.rotateZ(roll);
  const fov = lerp(a.fov || 30, b.fov || 30, k);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); // so 2D labels projected this frame use this frame's camera
}

/** Screen position (px) of a world point, for labels drawn in 2D. */
const _v = new THREE.Vector3();
export function toScreen(obj, camera, local = [0, 0, 0]) {
  camera.updateMatrixWorld();
  _v.set(local[0], local[1], local[2]);
  obj.updateWorldMatrix(true, false);
  _v.applyMatrix4(obj.matrixWorld).project(camera);
  return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, z: _v.z };
}
