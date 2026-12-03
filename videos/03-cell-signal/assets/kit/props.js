// Set kit: props built in code. Phones (today's and 1973's), the cell-site hardware (panel antenna to the Andrew
// SBNHH-1D65A's real size, the radio unit behind it, the mast and its sector frame, a 5G massive-MIMO panel, a small
// cell, a lattice tower, a disguised pine), and the street's vehicles, trees and a coffee cup.
import { THREE, box, cyl, rod, mulberry32, shadows, ORANGE, TEAL } from "./core.js";
import { RoundedBoxGeometry } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/geometries/RoundedBoxGeometry.js/+esm";
import { mergeGeometries } from "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/utils/BufferGeometryUtils.js/+esm";

export { RoundedBoxGeometry, mergeGeometries };
const M = (color, rough = 0.6, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
export const MAT = {
  steel: M(0x9aa0a6, 0.45, 0.85), galv: M(0xa9adb0, 0.55, 0.7), alu: M(0xc9ccce, 0.35, 0.9), radome: M(0xc8cac6, 0.55, 0.0),
  radomeEnd: M(0x9a9d9a, 0.6), black: M(0x1d1f22, 0.6), rubber: M(0x161616, 0.85), yellow: M(0xe2b521, 0.5), copper: M(0xb87333, 0.35, 0.9),
  white: M(0xf2f2ee, 0.5), glass: M(0x1b2630, 0.06, 0.2, { transparent: true, opacity: 0.55 }), board: M(0x1d5236, 0.55), chip: M(0x22252a, 0.4, 0.2),
  gold: M(0xc9a24a, 0.3, 1), plastic: M(0x2a2c30, 0.4), orange: M(ORANGE, 0.45), teal: M(TEAL, 0.45),
};

// ---------- the phone (today's) ----------
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}
/** Points round a rounded rectangle (w x h, corner r) from fraction u0 to u1 of the way round (0 = bottom middle, anticlockwise). */
function ringPath(w, h, r, u0, u1, n = 40) {
  const s = roundedRectShape(w, h, r);
  const pts = s.getSpacedPoints(400);
  // rotate so 0 = bottom middle
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = (u0 + (u1 - u0) * (i / n) + 1) % 1;
    const p = pts[Math.floor(u * 400) % 400];
    out.push(new THREE.Vector3(p.x, p.y, 0));
  }
  return out;
}

/**
 * Today's phone, 147 x 71.5 x 7.8 mm, lying screen up in its own frame: x across, y along (top = +y), z up out of the screen.
 * Exploded with explode(k): layers rise apart. frame pieces: P.antennas (metal frame segments that are antennas),
 * P.gaps (plastic gaps). Screen texture is a canvas the scenes draw on (P.screen.draw(fn)).
 */
