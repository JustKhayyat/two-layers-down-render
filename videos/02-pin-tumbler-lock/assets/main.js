// The director: builds both worlds once, then each frame hands render(t) to the scene that owns t.
// Worlds: the front door (a real place, for the hook and the ending) and the studio lock (the cutaway).
// Layers, back to front: door (WebGL) < #back 2D (full-screen quad) < lock (WebGL) < #front 2D (DOM canvas).
import { THREE, W, H, makeRenderer, studioEnv, addStudioLights } from "./lib/core.js";
import { D, LM, buildLock, buildKey, buildTension, buildPick, driverGeo, spoolGeo, serratedGeo, mushroomGeo, mesh } from "./lib/lock.js";
import { buildDoor } from "./lib/door.js";
import s01 from "./scenes/01-cold-open.js";
import s02 from "./scenes/02-surface.js";
import s03 from "./scenes/03-shear-line.js";
import s04 from "./scenes/04-history.js";
import s05 from "./scenes/05-flaw.js";
import s06 from "./scenes/06-security-pins.js";
import s07 from "./scenes/07-other-ways.js";
import s08 from "./scenes/08-burglars.js";
import s09 from "./scenes/09-ending.js";

const host = window.__hp;
const C = window.CUES;
const renderer = makeRenderer(document.getElementById("gl"));
export const BIT = [3, 6, 2, 8, 4], WRONG = [5, 3, 6, 4, 7], BUMP = [9, 9, 9, 9, 9];

// ---------- the door ----------
const doorScene = new THREE.Scene();
doorScene.environment = studioEnv(renderer, 0.5);
doorScene.environmentIntensity = 0.7;
const sun = new THREE.DirectionalLight(0xfff0dc, 1.6);
sun.position.set(-2000, 3000, 4000);
doorScene.add(sun, new THREE.HemisphereLight(0xdfe8f0, 0x8a8070, 0.6));
const door = buildDoor();
doorScene.add(door.group);
const brassKey = new THREE.MeshStandardMaterial({ color: 0xb8975e, metalness: 1, roughness: 0.32 });
/** Things that go into the deadbolt's keyway, in its plug's frame (keyway along -z, pins up). */
function intoDoor(obj) { obj.rotation.y = Math.PI / 2; door.bolt.plug.add(obj); return obj; }
const doorKey = new THREE.MeshStandardMaterial({ color: 0xdcdad2, metalness: 0.75, roughness: 0.28 }); // reads as nickel against the dark door
const dkey = buildKey(BIT, doorKey); intoDoor(dkey.group);
const dwrong = buildKey(WRONG, brassKey); intoDoor(dwrong.group);
const dtension = buildTension(); dtension.group.scale.y = -1; intoDoor(dtension.group);
const dpick = buildPick(); intoDoor(dpick.group);

// ---------- the lock, in the studio ----------
const lockScene = new THREE.Scene();
lockScene.environment = studioEnv(renderer, 0.45);
lockScene.environmentIntensity = 0.85;
addStudioLights(lockScene);
const lock = buildLock(BIT);
lockScene.add(lock.group);
const key = buildKey(BIT);
const wrongKey = buildKey(WRONG, brassKey);
const bumpKey = buildKey(BUMP);
lock.plug.add(key.group, wrongKey.group, bumpKey.group);
const tension = buildTension();
tension.group.scale.y = -1;
lock.plug.add(tension.group);
const pick = buildPick();
lock.group.add(pick.group);
// the security pin line-up
const lineup = new THREE.Group();
const pinGeos = [driverGeo(), spoolGeo(), serratedGeo(), mushroomGeo()];
const lineupPins = pinGeos.map((g, i) => { const m = mesh(g, LM.driver); m.position.set(-10.5 + i * 7, 0, 0); lineup.add(m); return m; });
lockScene.add(lineup);

const camera = new THREE.PerspectiveCamera(30, W / H, 1, 30000);

