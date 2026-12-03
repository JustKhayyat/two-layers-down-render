// Sam's city and Sam's flat (S014, S015, S112, S115–S123, S164, S165) and the two split screens (S124, S126).
import { THREE, move, orbit, clamp, seg, io, oc, glide, lerp, L3, deg, ORANGE, TEAL } from "../kit/core.js";
import { pose } from "../kit/people.js";
import { drawScreen } from "../kit/props.js";
import { phoneInHand } from "./lib.js";

const POCKET = [51.13, 14.83, 11.6];       // Sam's phone in the jacket pocket (world)
const OUT = [0.342, 0, 0.94];               // the way the jacket's front faces (into the room)
const NEAR_TOP = [57, 29.0, -19];           // the nearest mast's panels
const from = (p, d, s, dy = 0) => [p[0] + d[0] * s, p[1] + dy, p[2] + d[2] * s];
const blinkAt = (t) => { const ph = (t % 1.28) / 1.28; return ph < 0.16 ? Math.sin((ph / 0.16) * Math.PI) : 0; }; // a look every 1.28 s

/** all the towers in the group call out at once: teal shells from each mast, pulse at fraction k0 of the shot */
function pageAll(W, k, k0, dur, color = TEAL, only = -1) {
  const e = seg(k, k0, k0 + dur);
  W.towers.forEach((T, i) => {
    if (only >= 0 && i !== only) return;
    const a = e > 0 && e < 1 ? Math.sqrt(1 - e) : 0;
    T.shell.material.uniforms.c.value.set(color); T.shell.set(10 + 260 * oc(e), 0.6 * a);
    T.ring.material.uniforms.c.value.set(color); T.ring.set(8 + 240 * oc(e), a);
  });
}
/** Sam standing at the jacket, bent forward, right hand going into the pocket (k 0..1) */
function samReach(W, k) {
  const s = W.sam;
  s.visible = true;
  s.position.set(51.36, 14.4, 12.2);
  s.rotation.y = deg(200);
  pose(s, "stand");
  const e = io(clamp(k));
  s.root.rotation.x = 0.55 * e;
  s.root.position.y = s.hipY - 0.12 * e;
  s.legL.kn.rotation.x = s.legR.kn.rotation.x = 0.35 * e; s.legL.hp.rotation.x = s.legR.hp.rotation.x = -0.35 * e;
  s.armR.sh.rotation.x = -0.25 - 0.35 * e; s.armR.el.rotation.x = -0.25 * e;
  s.armR.hand.grip(0.2 + 0.4 * e, 0.3);
}