export function phone(o = {}) {
  const W = 0.0715, Hh = 0.147, D = 0.0078, R = 0.009;
  const g = new THREE.Group();
  const P = { group: g, layers: [] };
  const frameMat = M(o.frame ?? 0x7d838a, 0.3, 0.9);
  // the frame: metal pieces split by plastic gaps (antenna breaks), as on phones since 2010
  const gapsU = o.gapsU ?? [0.11, 0.39, 0.61, 0.89, 0.5];
  const cuts = [...gapsU].sort((a, b) => a - b);
  P.antennas = []; P.gaps = [];
  const sect = new THREE.Shape();
  sect.moveTo(-0.0011, -D / 2); sect.lineTo(0.0011, -D / 2); sect.lineTo(0.0011, D / 2); sect.lineTo(-0.0011, D / 2); sect.closePath();
  for (let i = 0; i < cuts.length; i++) {
    const u0 = cuts[i] + 0.004, u1 = (i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + 1) - 0.004;
    const pts = ringPath(W, Hh, R, u0, u1, 48);
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.ExtrudeGeometry(sect, { steps: 80, bevelEnabled: false, extrudePath: curve });
    const m = new THREE.Mesh(geo, frameMat.clone());
    P.antennas.push(m); g.add(m);
    const gp = ringPath(W, Hh, R, cuts[i] - 0.003, cuts[i] + 0.003, 2);
    const gm = new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.0026, D * 0.98), M(0x2b2d31, 0.5));
    gm.position.copy(gp[1]);
    P.gaps.push(gm); g.add(gm);
  }
  const slab = (z, th, mat, inset = 0.0012, name = "") => {
    const geo = new RoundedBoxGeometry(W - inset * 2, Hh - inset * 2, th, 3, R - inset);
    const m = new THREE.Mesh(geo, mat); m.position.z = z; m.name = name;
    const L = new THREE.Group(); L.add(m); L.base = z; g.add(L); P.layers.push(L); return m;
  };
  P.back = slab(-D / 2 + 0.0006, 0.0012, M(o.back ?? 0x3a3f45, 0.25, 0.1), 0.0011, "back");
  P.battery = slab(-0.0012, 0.0036, M(0x2c2f34, 0.55), 0.008, "battery");
  P.battery.scale.set(0.82, 0.55, 1); P.battery.position.y = -0.016;
  // the logic board with chips (radio chip, processor), toward the top
  const boardL = new THREE.Group(); boardL.base = 0.0012; g.add(boardL); P.layers.push(boardL);
  const board = box(W * 0.78, 0.045, 0.0009, MAT.board, 0, 0.044, 0.0012); boardL.add(board);
  P.cpu = box(0.014, 0.014, 0.0016, MAT.chip, -0.008, 0.05, 0.0024); boardL.add(P.cpu);
  P.radioChip = box(0.01, 0.008, 0.0014, MAT.chip, 0.014, 0.038, 0.0023); boardL.add(P.radioChip);
  P.micChip = box(0.005, 0.005, 0.0012, MAT.chip, 0.016, 0.058, 0.0022); boardL.add(P.micChip);
  for (let i = 0; i < 6; i++) boardL.add(box(0.004, 0.003, 0.0012, MAT.gold, -0.022 + i * 0.006, 0.026, 0.0021));
  // display + glass on top; the screen face is a canvas texture
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 1052;
  const ctx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const disp = slab(D / 2 - 0.0016, 0.0016, M(0x050608, 0.2), 0.0013, "display");
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.005, Hh - 0.005), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.z = 0.00081; disp.add(face);
  P.glass = slab(D / 2 - 0.0003, 0.0006, M(0x0b0d10, 0.03, 0.1, { transparent: true, opacity: 0.35 }), 0.0011, "glass");
  P.screen = { canvas: cv, ctx, tex, face, last: null,
    /** draw(key, fn): redraws only when key changes. */
    draw(key, fn) { if (key === this.last) return; this.last = key; ctx.clearRect(0, 0, 512, 1052); fn(ctx, 512, 1052); tex.needsUpdate = true; } };
  // the microphone hole at the bottom edge
  P.mic = new THREE.Object3D(); P.mic.position.set(0.012, -Hh / 2, 0); g.add(P.mic);
  P.top = new THREE.Object3D(); P.top.position.set(0, Hh / 2, 0); g.add(P.top);
  P.size = { W, H: Hh, D };
  /** k 0..1 separates the layers by up to gap metres each. */
  P.explode = (k, gap = 0.03) => { P.layers.forEach((L, i) => { L.position.z = k * gap * (i - 1.5); }); };
  shadows(g);
  face.castShadow = false;
  return P;
}

