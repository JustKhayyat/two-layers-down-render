// Shots in the history worlds (owner: history): St. Louis 1946 (S070-S072), Manhattan at night in the late 1960s
// (S073-S074), the 1947 Bell Labs desk (S075-S077, S138), the 1970s switching room (S139), the 1972 drafting
// table (S140-S141), New York on 3 April 1973 (S142-S148, S150-S152, S154-S157) and Joel Engel's office (S149, S153).
// World state that a camera follows (Cooper's pose, the taxi, the car with a car phone) is set inside cam(),
// which runs before do(); everything is a function of t.
import { THREE, move, orbit, clamp, lerp, sm, seg, deg, ORANGE } from "../kit/core.js";
import { pose } from "../kit/people.js";
import { COOPER, BS_SRC, cooperPose, placeMic, standFacing } from "../places/history/midtown.js";

const V3 = (a) => new THREE.Vector3(...a);
const L3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const plus = (p, ...terms) => { const o = [...p]; for (const [v, s] of terms) { o[0] += v[0] * s; o[1] += v[1] * s; o[2] += v[2] * s; } return o; };
const onObj = (obj, p) => { obj.updateWorldMatrix(true, false); return obj.localToWorld(V3(p)).toArray(); };
/** A figure's forward and right (its own right hand side) on the ground. */
const frame = (fig) => { const a = fig.rotation.y; return { f: [Math.sin(a), 0, Math.cos(a)], r: [-Math.cos(a), 0, Math.sin(a)] }; };
const UP = [0, 1, 0];
const phoneMid = (W) => onObj(W.brick, [0, 0.12, 0]);
const phoneTop = (W) => onObj(W.brick, [0, 0.29, -0.015]);
const headOf = (fig) => fig.head.getWorldPosition(new THREE.Vector3()).toArray();
const hideLane = (W, lane) => { for (const v of W.traffic) if (Math.abs(v.lane - lane) < 0.1) v.visible = false; };

// ---------- St. Louis, 1946 ----------
const c070 = move({ p: [[300, 250, 260], [420, 180, 130], [488, 142, 52]], q: [[550, 70, -36], [550, 100, -36], [550, 116, -36]], fov: [44, 38] });
const c071 = move({ p: [[3.0, 1.45, 8.7], [10.5, 1.6, 8.5]], q: [[80, 8, 0], [550, 80, -30]], fov: [42, 38] });
const c072 = move({ p: [[5.2, 2.05, 7.4], [8.1, 1.7, 5.95]], q: [[10.4, 0.95, 4.75], [10.25, 0.82, 4.75]], fov: [44, 40] });
/** Hide the walkers on the south pavement near the hero car (the camera stands there). */
const clearSouth = (W) => { for (const p of W.people) if (p.lane > 0 && p.position.x > -12 && p.position.x < 26) p.visible = false; };

// ---------- Manhattan at night, late 1960s ----------
const c073 = move({ p: [[0, 48, 330], [1.5, 38, 230], [3, 30, 125]], q: [[10, 70, -300], [20, 66, -300], [30, 58, -300]], fov: [46, 42] });
/** Three cars on the avenue ahead, the same three in every frame of the shot (chosen from its start and end times), preferably in different lanes. */
function pick3(W, S) {
  // spread down the avenue (near, middle, far, judged where they are when the shot ends), so the links fan out;
  // ahead of the camera the whole shot (it ends at z = 125) and not wrapping round the avenue's loop meanwhile
  const T = S.t1 - S.t0;
  const c = W.traffic.map((v) => ({ v, a: W.trafficZ(v, S.t0), z: W.trafficZ(v, S.t1) }))
    .filter((o) => o.a < 290 && o.z < 80 && o.z > -300 && Math.abs(o.a - o.z - o.v.speed * T) < 1);
  const out = [], lanes = new Set();
  for (const want of [50, -50, -175]) {
    const by = (o) => Math.abs(o.z - want) + (lanes.has(o.v.lane) ? 25 : 0);
    const o = c.filter((o) => !out.includes(o.v)).sort((a, b) => by(a) - by(b))[0];
    if (o) { out.push(o.v); lanes.add(o.v.lane); }
  }
  return out;
}
// alongside the waiting cars at window height, looking in at the drivers (their handsets are on this side)
const c074 = move({ p: [[6.4, 1.3, -42.3], [6.2, 1.28, -55.5]], q: [[9.3, 1.12, -43.5], [9.3, 1.1, -56.7]], fov: [44, 42] }); // driver to driver: three cars

