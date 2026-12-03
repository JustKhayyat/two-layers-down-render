// Set kit: simple people. Rounded shapes, no faces, posed by a few joint angles, so a crowd costs little and
// every figure reads clearly at any distance. pose(fig, name, phase) sets the joints; walk cycles are functions of phase.
import { THREE, mulberry32 } from "./core.js";

const SKINS = [0xe0b48f, 0xc68c65, 0x8d5a3b, 0xf0cba8, 0x6b4430, 0xd9a47c];
const TOPS = [0x2f4a6d, 0x7a2f35, 0x3c5a3a, 0xd8d2c4, 0x5a5f66, 0x9b6a2f, 0x284050, 0xb8b0a2, 0x6a3f63, 0x1e2a33];
const LEGS = [0x2a3442, 0x3a3a3a, 0x4a4033, 0x1f2328, 0x55606b, 0x3b2f2a];
const HAIRS = [0x2b1d14, 0x4a3020, 0x111111, 0x8a6a45, 0x5c5c5c, 0x3a2615];

const cache = new Map();
const mat = (c, r = 0.75) => { const k = c + ":" + r; if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r })); return cache.get(k); };
const cap = (r, len, m) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r, 0); return new THREE.Mesh(g, m); };
function joint(parent, x, y, z) { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; }

/** The film's two characters, the same everywhere they appear: person({ ...YOU }) and person({ ...SAM }).
 *  Sam's olive jacket is how we know it's Sam (on the chair, then worn on the train). */
export const YOU = { seed: 5, sleeves: true, top: 0x2f4a6d, legs: 0x2a3442, skin: 0xd9a47c, hair: 0x2b1d14 };
export const SAM = { seed: 42, sleeves: true, top: 0xd8d2c4, legs: 0x2a3442, skin: 0x8d5a3b, hair: 0x111111, longHair: true, jacket: 0x5f6e35 };

/**
 * A person about h metres tall, standing on y = 0, facing +z.
 * o: { seed, top, legs, skin, hair, h, jacket (a coat colour), hiVis (a safety vest), sleeves (forearms clothed), longHair }
 */
export function person(o = {}) {
  const R = mulberry32(o.seed ?? 1);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const skin = mat(o.skin ?? pick(SKINS), 0.6), top = mat(o.top ?? pick(TOPS)), legs = mat(o.legs ?? pick(LEGS), 0.85);
  const hair = mat(o.hair ?? pick(HAIRS), 0.9), shoe = mat(0x1c1c1c, 0.6);
  const s = (o.h ?? 1.72) / 1.72;
  const fig = new THREE.Group();
  const root = joint(fig, 0, 0.94 * s, 0); // hips
  root.scale.setScalar(s);
  fig.root = root;
  fig.hipY = 0.94 * s;
  // torso
  const spine = joint(root, 0, 0, 0);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.36, 4, 12), top);
  torso.scale.set(1.12, 1, 0.72); torso.position.y = 0.3;
  spine.add(torso);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.06, 4, 10), legs);
  pelvis.scale.set(1.1, 1, 0.75); pelvis.position.y = 0.02;
  root.add(pelvis);
  if (o.jacket || o.hiVis) {
    const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.42, 4, 12), mat(o.hiVis ? 0xd6e021 : o.jacket, o.hiVis ? 0.5 : 0.8));
    coat.scale.set(1.13, 1, 0.76); coat.position.y = o.hiVis ? 0.32 : 0.25;
    spine.add(coat);
  }
  const neck = joint(spine, 0, 0.62, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 14), skin);
  head.scale.set(0.92, 1.08, 1); head.position.y = 0.13;
  neck.add(head);
  // hair: a cap over the top, and the back of the head down to the neck (sphere phi in (pi, 2pi) is the -z half)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.111, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hair);
  hairCap.scale.set(0.95, 1.1, 1.04); hairCap.position.set(0, 0.138, -0.004);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.111, 22, 14, Math.PI, Math.PI, 0, Math.PI * (o.longHair ? 0.92 : 0.74)), hair);
  hairBack.scale.set(0.96, 1.1, 1.05); hairBack.position.set(0, 0.132, -0.006);
  neck.add(hairCap, hairBack);
  // ears and a nose, so the head has a front
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), skin); nose.scale.set(0.8, 1.2, 1); nose.position.set(0, 0.12, 0.1); neck.add(nose);
  // two small dark eyes, so a face reads as a front (a nose alone reads as the back of the head from a distance)
  const eyeM = mat(0x1d1b1a, 0.4);
  for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), eyeM); eye.scale.set(1, 1.15, 0.7); eye.position.set(sx * 0.036, 0.15, 0.093); neck.add(eye); }
  for (const sx of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), skin); ear.scale.set(0.5, 1, 0.8); ear.position.set(sx * 0.096, 0.125, -0.005); neck.add(ear); }
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), skin); nk.position.y = 0.02; neck.add(nk);
  fig.head = neck;
  // arms
  const arm = (side) => {
    const sh = joint(spine, 0.2 * side, 0.53, 0);
    const up = cap(0.048, 0.22, o.jacket || o.hiVis ? mat(o.hiVis ? 0xd6e021 : o.jacket, 0.8) : top); sh.add(up);
    const el = joint(sh, 0, -0.32, 0);
    const lo = cap(0.042, 0.2, o.jacket ? mat(o.jacket, 0.8) : o.sleeves ? top : skin); el.add(lo);
    const wrist = joint(el, 0, -0.3, 0); // where things are held
    const hand = makeHand(skin, side);
    wrist.add(hand);
    return { sh, el, wrist, hand };
  };
  fig.armL = arm(1); fig.armR = arm(-1);
  // legs
  const leg = (side) => {
    const hp = joint(root, 0.09 * side, -0.02, 0);
    const th = cap(0.068, 0.32, legs); hp.add(th);
    const kn = joint(hp, 0, -0.44, 0);
    const sh = cap(0.058, 0.33, legs); kn.add(sh);
    const ft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.24), shoe);
    ft.position.set(0, -0.45, 0.05); kn.add(ft);
    return { hp, kn };
  };
  fig.legL = leg(1); fig.legR = leg(-1);
  fig.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return fig;
}

