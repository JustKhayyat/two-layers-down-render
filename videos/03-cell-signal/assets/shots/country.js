// Country shots (owner: country): the countryside (S031, S084), downtown (S085, S086), the fake pine (S087), the stadium
// concert (S089-S091), and Layer two, the handoff, on the train (S127-S137).
// Worlds: country, downtown, pines, stadium, rail, carriage (assets/places/country.js).
import { THREE, move, orbit, clamp, seg, io, oc, glide, lerp, L3, deg, win } from "../kit/core.js";
import { pose } from "../kit/people.js";
import { drawScreen } from "../kit/props.js";
import { phoneInHand, dial } from "./lib.js";
import { WALKER } from "../places/country/countryside.js";
import { LAMP, CELL_TOP } from "../places/country/downtown.js";
import { HERO } from "../places/country/stadium.js";
import { STATION_X, TRACK_Z, LAPSE } from "../places/country/rail.js";
import { SAM_AT } from "../places/country/carriage.js";

const OR = "#e4570f", TE = "#0e8a84", INK = "#15171a";
const ORANGE = 0xe4570f, TEAL = 0x0e8a84;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const ringAt = (sh, at, r, a) => { sh.position.set(at[0], at[1], at[2]); sh.set(r, a); };
/** absolute time of a cue (or the shot start if it is missing), plus d seconds */
const C = (S, n, d = 0) => (S.C[n] ?? S.t0) + d;
/** seconds from the shot start to a cue */
const after = (S, n, d = 0) => Math.max(0.05, C(S, n, d) - S.t0);

/** smooth keyframes: K = [[k, [values...]], ...] sorted by k; cubic Hermite with Catmull-Rom slopes (no stops at keys) */
function keys(k, K) {
  const n = K.length;
  if (k <= K[0][0]) return K[0][1].slice();
  if (k >= K[n - 1][0]) return K[n - 1][1].slice();
  let i = 0; while (K[i + 1][0] < k) i++;
  const [k0, v0] = K[i], [k1, v1] = K[i + 1], h = k1 - k0, s = (k - k0) / h;
  // tangents from the neighbours, flat where a value turns round (so a path that reverses never overshoots its key)
  // (monotone: inside, the weighted harmonic mean of the two neighbouring slopes, so a slow last leg after a fast one
  // never overshoots its key; flat where a value turns round or holds; the ends use their own segment's slope)
  const tan = (j) => {
    if (j === 0 || j === n - 1) { const a = K[Math.max(0, j - 1)], b = K[Math.min(n - 1, j + 1)]; return a[1].map((_, d) => (b[1][d] - a[1][d]) / (b[0] - a[0])); }
    const a = K[j - 1], b = K[j + 1], v = K[j][1], h0 = K[j][0] - a[0], h1 = b[0] - K[j][0];
    return v.map((_, d) => {
      const d0 = (v[d] - a[1][d]) / h0, d1 = (b[1][d] - v[d]) / h1;
      if (d0 * d1 <= 0) return 0;
      const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      return (w1 + w2) / (w1 / d0 + w2 / d1);
    });
  };
  const m0 = tan(i), m1 = tan(i + 1), s2 = s * s, s3 = s2 * s;
  return v0.map((_, d) => (2 * s3 - 3 * s2 + 1) * v0[d] + (s3 - 2 * s2 + s) * h * m0[d] + (-2 * s3 + 3 * s2) * v1[d] + (s3 - s2) * h * m1[d]);
}
/** distance from the camera to the segment a-b */
function segDist(S, a, b) {
  const p = S.camera.position, bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const u = clamp(((p.x - a[0]) * bx + (p.y - a[1]) * by + (p.z - a[2]) * bz) / (bx * bx + by * by + bz * bz || 1));
  return Math.hypot(p.x - a[0] - u * bx, p.y - a[1] - u * by, p.z - a[2] - u * bz);
}
/** a link radius that stays a few pixels wide on screen, whatever the distance (f: radius per metre of distance) */
const lw = (S, a, b, f = 0.0016, min = 0.04) => {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return Math.max(min, f * (0.6 * segDist(S, a, b) + 0.4 * segDist(S, m, m)) * (S.camera.fov / 50));
};

/** an ink pill with text (2D) */
function pill(f, x, y, w, h, a) {
  f.save(); f.globalAlpha = 0.92 * a; f.fillStyle = INK; f.shadowColor = "rgba(0,0,0,0.25)"; f.shadowBlur = 18; f.shadowOffsetY = 4;
  f.beginPath(); f.roundRect(x, y, w, h, Math.min(h / 2, 18)); f.fill(); f.restore();
}