/** A simple phone UI on the screen canvas. state: { mode: "call" | "home" | "list" | "incoming" | "dark", name, sec, bars } */
export function drawScreen(P, s) {
  const key = JSON.stringify(s);
  P.screen.draw(key, (c, w, h) => {
    if (s.mode === "dark") { c.fillStyle = "#050608"; c.fillRect(0, 0, w, h); return; }
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, s.mode === "incoming" ? "#163a3a" : "#1a2230"); g.addColorStop(1, "#0b0e14");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff"; c.font = "600 30px Inter, sans-serif"; c.textAlign = "left"; c.fillText("9:41", 44, 64);
    for (let i = 0; i < 4; i++) { c.globalAlpha = i < (s.bars ?? 4) ? 1 : 0.3; c.fillRect(380 + i * 18, 64 - 8 - i * 7, 12, 8 + i * 7); }
    c.globalAlpha = 1;
    c.textAlign = "center";
    if (s.mode === "home" || s.mode === "list") {
      c.font = "700 54px Inter, sans-serif"; c.fillText("Favourites", w / 2, 190);
      const names = ["Sam", "Mum", "Alex", "Office"];
      names.forEach((n, i) => {
        c.fillStyle = s.tap === n ? "#e4570f" : "rgba(255,255,255,0.08)"; c.beginPath(); c.roundRect(40, 250 + i * 130, w - 80, 110, 24); c.fill();
        c.fillStyle = "#fff"; c.font = "600 46px Inter, sans-serif"; c.textAlign = "left"; c.fillText(n, 80, 322 + i * 130); c.textAlign = "center";
      });
    } else {
      c.font = "700 72px Inter, sans-serif"; c.fillText(s.name ?? "Sam", w / 2, 300);
      c.font = "500 40px Inter, sans-serif"; c.fillStyle = "rgba(255,255,255,0.75)";
      c.fillText(s.mode === "incoming" ? "incoming call" : s.mode === "talk" ? `0:${String(s.sec ?? 3).padStart(2, "0")}` : "calling…", w / 2, 370);
      if (s.mode === "incoming") {
        c.fillStyle = "#1fae5b"; c.beginPath(); c.arc(w * 0.72, h - 200, 64, 0, 7); c.fill();
        c.fillStyle = "#d9363e"; c.beginPath(); c.arc(w * 0.28, h - 200, 64, 0, 7); c.fill();
      } else {
        c.fillStyle = "#d9363e"; c.beginPath(); c.arc(w / 2, h - 200, 64, 0, 7); c.fill();
      }
    }
  });
}

/** Martin Cooper's 1973 handheld (generic, no logo): about 25 cm tall with a stubby antenna. Stands on y = 0, buttons toward +z. */
export function brickPhone() {
  const g = new THREE.Group();
  const beige = M(0xd9cdb0, 0.55), dark = M(0x3a352e, 0.5);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.045, 0.23, 0.09, 4, 0.012), beige); body.position.y = 0.115; g.add(body);
  const face = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.12, 0.004, 2, 0.002), dark); face.position.set(0, 0.105, 0.045); g.add(face);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.add(box(0.008, 0.012, 0.004, M(0xece4d0, 0.5), -0.011 + c * 0.011, 0.07 + r * 0.02, 0.048));
  const ant = cyl(0.006, 0.008, 0.06, dark, 10, 0, 0.26, -0.015); g.add(ant);
  const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 16), dark); ear.rotation.x = Math.PI / 2; ear.position.set(0, 0.2, 0.046); g.add(ear);
  shadows(g);
  g.top = ant;
  return g;
}

// ---------- the cell site ----------
/**
 * A sector panel antenna like the Andrew SBNHH-1D65A (1.41 m, 301 x 180 mm, light-grey fibreglass radome).
 * Its own frame: centred at the origin, facing -z (the beam goes out along -z), y up.
 * Inside: an aluminium reflector, one column of big low-band crosses and two of small high-band crosses,
 * a tilt motor (RET) with its rod and phase shifters, six connectors on the bottom.
 * P.cover is the radome (slide it up / fade it to open); P.lowX / P.highX are the crosses (each { arms: [a, b] }).
 */