export default [
  // ---------- S014: drop past the nearest mast into Sam's window; the mast sends our call on (an orange ring) ----------
  { id: "S014", place: "sam",
    cam: move({ p: [[61, 33, -27], [55.5, 27.5, -12], [50.4, 16.6, 7.5], [50.0, 15.9, 11.2], [51.7, 15.35, 13.15]], q: [[52, 18, 6], [51, 17, 9], [50.6, 15.9, 11], [51.0, 15.0, 11.6], POCKET], fov: [44, 46] }),
    do(S, W, k) { W.shells[0].position.set(...NEAR_TOP); W.shells[0].material.side = THREE.DoubleSide; W.shells[0].set(2 + 30 * oc(k), 0.7 * (1 - seg(k, 0.6, 0.85)));
      W.nearest.ring.material.uniforms.c.value.set(ORANGE); W.nearest.ring.material.depthTest = true; W.nearest.ring.set(2 + 26 * oc(k), 0.8 * (1 - seg(k, 0.5, 0.75)));
      W.sun.focus([52, 18, -2], 40); } },
  // ---------- S015: push in to the jacket; the phone lights through the pocket and buzzes ----------
  { id: "S015", place: "sam",
    cam: move({ p: [from(POCKET, OUT, 2.0, 0.5), from(POCKET, OUT, 0.6, 0.12)], q: [POCKET, [POCKET[0], POCKET[1] - 0.02, POCKET[2]]], fov: 40 }),
    do(S, W, k, t) { const on = seg(k, 0.12, 0.2); W.phoneState(on > 0 ? "incoming" : "dark", on); W.buzz(t, on > 0); W.sun.focus([50, 15, 11], 8); },
    after(S, W, k) { S.badge("rings in ≈ 2 s", "", S.in(0.8)); } },
  // ---------- S112: the phone asleep in the pocket ----------
  { id: "S112", place: "sam",
    cam: move({ p: [from(POCKET, OUT, 2.4, 0.8), from(POCKET, OUT, 1.3, 0.35)], q: [[51.0, 15.0, 11.5], POCKET], fov: 42 }),
    do(S, W) { W.phoneState("dark"); W.sun.focus([50, 15, 11], 8); } },
  // ---------- S115: every tower in the area calls out for Sam ----------
  { id: "S115", place: "sam",
    cam: orbit([40, 0, -20], 360, 320, 25, 60, { r1: 330, h1: 290, q: [40, 10, -20], fov: 45 }),
    do(S, W, k) { if (k < 0.55) pageAll(W, k, 0.12, 0.42); else pageAll(W, k, 0.58, 0.4); W.sun.focus([40, 0, -20], 400); } },
  // ---------- S116: like a name read out in a shopping mall: the calls sweep over the shoppers ----------
  { id: "S116", place: "sam",
    cam: move({ p: [[-4, 1.4, 3.2], [18, 1.6, 3.8]], q: [[40, 3.5, 6.5], [62, 4.5, 7]], fov: 46 }),
    do(S, W, k) {
      const T = W.nearest; T.shell.material.uniforms.c.value.set(TEAL);
      const e = seg(k, 0.0, 0.85); T.shell.set(15 + 110 * e, 0.8 * (1 - e));
      T.ring.material.depthTest = true; T.ring.position.y = 1.0; T.ring.set(15 + 60 * e, 0.9 * Math.sqrt(1 - e));
      const T2 = W.towers[1]; T2.shell.material.uniforms.c.value.set(TEAL);
      const e2 = seg(k, 0.25, 1); T2.shell.set(200 + 140 * e2, 0.6 * (1 - e2) * (e2 > 0 ? 1 : 0));
      W.sun.focus([25, 2, 5], 45);
    } },
  // ---------- S117: the phone asleep in the jacket, the mast outside the window ----------
  { id: "S117", place: "sam",
    cam: move({ p: [[47.6, 15.15, 14.7], [48.3, 15.05, 14.0]], q: [[52.6, 18.2, 3.6], [52.2, 17.6, 3.8]], fov: 56 }),
    do(S, W) { W.phoneState("dark"); W.sun.focus([50, 15, 11], 10); } },
  // ---------- S118: the pocket turns see-through; the phone wakes for a split second every 1.28 s ----------
  { id: "S118", place: "sam",
    cam: (k) => { const e = glide(k), a = deg(lerp(5, 45, e)), r = lerp(0.62, 0.44, e);
      return { p: [POCKET[0] + r * Math.sin(a), POCKET[1] + 0.12, POCKET[2] + r * Math.cos(a)], q: POCKET, fov: 40, near: 0.02 }; },
    do(S, W, k, t) { W.pocketSee(seg(k, 0.05, 0.25)); const b = blinkAt(t - S.t0 + 0.9); W.phoneState(b > 0.02 ? "blink" : "dark", b); W.sun.focus([50, 15, 11], 6); },
    after(S) { S.badge("listens every ≈ 1 s", "", S.in(1.2)); } },
  // ---------- S119: a beat, then the call arrives through the window as the phone looks: it lights up ----------
  { id: "S119", place: "sam",
    cam: (k) => { const e = k < 0.4 ? 0.05 * k : 0.02 + 0.98 * io((k - 0.4) / 0.6);
      return { p: L3(from(POCKET, [0.6, 0, 0.8], 1.2, 0.3), from(POCKET, [0.5, 0, 0.86], 0.55, 0.1), e), q: POCKET, fov: 42 }; },
    do(S, W, k) {
      W.pocketSee(1 - seg(k, 0.7, 1));
      const T = W.nearest; T.shell.material.uniforms.c.value.set(TEAL);
      T.shell.set(18 + 22 * seg(k, 0, 0.55), 0.75 * (1 - seg(k, 0.5, 0.7)));
      const lit = seg(k, 0.48, 0.56); W.phoneState(lit > 0 ? "incoming" : "blink", lit > 0 ? lit : 0.6);
      W.sun.focus([50, 15, 11], 8);
    } },
  // ---------- S120: "I'm here": an orange ring out of the window to the nearest mast ----------
  { id: "S120", place: "sam",
    cam: move({ p: [[52.4, 15.7, 13.9], [51.9, 15.8, 12.6], [50.4, 16.2, 9.0], [53.2, 21.5, -3.5], [55.4, 26.0, -11.5]], q: [[51.1, 14.95, 11.6], [51.0, 15.2, 11.0], [53.5, 21, -7], [57, 27.5, -19], [57, 28.6, -19]], fov: [46, 40] }), // the first quarter stays on the pocket
    do(S, W, k, t) {
      W.phoneState("incoming");
      const at = W.phoneAt(), h = io(seg(k, 0.08, 0.92)), head = L3(at, NEAR_TOP, h);
      W.shells[0].position.set(...at); W.shells[0].set(0.05 + 0.6 * seg(k, 0, 0.15), 0.8 * (1 - seg(k, 0.1, 0.25)));
      W.links[0].set(at, head, 0.85 * seg(k, 0.05, 0.12), -1, 0.05);
      W.shells[1].position.set(...head); W.shells[1].set(0.35 + 0.5 * h, 0.8 * seg(k, 0.06, 0.12) * (1 - seg(k, 0.9, 1)));
      W.sun.focus([53, 20, -4], 30);
    } },
  // ---------- S121: the other towers go quiet; one stays lit ----------
  { id: "S121", place: "sam",
    cam: move({ p: [[240, 250, 300], [130, 120, 135]], q: [[40, 10, -15], [57, 22, -19]], fov: 42 }),
    do(S, W, k) {
      const quiet = seg(k, 0.25, 0.6);
      W.towers.forEach((T, i) => { T.ring.material.uniforms.c.value.set(i === 0 ? ORANGE : TEAL); T.ring.position.y = T.base[1] + 2; T.ring.set(i === 0 ? 26 : 26, i === 0 ? 0.9 : 0.8 * (1 - quiet)); });
      W.links[0].set([50, 16.1, 10], NEAR_TOP, 0.9, (S.t * 0.8) % 1, 0.5);
      W.sun.focus([60, 0, 0], 250);
    } },
  // ---------- S122: the call connects: the phone rings in the pocket; Sam's hand reaches in ----------
  { id: "S122", place: "sam",
    cam: move({ p: [from(POCKET, [0.88, 0, 0.47], 2.5, 0.95), from(POCKET, [0.92, 0, 0.39], 2.2, 0.8)], q: [[51.3, 15.35, 11.95], [51.25, 15.2, 11.85]], fov: 50 }),
    do(S, W, k, t) { W.phoneState("incoming"); W.buzz(t, true); samReach(W, seg(k, 0.35, 1)); W.sun.focus([51, 15, 12], 6); } },
  // ---------- S123: Sam pulls the phone out: it's you calling ----------
  { id: "S123", place: "sam",
    cam: move({ p: [[50.6, 16.45, 11.75], [50.77, 16.3, 11.97]], q: [[51.25, 15.8, 12.75], [51.28, 15.84, 12.8]], fov: [44, 36] }), // above and behind the right shoulder, past the head, onto the screen
    do(S, W, k) {
      const s = W.sam; s.visible = true; s.position.set(51.3, 14.4, 12.25); s.rotation.y = deg(20);
      pose(s, "phoneLook"); s.armL.sh.rotation.x = -0.2; s.armL.el.rotation.x = -0.2; // one hand
      s.armR.sh.rotation.x = -0.9; s.armR.el.rotation.x = -1.2; // the phone up at the chest
      W.phoneState("incoming");
      phoneInHand(W.scene, s, W.jacket.P, "look");
      W.sun.focus([51, 15, 12], 6);
    },
    after(S) { S.badge("≈ 1.9 s", "", S.in(1.0)); } },
  // ---------- S124 and S126: split screens, you in the café (left) and Sam in the flat (right) ----------
  { id: "S124", place: "sam", render(S, k, t) { split(S, k, t, false); } },
  { id: "S126", place: "sam", render(S, k, t) { split(S, k, t, true); S.badge("< 0.15 s", "", S.in(0.8)); } },
  // ---------- S164: towers in another city calling out their phone ----------
  { id: "S164", place: "sam",
    cam: orbit([40, 0, -20], 340, 300, 70, 100, { q: [40, 10, -20], fov: 45 }),
    do(S, W, k) { if (k < 0.6) pageAll(W, k, 0.05, 0.55); else pageAll(W, k, 0.6, 0.4); W.sun.focus([40, 0, -20], 400); } },
  // ---------- S165: and a phone in a pocket that wakes up just in time ----------
  { id: "S165", place: "sam",
    cam: move({ p: [from(POCKET, OUT, 2.2, 0.55), from(POCKET, OUT, 0.55, 0.1)], q: [[51.05, 14.95, 11.55], POCKET], fov: 40 }),
    do(S, W, k, t) { const lit = seg(k, 0.5, 0.58); W.pocketSee(seg(k, 0.1, 0.3) * (1 - seg(k, 0.8, 1))); W.phoneState(lit > 0 ? "incoming" : (blinkAt(t - S.t0 + 0.3) > 0.02 ? "blink" : "dark"), lit > 0 ? lit : blinkAt(t - S.t0 + 0.3)); W.buzz(t, lit > 0.5); W.sun.focus([50, 15, 11], 6); } },
];