// =====================================================================================================================
// S031 the countryside: a walker on a farm road, 4.5 km from the tower on the hill, the phone at full power
// =====================================================================================================================
/** the walker on the farm road, heading north (-z) at 1.3 m/s */
const walker = (W, t, S) => {
  const z = WALKER.z + 3 - 1.3 * (t - S.t0), x = W.roadX(z) + 0.8;
  const dx = W.roadX(z - 1) - W.roadX(z);
  return { x, y: W.height(x, z) + 0.07, z, yaw: Math.atan2(dx, -1) };
};

// =====================================================================================================================
// the train (rail world)
// =====================================================================================================================
const phoneAt = (W, t) => W.phoneAt(W.xAt(t));
const panelOf = (W, cell) => W.panelPos(cell.site, cell.panel);
/** a cell highlight placed on a cell (fill, line, fill colour) */
const hi = (h, cell, fa, la, col) => { h.position.set(cell.x, 1.7, cell.z); h.set(fa, la, col); };
/** the towers the phone measures in S129: the nearest sites north of the line (the camera looks north), not A */
function measured(W, px) {
  return W.nearSites(px, TRACK_Z, 8, W.towerA).filter((s) => s.z < 400).slice(0, 4);
}
/** the two signal meters (current = orange, next = teal), bottom right */
function meters(S, W, px, a, margin = false) {
  const m = W.meter(px);
  S.UI.meters(S.f, 1388, 870, [m.cur, m.next], [OR, TE], ["current tower", "next tower"], a, margin ? clamp(m.cur + m.margin) : null);
}
/** a burst at the phone when the link jumps */
function flash(W, at, t, t1) {
  const ph = seg(t, t1, t1 + 0.6);
  if (ph <= 0 || ph >= 1) return;
  W.shells[1].material.uniforms.c.value.set(ORANGE);
  ringAt(W.shells[1], at, 2 + 60 * oc(ph), 0.8 * (1 - ph));
}

// =====================================================================================================================
// the stadium
// =====================================================================================================================
/** bars in a pill next to a screen point, with a short leader */
function barsTag(S, P, n, a) {
  if (a <= 0.001 || !P.on) return;
  const x = P.x + 150, y = P.y - 170;
  S.UI.line(S.f, P.x, P.y, x + 10, y + 100, "rgba(255,255,255,0.9)", 5, a);
  S.UI.line(S.f, P.x, P.y, x + 10, y + 100, INK, 2.5, a);
  pill(S.f, x, y, 150, 100, a);
  S.UI.bars(S.f, n, x + 28, y + 80, 60, a);
}