export function panelAntenna(o = {}) {
  const h = o.h ?? 1.41, w = 0.301, d = 0.18;
  const g = new THREE.Group();
  const P = { group: g, h, w, d, lowX: [], highX: [] };
  const coverMat = MAT.radome.clone(); coverMat.transparent = true;
  const cover = new THREE.Group();
  const shell = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, 0.03), coverMat); cover.add(shell);
  cover.add(box(w * 1.01, 0.03, d * 1.01, MAT.radomeEnd, 0, h / 2 - 0.015, 0), box(w * 1.01, 0.04, d * 1.01, MAT.radomeEnd, 0, -h / 2 + 0.02, 0));
  g.add(cover);
  P.cover = cover; P.coverMat = coverMat;
  // inside
  const inner = new THREE.Group(); g.add(inner); P.inner = inner;
  const refl = box(w - 0.03, h - 0.08, 0.004, MAT.alu, 0, 0, d / 2 - 0.035); inner.add(refl); P.reflector = refl;
  // folded side walls of the reflector
  inner.add(box(0.004, h - 0.08, 0.05, MAT.alu, -(w - 0.03) / 2, 0, d / 2 - 0.06), box(0.004, h - 0.08, 0.05, MAT.alu, (w - 0.03) / 2, 0, d / 2 - 0.06));
  const crossMatA = M(0xd7d9db, 0.3, 0.85), crossMatB = M(0xd7d9db, 0.3, 0.85);
  const makeX = (x, y, size, stalk) => {
    const xg = new THREE.Group();
    xg.position.set(x, y, d / 2 - 0.037 - stalk);
    const st = cyl(size * 0.06, size * 0.08, stalk, MAT.alu, 8); st.rotation.x = Math.PI / 2; st.position.z = stalk / 2; xg.add(st);
    const a = box(size, size * 0.09, size * 0.06, crossMatA.clone()); a.rotation.z = Math.PI / 4; xg.add(a);
    const b = box(size, size * 0.09, size * 0.06, crossMatB.clone()); b.rotation.z = -Math.PI / 4; xg.add(b);
    inner.add(xg);
    return { group: xg, arms: [a, b] };
  };
  const nLow = Math.max(3, Math.round((h - 0.2) / 0.26));
  for (let i = 0; i < nLow; i++) P.lowX.push(makeX(0, -h / 2 + 0.16 + i * ((h - 0.32) / (nLow - 1)), 0.15, 0.06));
  const nHigh = Math.max(6, Math.round((h - 0.16) / 0.11));
  for (const cx of [-0.085, 0.085]) for (let i = 0; i < nHigh; i++) P.highX.push(makeX(cx, -h / 2 + 0.1 + i * ((h - 0.2) / (nHigh - 1)), 0.062, 0.03));
  // the tilt motor at the bottom, its rod up the back, and the phase-shifter plates it slides
  P.ret = box(0.05, 0.11, 0.04, MAT.black, 0.1, -h / 2 + 0.1, d / 2 - 0.06); inner.add(P.ret);
  P.rod = box(0.008, h - 0.3, 0.008, MAT.steel, 0.1, 0, d / 2 - 0.05); inner.add(P.rod);
  P.shifters = [];
  for (let i = 0; i < 4; i++) { const s = box(0.05, 0.06, 0.006, MAT.copper, 0.1, -h / 2 + 0.35 + i * (h - 0.6) / 3, d / 2 - 0.058); inner.add(s); P.shifters.push(s); }
  // six connectors on the bottom
  P.ports = [];
  for (let i = 0; i < 6; i++) { const c = cyl(0.012, 0.012, 0.05, MAT.galv, 10, -0.1 + (i % 3) * 0.1, -h / 2 - 0.025, -0.03 + Math.floor(i / 3) * 0.06); g.add(c); P.ports.push(c); }
  /** opened 0..1: the radome slides up off the panel and fades. */
  P.open = (k, see = false) => {
    cover.position.y = k * (h + 0.25);
    coverMat.opacity = see ? 1 - 0.85 * k : 1 - k;
    cover.visible = coverMat.opacity > 0.01;
    inner.visible = k > 0.001 || see;
    coverMat.depthWrite = coverMat.opacity > 0.95;
  };
  P.open(0);
  /** the beam leaves from the front face */
  P.front = new THREE.Object3D(); P.front.position.set(0, 0, -d / 2); g.add(P.front);
  shadows(g);
  return P;
}