// ---------- Bell Labs, 1947 ----------
const c075 = move({ p: [[1.3, 2.6, 0.9], [0.45, 1.5, -0.72]], q: [[0, 0.72, -2.0], [0.06, 0.8, -1.9]], fov: [50, 46] });

// ---------- New York, 3 April 1973 ----------
// down over Sixth Avenue itself (x = 0, open between the buildings) to Cooper on the west pavement
const c142 = move({ p: [[260, 640, 860], [0, 200, 380], [-2, 15, 40]], q: [[0, 0, -160], [-4, 20, -40], [-13, 2, 0]], fov: [44, 40] });
const c143 = orbit([-13.3, 1.15, 0.2], 5.6, 0.45, 15, 68, { r1: 4.6, h1: 0.35, fov: 42, fov1: 40 });
/** The later-day sun: low in the west, warm. */
function lateSun(W) { const el = deg(17), az = deg(256); W.sun.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); W.sun.color.setHex(0xffc890); W.sun.intensity = 2.3; }
/** Cooper and the reporters later that day: talking on the kerb, then he steps off it into the road (S154, S155). */
function laterGroup(W, t, C) {
  const step = C.s154_step;
  const turn = sm(clamp((t - step + 0.4) / 0.8)), u = clamp((t - step - 0.2) / 1.9);
  const x = lerp(-12.2, -9.95, sm(u)), z = lerp(0.4, 0.3, u), y = 0.15 * (1 - sm(clamp((x + 11.15) / 0.35))); // down off the kerb (x = -11)
  W.cooper.position.set(x, y, z); W.cooper.rotation.y = deg(lerp(-170, -270, turn));
  const walking = u > 0 && u < 1;
  cooperPose(W, { body: walking ? "walk" : "talk", phone: "show", ph: walking ? u * 2.2 : t * 0.9 });
  const [rep, rep2, rep3] = W.reporters;
  rep.visible = rep2.visible = rep3.visible = true;
  standFacing(rep, -12.6, -0.55, x, z); standFacing(rep2, -13.4, -0.85, x, z); standFacing(rep3, -11.75, -1.4, x, z);
  pose(rep, "stand"); rep.armR.sh.rotation.set(-1.05, 0.25, 0.12); rep.armR.el.rotation.set(-0.35, 0, 0);
  pose(rep2, "stand"); rep2.armL.sh.rotation.set(-0.55, 0.3, 0.1); rep2.armL.el.rotation.set(-1.2, 0, 0); rep2.armR.sh.rotation.set(-0.5, -0.2, -0.1); rep2.armR.el.rotation.set(-1.25, 0, 0); rep2.head.rotation.x = 0.3;
  pose(rep3, "stand"); for (const a of [rep3.armL, rep3.armR]) { a.sh.rotation.set(-1.15, 0, a === rep3.armL ? -0.45 : 0.45); a.el.rotation.set(-1.6, 0, 0); }
  W.watchers.forEach((w) => { w.visible = false; });
  placeMic(W);
}
/** The taxi in the kerb lane by the hotel (x = -9): it brakes hard from 12 m/s (43 km/h) and stops 1 m short of Cooper. */
function taxiAt(W, t, t0) {
  const tau = t - t0, tb = 0.55, v0 = 12, a = 8, tStop = tb + v0 / a, dBrake = (v0 * v0) / (2 * a);
  const zStop = W.cooper.position.z + 1.25 + 2.75; // bumper 1 m in front of him (his body is ~0.25 m deep)
  let z, dist, pitch = 0;
  if (tau < tb) { z = zStop + dBrake + v0 * (tb - tau); dist = v0 * tau; }
  else if (tau < tStop) { const s = tau - tb; z = zStop + dBrake - (v0 * s - 0.5 * a * s * s); dist = v0 * tb + (v0 * s - 0.5 * a * s * s); pitch = -0.035 * sm(clamp(s / 0.25)); }
  else { const s = tau - tStop; z = zStop; dist = v0 * tb + dBrake; pitch = -0.035 * Math.cos(9 * s) * Math.exp(-4 * s); }
  const T = W.taxi;
  T.group.visible = true; T.group.position.set(-9.0, 0, z); T.group.rotation.y = Math.PI / 2; T.roll(dist); T.pitch(pitch);
  T.group.updateMatrixWorld(true);
  return { z, front: z - 2.75, stopped: tau >= tStop, tStop: t0 + tStop };
}

