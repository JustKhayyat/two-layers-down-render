// Shots in the reach worlds: the globe and the flight (km), the coast and the sea (m), the data centre and its hall (m),
// inside the fibre (mm). See assets/README.md for the shot contract.
import { THREE, move, orbit, glide, clamp, lerp, seg, io, oc, sm, L3, ORANGE, TEAL } from "../kit/core.js";
import { ll, offset, frame, CITY_A, CITY_B, DC_A, EDGE_B, SUN_MORNING } from "../places/reach/globe.js";
import { XC, BOAT_X, SHIP } from "../places/reach/coast.js";
import { AX0, GLASS, COAT } from "../places/reach/fibre.js";

const sstep = (a, b, x) => sm(clamp((x - a) / (b - a)));
const v3 = (a) => new THREE.Vector3(...a);
/** The roll that puts `up` (a world direction) at the top of the screen for a camera at p looking at q. */
function rollFor(p, q, up) {
  const z = v3(p).sub(v3(q)).normalize();
  const x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x);
  const U = v3(up).addScaledVector(z, -v3(up).dot(z));
  return Math.atan2(-U.dot(x), U.dot(y));
}
/** Globe camera: up is the local vertical near the ground and north from space. */
function gcam(fn) {
  return (k, t, S, W) => {
    const c = fn(k, t, S, W);
    const P = v3(c.p), alt = P.length() - 6371;
    const up = P.clone().normalize().lerp(new THREE.Vector3(0, 1, 0), sstep(400, 4000, alt)).normalize();
    return { ...c, roll: rollFor(c.p, c.q, up.toArray()) + (c.roll || 0) };
  };
}
/** Log-height interpolation along a straight-ish path: a and b are {lat, lon, e, n, h} (km), e: 0..1. */
function fly(a, b, e) {
  const h = Math.exp(lerp(Math.log(a.h), Math.log(b.h), e));
  return offset(lerp(a.lat, b.lat, e), lerp(a.lon, b.lon, e), lerp(a.e || 0, b.e || 0, e), lerp(a.n || 0, b.n || 0, e), h);
}
const routeU = (W, u) => W.routeAt(u);
/** Seconds into the shot when a named cue (a word in the narration) is spoken, less a lead. */
const cue = (S, name, lead = 0.2) => Math.max(0.1, S.C[name] - S.t0 - lead);

// ---------- 2D bits ----------
/** A small ink pill with signal bars, on a leader from a screen point (the phone). */
function barsTag(S, P, n, a) {
  if (a <= 0.001 || P.z > 1) return;
  const f = S.f, x = P.x + 70, y = P.y - 150, w = 150, h = 96;
  S.UI.line(f, P.x, P.y, x, y + h, "rgba(255,255,255,0.9)", 6, a);
  S.UI.line(f, P.x, P.y, x, y + h, S.UI.INK, 2.5, a);
  S.UI.dot(f, P.x, P.y, 8, "#fff", a); S.UI.dot(f, P.x, P.y, 5, S.UI.ORANGE, a);
  f.save(); f.globalAlpha = 0.94 * a; f.fillStyle = S.UI.INK; f.shadowColor = "rgba(0,0,0,0.25)"; f.shadowBlur = 18;
  f.beginPath(); f.roundRect(x, y, w, h, 18); f.fill(); f.restore();
  S.UI.bars(f, n, x + 30, y + h - 22, 56, a, "#fff");
}
/** The tower's timing window (S094): a track, the open window (teal), the pulse's travel so far, where the echo lands. */
function timingGauge(S, out, back, a) {
  if (a <= 0.001) return;
  const f = S.f, x0 = 640, w = 640, y = 968, span = 240;
  const px = (km) => x0 + (km / span) * w;
  f.save(); f.globalAlpha = 0.92 * a; f.fillStyle = S.UI.INK; f.shadowColor = "rgba(0,0,0,0.25)"; f.shadowBlur = 18;
  f.beginPath(); f.roundRect(x0 - 36, y - 40, w + 72, 80, 24); f.fill(); f.restore();
  const travelled = 113 * out + 113 * back, closed = travelled > 200;
  f.save(); f.globalAlpha = a;
  f.fillStyle = "rgba(255,255,255,0.16)"; f.fillRect(x0, y - 7, w, 14);
  f.fillStyle = closed ? "rgba(14,138,132,0.35)" : S.UI.TEAL; f.fillRect(x0, y - 12, px(200) - x0, 24);
  f.fillStyle = "#fff"; f.fillRect(px(200) - 2, y - 20, 4, 40);
  f.fillStyle = back > 0 ? S.UI.ORANGE : "#fff"; f.fillRect(x0, y - 3, px(travelled) - x0, 6);
  f.restore();
  S.UI.dot(f, px(travelled), y, 11, back > 0 ? S.UI.ORANGE : "#fff", a);
  return { x: px(travelled), y };
}


