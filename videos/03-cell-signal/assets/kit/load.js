// Set kit: asset loading. Everything is loaded once, before the film says it's ready.
// Models and textures are Poly Haven (CC0) in assets/ph/, the globe images NASA (public domain) in assets/nasa/.
import { THREE } from "./core.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/loaders/GLTFLoader.js/+esm";
import { HDRLoader } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/loaders/HDRLoader.js/+esm";

const gltf = new GLTFLoader();
const tl = new THREE.TextureLoader();
const hl = new HDRLoader();
export const A = { model: {}, tex: {}, img: {}, hdr: {} };

/** list: { models: [ids], tex: [ids], img: {key: path}, hdr: {key: path} } */
export async function loadAll(list) {
  const jobs = [];
  for (const id of list.models || []) {
    jobs.push(gltf.loadAsync(`assets/ph/models/${id}/${id}.gltf`).then((g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      A.model[id] = g.scene;
    }));
  }
  for (const id of list.tex || []) {
    const set = (A.tex[id] = {});
    for (const [k, suf, srgb] of [["map", "diff", true], ["normalMap", "nor", false], ["arm", "arm", false]]) {
      jobs.push(tl.loadAsync(`assets/ph/tex/${id}/${id}_${suf}.jpg`).then((t) => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        set[k] = t;
      }).catch(() => {}));
    }
  }
  for (const [k, p] of Object.entries(list.img || {})) {
    jobs.push(tl.loadAsync(p).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; A.img[k] = t; }));
  }
  for (const [k, p] of Object.entries(list.hdr || {})) {
    jobs.push(hl.loadAsync(p).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; A.hdr[k] = t; }));
  }
  await Promise.all(jobs);
  return A;
}

/** A copy of a loaded model (geometry and materials shared), scaled by s. */
export function model(id, s = 1) {
  const m = A.model[id].clone(true);
  m.scale.setScalar(s);
  return m;
}

/**
 * A Poly Haven surface as a standard material. tile: metres one texture repeat covers (geometry UVs are in metres
 * when made with the kit's helpers; otherwise pass repeat [u, v]). o: extra material options (color tint etc.).
 */
export function surf(id, tile = 2, o = {}) {
  const T = A.tex[id];
  const { repeat, metal, normal, color, ...rest } = o;
  const rep = repeat || [1 / tile, 1 / tile];
  const c = (t) => { if (!t) return null; const x = t.clone(); x.repeat.set(rep[0], rep[1]); x.needsUpdate = true; return x; };
  const arm = c(T.arm);
  const mat = new THREE.MeshStandardMaterial({
    map: c(T.map), normalMap: c(T.normalMap), roughnessMap: arm, metalnessMap: metal ? arm : null,
    roughness: 1, metalness: metal ? 1 : 0, color: color ?? 0xffffff, ...rest,
  });
  if (normal !== undefined) mat.normalScale.set(normal, normal);
  return mat;
}

/** Plain lit colour. */
export const flat = (color, rough = 0.7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