/** The radio unit (RRU) that sits behind each panel: a finned box with its cables. Faces -z, centred. */
export function radioUnit() {
  const g = new THREE.Group();
  const body = box(0.3, 0.45, 0.13, M(0xb9bcbe, 0.55, 0.3)); g.add(body);
  for (let i = 0; i < 9; i++) g.add(box(0.008, 0.42, 0.04, M(0xa9acae, 0.5, 0.4), -0.13 + i * 0.0325, 0, 0.085));
  const led = box(0.02, 0.02, 0.006, new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x22ff66, emissiveIntensity: 0.4 }), 0.1, 0.18, -0.068);
  g.add(led);
  g.led = led;
  shadows(g);
  return g;
}

/**
 * A rooftop mast with a triangular sector frame and three panels at 120°, each with its radio unit behind it.
 * az: the first panel's facing, degrees (0 = the panel faces +z). tilt: mechanical downtilt (deg).
 * Returns { group, panels: [P...], radios: [...], top (y of the panel centres), feeder (bottom of the cable run) }
 */
export function mast(o = {}) {
  const g = new THREE.Group();
  const H = o.h ?? 6, az = o.az ?? 0, ph = o.panelH ?? 1.41;
  const pole = cyl(0.11, 0.13, H, MAT.galv, 16, 0, H / 2, 0); g.add(pole);
  g.add(cyl(0.3, 0.3, 0.06, MAT.galv, 16, 0, 0.03, 0)); // base plate
  const top = H - ph / 2 - 0.25;
  const R = 0.85;
  // the sector frame: a triangle of pipes round the pole, at two heights
  for (const y of [top - ph * 0.35, top + ph * 0.35]) {
    const pts = [0, 1, 2].map((i) => { const a = THREE.MathUtils.degToRad(az + i * 120); return [R * Math.sin(a), y, R * Math.cos(a)]; });
    for (let i = 0; i < 3; i++) {
      g.add(rod(pts[i], pts[(i + 1) % 3], 0.035, MAT.galv));
      g.add(rod([0, y, 0], pts[i], 0.03, MAT.galv));
    }
  }
  const panels = [], radios = [];
  for (let i = 0; i < 3; i++) {
    const a = THREE.MathUtils.degToRad(az + i * 120 + 60);
    const arm = new THREE.Group();
    arm.position.set(0, top, 0);
    arm.rotation.y = a;
    g.add(arm);
    // pipe mount between the frame corners
    const mp = cyl(0.04, 0.04, ph + 0.5, MAT.galv, 10, 0, 0, R * 0.55); arm.add(mp);
    const P = panelAntenna({ h: ph });
    // panel faces outward (+z of the arm), so turn it round (it faces -z in its own frame)
    P.group.rotation.y = Math.PI;
    P.group.position.set(0, 0, R * 0.55 + 0.2);
    const tiltG = new THREE.Group(); tiltG.add(P.group); arm.add(tiltG);
    tiltG.rotation.x = THREE.MathUtils.degToRad(o.tilt ?? 3);
    P.tiltG = tiltG;
    const rru = radioUnit(); rru.rotation.y = Math.PI; rru.position.set(0, -0.2, R * 0.55 - 0.12); arm.add(rru);
    // short jumpers from the radio to the panel's bottom
    arm.add(rod([0, -0.43, R * 0.55 - 0.12], [0, -ph / 2 - 0.05, R * 0.55 + 0.2], 0.012, MAT.black));
    arm.add(rod([0.06, -0.43, R * 0.55 - 0.12], [0.06, -ph / 2 - 0.05, R * 0.55 + 0.2], 0.012, MAT.black));
    P.arm = arm; P.azimuth = az + i * 120 + 60;
    panels.push(P); radios.push(rru);
  }
  // the fibre (yellow) and power (black) down the pole
  g.add(rod([0.14, top - 0.4, 0.05], [0.14, 0.1, 0.05], 0.014, MAT.yellow));
  g.add(rod([0.14, top - 0.4, -0.05], [0.14, 0.1, -0.05], 0.018, MAT.black));
  shadows(g);
  return { group: g, panels, radios, top, H };
}