const SHOTS = [
  // =============================== St. Louis, 1946 ===============================
  { id: "S070", place: "stlouis",
    cam: (k) => c070(k),
    do(S, W) { W.sun.focus([430, 60, 0], 260); },
    after(S) { S.place("St. Louis, 1946", S.in(0.35)); } },
  { id: "S071", place: "stlouis",
    cam: (k) => c071(k),
    do(S, W, k) {
      clearSouth(W);
      const r = lerp(8, 560, sm(seg(k, 0.12, 1)));
      W.ring.position.set(...W.MASTTOP); W.ring.set(r, 0.95 * Math.min(1, seg(k, 0.05, 0.2) * 1));
      W.sun.focus([30, 5, 2], 60);
    } },
  { id: "S072", place: "stlouis",
    cam: (k) => c072(k),
    do(S, W, k) {
      clearSouth(W);
      W.car.lid.open(sm(seg(k, 0.06, 0.38)));
      W.valves.emissiveIntensity = 1.1 + 0.5 * sm(seg(k, 0.3, 0.6));
      W.sun.focus([11, 1, 4.75], 8);
    },
    after(S) { S.badge("≈ 36 kg", "", S.in(1.2)); } },

  // =============================== Manhattan, late 1960s, night ===============================
  { id: "S073", place: "manhattan", cullR: 150, cullT: 660,
    cam: (k) => c073(k),
    do(S, W, k, t) {
      const cars = pick3(W, S);
      cars.forEach((v, i) => {
        const a = sm(seg(k, 0.12 + i * 0.12, 0.3 + i * 0.12));
        const p = [v.position.x, 1.6, v.position.z];
        W.links[i].set(W.TX_TOP, p, 0.95 * a, ((t * 0.45 + i * 0.33) % 1), 1.8);
      });
      W.sun.focus([0, 40, 0], 400);
    },
    after(S) { S.place("Manhattan, late 1960s", S.in(0.4)); } },
  { id: "S074", place: "manhattan",
    cam: (k) => c074(k),
    do(S, W) { hideLane(W, 5.4); W.sun.focus([9, 1, -60], 40); },
    after(S) { S.badge("3 calls at once", "", S.in(1.0)); } },

  // =============================== Bell Labs, 1947 ===============================
  { id: "S075", place: "bell47",
    cam: (k) => c075(k),
    after(S) { S.place("Bell Labs, 1947", S.in(0.3)); } },
  { id: "S076", place: "bell47",
    cam(k, t, S, W) {
      const title = onObj(W.memo.mesh, W.memo.title), mid = onObj(W.memo.mesh, [0, 0.02, 0]);
      return move({ p: [plus(mid, [[1, 0, 0], 0.25], [UP, 0.5], [[0, 0, 1], 0.42]), plus(title, [[0.03, 0, 0], 1], [UP, 0.24], [[0, 0, 1], 0.17])], q: [mid, plus(title, [[0, 0, 1], 0.03])], fov: [44, 40] })(k);
    },
    after(S, W, k, t) {
      const title = onObj(W.memo.mesh, W.memo.title);
      S.tag("Mobile Telephony – Wide Area Coverage · 11 Dec 1947", title, -260, -230, seg(t, S.C.s076_memo - 0.4, S.C.s076_memo + 0.4));
    } },
  { id: "S077", place: "bell47",
    cam(k, t, S, W) {
      const title = onObj(W.memo.mesh, W.memo.title), sk = onObj(W.memo.mesh, W.memo.sketch);
      return move({ p: [plus(title, [UP, 0.24], [[0, 0, 1], 0.14]), plus(sk, [UP, 0.3], [[0, 0, 1], 0.1])], q: [plus(title, [[0, 0, 1], 0.03]), sk], fov: [40, 40] })(k);
    } },

  // =============================== Bell Labs, 1947 again: the car crosses cells ===============================
  { id: "S138", place: "bell47",
    cam(k, t, S, W) {
      const memo = onObj(W.memo.mesh, [0, 0, 0]), pad = onObj(W.hex.mesh, W.hex.cellPx(W.hex.A).map((v, i) => (i === 2 ? 0 : v)));
      const padB = onObj(W.hex.mesh, W.hex.cellPx(W.hex.B).map((v, i) => (i === 2 ? 0 : v)));
      const mid = L3(pad, padB, 0.62); // both cells in frame, the car ending in the second
      return move({ p: [plus(memo, [UP, 0.46], [[0, 0, 1], 0.36], [[-1, 0, 0], 0.12]), plus(mid, [UP, 0.4], [[0, 0, 1], 0.24])], q: [memo, mid], fov: [44, 38] })(k);
    },
    do(S, W, k) { W.hex.draw(sm(seg(k, 0.22, 0.88))); } },

  // =============================== Bell Labs, 1970s switching room ===============================
  { id: "S139", place: "bellswitch",
    cam: move({ p: [[-0.35, 1.6, 3.6], [-0.42, 1.5, -1.7]], q: [[0.1, 1.45, -6], [0.2, 1.35, -12]], fov: [50, 46] }),
    after(S) { S.place("Bell Labs, 1970s switching room", S.in(0.3)); } },

  // =============================== Bell Labs, 1972: the patent drawing ===============================
  { id: "S140", place: "bell72",
    cam(k, t, S, W) {
      const c = W.patentPoint(512, 640);
      return move({ p: [[0.7, 2.5, 0.7], plus(c, [UP, 0.62], [[0, 0, 1], 0.72], [[1, 0, 0], 0.1])], q: [[0, 0.95, -1.7], c], fov: [50, 42] })(k);
    },
    do(S, W, k) { W.patent.draw(lerp(0.1, 0.22, k), 0, 0); },
    after(S) { S.place("Bell Labs, 1972", S.in(0.3)); } },
  { id: "S141", place: "bell72",
    cam(k, t, S, W) {
      const c = W.patentPoint(512, 640), car = onObj(W.patent.mesh, W.patent.carPx(0.5));
      return move({ p: [plus(c, [UP, 0.6], [[0, 0, 1], 0.68], [[1, 0, 0], 0.1]), plus(car, [UP, 0.36], [[0, 0, 1], 0.38], [[1, 0, 0], 0.02])], q: [c, L3(c, car, 0.7)], fov: [42, 38] })(k);
    },
    do(S, W, k, t) {
      const nx = S.C.s141_next;
      const kc = clamp(0.5 + (t - nx - 0.5) * 0.09, 0.22, 0.8);
      W.patent.draw(kc, sm(seg(k, 0.05, 0.28)), sm(clamp((t - nx - 0.3) / 0.9)));
    },
    after(S) { S.badge("US 3,663,762 · 1972", "", S.in(0.8)); } },

  // =============================== New York, 3 April 1973 ===============================
  { id: "S142", place: "nyc73", cullR: 160,
    cam: (k) => c142(k),
    do(S, W, k) { W.sun.focus(L3([0, 30, -60], [-10, 10, 0], k), lerp(700, 110, sm(k))); },
    after(S) { S.place("New York, 3 April 1973", S.in(0.35)); } },
  { id: "S143", place: "nyc73",
    cam: (k) => c143(k),
    do(S, W) { W.sun.focus([-12, 2, 0], 30); },
    after(S) { S.place("Sixth Avenue, 1973", S.in(0.4)); } },
  { id: "S144", place: "nyc73",
    cam(k, t, S, W) {
      const { f, r } = frame(W.cooper), m = phoneMid(W);
      return move({ p: [plus(m, [f, 1.7], [r, 0.55], [UP, 0.15]), plus(m, [f, 0.62], [r, 0.16], [UP, 0.03])], q: [plus(m, [UP, 0.1]), m], fov: [40, 36] })(k);
    },
    do(S, W) { W.sun.focus([-13, 1.5, 0], 6); },
    after(S, W, k) {
      const { f } = frame(W.cooper);
      S.tag("≈ 25 cm", plus(phoneMid(W), [f, 0.03]), -300, -90, seg(k, 0.35, 0.6));
    } },
  { id: "S145", place: "nyc73",
    cam(k, t, S, W) {
      const m = phoneMid(W), a = (W.cooper.rotation.y * 180) / Math.PI;
      return orbit(m, 0.78, 0.06, a - 75, a + 5, { fov: 38, fov1: 36 })(k);
    },
    do(S, W) { W.sun.focus([-13, 1.5, 0], 6); },
    after(S) { S.badge("1.1 kg · ≈ 20 min", "", S.in(0.8)); } },
  { id: "S146", place: "nyc73", cullR: 120,
    cam: move({ p: [[7.5, 5, 4], [9, 42, 6], [9.5, 84, 3.5]], q: [[17, 28, -8], [17.5, 58, -8], [18.4, 79, -8]], fov: [46, 42] }),
    do(S, W, k, t) {
      const a = sm(seg(k, 0.45, 0.75));
      W.links[3].set(BS_SRC, phoneTop(W), a, ((t * 0.6) % 1), 0.06);
      W.sun.focus([10, 60, -5], 70);
    },
    after(S) { S.place("A Manhattan rooftop, 1973", S.in(0.35)); } },
  { id: "S147", place: "nyc73",
    cam(k, t, S, W) {
      cooperPose(W, { phone: "look", dial: t });
      const { f, r } = frame(W.cooper), m = phoneMid(W), h = headOf(W.cooper);
      return move({ p: [plus(h, [f, 2.3], [r, 1.0], [UP, 0.1]), plus(m, [f, 0.75], [r, 0.4], [UP, 0.28])], q: [L3(h, m, 0.5), plus(m, [UP, 0.02])], fov: [40, 36] })(k);
    },
    do(S, W) { placeMic(W); W.sun.focus([-13, 1.5, 0], 6); } },
  { id: "S148", place: "nyc73",
    cam(k, t, S, W) {
      cooperPose(W, { phone: "ear", grin: sm(seg(k, 0.15, 0.7)) });
      const { f, r } = frame(W.cooper), h = headOf(W.cooper);
      return move({ p: [plus(h, [f, 1.9], [r, -0.1], [UP, 0.0]), plus(h, [f, 1.2], [r, 0.13], [UP, 0.1])], q: [plus(h, [UP, 0.0]), plus(h, [r, 0.07], [UP, 0.05])], fov: [40, 36] })(k);
    },
    do(S, W) { placeMic(W); W.sun.focus([-13, 1.5, 0], 6); } },
  { id: "S150", place: "nyc73",
    cam(k, t, S, W) {
      const cp = W.carPhone, z = 70 - 9 * (t - S.t0);
      cp.group.position.set(9.0, 0, z); cp.roll(9 * (t - S.t0)); cp.group.updateMatrixWorld(true);
      return { p: [6.0, 1.42, z + lerp(1.7, 0.2, k)], q: [8.7, 1.25, z - 0.35 - 0.6 * k], fov: 44 };
    },
    do(S, W) { hideLane(W, 5.4); const z = W.carPhone.group.position.z; for (const v of W.traffic) if (Math.abs(v.lane - 1.8) < 0.1 && Math.abs(v.position.z - z) < 8) v.visible = false; W.sun.focus([8, 1, W.carPhone.group.position.z], 12); },
    after(S) { S.place("Manhattan, 1973", S.in(0.25)); } },
  { id: "S151", place: "nyc73",
    cam(k, t, S, W) {
      const z = 2.2 - 1.25 * (t - S.t0);
      W.cooper.position.set(COOPER[0], 0.15, z); W.cooper.rotation.y = Math.PI;
      cooperPose(W, { body: "walk", phone: "ear", ph: (1.25 * (t - S.t0)) / 1.45 });
      return { p: [-11.7, 1.6, z - 2.9 + 0.5 * k], q: [-13.6, 1.45, z], fov: 42 };
    },
    do(S, W) { W.reporter.visible = false; W.mic.visible = false; W.watchers.forEach((w) => { w.visible = false; }); W.sun.focus([-13, 1, W.cooper.position.z], 10); } },
  { id: "S152", place: "nyc73",
    cam(k, t, S, W) {
      cooperPose(W, { body: "talk", phone: "ear", ph: t * 0.8 });
      return orbit([COOPER[0], 1.5, COOPER[2]], 2.9, 0.1, -5, 65, { fov: 40 })(k);
    },
    do(S, W) { placeMic(W); W.sun.focus([-13, 1.5, 0], 8); } },
  { id: "S154", place: "nyc73",
    cam(k, t, S, W) {
      laterGroup(W, t, S.C); lateSun(W);
      return move({ p: [[-7.4, 0.55, 4.4], [-7.7, 0.6, 2.6]], q: [[-12.4, 1.2, -0.4], [-11.0, 1.15, 0.0]], fov: [42, 40] })(k);
    },
    do(S, W) { hideLane(W, -5.4); W.sun.focus([-11, 1, 0], 14); },
    after(S) { S.place("Sixth Avenue, later that day", S.in(0.35)); } },
  { id: "S155", place: "nyc73",
    cam(k, t, S, W) {
      laterGroup(W, t, S.C); lateSun(W);
      const c = W.cooper.position.toArray(), tx = taxiAt(W, t, S.t0);
      const tau = t - S.t0, w = sm(clamp((tau - 0.08) / 0.4));
      const coop = [c[0], 1.2, c[2]], taxi = [-9.0, 1.0, tx.front + 0.8];
      const both = [-9.4, 1.0, (c[2] + tx.front) / 2];
      const q = tau < 1.3 ? L3(coop, taxi, w) : L3(taxi, both, sm(clamp((tau - 1.3) / 0.8)));
      return { p: [-4.3 - 0.4 * k, 1.25, -2.2 + 0.6 * k], q, fov: lerp(40, 36, k) };
    },
    do(S, W, k, t) {
      hideLane(W, -5.4);
      const tau = t - S.t0;
      if (tau > 1.25) cooperPose(W, { body: "stand", phone: "show", lean: sm(clamp((tau - 1.25) / 0.35)) });
      W.sun.focus([-9, 1, 3], 14);
    } },
  { id: "S156", place: "nyc73", cullR: 160,
    cam: move({ p: [[-30, 260, 330], [-50, 1150, 950]], q: [[-20, 0, -40], [-60, 0, -380]], fov: [46, 46] }),
    do(S, W, k) {
      W.hc.visible = true; W.siteMasts.visible = true;
      const R = lerp(150, 2600, sm(seg(k, 0.0, 0.85)));
      const o = W.hc.position, cx = COOPER[0] - o.x, cz = COOPER[2] - o.z;
      for (const c of W.hc.cells) { const d = Math.hypot(c.x - cx, c.z - cz), a = clamp((R - d) / 350); c.set(0.3 * a, 0.75 * a); }
      W.siteMarks.material.opacity = sm(seg(k, 0.2, 0.7));
      for (const p of W.people) p.visible = false;
      W.sun.focus([-60, 60, -250], 1100);
    } },
  { id: "S157", place: "nyc73",
    cam(k, t, S, W) {
      const { f, r } = frame(W.cooper), m = phoneMid(W);
      return move({ p: [plus(m, [f, 1.25], [r, 0.4], [UP, 0.12]), plus(m, [f, 0.42], [r, 0.08], [UP, 0.03])], q: [plus(m, [UP, 0.05]), m], fov: [38, 34] })(k);
    },
    do(S, W) { placeMic(W); W.sun.focus([-13, 1.5, 0], 6); } },

  // =============================== Bell Labs, 1973: Joel Engel ===============================
  { id: "S149", place: "bell73",
    cam: move({ p: [[1.05, 1.62, 4.6], [0.95, 1.55, 2.0], [0.45, 1.45, 0.3]], q: [[0.7, 1.3, -1.0], [0.3, 1.2, -1.8], [0, 1.15, -2.0]], fov: [48, 44] }),
    do(S, W, k, t) { const pick = sm(seg(k, 0.42, 0.9)); W.call(pick, pick < 0.25, t); },
    after(S, W, k) {
      S.place("Bell Labs, 1973", S.in(0.3));
      S.tag("Joel Engel, Bell Labs", W.engel.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0)).toArray(), 220, -190, seg(k, 0.5, 0.75));
    } },
  { id: "S153", place: "bell73",
    cam: move({ p: [[0.6, 1.45, 0.35], [0.22, 1.32, -0.8]], q: [[0, 1.2, -2.1], [0, 1.3, -2.15]], fov: [44, 36] }),
    do(S, W, k, t) { W.call(1, false, t); } },
];

// In the city, walkers far from the camera are specks and cost draw calls: hide them (traffic beyond 3x that, or cullT).
for (const s of SHOTS) if (s.place === "nyc73" || s.place === "manhattan" || s.place === "stlouis") {
  const d = s.do, r0 = s.place === "stlouis" ? 150 : 80;
  s.do = (S, W, k, t) => { if (d) d(S, W, k, t); const r = s.cullR ?? r0; W.cull(S.camera.position.toArray(), r, s.cullT ?? 3 * r); };
}
export default SHOTS;