export default [
  // ---------------------------------------------------------------------------------------------------------------
  { id: "S031", place: "country",
    cam: (k, t, S, W) => {
      const w = walker(W, t, S), e = glide(k);
      const o = L3([1.0, 1.85, 4.4], [13, 34, 46], e);
      const p = [w.x + o[0], w.y + o[1], w.z + o[2]];
      // between the walker and the far tower, so both stay in the frame as the camera cranes up
      _v.set(0 - p[0], W.towerY + 40 - p[1], 0 - p[2]).normalize();
      _w.set(w.x - p[0], w.y + 1.5 - p[1], w.z - p[2]).normalize();
      _v.lerp(_w, lerp(0.7, 0.5, e)).normalize();
      return { p, q: [p[0] + 60 * _v.x, p[1] + 60 * _v.y, p[2] + 60 * _v.z], fov: lerp(44, 46, e) };
    },
    do(S, W, k, t) {
      const w = walker(W, t, S), f = W.walker;
      f.position.set(w.x, w.y, w.z); f.rotation.y = w.yaw;
      pose(f, "walk", ((t - S.t0) * 1.3) / 1.4);
      const a = f.armR; a.sh.rotation.set(-0.35, 0.25, 0.55); a.el.rotation.x = -2.35; f.head.rotation.z = -0.08;
      if (a.hand.grip) a.hand.grip(0.7, 0.6);
      phoneInHand(W.scene, f, W.phone, "ear");
      W.phone.group.updateMatrixWorld(true); W.phone.group.getWorldPosition(_v);
      // far from the tower the phone shouts: big rings, one every 1.1 s
      for (let i = 0; i < 2; i++) { const ph = ((t - S.t0) / 1.1 + i * 0.5) % 1; ringAt(W.shells[i], _v.toArray(), 0.6 + 26 * oc(ph), 0.62 * (1 - ph)); }
      // the call's link to the far tower (4.5 km), so the tower reads even where it is too thin to see
      const ba = S.in(0.4, 0.6);
      W.beam.set(_v.toArray(), [0.2, W.towerY + 38, 1.3], 0.85 * ba, ((t - S.t0) / 1.1) % 1, 0.0012, 0.004);
      W.sun.focus([w.x, w.y, w.z], 60);
    },
    after(S, W, k, t) {
      const v = lerp(0.03, 1, io(seg(t, S.t0 + 0.3, C(S, "s031_full", 0.5))));
      dial(S.f, 1640, 560, 105, v, "phone power", S.in(0.2));
      S.badge("0.0000001 W ↔ 0.2 W", "", S.in(1.0));
    } },

  // ---------------------------------------------------------------------------------------------------------------
  // S084: fly low over the fields to the tower on the hill, then up to 40 km over the cell it serves (north-west)
  { id: "S084", place: "country",
    cam: (k, t, S, W) => {
      const ty = W.towerY;
      // low over the fields to 100 m from the tower, then up and back: the outline draws away from the tower toward
      // the north-west, and from 42 km up the whole cell fits in the frame (heights in log so the climb is even)
      const P = keys(k, [[0, [300, Math.log(14), 190]], [0.36, [75, Math.log(11), 46]], [0.58, [1000, Math.log(2200), 600]], [0.75, [1800, Math.log(8000), 1100]], [1, [-5000, Math.log(42000), -2900]]]);
      const Q = keys(k, [[0, [0, ty + 22, 0]], [0.36, [0, ty + 30, 0]], [0.58, [-1000, 0, -580]], [0.75, [-3000, 0, -1730]], [1, [W.cell.x, 0, W.cell.z]]]);
      const h = Math.exp(P[1]), y = W.height(P[0], P[2]) + h;
      return { p: [P[0], y, P[2]], q: Q, fov: lerp(50, 55, seg(k, 0.5, 1)), near: Math.max(0.5, h * 0.03) };
    },
    do(S, W, k, t) {
      W.walker.visible = false; W.phone.group.visible = false;
      const cut = io(seg(k, 0.36, 0.95));
      W.lineA.set(cut, 0.95, 0.0035, 1.2); W.lineB.set(cut, 0.95, 0.0035, 1.2);
      const fa = 0.16 * io(seg(k, 0.8, 0.97));
      W.fill.material.depthTest = false; W.fill.material.opacity = fa; W.fill.visible = fa > 0.002;
      W.sun.focus([0, W.towerY, 0], 300);
    },
    after(S, W, k, t) { S.badge("up to tens of km", "", S.in(after(S, "s084_tens", -0.1), 0.5)); } },

  // ---------------------------------------------------------------------------------------------------------------
  // S085: downtown, between tall buildings; the small cells drawn on the streets
  { id: "S085", place: "downtown",
    // crane up out of the street until the honeycomb shows over the whole grid (lines drawn over the roofs, fills on the streets)
    cam: move({ p: [[-150, 32, 0], [-90, 180, 0], [-20, 560, 20]], q: [[0, 4, 0], [10, 0, 0], [20, 0, -15]], fov: 50 }),
    do(S, W, k) { const a = io(seg(k, 0.3, 0.6)); W.hex.setFill(0.32 * a); W.hex.setLine(0.85 * a); },
    after(S, W, k) { S.badge("≈ 250 m", "", S.in(0.5)); } },

  // S086: orbit the lamp post with the small cell on it
  { id: "S086", place: "downtown",
    // from the street side round to look along the street (the lit street behind, not the dark shop windows)
    cam: orbit([LAMP.x, 4.6, LAMP.z], 5.2, 0.3, 62, 102, { q: [LAMP.x, 4.7, LAMP.z], fov: 42 }),
    after(S, W, k) { S.tag("small cell", [LAMP.x, CELL_TOP - 0.3, LAMP.z], 170, -120, S.in(0.4)); } },

  // ---------------------------------------------------------------------------------------------------------------
  // S087: orbit the fake pine among real ones; it turns see-through and shows the antennas inside
  { id: "S087", place: "pines",
    cam: (k, t, S, W) => {
      const y0 = W.baseY, e = glide(k), up = io(seg(k, 0.72, 1));
      // round from the north-west to the north-east, ending with the mountains (south-west) behind the tree
      // a slow zoom in on the head of the tree while it turns see-through, then wide again
      const a = deg(lerp(-45, 45, e)), r = lerp(34, 31, e), h = lerp(18, 21, e) + 6 * up, z = io(seg(k, 0.25, 0.5));
      return { p: [r * Math.sin(a), y0 + h, r * Math.cos(a)], q: L3([0, y0 + 15.5 + 2 * z, 0], [-14, y0 + 19, -14], up), fov: 44 - 15 * z + 13 * up };
    },
    do(S, W, k) { W.monoSee(io(seg(k, 0.3, 0.65)) - 0.45 * io(seg(k, 0.74, 0.96))); W.cables.visible = k > 0.28; }, // half see-through again as the camera pulls out, so the fake still reads as a pine
    after(S, W, k) { S.place("Monument, Colorado · 1992", S.in(0.3)); } },

  // ---------------------------------------------------------------------------------------------------------------
  // S089: swoop over the crowd toward the stage; the bars drop on a phone held up, the tower right there
  { id: "S089", place: "stadium",
    cam: (() => {
      // down over the crowd to just behind the hero's right shoulder, ending on the phone held up (the stage beyond)
      // there by the time the bars start to drop (k ~ 0.4), then a slow push in to the phone
      return (k, t, S, W) => {
        W.holdUp(1); W.heroPhone.group.getWorldPosition(_w);
        const ph = _w.toArray();
        const p = keys(k, [[0, [-40, 36, -40]], [0.22, [2, 20, -6]], [0.42, [27.2, 3.0, 8.8]], [1, [29.25, 2.3, 7.95]]]);
        const q = keys(k, [[0, [60, 8, 10]], [0.22, [50, 6, 6]], [0.42, [ph[0] + 2, ph[1] - 0.2, ph[2]]], [1, ph]]);
        return { p, q, fov: lerp(50, 40, io(seg(k, 0.2, 0.6))) };
      };
    })(),
    do(S, W, k, t) {
      W.holdUp(1);
      const n = Math.round(lerp(4, 0, seg(t, C(S, "s089_vanish"), C(S, "s089_tower"))));
      drawScreen(W.heroPhone, { mode: "call", name: "Alex", bars: n });
    },
    after(S, W, k, t) {
      const n = Math.round(lerp(4, 0, seg(t, C(S, "s089_vanish"), C(S, "s089_tower"))));
      W.heroPhone.group.getWorldPosition(_v);
      barsTag(S, S.at(_v.toArray()), n, S.in(after(S, "s089_vanish", -0.8), 0.4));
    } },

  // S090: orbit high; a few cells over the bowl, then the tile grid above it jams
  { id: "S090", place: "stadium",
    cam: orbit([0, 0, 0], 330, 230, 200, 245, { r1: 300, h1: 260, q: [0, 30, 0], q1: [0, 60, 0], fov: 50 }),
    do(S, W, k, t) {
      const ca = io(seg(t, C(S, "s090_cells"), C(S, "s090_cells", 0.8)));
      W.cells.setFill(0.22 * ca); W.cells.setLine(0.9 * ca);
      const ga = io(seg(k, 0.36, 0.48));
      W.grid.visible = ga > 0.002; W.gridEmpty.material.opacity = 0.22 * ga;
      const { GX, GY, TS, SUB } = W.G, nx = GX * SUB, ny = GY * SUB, ts = TS / SUB;
      const fk = io(seg(t, C(S, "s090_tiles", -0.3), S.t0 + 0.86 * S.dur));
      for (let i = 0; i < nx * ny; i++) {
        const s = clamp((fk * 1.04 - W.tinyOrder[i]) * 25);
        W.tiny.place(i, ((i % nx) - (nx - 1) / 2) * ts, (Math.floor(i / nx) - (ny - 1) / 2) * ts, s);
      }
      // the queue: tiles that don't fit, piling up past the edge of the full grid
      const qk = seg(k, 0.74, 1), nq = W.queue.nx * W.queue.ny;
      for (let i = 0; i < nq; i++) {
        const o = ((i * 7919) % nq) / nq, s = clamp((qk * 1.1 - o) * 12);
        W.queue.place(i, ((i % W.queue.nx) - (W.queue.nx - 1) / 2) * ts, GY * TS / 2 + 1.5 + Math.floor(i / W.queue.nx) * ts, s);
        W.queue.paint(i, TEAL);
      }
    },
    after(S, W, k) { S.badge("70,000 people", "", S.in(0.6)); } },

  // S091: dolly along a row as the seats turn see-through: an antenna under every few seats, each with its own cell
  { id: "S091", place: "stadium",
    cam: (k, t, S, W) => { const x = lerp(-7, 4, glide(k)); return { p: [x, 6.1, -50.0], q: [x + 3.2, 3.95, -51.7], fov: 50 }; },
    do(S, W, k, t) {
      W.hero.visible = false; W.heroPhone.group.visible = false; W.pathCrowd.visible = false; // the rows just in front are empty
      // the people of this row stand in front of their seats, facing the stage end of the bowl
      for (const p of W.rowPeople) {
        const s = p.seat; p.visible = true;
        p.position.set(s.x + 0.35 * Math.sin(s.yaw), s.y + 0.02, s.z + 0.35 * Math.cos(s.yaw)); p.rotation.y = s.yaw;
        pose(p, "stand");
      }
      const sa = io(seg(k, 0.25, 0.6));
      W.seatMat.opacity = 1 - 0.85 * sa; W.seatMat.depthWrite = sa < 0.05;
      const t0 = C(S, "s091_hundreds", -0.2);
      W.antRings.forEach((r, i) => {
        const s = W.ants[i], ph = seg(t, t0 + 0.04 * i, t0 + 0.04 * i + 0.5);
        r.position.set(s.x, s.y + 0.06, s.z); r.set(0.15 + 0.85 * oc(ph), 0.75 * ph);
      });
    },
    after(S, W, k, t) {
      // the label on an antenna with nobody standing in front of it, near the middle of the frame
      let best = null, bd = 1e9;
      W.rowSeats.forEach((s, i) => {
        if (i % 12 !== 5) return;
        const P = S.at([s.x, s.y + 0.08, s.z]);
        const d = Math.hypot(P.x - 900, P.y - 560);
        if (P.on && d < bd) { bd = d; best = [s.x, s.y + 0.08, s.z]; }
      });
      if (best) S.tag("under-seat antenna", best, -230, 170, S.in(after(S, "s091_under", -0.1), 0.4), { color: TE });
    } },

  // ---------------------------------------------------------------------------------------------------------------
  // Layer two: the handoff
  // S127: on the platform as the high-speed train pulls out; the chapter sting
  { id: "S127", place: "rail",
    cam: (k, t, S, W) => {
      const x0 = W.xAt(S.t0), xf = W.xAt(t), e = glide(k);
      return { p: [x0 + 11 + 3 * e, 2.6, 5.0], q: [xf - 30, 2.0, 4.6], fov: 48 };
    },
    after(S, W, k) { S.UI.sting(S.f, "LAYER TWO", "The handoff", k, S.in(0.1, 0.35, 0.05, 0.3)); } },

  // S128: down the aisle to Sam, on the phone in a window seat
  { id: "S128", place: "carriage",
    cam: move({ p: [[10.5, 1.72, -0.05], [4.6, 1.66, -0.05], [1.25, 1.5, -0.1]], q: [[-6, 1.2, 0], [-2, 1.2, 0.3], [SAM_AT.x - 0.05, 1.22, 1.05]], fov: [50, 44] }),
    do(S, W, k, t) { talk(W, t); } },

  // S129: fly alongside; the honeycomb on the ground, faint teal lines to the towers it measures, orange to the one in use
  { id: "S129", place: "rail",
    cam: (k, t, S, W) => {
      const px = phoneAt(W, t)[0], e = glide(k);
      return { p: L3([px - 60, 28, 120], [px - 300, 480, 1350], e), q: L3([px + 60, 3, -20], [px + 150, 0, -520], e), fov: lerp(50, 56, e), near: 1 };
    },
    do(S, W, k, t) {
      const ph = phoneAt(W, t), px = ph[0];
      const ha = io(seg(k, 0, 0.25)); W.hex.setFill(0.16 * ha); W.hex.setLine(0.8 * ha);
      const pa = panelOf(W, W.cellA), use = io(seg(t, C(S, "s129_using"), C(S, "s129_using", 0.6)));
      W.links[0].set(ph, pa, 0.85 + 0.15 * use, use > 0 && use < 1 ? use : -1, (0.0024 * (1 + 0.5 * use)) * 0.75, 0.012);
      hi(W.hiA, W.cellA, 0.16 * use, 0.9 * use, ORANGE);
      const sites = measured(W, phoneAt(W, S.t0)[0]);
      sites.forEach((s, i) => {
        const a = io(seg(t, C(S, "s129_measuring", 0.45 * i), C(S, "s129_measuring", 0.45 * i + 0.5)));
        const b = W.panelPos(s, W.facing(s, px, TRACK_Z));
        W.links[2 + i].set(ph, L3(ph, b, a), 0.8 * a, -1, 0.0015, 0.012);
      });
    } },

  // S130: rise slowly; the current tower's meter shrinks, the next one's grows
  { id: "S130", place: "rail",
    cam: (k, t, S, W) => {
      const px = phoneAt(W, t)[0], e = glide(k);
      return { p: L3([px - 60, 380, 1180], [px - 110, 640, 1520], e), q: L3([px + 430, 0, -120], [px + 460, 0, -150], e), fov: 55, near: 2 };
    },
    do(S, W, k, t) {
      const ph = phoneAt(W, t), pa = panelOf(W, W.cellA), pb = panelOf(W, W.cellB);
      W.hex.setFill(0.1); W.hex.setLine(0.6);
      hi(W.hiA, W.cellA, 0.16, 0.9, ORANGE); hi(W.hiB, W.cellB, 0.12, 0.7, TEAL);
      W.links[0].set(ph, pa, 0.95, -1, 0.00180, 0.012);
      W.links[2].set(ph, pb, 0.85, -1, 0.0016, 0.012);
    },
    after(S, W, k, t) { meters(S, W, phoneAt(W, t)[0], S.in(0.4)); } },

  // S131: track the train; the teal meter passes the margin, and the phone's report flies up to the current tower
  { id: "S131", place: "rail",
    cam: (k, t, S, W) => {
      const px = phoneAt(W, t)[0], e = glide(k);
      return { p: [px + lerp(90, 50, e), lerp(34, 30, e), lerp(125, 112, e)], q: [px - 260, 22, -400], fov: 50, near: 0.5 };
    },
    do(S, W, k, t) {
      const ph = phoneAt(W, t), pa = panelOf(W, W.cellA), pb = panelOf(W, W.cellB);
      W.hex.setFill(0.08); W.hex.setLine(0.6);
      hi(W.hiA, W.cellA, 0.12, 0.85, ORANGE); hi(W.hiB, W.cellB, 0.08, 0.6, TEAL);
      const u = seg(t, W.tRep, W.tRep + 0.9);
      W.links[0].set(ph, pa, 0.95, u > 0 && u < 1 ? u : -1, 0.00180, 0.012);
      W.links[2].set(ph, pb, 0.85, -1, 0.0016, 0.012);
    },
    after(S, W, k, t) {
      meters(S, W, phoneAt(W, t)[0], S.in(0.1), true);
      const u = seg(t, W.tRep, W.tRep + 0.9);
      const p = L3(phoneAt(W, t), panelOf(W, W.cellA), u);
      S.tag("report", p, 120, -90, win(t, W.tRep - 0.05, W.tRep + 2.6, 0.25, 0.4));
    } },

  // S132: from the old tower to the new one; light runs along the fibre between them, the new tower's radio comes on
  { id: "S132", place: "rail",
    // side-on to the line between the towers (1.45 km back, 850 m up), dollying from the old tower's side toward the
    // new one's, so both towers, the train and the whole fibre stay in the frame while the light crosses
    cam: (k, t, S, W) => {
      const A = W.towerA, B = W.towerB, e = glide(k);
      const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, ux = B.x - A.x, uz = B.z - A.z, ul = Math.hypot(ux, uz);
      const u = [ux / ul, uz / ul], v = [uz / ul, -ux / ul], s = lerp(-110, 130, e);
      return { p: [mx - 1450 * v[0] + s * u[0], lerp(850, 820, e), mz - 1450 * v[1] + s * u[1]], q: [mx + s * u[0], 0, mz + s * u[1]], fov: 54, near: 2 };
    },
    do(S, W, k, t) {
      const ph = phoneAt(W, t), pa = panelOf(W, W.cellA), pb = panelOf(W, W.cellB);
      W.links[0].set(ph, pa, 0.9, -1, 0.00165, 0.012);
      W.fibreLine.visible = true;
      // the light runs from the old tower down to the railway, along it and across to the new tower (the line it
      // leaves behind stays lit; a bright head where it is)
      const fp = W.fibrePath, lens = fp.slice(1).map((b, i) => Math.hypot(b[0] - fp[i][0], b[2] - fp[i][2]));
      const head = io(seg(k, 0.08, 0.62)) * lens.reduce((a, b) => a + b, 0);
      let acc = 0;
      lens.forEach((L, i) => {
        const f = clamp((head - acc) / L), a = [fp[i][0], 2.5, fp[i][2]], b = [fp[i + 1][0], 2.5, fp[i + 1][2]];
        if (f > 0) W.fibreBeams[i].set(a, L3(a, b, f), 0.95, f < 1 ? 0.995 : -1, 0.0017, 0.05);
        acc += L;
      });
      const r = io(seg(t, C(S, "s132_ready", -0.1), C(S, "s132_ready", 0.5)));
      for (const l of W.towerB.leds) l.material.emissiveIntensity = 0.15 + 3.5 * r;
      // the new tower's radio comes on: teal waves from its panel, one every 0.9 s
      for (let i = 0; i < 2; i++) {
        const ph = ((t - C(S, "s132_ready", -0.1)) / 0.9 + i * 0.5) % 1;
        W.shells[i].material.uniforms.c.value.set(TEAL);
        ringAt(W.shells[i], pb, 4 + 70 * oc(ph), 0.8 * r * (1 - ph));
      }
      hi(W.hiB, W.cellB, 0.12 * r, 0.75 * r, TEAL);
    } },

  // S133: chase the train; the orange link snaps from the old tower to the new one
  { id: "S133", place: "rail",
    cam: (k, t, S, W) => {
      const px = phoneAt(W, t)[0], e = glide(k);
      return { p: L3([px - 430, 270, 560], [px - 330, 240, 480], e), q: [px + 260, 0, -160], fov: 52, near: 1 };
    },
    do(S, W, k, t) {
      const ph = phoneAt(W, t), pa = panelOf(W, W.cellA), pb = panelOf(W, W.cellB), tj = W.tJump;
      const j = seg(t, tj, tj + 0.12);
      W.hex.setFill(0.08); W.hex.setLine(0.6);
      W.links[0].set(ph, pa, 0.95 * (1 - j), -1, 0.00180, 0.012);
      const g = seg(t, tj, tj + 0.35);
      W.links[1].set(ph, L3(ph, pb, oc(g)), 0.95 * (g > 0 ? 1 : 0), g < 1 ? g : -1, 0.00180, 0.012);
      W.links[2].set(ph, pb, 0.85 * (1 - j), -1, 0.0016, 0.012);
      hi(W.hiA, W.cellA, 0.16 * (1 - j), 0.9 * (1 - j), ORANGE); hi(W.hiB, W.cellB, lerp(0.12, 0.16, j), lerp(0.7, 0.9, j), j > 0.5 ? ORANGE : TEAL);
      for (const l of W.towerB.leds) l.material.emissiveIntensity = 3.6;
      flash(W, ph, t, tj);
    } },

  // S134: slow motion; a timer counts to 0.03 s while the link jumps
  { id: "S134", place: "rail",
    cam: (k, t, S, W) => {
      const ph = slowPhone(W, t, S), e = glide(k), a = deg(lerp(-30, 50, e)), r = 140, h = lerp(60, 90, e);
      return { p: [ph[0] + r * Math.sin(a), ph[1] + h, ph[2] + r * Math.cos(a)], q: [ph[0] + 20, ph[1], ph[2] - 20], fov: 50, near: 0.5 };
    },
    do(S, W, k, t) {
      const ph = slowPhone(W, t, S);
      W.train.position.x = ph[0] - W.phoneAt(0)[0];
      const pa = panelOf(W, W.cellA), pb = panelOf(W, W.cellB), h = C(S, "s134_hundredths");
      const ta = h - 0.2, tb = h + 2.2, mid = (ta + tb) / 2;
      const off = io(seg(t, ta, mid)), on = io(seg(t, mid, tb));
      W.hex.setFill(0.06); W.hex.setLine(0.5);
      // the old link pulls back to the phone, then the new one reaches out to the new tower
      W.links[0].set(ph, L3(ph, pa, 1 - off), 0.95 * (off < 1 ? 1 : 0), -1, 0.00180, 0.012);
      W.links[1].set(ph, L3(ph, pb, on), 0.95 * (on > 0 ? 1 : 0), on > 0 && on < 1 ? on : -1, 0.00180, 0.012);
      hi(W.hiA, W.cellA, 0.14 * (1 - off), 0.9 * (1 - off), ORANGE); hi(W.hiB, W.cellB, 0.14 * on, 0.9 * on, ORANGE);
      for (const l of W.towerB.leds) l.material.emissiveIntensity = 3.6;
      flash(W, ph, t, tb);
    },
    after(S, W, k, t) {
      const h = C(S, "s134_hundredths"), ta = h - 0.2, tb = h + 2.2;
      S.UI.timer(S.f, `${(0.03 * seg(t, ta, tb)).toFixed(3)} s`, 960, 930, S.in(0.5));
      S.badge("≈ 0.03 s", "", S.in(after(S, "s134_hundredths", 0.2), 0.5));
    } },

  // S135: push in on Sam, still talking, smiling
  { id: "S135", place: "carriage",
    cam: move({ p: [[1.45, 1.58, -0.3], [1.28, 1.45, 0.15]], q: [[SAM_AT.x, 1.27, 1.05], [SAM_AT.x, 1.29, 1.06]], fov: [40, 36] }),
    do(S, W, k, t) { talk(W, t, 1); } },

  // S136: at full speed (10x time-lapse): cells slide past, the handoff counter climbs
  { id: "S136", place: "rail",
    cam: (k, t, S, W) => {
      const px = phoneAt(W, t)[0];
      return { p: [px - 900, 650, 380], q: [px + 500, 0, -80], fov: 52, near: 5 };
    },
    do(S, W, k, t) {
      const ph = phoneAt(W, t), px = ph[0], c = W.servingAt(px), p = panelOf(W, c);
      W.hex.setFill(0.12); W.hex.setLine(0.75);
      hi(W.hiA, c, 0.18, 0.95, ORANGE);
      W.links[0].set(ph, p, 0.95, -1, 0.00180, 0.012);
      // a burst at each handoff
      const h = W.handoffs.find((o) => o.x > px - FAST * 0.6 && o.x <= px);
      if (h) { W.shells[1].material.uniforms.c.value.set(ORANGE); const u = (px - h.x) / (FAST * 0.6); ringAt(W.shells[1], ph, 5 + 90 * oc(u), 0.7 * (1 - u)); }
    },
    after(S, W, k, t) {
      const x0 = phoneAt(W, S.t0)[0], px = phoneAt(W, t)[0], n = W.handoffsBetween(x0, px), a = S.in(0.3);
      counter(S, n, (t - S.t0) * LAPSE, a);
      S.badge("every ≈ 14 s at 300 km/h", "", S.in(after(S, "s136_fourteen", -0.1), 0.5));
    } },

  // S137: rise high; the route behind the train, ticked at every handoff; the call stays up
  { id: "S137", place: "rail",
    cam: (k, t, S, W) => {
      const px = phoneAt(W, t)[0], x0 = STATION_X + W.phoneAt(0)[0] + 170, e = io(clamp(k * 1.05));
      const mid = (x0 + px) / 2, y = 900 * Math.pow(12000 / 900, e);
      return { p: [lerp(px - 1300, mid, e), y, lerp(700, 7000, e)], q: [lerp(px, mid, e), 0, 0], fov: 55, near: Math.max(1, y * 0.03) };
    },
    do(S, W, k, t) {
      const ph = phoneAt(W, t), px = ph[0], x0 = STATION_X + W.phoneAt(0)[0] + 170, c = W.servingAt(px), p = panelOf(W, c);
      const y = S.camera.position.y;
      W.hex.setFill(0.05); W.hex.setLine(0.35);
      hi(W.hiA, c, 0.15, 0.9, ORANGE);
      W.links[0].set(ph, p, 0.95, -1, 0.00195, 0.012);
      const ra = io(seg(k, 0.05, 0.35));
      W.route.visible = ra > 0.01; W.route.material.opacity = 0.9 * ra;
      W.route.position.set((x0 + px) / 2, 2.5, TRACK_Z); W.route.scale.set(px - x0, 1, Math.max(0.6, y * 0.0011));
      const ts = Math.max(0.5, y / 4500);
      W.handoffs.forEach((h, i) => {
        const tk = W.ticks[i];
        tk.visible = ra > 0.01 && h.x > x0 && h.x <= px; tk.material.opacity = ra;
        tk.scale.set(ts, 1, ts);
      });
    } },
];