/** A hand: palm and five fingers, curled by hand.grip(0..1). Hangs down (-y) from the wrist, palm toward -x*side. */
function makeHand(skin, side) {
  const h = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.035, 3, 8), skin);
  palm.scale.set(1.25, 1, 0.55); palm.position.y = -0.04; h.add(palm);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group(); base.position.set((-0.022 + i * 0.0145) * side, -0.078, 0); h.add(base);
    const f1 = cap(0.0075, 0.022 - Math.abs(i - 1.5) * 0.003, skin); base.add(f1);
    const mid = new THREE.Group(); mid.position.y = -0.034; base.add(mid);
    const f2 = cap(0.0068, 0.016, skin); mid.add(f2);
    fingers.push([base, mid]);
  }
  const tb = new THREE.Group(); tb.position.set(-0.028 * side, -0.035, 0.012); tb.rotation.z = -0.6 * side; h.add(tb);
  const t1 = cap(0.0085, 0.022, skin); tb.add(t1);
  const tm = new THREE.Group(); tm.position.y = -0.036; tb.add(tm);
  tm.add(cap(0.0078, 0.014, skin));
  h.grip = (k = 0.5, thumb = 0.5) => {
    for (const [b, m] of fingers) { b.rotation.x = 1.1 * k; m.rotation.x = 1.3 * k; }
    tb.rotation.x = 0.9 * thumb; tm.rotation.x = 0.6 * thumb;
  };
  h.thumb = tm;
  h.grip(0.25, 0.2);
  h.scale.setScalar(0.8);
  return h;
}

/** Joint angles in radians. name: stand | walk | sit | phoneEar | phoneLook | talk | reach. phase: walk cycle (cycles). */
export function pose(fig, name = "stand", phase = 0, amt = 1) {
  const { armL, armR, legL, legR, root, head } = fig;
  for (const j of [armL.sh, armL.el, armR.sh, armR.el, legL.hp, legL.kn, legR.hp, legR.kn, head]) j.rotation.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.position.y = fig.hipY;
  armL.sh.rotation.z = 0.08; armR.sh.rotation.z = -0.08;
  armL.el.rotation.x = -0.12; armR.el.rotation.x = -0.12;
  const w = Math.sin(phase * Math.PI * 2);
  if (name === "walk") {
    legL.hp.rotation.x = 0.45 * w * amt; legR.hp.rotation.x = -0.45 * w * amt;
    legL.kn.rotation.x = Math.max(0, -w) * 0.7 * amt; legR.kn.rotation.x = Math.max(0, w) * 0.7 * amt;
    armL.sh.rotation.x = -0.35 * w * amt; armR.sh.rotation.x = 0.35 * w * amt;
    root.position.y = fig.hipY * (1 - 0.95 * (1 - Math.cos(0.45 * w * amt))); // the hip drops as the straight stance leg tilts, so that foot stays on the ground
  }
  if (name === "sit") {
    root.position.y = fig.hipY * 0.53;
    legL.hp.rotation.x = legR.hp.rotation.x = -1.5;
    legL.kn.rotation.x = legR.kn.rotation.x = 1.5;
  }
  const phoneArm = (a, ear) => {
    if (ear) { a.sh.rotation.x = -0.35; a.sh.rotation.z = a === armR ? 0.55 : -0.55; a.el.rotation.x = -2.35; a.sh.rotation.y = a === armR ? 0.25 : -0.25; }
    else { a.sh.rotation.x = -0.55; a.el.rotation.x = -1.15; a.sh.rotation.z = a === armR ? 0.12 : -0.12; }
  };
  if (name === "phoneEar") { phoneArm(armR, true); head.rotation.z = -0.08; }
  if (name === "phoneLook") { phoneArm(armR, false); phoneArm(armL, false); head.rotation.x = 0.45; }
  if (name === "talk") { phoneArm(armR, true); armL.sh.rotation.x = -0.4 - 0.15 * w; armL.el.rotation.x = -0.9; }
  if (name === "reach") { armR.sh.rotation.x = -0.9 * amt; armR.el.rotation.x = -0.35 * amt; }
  return fig;
}

/** A crowd of n people with seeds from seed, for walking along paths. */
export function crowd(n, seed = 10, o = {}) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(person({ seed: seed + i * 7, ...o }));
  return out;
}