/** A 5G massive-MIMO panel (about 0.9 x 0.5 m, 30 kg class) with a 16 x 16 grid of tiny antennas inside. Faces -z. */
export function mimoPanel() {
  const g = new THREE.Group();
  const w = 0.5, h = 0.9, d = 0.14;
  const coverMat = MAT.radome.clone(); coverMat.transparent = true;
  const cover = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.02), coverMat); g.add(cover);
  const inner = new THREE.Group(); g.add(inner);
  inner.add(box(w - 0.04, h - 0.04, 0.004, MAT.alu, 0, 0, d / 2 - 0.03));
  const els = [];
  const pm = M(0xd7d9db, 0.3, 0.85);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const e = box(0.018, 0.03, 0.004, pm.clone(), -w / 2 + 0.04 + i * ((w - 0.08) / 15), -h / 2 + 0.05 + j * ((h - 0.1) / 15), d / 2 - 0.045);
    inner.add(e); els.push(e);
  }
  shadows(g);
  const front = new THREE.Object3D(); front.position.set(0, 0, -d / 2); g.add(front);
  return { group: g, cover, coverMat, inner, els, front, see: (k) => { coverMat.opacity = 1 - 0.85 * k; coverMat.depthWrite = k < 0.05; inner.visible = k > 0.01; } };
}

/** A small cell: a grey canister on a lamp post. */
export function smallCell() {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.16, 0.7, M(0x8d9194, 0.5, 0.2), 20, 0, 0, 0));
  g.add(cyl(0.165, 0.165, 0.04, M(0x6d7174, 0.5, 0.3), 20, 0, 0.33, 0), cyl(0.165, 0.165, 0.04, M(0x6d7174, 0.5, 0.3), 20, 0, -0.33, 0));
  shadows(g);
  return g;
}

/** A lattice tower (countryside), h metres tall, with three panels near the top. */
export function latticeTower(h = 40) {
  const g = new THREE.Group();
  const geos = [];
  const legs = [0, 1, 2].map((i) => THREE.MathUtils.degToRad(i * 120));
  const at = (y, a) => { const r = 3.2 * (1 - y / h) + 0.6; return [r * Math.sin(a), y, r * Math.cos(a)]; };
  const addRod = (a, b, r) => { const m = rod(a, b, r, MAT.galv, 6); m.updateMatrix(); const gg = m.geometry.clone().applyMatrix4(m.matrix); geos.push(gg); };
  for (const a of legs) addRod(at(0, a), at(h, a), 0.12);
  const n = Math.round(h / 3);
  for (let k = 0; k < n; k++) {
    const y0 = (k / n) * h, y1 = ((k + 1) / n) * h;
    for (let i = 0; i < 3; i++) {
      const a = legs[i], b = legs[(i + 1) % 3];
      addRod(at(y0, a), at(y1, b), 0.04); addRod(at(y0, b), at(y1, a), 0.04); addRod(at(y1, a), at(y1, b), 0.04);
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(geos), MAT.galv));
  const panels = [];
  for (let i = 0; i < 3; i++) {
    const P = panelAntenna({ h: 1.85 });
    const a = THREE.MathUtils.degToRad(i * 120 + 60);
    P.group.position.set(1.3 * Math.sin(a), h - 2, 1.3 * Math.cos(a));
    P.group.rotation.y = a + Math.PI;
    g.add(P.group); panels.push(P);
  }
  shadows(g);
  return { group: g, panels, h };
}