// ---------- helpers that need the shot list's names ----------
const FAST = 300 / 3.6 * LAPSE; // metres of track per second of film in S136-S137
/** Sam on the phone, talking (gestures with the free hand); smile: a happy nod */
function talk(W, t, smile = 0) {
  const s = W.sam;
  // the free (right) hand moves a little over the lap as Sam talks
  s.armR.sh.rotation.x = -0.3 - 0.14 * Math.max(0, Math.sin(t * 2.6)); s.armR.el.rotation.x = -1.3 - 0.28 * Math.sin(t * 1.9 + 1);
  s.armR.sh.rotation.z = -0.06 - 0.06 * Math.max(0, Math.sin(t * 2.6));
  s.head.rotation.x = 0.04 * Math.sin(t * 3.1) - 0.08 * smile * Math.max(0, Math.sin(t * 4.2));
  s.head.rotation.y = 0.06 * Math.sin(t * 0.9);
  s.head.rotation.z = 0.06 + 0.04 * smile;
}
/** S134's slow motion: the train barely moves (1.5 m/s) from where it was at the start of the shot */
function slowPhone(W, t, S) { const p = W.phoneAt(W.xAt(S.t0)); return [p[0] + 1.5 * (t - S.t0), p[1], p[2]]; }
/** S136's handoff counter and trip clock (bottom left), and the speed-up note */
function counter(S, n, trip, a) {
  if (a <= 0.001) return;
  const f = S.f, x = 84, y = 1080 - 84 - 150;
  const mm = Math.floor(trip / 60), ss = Math.floor(trip % 60);
  pill(f, x, y, 360, 150, a);
  f.save(); f.globalAlpha = a; f.fillStyle = OR; f.fillRect(x, y + 14, 6, 122); f.restore();
  S.UI.text(f, String(n), x + 32, y + 92, { size: 80, weight: 800, color: "#fff", alpha: a });
  S.UI.text(f, n === 1 ? "handoff" : "handoffs", x + 40 + S.UI.measure(f, String(n), 80, 800), y + 92, { size: 34, weight: 700, color: "#c9ccc8", alpha: a });
  S.UI.text(f, `trip time ${mm}:${String(ss).padStart(2, "0")}  ·  10× speed`, x + 32, y + 132, { size: 24, weight: 600, color: "#c9ccc8", alpha: a });
}