const back = document.createElement("canvas");
back.width = W; back.height = H;
const bctx = back.getContext("2d");
const backTex = new THREE.CanvasTexture(back);
backTex.colorSpace = THREE.SRGBColorSpace;
const overlay = new THREE.Scene();
overlay.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: backTex, transparent: true, depthTest: false, toneMapped: false })));
const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fctx = document.getElementById("front").getContext("2d");

const KEYPIN = new THREE.Color(0xc9a868), DRIVER = new THREE.Color(0xb4b9bf);
const stage = {
  THREE, C, renderer, camera, bctx, fctx, D,
  door, dkey, dwrong, dtension, dpick,
  lock, key, wrongKey, bumpKey, tension, pick, lineup, lineupPins, pinGeos,
  BIT, WRONG, BUMP, world: null,
  /** Tint a stack: key pin toward orange, driver toward teal (0..1 each). */
  tint(st, kk, kd) {
    st.keyPin.material.color.copy(KEYPIN).lerp(new THREE.Color(0xe4570f), kk * 0.85);
    st.driver.material.color.copy(DRIVER).lerp(new THREE.Color(0x0e8a84), kd * 0.85);
  },
};
const scenes = [s01, s02, s03, s04, s05, s06, s07, s08, s09];
for (const s of scenes) s.build && s.build(stage);

/** Defaults every scene starts from, so no state leaks between scenes. */
function reset() {
  stage.world = null;
  door.swing.rotation.y = 0;
  door.bolt.plug.rotation.z = 0;
  for (const o of [dkey.group, dwrong.group, dtension.group, dpick.group]) { o.visible = false; o.position.set(0, 0, 0); }
  dpick.group.rotation.set(0, Math.PI / 2, 0);
  lock.group.visible = true;
  lock.group.position.set(0, 0, 0);
  lock.group.rotation.set(0, 0, 0);
  lock.housing.position.set(0, 0, 0);
  lock.plug.position.set(0, 0, 0);
  lock.plug.rotation.set(0, 0, 0);
  for (const k of [key, wrongKey, bumpKey]) { k.group.visible = false; k.group.position.set(-60, 0, 0); }
  tension.group.visible = false; tension.group.position.set(-1.2, D.KEYWAY_BOTTOM + 1.45, 0);
  pick.group.visible = false; pick.group.position.set(0, 0, 0); pick.group.rotation.set(0, 0, 0);
  lineup.visible = false;
  for (const st of lock.stacks) {
    if (st.driverLen !== D.DRIVER || st.driver.geometry !== st.baseDriverGeo) st.setDriverGeo(st.baseDriverGeo);
    stage.tint(st, 0, 0);
    st.keyPin.position.z = st.driver.position.z = st.spring.position.z = 0;
    st.setPins(D.REST);
  }
  bctx.clearRect(0, 0, W, H);
  fctx.clearRect(0, 0, W, H);
}
for (const st of lock.stacks) st.baseDriverGeo = st.driver.geometry;

host.render = (t) => {
  reset();
  stage.t = t;
  const i = scenes.findIndex((sc) => t < sc.to);
  const s = scenes[i < 0 ? scenes.length - 1 : i];
  if (s.drift) {
    // a slow push-in across the whole scene, so diagrams never sit dead still
    const from = i > 0 ? scenes[i - 1].to : 0;
    const k = 1 + 0.035 * Math.min(1, Math.max(0, (t - from) / (s.to - from)));
    fctx.setTransform(k, 0, 0, k, 960 * (1 - k), 560 * (1 - k));
  }
  s.render(t, stage);
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  backTex.needsUpdate = true;
  renderer.clear();
  const w = stage.world;
  if (w === "door") {
    camera.near = 5; camera.far = 30000; camera.updateProjectionMatrix();
    renderer.render(doorScene, camera);
  }
  renderer.render(overlay, flatCam);
  renderer.clearDepth();
  if (w === "lock") {
    camera.near = 1; camera.far = 3000; camera.updateProjectionMatrix();
    renderer.render(lockScene, camera);
  }
};

document.fonts.ready.then(() => {
  host.render(0);
  host.ready();
});
