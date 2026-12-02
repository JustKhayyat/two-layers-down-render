// The director: builds the shared world once, then each frame hands render(t) to the scene that owns t.
import { THREE, W, H, makeRenderer, studioEnv, addStudioLights } from "./lib/core.js";
import { buildHeadphones, buildCabin, explode } from "./lib/parts.js";
import s01 from "./scenes/01-cold-open.js";
import s02 from "./scenes/02-surface.js";
import s03 from "./scenes/03-trick.js";

const host = window.__hp;
const C = window.CUES;
const renderer = makeRenderer(document.getElementById("gl"));

// Worlds: the cabin (behind), a 2D layer drawn as a full-screen quad, then the headphones (in front).
const cabinScene = new THREE.Scene();
cabinScene.environment = studioEnv(renderer, 0.6);
const ck = new THREE.DirectionalLight(0xfff2e2, 1.2);
ck.position.set(-3, 4, 5);
cabinScene.add(ck);
cabinScene.add(new THREE.HemisphereLight(0xfff6e8, 0x8a8478, 0.5));
const cabin = buildCabin();
cabinScene.add(cabin.group);

const mainScene = new THREE.Scene();
mainScene.environment = studioEnv(renderer, 0.45);
mainScene.environmentIntensity = 0.85;
addStudioLights(mainScene);
const hp = buildHeadphones();
mainScene.add(hp.rig);

const camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 100);

const back = document.createElement("canvas");
back.width = W; back.height = H;
const bctx = back.getContext("2d");
const backTex = new THREE.CanvasTexture(back);
backTex.colorSpace = THREE.SRGBColorSpace;
const overlay = new THREE.Scene();
overlay.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: backTex, transparent: true, depthTest: false, toneMapped: false })));
const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fctx = document.getElementById("front").getContext("2d");

const stage = { THREE, C, renderer, camera, cabin, hp, mainScene, cabinScene, bctx, fctx, explode };
const scenes = [s01, s02, s03];
for (const s of scenes) s.build && s.build(stage);

/** Defaults every scene starts from, so no state leaks between scenes. */
function reset() {
  hp.rig.visible = true;
  hp.rig.position.set(0, 0, 0);
  hp.rig.rotation.set(0, 0, 0);
  hp.rig.scale.setScalar(1);
  hp.rest.visible = true;
  hp.rest.position.set(0, 0, 0);
  explode(hp.left.parts, 0);
  cabin.setOpacity(0);
  bctx.clearRect(0, 0, W, H);
  fctx.clearRect(0, 0, W, H);
}

host.render = (t) => {
  reset();
  const s = scenes.find((sc) => t < sc.to) || scenes[scenes.length - 1];
  s.render(t, stage);
  backTex.needsUpdate = true;
  renderer.clear();
  if (cabin.group.visible) renderer.render(cabinScene, camera);
  renderer.render(overlay, flatCam);
  renderer.clearDepth();
  if (hp.rig.visible) renderer.render(mainScene, camera);
};

document.fonts.ready.then(() => {
  host.render(0);
  host.ready();
});