/** the split screen: left half the café (you), right half the flat (Sam), both on the phone */
function split(S, k, t, laughing) {
  const e = glide(k);
  S.view("town", { p: L3([-0.95, 1.45, 10.0], [-1.2, 1.4, 10.1], e), q: [-1.95, 1.3, 11.5], fov: 40 }, [0, 0, 960, 1080], (T) => {
    pose(T.you, "sit");
    T.you.armR.sh.rotation.x = -0.35; T.you.armR.sh.rotation.z = 0.55; T.you.armR.el.rotation.x = -2.35;
    T.you.armL.sh.rotation.x = -0.9; T.you.armL.el.rotation.x = -0.6;
    if (laughing) { T.you.head.rotation.x = -0.12 + 0.06 * Math.sin(t * 9); T.you.root.rotation.x = -0.05 * Math.abs(Math.sin(t * 4.5)); }
    drawScreen(T.phone, { mode: "talk", name: "Sam", sec: 3 });
    phoneInHand(T.scene, T.you, T.phone, "ear");
    T.sun.focus([-2, 1, 11], 6);
  });
  S.view("sam", { p: L3([51.25, 15.9, 13.85], [51.1, 15.85, 13.6], e), q: [51.3, 15.8, 12.2], fov: 40 }, [960, 0, 960, 1080], (W) => {
    const s = W.sam; s.visible = true; s.position.set(51.3, 14.4, 12.2); s.rotation.y = deg(40);
    pose(s, "phoneEar");
    if (laughing) { s.head.rotation.x = -0.12 + 0.06 * Math.sin(t * 8 + 1); s.root.rotation.x = -0.05 * Math.abs(Math.sin(t * 4 + 1)); }
    W.phoneState("incoming");
    drawScreen(W.jacket.P, { mode: "talk", name: "You", sec: 3 });
    phoneInHand(W.scene, s, W.jacket.P, "ear");
    W.sun.focus([51, 15, 12], 6);
  });
  S.f.save(); S.f.fillStyle = "#15171a"; S.f.fillRect(957, 0, 6, 1080); S.f.restore();
}