const S107_PATH = new THREE.CatmullRomCurve3([[-50, 10, -24], [-44, 6, -10], [-37, 3.4, -1.5], [-31, 2.55, 0], [-19, 1.9, -0.1]].map((p) => new THREE.Vector3(...p)), false, "centripetal");
/** S108: the card slides down out of the fibre runner over the aisle, then travels along the aisle. */
function cardPath108(k) {
  const a = sstep(0, 0.3, k), x = lerp(-21, -13, io(seg(k, 0.18, 1)));
  return [x, lerp(3.0, 2.05, a), lerp(0.55, 0.3, a)];
}

// Dev only (?worlds=...): until every builder's shots exist, a shot runs to the next shot that is defined, so frames
// at @0.5 / @0.9 would be wrong. These stubs end my shots where shots.md ends them. Their world doesn't exist, so
// main.js never renders them; the full film (no ?worlds) leaves them out.
const DEV = typeof location !== "undefined" && new URLSearchParams(location.search).has("worlds");
// Each starts 0.1 ms before the shot that follows mine, so a real shot with that id (another builder's) still runs.
const STUBS = DEV ? ["S014", "S089", "S095", "S112", "S115", "S164"].map((id) => ({ id: "_end_" + id, at: id, off: -1e-4, place: "_stub", cam: () => ({ p: [0, 0, 1], q: [0, 0, 0] }) })) : [];