/** A disguised tower: a monopine (a steel pole dressed as a pine), with panels hidden among the branches. */
export function monopine(h = 22, seed = 3) {
  const R = mulberry32(seed);
  const g = new THREE.Group();
  const barkMat = M(0x5a4030, 0.9);
  const needleMat = M(0x2f4a2a, 0.85, 0, { transparent: true });
  const trunk = cyl(0.25, 0.42, h, barkMat, 12, 0, h / 2, 0); g.add(trunk);
  const branches = new THREE.Group(); g.add(branches);
  for (let i = 0; i < 26; i++) {
    const y = h * (0.3 + 0.68 * (i / 26)), r = 3.2 * (1 - (y / h) * 0.85);
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, 1.6, 9), needleMat); c.position.y = y; c.rotation.y = R() * 6; branches.add(c);
  }
  const panels = [];
  for (let i = 0; i < 3; i++) {
    const P = panelAntenna({ h: 1.85 });
    const a = THREE.MathUtils.degToRad(i * 120);
    P.group.position.set(0.8 * Math.sin(a), h * 0.8, 0.8 * Math.cos(a));
    P.group.rotation.y = a + Math.PI;
    g.add(P.group); panels.push(P);
  }
  shadows(g);
  return { group: g, trunk, branches, needleMat, barkMat, panels, see: (k) => { needleMat.opacity = 1 - 0.85 * k; needleMat.depthWrite = k < 0.05; barkMat.transparent = true; barkMat.opacity = 1 - 0.7 * k; } };
}

/** A pine tree (real), h metres. */
export function pine(h = 18, seed = 1) {
  const R = mulberry32(seed);
  const g = new THREE.Group();
  g.add(cyl(0.18, 0.32, h * 0.9, M(0x5a4030, 0.9), 8, 0, h * 0.45, 0));
  const nm = M(0x2c4628 + Math.floor(R() * 3) * 0x020301, 0.85);
  for (let i = 0; i < 7; i++) {
    const y = h * (0.35 + 0.6 * (i / 7)), r = (h / 6) * (1 - i / 8);
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h * 0.24, 8), nm); c.position.y = y; g.add(c);
  }
  shadows(g);
  return g;
}

/** A street tree (rounded crown), h metres. */
export function tree(h = 7, seed = 1, color = 0x4f6f34) {
  const R = mulberry32(seed);
  const g = new THREE.Group();
  g.add(cyl(0.12, 0.18, h * 0.5, M(0x4d3a2a, 0.9), 8, 0, h * 0.25, 0));
  const lm = M(color, 0.9, 0, { flatShading: true });
  for (let i = 0; i < 5; i++) {
    const s = h * (0.2 + 0.1 * R());
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), lm);
    b.position.set((R() - 0.5) * h * 0.35, h * (0.6 + 0.25 * R()), (R() - 0.5) * h * 0.35);
    g.add(b);
  }
  shadows(g);
  return g;
}