export default [
  ...STUBS,
  // ---------- cold open: the data hall; the light dives into a rack ----------
  { id: "S012", place: "datacentre",
    cam: (k, t, S, W) => {
      const e = glide(k);
      return { p: [lerp(-25.5, -13.5, e), lerp(1.55, 1.7, e), lerp(-0.4, -0.3, e)], q: [lerp(-14, -2.4, e), lerp(2.6, 1.95, e), lerp(0.9, 0.85, e)], fov: 50 };
    },
    do(S, W, k) { W.inside(1); W.light.set(lerp(W.lightU[3], 1, io(seg(k, 0.0, 0.8))), 1, 0.16); } },

  // ---------- cold open: the flight ----------
  { id: "S013", place: "globe",
    cam: gcam((k, t, S, W) => {
      // high and oblique, south-west of the first city: the whole 300 km is in frame, the line races away from us
      const e = glide(k);
      return { p: fly({ lat: DC_A[0], lon: DC_A[1], e: -40, n: -110, h: 260 }, { lat: DC_A[0], lon: DC_A[1], e: -25, n: -62, h: 215 }, e), q: routeU(W, lerp(0.4, 0.5, e)), fov: 46 };
    }),
    do(S, W, k, t) { W.routeWidth(0.0045); W.route.set(lerp(0.02, 1.0, io(seg(k, 0.0, 0.92))), 1, 0.45, 0.05); W.dotB.set(seg(k, 0.85, 1.0), 1.4); W.dotA.set(0.8, 1.4); } },

  // ---------- 7 million sites ----------
  { id: "S088", place: "globe",
    cam: gcam((k) => {
      const e = io(clamp(k * 1.05));
      const lat = lerp(39.09, 34, e), lon = lerp(-104.87, -97, e);
      const h = Math.exp(lerp(Math.log(3000), Math.log(19000), e));
      const p = ll(lat, lon, h);
      return { p, q: L3(ll(39.09, -104.87), [0, 0, 0], sstep(0.25, 0.9, e)), fov: 40 };
    }),
    do(S, W) { W.regionOn(false); W.sunAt(-10, 145); W.U.nightGain.value = 2.4; },
    after(S) { S.badge("≈ 7,000,000", "cell sites", S.in(cue(S, "s088_seven"), 0.5)); } },

  // ---------- the coast: bars drop at sea; the 100 km limit; too late ----------
  { id: "S092", place: "coast",
    cam: (k, t, S, W) => {
      const e = glide(k), zb = lerp(-62, -190, e);
      const p = [XC + lerp(16, 46, e), lerp(2.4, 12, sstep(0.35, 1, e)), zb + lerp(9, 30, e)];
      const q = [BOAT_X - lerp(18, 40, e), lerp(0.2, -1.5, e), zb + lerp(-10, 10, e)];
      return { p, q, fov: 46 };
    },
    do(S, W, k, t) { W.boatAt(lerp(-62, -190, glide(k)), t); W.sun.focus([BOAT_X, 0, lerp(-62, -190, glide(k))], 60); },
    after(S, W, k, t) {
      const n = 4 - Math.min(4, Math.floor(4.999 * seg(t, S.C.s092_drop - 0.3, S.t1 - 0.25)));
      barsTag(S, S.at(W.phoneWorld()), n, S.in(0.5, 0.4, 0.15));
    } },
  { id: "S093", place: "coast",
    cam: (k, t, S, W) => {
      const e = io(clamp(k * 1.08));
      const T = W.TOWER_BASE;
      const h = Math.exp(lerp(Math.log(14), Math.log(300000), e));
      // rise out over the sea looking back at the coast (oblique while low, nearly straight down at the top)
      const dz = 160 + h * lerp(2.5, 0.32, sstep(0.4, 1, e));
      const p = [lerp(XC + 46, T[0], e), h, lerp(-160, T[2] - dz, sstep(0.0, 0.6, e))];
      const q = [lerp(BOAT_X - 40, T[0], sstep(0, 0.4, e)), 0, lerp(lerp(-200, T[2], sstep(0, 0.4, e)), T[2] - 40000, sstep(0.55, 0.95, e))];
      return { p, q, fov: 46 };
    },
    do(S, W, k, t) { W.boatAt(-190 - 20 * k, t); W.ring.set(seg(k, 0.35, 0.6), 0.16 * seg(k, 0.4, 0.7), t * 0.05); },
    after(S) { S.badge("≈ 100 km max", "", S.in(cue(S, "s093_hundred"), 0.5)); } },
  { id: "S094", place: "coast",
    cam: (k, t, S, W) => {
      // high over the sea beyond the ship, looking back at the coast: the tower, the ring and the ship stay in frame
      // while the camera swings round from the side (the ship itself is too small to see; its dot lights when the signal lands)
      const T = W.TOWER_BASE, Sh = SHIP, e = glide(k);
      const P1 = [Sh[0] + 27930, 50000, Sh[2] - 50840], P2 = [Sh[0] + 1700, 38000, Sh[2] - 52190];
      const f = lerp(0.62, 0.65, e), q = [lerp(T[0], Sh[0], f), 0, lerp(T[2], Sh[2], f)];
      return { p: L3(P1, P2, e), q, fov: 46 };
    },
    do(S, W, k, t) {
      // the echo lands just after "arrives too late"
      const ka = clamp((S.C.s094_late + 0.9 - S.t0) / S.dur, 0.3, 0.6);
      const o = io(seg(k, 0.02, ka * 0.47)), b = io(seg(k, ka * 0.55, ka));
      W.ring.set(1, 0.16, t * 0.05);
      W.out.set(o, o > 0 ? 1 : 0, 0.5, 0.1 * (1 - b)); W.back.set(b, b > 0 ? 1 : 0, 0.5, 0);
      W.shipDot.set(seg(k, ka * 0.42, ka * 0.5) * (1 - seg(k, ka * 0.7, ka * 0.85)));
      W.towerDot.set(seg(k, ka - 0.02, ka + 0.02));
      S._ka = ka;
      S._o = o; S._b = b;
    },
    after(S, W, k, t) {
      const g = timingGauge(S, S._o, S._b, S.in(0.4, 0.4));
      const late = seg(k, S._ka, S._ka + 0.05);
      if (g && late > 0) S.UI.tag(S.f, "too late", g.x, g.y - 12, g.x, g.y - 110, late, { color: S.UI.ORANGE });
    } },

  // ---------- inside the fibre ----------
  { id: "S101", place: "fibre",
    cam: (k) => {
      const e = glide(k), a = lerp(1.75, 0.75, e), c = [36, 3, 5];
      return { p: [c[0] + 100 * Math.cos(a), lerp(46, 30, e), c[2] + 100 * Math.sin(a)], q: [lerp(30, 40, e), 2, 3], fov: 42, near: 1, far: 8000 };
    },
    do(S, W) { W.open(0); W.spread(0); W.focus([20, 0, 0], 130); },
    after(S) { S.badge("144 fibres", "0.25 mm each", S.in(cue(S, "s101_quarter", 0.6), 0.5)); } },
  { id: "S102", place: "fibre",
    cam: (k) => {
      const e = glide(k);
      return { p: [lerp(34, 93, e), AX0[0] + lerp(9, 3.6, e), AX0[1] + lerp(15, 6.4, e)], q: [lerp(52, 99, e), AX0[0] + lerp(1.5, 0.3, e), AX0[1]], fov: 42, near: 0.1, far: 6000 };
    },
    do(S, W, k) { W.open(sstep(0.1, 0.55, k)); W.spread(sstep(0.3, 0.85, k)); W.focus([80, AX0[0], AX0[1]], 45); } },
  { id: "S103", place: "fibre",
    cam: (k, t, S, W) => {
      // a quick push to the fibre's end, then a slow drift closer while the labels come in
      const e = io(seg(k, 0, 0.5)), E = W.END, H = W.HOFF;
      const mid = [E[0], E[1] + H[1] * 0.45, E[2] + H[2] * 0.45];
      const d = Math.exp(lerp(Math.log(5), Math.log(0.8), e)) * lerp(1, 0.78, sm(seg(k, 0.5, 1)));
      const p = [E[0] + d, lerp(E[1] + 1.2, mid[1] + 0.03, e), lerp(E[2] + 2.2, mid[2] + 0.1, e)];
      return { p, q: L3([E[0] - 1.5, E[1], E[2]], mid, sstep(0.0, 0.7, e)), fov: 40, near: 0.004, far: 3000 };
    },
    do(S, W) { W.focus([...W.END].map((v, i) => (i === 0 ? v - 2 : v)), 6); },
    after(S, W, k) {
      const E = W.END, up = [E[0], E[1] + COAT * 0.45, E[2] + COAT * 0.75];
      const c0 = cue(S, "s103_centre", 0), n0 = cue(S, "s103_nine", 0.3);
      S.tag("coating 0.24 mm", up, -300, -60, S.in(c0 + 0.3, 0.5));
      S.tag("glass 0.125 mm", [E[0] + 0.001, E[1] - GLASS * 0.55, E[2] - GLASS * 0.3], -380, 150, S.in(c0 + 1.1, 0.5));
      S.tag("light 0.009 mm", [E[0] + 0.0015, E[1], E[2]], 360, 50, S.in(n0, 0.5), { color: S.UI.ORANGE });
      S.tag("a hair", W.HAIR, 300, 70, S.in(n0 + 1.2, 0.5));
    } },
  { id: "S104", place: "fibre",
    cam: (k, t, S, W) => {
      const E = W.END, x = E[0] + 0.05 - 1.45 * (0.4 * k + 0.6 * sm(k)), r = 0.0031;
      return { p: [x, E[1] + r, E[2] + 0.0006], q: [x - 0.022, E[1], E[2]], fov: 62, near: 0.00002, far: 6 };
    },
    do(S, W, k, t) { W.show({ tunnel: true }); W.pulses(t, S.camera.position.x - W.tunnel.position.x); },
    after(S) { S.badge("≈ 200,000 km/s", "", S.in(cue(S, "s104_two"), 0.5)); } },

  // ---------- light goes round the Earth five times a second ----------
  { id: "S105", place: "globe",
    cam: gcam((k) => {
      const e = glide(k), lon = lerp(-30, 20, e), lat = lerp(26, 18, e);
      return { p: ll(lat, lon, lerp(16500, 15500, e)), q: [0, -600, 0], fov: 40 };
    }),
    do(S, W, k, t) {
      W.regionOn(false); W.sunAt(-6, lerp(-30, 20, glide(k)) + 25);
      const laps = 5 * seg(t, S.t0 + 0.5, S.t1 - 0.4);
      // the lap starts and ends on the near side (longitude -60 → u = 300/360)
      W.equator.set((laps + 300 / 360) % 1, laps > 0 ? 1 : 0, 0.45, 0);
      S._laps = laps;
    },
    after(S, W, k, t) {
      const n = Math.min(5, Math.floor(S._laps + 0.999 * (S._laps > 0)));
      S.UI.timer(S.f, String(Math.max(1, n)), 960, 950, S.in(0.5, 0.3) * (S._laps > 0 ? 1 : 0));
      S.badge("5 times round the Earth", "every second", S.in(cue(S, "s105_five", 0.4), 0.5));
    } },

  // ---------- the core: the data centre ----------
  { id: "S106", place: "datacentre",
    cam: (k, t, S, W) => {
      // crane down from high over the fields (the town beyond the building) to the street where the fibre goes in
      const e = glide(k);
      return { p: [lerp(70, -50, e), lerp(75, 10, sm(e)), lerp(-140, -24, e)], q: L3([-110, 0, 0], [-31, -0.3, -5.6], sstep(0.1, 0.9, e)), fov: 44, near: 1 };
    },
    do(S, W, k) {
      W.sun.focus([-40, 0, -10], 110);
      W.lightOut.set(lerp(W.lightAtX(-360), 1, io(seg(k, 0.06, 0.88))), 1, 0.1);
    } },
  { id: "S107", place: "datacentre",
    cam: (k, t, S, W) => {
      // in through the west wall at z = 0 (below the runner), down into the hero cold aisle
      const p = S107_PATH.getPoint(glide(k)).toArray(), e = glide(k);
      return { p, q: L3([-31, 2.0, -4], [0, 1.9, 0.2], sstep(0, 0.8, e)), fov: 46, near: lerp(1, 0.12, sstep(0.5, 0.7, k)) };
    },
    do(S, W, k) {
      // see-through from outside; solid again once the camera is through the west wall (k ≈ 0.69)
      W.see(sstep(0.05, 0.35, k) * (1 - sstep(0.64, 0.8, k))); W.inside(sstep(0.45, 0.76, k));
      W.light.set(lerp(0, 1, io(seg(k, 0.2, 0.92))), 1, 0.16);
    } },
  { id: "S108", place: "datacentre",
    cam: (k, t, S, W) => {
      const c = cardPath108(k);
      return { p: [c[0] - 2.5, 1.75, -0.6], q: [c[0] + 0.5, lerp(2.5, 2.05, sstep(0, 0.35, k)), 0.4], fov: 46 };
    },
    do(S, W, k) { W.inside(1); const s = sstep(0.02, 0.25, k); W.cardAt(cardPath108(k), S, lerp(0.25, 1, s)); } },
  { id: "S109", place: "datacentre",
    cam: (k, t, S, W) => {
      const e = glide(k), C = W.RACK_CUST;
      return { p: [lerp(-12.5, -7.3, e), lerp(1.75, 1.7, e), lerp(-0.6, -0.55, e)], q: [lerp(-9.5, C[0], e), lerp(2.0, 1.85, e), lerp(0.5, 0.9, e)], fov: 46 };
    },
    do(S, W, k) {
      W.inside(1);
      const C = W.RACK_CUST, m = io(seg(k, 0, 0.42));
      W.cardAt([lerp(-13, C[0], m), lerp(2.05, 1.95, m), lerp(0.35, 0.72, m)], S, 1 - 0.75 * sstep(0.32, 0.46, k) - 0.25 * seg(k, 0.44, 0.47));
      W.openDrawer(oc(seg(k, 0.44, 0.78)));
    },
    after(S, W, k) { const C = W.RACK_CUST; S.tag("every customer", [C[0], 1.97, C[2] - 0.3], -200, -150, S.in(cue(S, "s109_every"), 0.5)); } },
  { id: "S110", place: "datacentre",
    cam: (k, t, S, W) => {
      // along the aisle past the customer rack (right), turning to the location rack (left)
      const e = glide(k), C = W.RACK_CUST, Lc = W.RACK_LOC, w = sstep(0.1, 0.8, e);
      return { p: [lerp(-7.6, Lc[0] - 1.9, e), 1.72, lerp(-0.5, 0.72, e)], q: [lerp(C[0], Lc[0], w), lerp(1.85, 1.95, w), lerp(0.9, -0.9, w)], fov: 48 };
    },
    do(S, W, k) {
      W.inside(1);
      const C = W.RACK_CUST, Lc = W.RACK_LOC, m = io(seg(k, 0.12, 0.6));
      W.openDrawer(1 - sstep(0.05, 0.4, k));
      const arc = Math.sin(Math.PI * m) * 0.45;
      W.cardAt([lerp(C[0], Lc[0], m), 1.95 + arc, lerp(0.7, -0.72, m)], S, 0.6 * sstep(0.08, 0.18, k) * (1 - sstep(0.58, 0.66, k)));
    },
    after(S, W, k) { const Lc = W.RACK_LOC; S.tag("where every phone is", [Lc[0], 2.1, Lc[2] + 0.02], -60, -130, S.in(cue(S, "s110_where"), 0.5)); } },
  { id: "S111", place: "datacentre",
    cam: (k, t, S, W) => {
      const e = glide(k), q = L3([28.3, 3.5, 0], W.LIT, sstep(0.4, 0.9, e));
      return { p: [lerp(7, 20, e), lerp(1.9, 2.65, e), lerp(0.1, -0.3, e)], q, fov: 46 };
    },
    do(S, W, k) { W.inside(1); W.screenLit(sstep(0.3, 0.52, k)); },
    after(S, W, k) { S.tag("last seen here", W.LIT, -300, -190, S.in(4.2, 0.5)); } },

  // ---------- the request flies to Sam's city ----------
  { id: "S113", place: "globe",
    cam: gcam((k, t, S, W) => {
      const e = glide(k);
      const a = routeU(W, lerp(0.3, 0.42, e)), f = frame(47.0, 2.0);
      const p = v3(a).addScaledVector(f.e, 4.2).addScaledVector(f.u, 2.6).addScaledVector(f.n, -3).toArray();
      return { p, q: routeU(W, lerp(0.45, 0.6, e)), fov: 48 };
    }),
    do(S, W, k, t) { W.route.set(lerp(0.3, 0.82, seg(k, 0.0, 1.0)), 1, 0.5, 0.06); } },

  { id: "S114", place: "globe",
    cam: gcam((k, t, S, W) => {
      const e = io(clamp(k));
      const p = fly({ lat: CITY_B[0], lon: CITY_B[1], e: 6, n: -48, h: 14 }, { lat: CITY_B[0], lon: CITY_B[1], e: 1.5, n: -7.5, h: 0.9 }, e);
      const q = L3(routeU(W, 0.97), offset(...CITY_B, 0, -0.5, 0), sstep(0.3, 1, e));
      return { p, q, fov: lerp(46, 50, e) };
    }),
    do(S, W, k, t) { W.route.set(lerp(0.8, 1.0, io(seg(k, 0, 0.55))), 1, 0.6, 0.08); W.dotB.set(seg(k, 0.5, 0.62)); },
    after(S) { S.badge("300 km ≈ 1.5 ms", "", S.in(1.4, 0.5)); } },

  // ---------- the recap: the data hall ----------
  { id: "S163", place: "datacentre",
    cam: (k, t, S, W) => {
      const e = glide(k);
      return { p: [lerp(-1, 13, e), lerp(1.75, 2.5, e), lerp(-0.3, 0.05, e)], q: [28.3, lerp(3.0, 3.5, e), lerp(0, W.LIT[2] * 0.5, e)], fov: 46 };
    },
    do(S, W, k) { W.inside(1); W.screenLit(1); } },

  // ---------- the end: pull out from Sam's city to the globe, the whole path lit ----------
  { id: "S166", place: "globe",
    cam: gcam((k, t, S, W) => {
      const e = io(clamp(k / 0.72));
      const drift = seg(k, 0.6, 1);
      const lat = lerp(CITY_B[0] - 0.012, 47.2, e), lon = lerp(CITY_B[1], 2.1 - 8 * drift, e);
      const h = Math.exp(lerp(Math.log(1.3), Math.log(21000 + 1500 * drift), e));
      const p = offset(lat, lon, 0, -lerp(0.9, 0, e), h);
      const q = L3(offset(...CITY_B, 0, 0, 0), ll(lat + 6, lon + 4 + 6 * drift, -6371 * 0.6), sstep(0.15, 0.85, e));
      return { p, q, fov: 42 };
    }),
    do(S, W, k, t) { W.route.set(1, 1, 0.2, 1); W.dotA.set(1); W.dotB.set(1); } },
];