/** A car (about 4.4 m), facing +x. style: "modern" | "1940s" | "1970s" | "taxi". */
export function car(color = 0x3a5f8a, style = "modern") {
  const g = new THREE.Group();
  const paint = M(color, 0.35, 0.4), glass = M(0x1a242c, 0.08, 0.3), tyre = M(0x151515, 0.9), rim = M(0xb0b4b8, 0.3, 0.8), chrome = M(0xd8dadc, 0.2, 1);
  const old = style === "1940s";
  const L = old ? 4.9 : style === "1970s" || style === "taxi" ? 5.2 : 4.4, Wd = old ? 1.9 : 1.85;
  const body = new THREE.Mesh(new RoundedBoxGeometry(L, old ? 0.85 : 0.7, Wd, 3, 0.15), paint); body.position.y = old ? 0.75 : 0.62; g.add(body);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(L * (old ? 0.42 : 0.5), 0.58, Wd * 0.9, 3, 0.14), paint); cab.position.set(old ? -0.1 : -0.15, old ? 1.42 : 1.22, 0); g.add(cab);
  const win = new THREE.Mesh(new RoundedBoxGeometry(L * (old ? 0.4 : 0.48), 0.42, Wd * 0.92, 2, 0.1), glass); win.position.copy(cab.position); win.position.y += 0.02; g.add(win);
  if (old) { // round fenders
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), paint); f.scale.set(1.3, 0.8, 0.55); f.position.set(sx * L * 0.33, 0.62, sz * Wd * 0.45); g.add(f); }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18), tyre); w.rotation.x = Math.PI / 2; w.position.set(sx * L * 0.32, 0.34, sz * Wd * 0.47); g.add(w);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 14), rim); r.rotation.x = Math.PI / 2; r.position.copy(w.position); g.add(r);
  }
  g.add(box(0.06, 0.16, Wd * 0.8, chrome, L / 2, 0.5, 0), box(0.06, 0.16, Wd * 0.8, chrome, -L / 2, 0.5, 0));
  if (style === "taxi") { g.add(box(0.5, 0.16, 0.25, M(0xf3e9b0, 0.5, 0, { emissive: 0xfff0a0, emissiveIntensity: 0.3 }), -0.15, 1.6, 0)); }
  // headlights
  const hl = M(0xfff6d8, 0.2, 0, { emissive: 0xfff2c0, emissiveIntensity: 0 });
  for (const sz of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), hl); h.position.set(L / 2, 0.75, sz * Wd * 0.35); g.add(h); }
  g.lights = hl;
  shadows(g);
  g.L = L;
  return g;
}

/** A city bus (12 m), facing +x. */
export function bus(color = 0xc8372d) {
  const g = new THREE.Group();
  const paint = M(color, 0.4, 0.2), glass = M(0x1a242c, 0.08, 0.3), tyre = M(0x151515, 0.9), white = M(0xeeeeea, 0.5);
  const body = new THREE.Mesh(new RoundedBoxGeometry(12, 2.9, 2.5, 3, 0.2), paint); body.position.y = 1.75; g.add(body);
  g.add(new THREE.Mesh(new RoundedBoxGeometry(12.02, 0.25, 2.52, 2, 0.05), white).translateY(3.05));
  const band = new THREE.Mesh(new RoundedBoxGeometry(11.6, 1.05, 2.54, 2, 0.06), glass); band.position.y = 2.25; g.add(band);
  const front = new THREE.Mesh(new RoundedBoxGeometry(0.1, 1.6, 2.2, 2, 0.04), glass); front.position.set(6.0, 2.1, 0); g.add(front);
  for (const sx of [-4, 3.6]) for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 18), tyre); w.rotation.x = Math.PI / 2; w.position.set(sx, 0.5, sz * 1.15); g.add(w); }
  shadows(g);
  g.L = 12;
  return g;
}

/** A coffee cup on a saucer (about 8 cm tall). */
export function coffeeCup() {
  const g = new THREE.Group();
  const cer = M(0xf4f1ea, 0.25);
  const pts = [];
  for (let i = 0; i <= 12; i++) { const y = (i / 12) * 0.075; pts.push(new THREE.Vector2(0.03 + 0.012 * Math.pow(i / 12, 0.8), y)); }
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), M(0xf4f1ea, 0.25, 0, { side: THREE.DoubleSide }));
  cup.position.y = 0.008; g.add(cup);
  const coffee = cyl(0.04, 0.04, 0.002, M(0x3b2416, 0.2), 24, 0, 0.074, 0); g.add(coffee);
  const sau = cyl(0.075, 0.06, 0.008, cer, 32, 0, 0.004, 0); g.add(sau);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16, Math.PI * 1.2), cer); handle.position.set(0.045, 0.045, 0); handle.rotation.z = -Math.PI * 0.6; g.add(handle);
  shadows(g);
  return g;
}
