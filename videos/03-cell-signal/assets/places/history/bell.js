// History places: Bell Labs interiors. Four small worlds, each one room lit by daylight through its windows:
//   bell47      a 1947 office: a desk by a window with blinds, lamp, typewriter, papers, the memo and a honeycomb pad
//   bellswitch  a 1970s switching room: rows of tall grey frames with blinking lamps, cable racks, a teletype
//   bell72      a 1972 drafting room: a drafting table with our own patent-style drawing taped on it
//   bell73      Joel Engel's 1973 office: a desk with a key telephone that rings, an open door to the corridor
import { THREE, box, cyl, rod, mulberry32, shadows, makeSun, studioEnv, deg, clamp, lerp, sm, seg } from "../../kit/core.js";
import { surf, flat, model, A } from "../../kit/load.js";
import { pose } from "../../kit/people.js";
import { coffeeCup, RoundedBoxGeometry, mergeGeometries } from "../../kit/props.js";
import { M, quad, dressed, handset, cord, hash, grab } from "./common.js";
import { toEar, holdBack } from "./midtown.js";
import { memoSheet, hexSheet, patentSheet, SHEET } from "./paper.js";

// ---------- shared room pieces ----------
/** A room shell: floor, ceiling and four walls (inward faces), with a window opening in the -z wall. */
function room(W, o) {
  const { x0, x1, z0, z1, h } = o;
  const g = new THREE.Group(); W.scene.add(g);
  const wallM = o.wallM, floorM = o.floorM;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floorM); fl.rotation.x = -Math.PI / 2; fl.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); fl.receiveShadow = true; g.add(fl);
  const uvm = (m, w, hh, t = 1.5) => { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / t, u.getY(i) * hh / t); };
  uvm(fl, x1 - x0, z1 - z0, o.floorTile ?? 1.5);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), o.ceilM ?? flat(0xeeece6, 0.95)); ce.rotation.x = Math.PI / 2; ce.position.set((x0 + x1) / 2, h, (z0 + z1) / 2); g.add(ce);
  const wall = (w, hh, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), wallM); m.position.set(x, y, z); m.rotation.y = ry; uvm(m, w, hh, 2.5); m.receiveShadow = true; g.add(m); return m; };
  // -z wall with a window opening [wx0, wx1] x [wy0, wy1] (or none)
  const win = o.window;
  if (win) {
    const [wx0, wx1, wy0, wy1] = win;
    wall(x1 - x0, wy0, (x0 + x1) / 2, wy0 / 2, z0, 0);
    wall(x1 - x0, h - wy1, (x0 + x1) / 2, (wy1 + h) / 2, z0, 0);
    wall(wx0 - x0, wy1 - wy0, (x0 + wx0) / 2, (wy0 + wy1) / 2, z0, 0);
    wall(x1 - wx1, wy1 - wy0, (wx1 + x1) / 2, (wy0 + wy1) / 2, z0, 0);
  } else wall(x1 - x0, h, (x0 + x1) / 2, h / 2, z0, 0);
  wall(z1 - z0, h, x0, h / 2, (z0 + z1) / 2, Math.PI / 2);
  wall(z1 - z0, h, x1, h / 2, (z0 + z1) / 2, -Math.PI / 2);
  if (o.door) { // +z wall with a door opening [dx0, dx1] x [0, dh]
    const [dx0, dx1, dh] = o.door;
    wall(dx0 - x0, h, (x0 + dx0) / 2, h / 2, z1, Math.PI);
    wall(x1 - dx1, h, (dx1 + x1) / 2, h / 2, z1, Math.PI);
    wall(dx1 - dx0, h - dh, (dx0 + dx1) / 2, (dh + h) / 2, z1, Math.PI);
  } else wall(x1 - x0, h, (x0 + x1) / 2, h / 2, z1, Math.PI);
  // skirting
  const sk = o.skirtM ?? flat(0x4a3526, 0.6);
  g.add(box(x1 - x0, 0.12, 0.02, sk, (x0 + x1) / 2, 0.06, z0 + 0.01), box(0.02, 0.12, z1 - z0, sk, x0 + 0.01, 0.06, (z0 + z1) / 2), box(0.02, 0.12, z1 - z0, sk, x1 - 0.01, 0.06, (z0 + z1) / 2));
  return g;
}

/** A window in the -z wall: frame, glazing bars, faint glass, optional venetian blinds (tilt rad), and the view out. */
function windowUnit(W, o) {
  const { x0, x1, y0, y1, z } = o;
  const g = new THREE.Group(); W.scene.add(g);
  const fm = o.frameM ?? flat(0xe8e4da, 0.5);
  const t = 0.06;
  g.add(box(x1 - x0 + 0.1, t, 0.14, fm, (x0 + x1) / 2, y0 - t / 2, z + 0.02), box(x1 - x0 + 0.1, t, 0.12, fm, (x0 + x1) / 2, y1 + t / 2, z));
  g.add(box(t, y1 - y0, 0.12, fm, x0 - t / 2, (y0 + y1) / 2, z), box(t, y1 - y0, 0.12, fm, x1 + t / 2, (y0 + y1) / 2, z));
  for (let i = 1; i < (o.cols ?? 3); i++) g.add(box(0.035, y1 - y0, 0.06, fm, lerp(x0, x1, i / (o.cols ?? 3)), (y0 + y1) / 2, z));
  for (let i = 1; i < (o.rows ?? 2); i++) g.add(box(x1 - x0, 0.035, 0.06, fm, (x0 + x1) / 2, lerp(y0, y1, i / (o.rows ?? 2)), z));
  // the sill inside
  g.add(box(x1 - x0 + 0.2, 0.04, 0.25, fm, (x0 + x1) / 2, y0 - 0.02, z + 0.12));
  if (o.blinds) {
    const geos = [];
    const n = Math.round((y1 - y0) / 0.045);
    for (let i = 0; i < n; i++) {
      const s = new THREE.BoxGeometry(x1 - x0 - 0.04, 0.003, 0.05);
      s.rotateX(o.blinds); s.translate((x0 + x1) / 2, y1 - 0.03 - i * 0.045, z + 0.09);
      if (y1 - 0.03 - i * 0.045 > (o.blindsTo ?? y0)) geos.push(s);
    }
    const bl = new THREE.Mesh(mergeGeometries(geos), flat(o.blindsColor ?? 0xe9e5d8, 0.6));
    bl.castShadow = true; bl.receiveShadow = true; g.add(bl);
    g.add(box(x1 - x0, 0.05, 0.07, fm, (x0 + x1) / 2, y1 - 0.01, z + 0.09));
  }
  // the view out: a painted backdrop far behind the glass (lawn, trees, sky)
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 512;
  const c = cv.getContext("2d"); const R = mulberry32(o.seed ?? 5);
  const sky = c.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, o.skyTop ?? "#8fb2d6"); sky.addColorStop(1, o.skyLow ?? "#dbe6ef");
  c.fillStyle = sky; c.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 9; i++) { c.fillStyle = "rgba(255,255,255,0.55)"; c.beginPath(); c.ellipse(R() * 1024, 60 + R() * 140, 60 + R() * 120, 14 + R() * 18, 0, 0, 7); c.fill(); }
  if (o.view === "city") {
    for (let i = 0; i < 60; i++) { const w = 30 + R() * 70, hh = 60 + R() * 200, v = 150 + R() * 40; c.fillStyle = `rgb(${v},${v},${v + 6})`; c.fillRect(R() * 1024, 330 - hh, w, hh + 200); }
    c.fillStyle = "rgba(220,228,236,0.35)"; c.fillRect(0, 0, 1024, 512);
  } else {
    // a lawn, a path, and a line of trees drawn as clusters of small leaf blobs with light from the top left
    const lawn = c.createLinearGradient(0, 320, 0, 512); lawn.addColorStop(0, "#9aae7c"); lawn.addColorStop(1, "#7f9866"); c.fillStyle = lawn; c.fillRect(0, 320, 1024, 192);
    c.fillStyle = "#d6cfbd"; c.beginPath(); c.moveTo(380, 512); c.lineTo(520, 330); c.lineTo(545, 330); c.lineTo(470, 512); c.fill();
    for (let tI = 0; tI < 16; tI++) {
      const tx = (tI / 16) * 1024 + R() * 50, ty = 250 + R() * 50, tr = 45 + R() * 40, far = R();
      c.fillStyle = "#5a4a3a"; c.fillRect(tx - 4, ty, 8, 80);
      for (let k = 0; k < 60; k++) {
        const a = R() * Math.PI * 2, d = Math.sqrt(R()) * tr, bx = tx + Math.cos(a) * d * 1.1, by = ty - tr * 0.3 + Math.sin(a) * d * 0.9;
        const lit = 0.5 + 0.5 * (-(Math.cos(a) + Math.sin(a)) * d / tr) * 0.7;
        const g0 = 70 + 50 * lit + 25 * far;
        c.fillStyle = `rgb(${Math.round(g0 * 0.62)},${Math.round(g0)},${Math.round(g0 * 0.5)})`;
        c.beginPath(); c.arc(bx, by, 7 + R() * 9, 0, 7); c.fill();
      }
    }
    c.fillStyle = "rgba(215,226,236,0.28)"; c.fillRect(0, 0, 1024, 512); // haze
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(o.bw ?? 30, o.bh ?? 15), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  back.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 1.5, z - (o.bd ?? 9)); g.add(back);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshStandardMaterial({ color: 0xcfdde8, roughness: 0.05, transparent: true, opacity: 0.08, depthWrite: false }));
  glass.position.set((x0 + x1) / 2, (y0 + y1) / 2, z - 0.01); glass.castShadow = false; g.add(glass);
  shadows(g);
  glass.castShadow = false; back.castShadow = false; back.receiveShadow = false;
  return g;
}

/** A flat sheet of paper lying on a surface (its own top toward -z), optionally from a paper.js sheet. */
function sheetOn(parent, S, x, y, z, ry = 0, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  S.mesh.rotation.x = -Math.PI / 2; S.mesh.scale.setScalar(scale); g.add(S.mesh);
  g.sheet = S;
  return g;
}
/** A world point on a sheet from its pixel coords. */
function sheetPoint(S, x, y) { const p = S.px(x, y); const v = new THREE.Vector3(...p); S.mesh.updateWorldMatrix(true, false); return v.applyMatrix4(S.mesh.matrixWorld).toArray(); }

function plainSheet(seed, tone = "#f1ece0", lines = 22) {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 330; const c = cv.getContext("2d"); const R = mulberry32(seed);
  c.fillStyle = tone; c.fillRect(0, 0, 256, 330);
  c.fillStyle = "rgba(30,30,30,0.55)";
  for (let l = 0; l < lines; l++) { let x = 26; const end = 230 - (l % 6 === 5 ? 90 : 0); while (x < end) { const w = 6 + R() * 22; c.fillRect(x, 30 + l * 12, w, 4); x += w + 5; } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SHEET.w, SHEET.h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  return m;
}

function pencilProp(len = 0.17, color = 0xe2b72b) {
  const g = new THREE.Group();
  const b = cyl(0.0038, 0.0038, len, M(color, 0.5), 6); b.rotation.z = Math.PI / 2; g.add(b);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.018, 6), M(0xd9b98c, 0.7)); tip.rotation.z = -Math.PI / 2; tip.position.x = len / 2 + 0.009; g.add(tip);
  const lead = new THREE.Mesh(new THREE.ConeGeometry(0.0012, 0.006, 6), M(0x222222, 0.4)); lead.rotation.z = -Math.PI / 2; lead.position.x = len / 2 + 0.019; g.add(lead);
  const er = cyl(0.0042, 0.0042, 0.012, M(0xcf7f86, 0.8), 8); er.rotation.z = Math.PI / 2; er.position.x = -len / 2 - 0.006; g.add(er);
  shadows(g);
  return g;
}

function typewriter() {
  const g = new THREE.Group();
  const en = M(0x1d1d1f, 0.32, 0.35), ch = M(0xd2d5d8, 0.18, 1), kt = M(0xebe5d3, 0.45), kr = M(0x2a2a2a, 0.4, 0.5);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.085, 0.3, 3, 0.02), en); body.position.set(0, 0.0425, 0); g.add(body);
  const hump = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.09, 0.14, 3, 0.03), en); hump.position.set(0, 0.11, -0.07); g.add(hump);
  const platen = cyl(0.028, 0.028, 0.46, M(0x111111, 0.6), 18, 0, 0.18, -0.1); platen.rotation.z = Math.PI / 2; g.add(platen);
  for (const s of [-1, 1]) { const k = cyl(0.022, 0.022, 0.025, ch, 14, s * 0.245, 0.18, -0.1); k.rotation.z = Math.PI / 2; g.add(k); }
  g.add(box(0.48, 0.012, 0.04, ch, 0, 0.215, -0.065)); // paper bail
  g.add(rod([-0.24, 0.19, -0.08], [-0.3, 0.24, -0.02], 0.004, ch)); // return lever
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.16), new THREE.MeshStandardMaterial({ color: 0xf2eee2, roughness: 0.9, side: THREE.DoubleSide }));
  paper.position.set(0, 0.27, -0.125); paper.rotation.x = -0.18; g.add(paper);
  // keys: four stepped rows
  for (let r = 0; r < 4; r++) for (let i = 0; i < 11 - (r === 3 ? 1 : 0); i++) {
    const x = -0.15 + i * 0.03 + r * 0.008, z = 0.115 - r * 0.028, y = 0.092 + r * 0.012;
    g.add(cyl(0.0095, 0.0095, 0.006, kt, 12, x, y, z), cyl(0.0105, 0.0105, 0.004, kr, 12, x, y - 0.004, z));
  }
  g.add(box(0.17, 0.008, 0.014, kt, 0, 0.082, 0.14));
  shadows(g);
  return g;
}

/** A 1940s desk telephone: base, cradle, rotary dial on the front, handset on top. */
function phone40s() {
  const g = new THREE.Group();
  const bk = M(0x161616, 0.3, 0.1);
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.07, 0.19, 3, 0.025), bk); base.position.y = 0.035; g.add(base);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), bk); dome.scale.set(0.95, 0.75, 1.15); dome.position.y = 0.065; g.add(dome);
  g.add(box(0.02, 0.05, 0.02, bk, 0, 0.13, -0.045), box(0.02, 0.05, 0.02, bk, 0, 0.13, 0.045));
  const dial = cyl(0.04, 0.04, 0.008, M(0xe8e4d8, 0.4), 24, 0, 0.075, 0.085); dial.rotation.x = Math.PI / 2 - 0.5; g.add(dial);
  const hs = handset(0x161616); hs.rotation.set(Math.PI / 2, 0, Math.PI / 2); hs.position.set(0, 0.165, 0); g.add(hs); g.handset = hs;
  shadows(g);
  return g;
}

/** A 1970s key telephone: beige body, six line buttons (P.lamp(i, on)), push-button pad, handset in its cradle. */
function phone70s() {
  const g = new THREE.Group();
  const be = M(0xd8ccb0, 0.45), dk = M(0x2a2622, 0.5);
  const sh = new THREE.Shape(); sh.moveTo(-0.12, 0); sh.lineTo(0.12, 0); sh.lineTo(0.09, 0.1); sh.lineTo(-0.1, 0.12); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
  geo.translate(0, 0, -0.11); geo.rotateY(-Math.PI / 2);
  const body = new THREE.Mesh(geo, be); g.add(body);
  // body: front at +x (toward whoever sits there is set by the caller); pad on the sloped top
  const pad = new THREE.Group(); pad.position.set(0.03, 0.105, 0.0); pad.rotation.z = Math.atan2(0.02, 0.19); g.add(pad);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) pad.add(box(0.016, 0.008, 0.016, M(0xf3efe6, 0.4), 0.045 - r * 0.022, 0.004, -0.024 + c * 0.024));
  // line buttons along the front edge
  g.lamps = [];
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.3, emissive: 0xffc070, emissiveIntensity: 0 });
    const b = box(0.012, 0.016, 0.026, mat, 0.112, 0.03, -0.085 + i * 0.034); g.add(b); g.lamps.push(mat);
  }
  g.add(box(0.03, 0.03, 0.18, dk, -0.08, 0.125, 0)); // cradle
  const hs = handset(0xd8ccb0); hs.rotation.set(Math.PI / 2, 0, 0); hs.position.set(-0.07, 0.165, 0); g.add(hs); g.handset = hs;
  g.cordAt = new THREE.Object3D(); g.cordAt.position.set(-0.05, 0.05, -0.12); g.add(g.cordAt);
  shadows(g);
  return g;
}

function books(R, w, n, h0 = 0.24) {
  const geos = [], cols = [0x6b2b25, 0x2d4a5d, 0x4f5b38, 0x8a6a3a, 0x3a3a40, 0x7a5c48, 0x5c2f4a];
  const byCol = cols.map(() => []);
  let x = -w / 2;
  for (let i = 0; i < n && x < w / 2 - 0.03; i++) {
    const t = 0.02 + R() * 0.035, h = h0 * (0.72 + R() * 0.28), d = 0.17 + R() * 0.06;
    const b = new THREE.BoxGeometry(t, h, d); b.translate(x + t / 2, h / 2, 0);
    byCol[Math.floor(R() * cols.length)].push(b);
    x += t + 0.002;
  }
  const g = new THREE.Group();
  byCol.forEach((gs, i) => { if (gs.length) g.add(new THREE.Mesh(mergeGeometries(gs), M(cols[i], 0.8))); });
  shadows(g);
  return g;
}

/** A plain office chair: seat, back, a pedestal and five feet. */
function officeChair(color = 0x3d3d40) {
  const g = new THREE.Group();
  const m = M(color, 0.7), mt = M(0x8d9094, 0.35, 0.8);
  g.add(new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.08, 0.44, 3, 0.03), m).translateY(0.46));
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.06, 3, 0.03), m); back.position.set(0, 0.78, -0.22); back.rotation.x = -0.1; g.add(back);
  g.add(rod([0, 0.08, 0], [0, 0.44, 0], 0.025, mt), rod([0, 0.5, -0.18], [0, 0.6, -0.22], 0.015, mt));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(rod([0, 0.08, 0], [0.3 * Math.sin(a), 0.03, 0.3 * Math.cos(a)], 0.015, mt)); }
  shadows(g);
  return g;
}

function deskLamp(W, at, ry = 0, s = 1, tint = null) {
  const l = model("desk_lamp_arm_01", s); l.position.set(...at); l.rotation.y = ry; W.scene.add(l);
  if (tint !== null) l.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); const c = m.material.color; if (c.r > c.b + 0.15) m.material.color.set(tint); } });
  return l;
}

// =====================================================================================================
// bell47: the 1947 desk
// =====================================================================================================
export function buildBell47(renderer) {
  const scene = new THREE.Scene();
  const W = { scene, near: 0.02, far: 80 };
  scene.environment = studioEnv(renderer, 0.3); scene.environmentIntensity = 0.5;
  scene.background = new THREE.Color(0xcad6e0);
  const wallM = surf("plastered_wall", 2.5, { color: 0xc9cfbf });
  room(W, { x0: -3, x1: 3, z0: -2.5, z1: 2.5, h: 3.2, wallM, floorM: surf("wood_floor", 1.6, { color: 0xb08a68 }), window: [-1.3, 1.3, 0.95, 2.65] });
  scene.add(box(6, 0.9, 0.03, flat(0x5b4331, 0.6), 0, 0.45, -2.48)); // wainscot under the window
  windowUnit(W, { x0: -1.3, x1: 1.3, y0: 0.95, y1: 2.65, z: -2.5, blinds: 0.65, blindsTo: 1.55, frameM: flat(0x5b4331, 0.55), cols: 2, rows: 3 });
  const sun = makeSun(scene, [0.45, 0.62, -1], 0xfff0d8, 3.2, 2048);
  sun.focus([0, 0.9, -1.4], 3.2);
  scene.add(new THREE.HemisphereLight(0xe8eef5, 0x6b5640, 0.55));
  W.sun = sun;
  // the desk against the window wall
  const desk = model("metal_office_desk", 1); desk.position.set(0, 0, -1.95); scene.add(desk);
  const TOP = 0.792;
  W.TOP = TOP;
  const D = new THREE.Group(); D.position.set(0, TOP, -1.95); scene.add(D); W.desk = D;
  // the lamp at the back left, its warm light
  deskLamp(W, [-0.72, TOP, -2.25], deg(30), 1, 0x2f3b33);
  const lampL = new THREE.PointLight(0xffd8a0, 1.6, 3, 1.8); lampL.position.set(-0.5, TOP + 0.55, -2.0); scene.add(lampL);
  // a pendant globe light in the ceiling
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d8, emissiveIntensity: 1.2 }));
  globe.position.set(0, 2.55, 0.2); scene.add(globe, rod([0, 2.7, 0.2], [0, 3.2, 0.2], 0.008, flat(0x333333)));
  const ceilL = new THREE.PointLight(0xfff0dc, 3, 8, 1.6); ceilL.position.set(0, 2.4, 0.2); scene.add(ceilL);
  // the typewriter, left of centre
  const tw = typewriter(); tw.position.set(-0.3, 0, -0.08); tw.rotation.y = deg(8); D.add(tw); W.typewriter = tw;
  // papers: a stack at the back right, loose typed sheets
  const R = mulberry32(47);
  for (let i = 0; i < 9; i++) D.add(shadows(box(SHEET.w, 0.0016, SHEET.h, flat(i % 2 ? 0xefe9d9 : 0xe8e1cd, 0.9), 0.62 + (R() - 0.5) * 0.01, 0.0008 + i * 0.0016, -0.3 + (R() - 0.5) * 0.01)));
  const loose = plainSheet(3); loose.position.set(0.6, 0.016, -0.28); loose.rotation.z = deg(6); D.add(loose);
  const loose2 = plainSheet(4); loose2.position.set(-0.68, 0.001, 0.12); loose2.rotation.z = deg(-12); D.add(loose2);
  // the memo, front right of the typewriter
  const memo = memoSheet();
  const memoG = sheetOn(D, memo, 0.12, 0.0015, 0.18, deg(-6));
  W.memo = memo; W.memoG = memoG;
  // the honeycomb pad to its right
  const hex = hexSheet();
  const hexG = sheetOn(D, hex, 0.46, 0.0025, 0.16, deg(9));
  W.hex = hex; W.hexG = hexG;
  // pencils, a slide rule, the phone, a coffee cup
  const p1 = pencilProp(); p1.position.set(0.31, 0.005, 0.3); p1.rotation.y = deg(-30); D.add(p1);
  const p2 = pencilProp(0.15, 0x2b4a7a); p2.position.set(0.6, 0.005, 0.05); p2.rotation.y = deg(70); D.add(p2);
  const sr = new THREE.Group(); sr.add(box(0.3, 0.006, 0.04, flat(0xf4f1e6, 0.5)), box(0.3, 0.007, 0.006, flat(0x9a9a92, 0.4, 0.4), 0, 0.001, 0), box(0.02, 0.01, 0.046, new THREE.MeshStandardMaterial({ color: 0xdfe8ea, transparent: true, opacity: 0.5, roughness: 0.1 }), 0.03, 0.002, 0));
  sr.position.set(-0.2, 0.004, 0.33); sr.rotation.y = deg(4); D.add(shadows(sr));
  const ph = phone40s(); ph.position.set(0.82, 0, -0.05); ph.rotation.y = deg(-25); D.add(ph);
  const cup = coffeeCup(); cup.position.set(-0.75, 0, -0.12); D.add(cup);
  // the chair pulled out, the bookshelf on the right wall, a coat stand with a hat
  const chair = model("dining_chair_02", 1); chair.position.set(-0.05, 0, -0.95); chair.rotation.y = Math.PI + deg(12); scene.add(chair);
  const shelf = model("wooden_bookshelf_worn", 1); shelf.position.set(2.68, 0, -0.6); shelf.rotation.y = -Math.PI / 2; scene.add(shelf);
  for (const [y, n] of [[0.42, 30], [0.86, 26], [1.3, 28], [1.73, 18]]) { const b = books(R, 1.2, n); b.position.set(2.62, y, -0.6); b.rotation.y = -Math.PI / 2; scene.add(b); }
  const stand = new THREE.Group(); stand.add(rod([0, 0, 0], [0, 1.8, 0], 0.018, flat(0x4a3526, 0.6))); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; stand.add(rod([0, 0.02, 0], [0.25 * Math.sin(a), 0.0, 0.25 * Math.cos(a)], 0.015, flat(0x4a3526, 0.6)), rod([0, 1.7, 0], [0.12 * Math.sin(a), 1.78, 0.12 * Math.cos(a)], 0.01, flat(0x4a3526, 0.6))); }
  const hat = new THREE.Group(); hat.add(cyl(0.086, 0.1, 0.1, flat(0x3a3530, 0.85), 18, 0, 0.05, 0), cyl(0.165, 0.165, 0.012, flat(0x3a3530, 0.85), 24, 0, 0, 0)); hat.position.set(0.1, 1.79, 0); hat.rotation.z = 0.2; stand.add(hat);
  stand.position.set(-2.5, 0, -1.9); scene.add(shadows(stand));
  // a framed map on the left wall
  const fr = new THREE.Group(); fr.add(box(0.04, 0.6, 0.85, flat(0x3a2a1e, 0.6)), box(0.02, 0.52, 0.77, flat(0xd8d0b8, 0.85), 0.012, 0, 0)); fr.position.set(-2.97, 1.65, 0.3); scene.add(shadows(fr));
  W.reset = (t) => { hex.draw(-1); sun.focus([0, 0.9, -1.4], 3.2); };
  W.sheetPoint = sheetPoint;
  return W;
}

// =====================================================================================================
// bellswitch: the 1970s switching room
// =====================================================================================================
function frameTex(kind, R) {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 832; const c = cv.getContext("2d");
  c.fillStyle = "#b4b6b0"; c.fillRect(0, 0, 256, 832);
  c.strokeStyle = "rgba(60,62,60,0.6)"; c.lineWidth = 3; c.strokeRect(6, 6, 244, 820);
  c.fillStyle = "#e8e6dc"; c.fillRect(20, 22, 216, 34); c.fillStyle = "#222"; c.font = "700 22px Arial, sans-serif"; c.textAlign = "center";
  c.fillText(`${String.fromCharCode(65 + Math.floor(R() * 8))}${Math.floor(R() * 90 + 10)}-${Math.floor(R() * 9)}`, 128, 47);
  const cards = (y0, y1) => { for (let x = 22; x < 234; x += 9) { c.fillStyle = R() < 0.5 ? "#d8d4c6" : "#c7c3b4"; c.fillRect(x, y0, 7, y1 - y0); c.fillStyle = "#555"; c.fillRect(x + 2, y0 + 6, 3, 6); } c.strokeStyle = "#6a6c68"; c.lineWidth = 2; c.strokeRect(20, y0 - 4, 216, y1 - y0 + 8); };
  if (kind === 0) { cards(90, 300); cards(330, 540); }
  if (kind === 1) { c.fillStyle = "#2d2f30"; c.fillRect(24, 90, 208, 300); cards(430, 640); }
  if (kind === 2) { c.fillStyle = "#2d2f30"; c.fillRect(24, 90, 208, 180); for (let r = 0; r < 12; r++) for (let k = 0; k < 10; k++) { c.fillStyle = "#111"; c.beginPath(); c.arc(40 + k * 20, 300 + r * 22, 6, 0, 7); c.fill(); } }
  c.fillStyle = "#8f918c"; for (let y = 700; y < 810; y += 10) c.fillRect(30, y, 196, 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildBellSwitch(renderer) {
  const scene = new THREE.Scene();
  const W = { scene, near: 0.05, far: 120 };
  scene.environment = studioEnv(renderer, 0.4); scene.environmentIntensity = 0.55;
  scene.background = new THREE.Color(0xd8d6cf);
  // the floor: beige vinyl tiles
  const fc = document.createElement("canvas"); fc.width = 512; fc.height = 512; const fx = fc.getContext("2d"); const R = mulberry32(70);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 200 + R() * 22; fx.fillStyle = `rgb(${v},${v - 8},${v - 26})`; fx.fillRect(i * 64, j * 64, 64, 64); fx.strokeStyle = "rgba(90,80,60,0.35)"; fx.strokeRect(i * 64, j * 64, 64, 64); }
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  const floorM = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.45 });
  room(W, { x0: -6, x1: 6, z0: -16, z1: 6, h: 3.8, wallM: surf("white_plaster_02", 2.5, { color: 0xd9d3c2 }), floorM, floorTile: 2.4, window: [-5.5, 5.5, 2.4, 3.3] });
  windowUnit(W, { x0: -5.5, x1: 5.5, y0: 2.4, y1: 3.3, z: -16, cols: 8, rows: 1, view: "city", bd: 12, bw: 60, bh: 20 });
  const sun = makeSun(scene, [0.3, 1.0, 0.25], 0xfff6ec, 1.6, 2048);
  W.sun = sun;
  scene.add(new THREE.HemisphereLight(0xf4f2ec, 0x8a8273, 0.9));
  for (const z of [-9, -1]) { const p = new THREE.PointLight(0xf2f6ff, 6, 10, 1.6); p.position.set(0, 3.2, z); scene.add(p); }
  // rows of frames: two rows face each other across the hero aisle (x = 0), two more rows beyond
  const frameW = 0.66, frameH = 2.13, frameD = 0.4;
  const texs = [0, 1, 2].map((k) => frameTex(k, R));
  const mats = texs.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.15 }));
  const side = flat(0xa8aaa4, 0.5, 0.2);
  const byMat = [[], [], []], sideGeos = [];
  const lampPos = [];
  const rows = [[-1.0, 1], [1.0, -1], [-4.2, 1], [4.2, -1]]; // x of the front face, facing direction (+1 = faces +x)
  const n = 22, z0 = -14.5;
  for (const [xf, dir] of rows) {
    for (let i = 0; i < n; i++) {
      const z = z0 + i * frameW;
      const kind = (i * 7 + (dir > 0 ? 1 : 2)) % 3;
      const front = new THREE.PlaneGeometry(frameW - 0.01, frameH);
      front.rotateY(dir > 0 ? Math.PI / 2 : -Math.PI / 2); front.translate(xf, frameH / 2, z);
      byMat[kind].push(front);
      const b = new THREE.BoxGeometry(frameD, frameH, frameW - 0.01); b.translate(xf - dir * frameD / 2 - dir * 0.001, frameH / 2, z); sideGeos.push(b);
      // lamps for the lamp-panel frames (kinds 1 and 2): a grid on the dark panel
      if (kind === 1 || kind === 2) {
        const rowsN = kind === 1 ? 10 : 6, colsN = kind === 1 ? 9 : 9;
        for (let r = 0; r < rowsN; r++) for (let k = 0; k < colsN; k++) {
          const y = frameH - (90 + 15 + r * (kind === 1 ? 28 : 26)) / 832 * frameH;
          const u = (40 + k * 22) / 256 - 0.5;
          lampPos.push([xf + dir * 0.006, y, z - dir * u * (frameW - 0.01)]);
        }
      }
    }
    // the row's end panel and a top trough
    const end = new THREE.BoxGeometry(frameD + 0.04, frameH + 0.06, 0.04); end.translate(xf - dir * frameD / 2, (frameH + 0.06) / 2, z0 - frameW / 2 - 0.02); sideGeos.push(end);
    const tr = new THREE.BoxGeometry(frameD + 0.06, 0.08, n * frameW); tr.translate(xf - dir * frameD / 2, frameH + 0.04, z0 + (n - 1) * frameW / 2); sideGeos.push(tr);
  }
  byMat.forEach((gs, i) => { const m = new THREE.Mesh(mergeGeometries(gs), mats[i]); m.receiveShadow = true; scene.add(m); });
  const sides = new THREE.Mesh(mergeGeometries(sideGeos), side); sides.castShadow = sides.receiveShadow = true; scene.add(sides);
  // the lamps
  const lampGeo = new THREE.SphereGeometry(0.0085, 8, 6);
  const lamps = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), lampPos.length);
  const X = new THREE.Matrix4();
  lampPos.forEach((p, i) => { X.makeTranslation(...p); lamps.setMatrixAt(i, X); lamps.setColorAt(i, new THREE.Color(0x333333)); });
  lamps.instanceMatrix.needsUpdate = true; scene.add(lamps);
  const LC = [0xfff3d0, 0xffb347, 0xff5544, 0x9cff8a].map((c) => new THREE.Color(c)), OFF = new THREE.Color(0x3a3a36), CC = new THREE.Color();
  W.lamps = lamps;
  // overhead cable racks along the rows with bundles of cable, and fluorescent fittings over the aisles
  const rack = [], cables = [];
  for (const [xf, dir] of rows) {
    const x = xf - dir * frameD / 2;
    for (const s of [-1, 1]) { const r = new THREE.BoxGeometry(0.03, 0.06, n * frameW + 1); r.translate(x + s * 0.22, 2.75, z0 + (n - 1) * frameW / 2); rack.push(r); }
    for (let i = 0; i < 30; i++) { const r = new THREE.BoxGeometry(0.46, 0.02, 0.025); r.translate(x, 2.73, z0 - 0.4 + i * 0.52); rack.push(r); }
    for (let k = 0; k < 5; k++) { const cg = new THREE.CylinderGeometry(0.045, 0.045, n * frameW + 1, 8); cg.rotateX(Math.PI / 2); cg.translate(x - 0.16 + k * 0.08, 2.81 + (k % 2) * 0.03, z0 + (n - 1) * frameW / 2); cables.push(cg); }
    for (let i = 0; i < n; i += 2) { const d = new THREE.CylinderGeometry(0.035, 0.035, 2.75 - frameH - 0.08, 6); d.translate(x - dir * 0.1, (2.75 + frameH + 0.08) / 2, z0 + i * frameW); cables.push(d); }
  }
  scene.add(shadows(new THREE.Mesh(mergeGeometries(rack), flat(0x6e7174, 0.5, 0.6))));
  scene.add(shadows(new THREE.Mesh(mergeGeometries(cables), flat(0xbdb59c, 0.7))));
  const tubes = [], housings = [];
  for (const x of [-2.6, 0, 2.6]) for (let z = -15; z < 5.5; z += 2.0) { const h = new THREE.BoxGeometry(0.3, 0.08, 1.25); h.translate(x, 3.74, z); housings.push(h); const t = new THREE.BoxGeometry(0.2, 0.02, 1.2); t.translate(x, 3.69, z); tubes.push(t); }
  scene.add(new THREE.Mesh(mergeGeometries(housings), flat(0xe8e8e2, 0.5, 0.3)));
  scene.add(new THREE.Mesh(mergeGeometries(tubes), new THREE.MeshBasicMaterial({ color: 0xf7fbff })));
  // a teletype on its stand and a control console at the end of the aisle, and a technician with a clipboard
  const tty = new THREE.Group();
  tty.add(box(0.6, 0.7, 0.5, flat(0x7a8a8a, 0.6), 0, 0.35, 0), new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.3, 0.5, 3, 0.05), flat(0x9fb0ae, 0.5)).translateY(0.85));
  tty.add(box(0.36, 0.25, 0.02, flat(0xf3f1e8, 0.9), 0, 1.1, -0.1)); tty.position.set(-0.4, 0, 5.0); tty.rotation.y = Math.PI; scene.add(shadows(tty));
  const con = new THREE.Group(); con.add(box(2.2, 0.75, 0.8, flat(0x8f9690, 0.5, 0.2), 0, 0.375, 0)); const cp = box(2.2, 0.55, 0.05, flat(0x2d2f30, 0.5), 0, 1.0, -0.3); cp.rotation.x = -0.35; con.add(cp);
  con.position.set(0, 0, 5.3); scene.add(shadows(con));
  const tech = dressed({ seed: 61, shirtTie: true, tie: 0x2b3a5a, legs: 0x3a3a3c, skin: 0xe0b48f, hair: 0x4a3020 });
  pose(tech, "stand"); tech.armL.sh.rotation.x = -0.9; tech.armL.el.rotation.x = -0.9; tech.position.set(0.25, 0, -3.6); tech.rotation.y = -Math.PI / 2 + 0.2; scene.add(tech);
  const clip = box(0.22, 0.3, 0.012, flat(0x8a6a45, 0.7)); clip.position.set(0, -0.12, 0.03); clip.rotation.x = -1.2; tech.armL.wrist.add(clip);
  W.tech = tech;
  W.reset = (t) => {
    // the lamps blink, each at its own pace (deterministic)
    for (let i = 0; i < lampPos.length; i++) {
      const rate = 0.6 + 2.5 * hash(i, 1), ph = hash(i, 2);
      const on = hash(i, Math.floor(t * rate + ph * 10)) < 0.42;
      if (on) lamps.setColorAt(i, LC[Math.floor(hash(i, 3) * (hash(i, 4) < 0.7 ? 1.99 : 4))]);
      else lamps.setColorAt(i, OFF);
    }
    lamps.instanceColor.needsUpdate = true;
    sun.focus([0, 1.5, -4], 12);
  };
  return W;
}

// =====================================================================================================
// bell72: the drafting room
// =====================================================================================================
function draftingTable(o = {}) {
  const g = new THREE.Group();
  const steel = flat(0x58606a, 0.45, 0.6), boardM = flat(0xb9c8b4, 0.6), edge = flat(0x2c3a4a, 0.5);
  // the stand: two A legs and a cross bar
  for (const s of [-1, 1]) { g.add(rod([s * 0.55, 0, 0.3], [s * 0.55, 0.85, -0.05], 0.025, steel), rod([s * 0.55, 0, -0.4], [s * 0.55, 0.85, -0.05], 0.025, steel), box(0.06, 0.04, 0.8, steel, s * 0.55, 0.02, -0.05)); }
  g.add(rod([-0.55, 0.3, -0.05], [0.55, 0.3, -0.05], 0.02, steel));
  const top = new THREE.Group(); top.position.set(0, 0.92, -0.05); top.rotation.x = deg(o.tilt ?? 20); g.add(top);
  top.add(box(1.25, 0.03, 0.85, boardM, 0, 0, 0), box(1.27, 0.035, 0.02, edge, 0, 0, 0.43), box(1.27, 0.035, 0.02, edge, 0, 0, -0.43));
  // a parallel rule across the board, on wires
  top.add(box(1.22, 0.012, 0.05, new THREE.MeshStandardMaterial({ color: 0xd8e3e6, roughness: 0.2, transparent: true, opacity: 0.85 }), 0, 0.022, 0.22));
  for (const s of [-1, 1]) top.add(rod([s * 0.62, 0.02, -0.42], [s * 0.62, 0.02, 0.42], 0.0015, flat(0x333333, 0.4, 0.8)));
  g.top = top; g.surf = 0.016;
  shadows(g);
  return g;
}

export function buildBell72(renderer) {
  const scene = new THREE.Scene();
  const W = { scene, near: 0.02, far: 120 };
  scene.environment = studioEnv(renderer, 0.35); scene.environmentIntensity = 0.55;
  scene.background = new THREE.Color(0xd8dde2);
  room(W, { x0: -6, x1: 6, z0: -3.5, z1: 5, h: 3.0, wallM: surf("white_plaster_02", 2.5, { color: 0xe2ddd0 }), floorM: surf("laminate_floor", 1.4, { color: 0xb8b0a4 }), window: [-5.6, 5.6, 1.0, 2.5] });
  windowUnit(W, { x0: -5.6, x1: 5.6, y0: 1.0, y1: 2.5, z: -3.5, cols: 7, rows: 1, view: "trees", bw: 60, bh: 25, frameM: flat(0x8a8f94, 0.4, 0.5) });
  const sun = makeSun(scene, [-0.5, 0.75, -1], 0xfff3e0, 3.0, 2048); W.sun = sun;
  scene.add(new THREE.HemisphereLight(0xeef2f6, 0x7a7266, 0.7));
  const tubes = [], housings = [];
  for (const x of [-3, 0, 3]) for (const z of [-1.5, 1.5, 3.8]) { const h = new THREE.BoxGeometry(0.6, 0.06, 1.25); h.translate(x, 2.97, z); housings.push(h); const t = new THREE.BoxGeometry(0.5, 0.02, 1.15); t.translate(x, 2.93, z); tubes.push(t); }
  scene.add(new THREE.Mesh(mergeGeometries(housings), flat(0xe8e8e2, 0.5, 0.3)), new THREE.Mesh(mergeGeometries(tubes), new THREE.MeshBasicMaterial({ color: 0xf7fbff })));
  const roomL = new THREE.PointLight(0xf6f8ff, 5, 9, 1.6); roomL.position.set(0, 2.7, 0); scene.add(roomL);
  // the hero drafting table and others behind
  const T = draftingTable(); T.position.set(0, 0, -1.6); scene.add(T); W.table = T;
  for (const [x, z, ry] of [[-2.8, -1.6, 0.05], [2.8, -1.7, -0.04], [-1.5, 1.6, 0.02], [1.6, 1.5, -0.03], [-4.3, 1.4, 0]]) { const t = draftingTable(); t.position.set(x, 0, z); t.rotation.y = ry; scene.add(t); const s = plainSheet(Math.floor(x * 10 + z), "#f4f2ea", 0); s.position.set(0.05, t.surf, 0.02); s.scale.setScalar(2.2); t.top.add(s); }
  // the patent drawing taped to the hero board, with drafting tape at its corners
  const pat = patentSheet();
  pat.mesh.rotation.x = -Math.PI / 2; pat.mesh.scale.setScalar(1.6); pat.mesh.position.set(-0.05, T.surf + 0.0005, -0.02); T.top.add(pat.mesh);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) T.top.add(box(0.04, 0.001, 0.025, flat(0xe9dfb5, 0.8), -0.05 + sx * 0.17, T.surf + 0.001, -0.02 + sz * 0.22));
  W.patent = pat;
  // tools on the board: a triangle, pencils, an eraser; a stool; the lamp clamped at the top left
  const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.25, 0); tri.lineTo(0, 0.15); tri.closePath();
  const triM = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.003, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xe2914a, roughness: 0.15, transparent: true, opacity: 0.55 }));
  triM.rotation.x = -Math.PI / 2; triM.position.set(0.24, T.surf + 0.002, 0.18); T.top.add(triM);
  const pc = pencilProp(0.16, 0x3a6b4a); pc.position.set(0.42, T.surf + 0.004, 0.3); pc.rotation.y = deg(20); T.top.add(pc);
  const pc2 = pencilProp(0.14, 0xe2b72b); pc2.position.set(-0.45, T.surf + 0.004, 0.33); pc2.rotation.y = deg(-70); T.top.add(pc2);
  T.top.add(box(0.05, 0.012, 0.02, flat(0xe8b7c2, 0.8), 0.48, T.surf + 0.006, 0.12));
  const stool = new THREE.Group(); stool.add(cyl(0.2, 0.2, 0.05, flat(0x3a3d42, 0.6), 18, 0, 0.72, 0), rod([0, 0.05, 0], [0, 0.7, 0], 0.025, flat(0x8d9094, 0.35, 0.8)), cyl(0.25, 0.25, 0.02, flat(0x8d9094, 0.35, 0.8), 18, 0, 0.3, 0)); stool.position.set(0.35, 0, -0.65); scene.add(shadows(stool));
  T.updateMatrixWorld(true);
  const corner = new THREE.Vector3(-0.58, 0.02, -0.4).applyMatrix4(T.top.matrixWorld);
  scene.add(shadows(box(0.05, 0.06, 0.05, flat(0x58606a, 0.45, 0.6), corner.x, corner.y + 0.03, corner.z)));
  deskLamp(W, [corner.x, corner.y + 0.06, corner.z], deg(40), 1.0, 0x4d5a55);
  const lampL = new THREE.PointLight(0xfff0d0, 1.2, 2.5, 1.8); lampL.position.set(-0.3, 1.75, -1.7); scene.add(lampL);
  W.reset = (t) => { pat.draw(0.15, 0, 0); sun.focus([0, 1, -1.4], 4); };
  /** world position of a pixel on the patent sheet */
  W.patentPoint = (x, y) => { const p = pat.px(x, y); const v = new THREE.Vector3(...p); pat.mesh.updateWorldMatrix(true, false); return v.applyMatrix4(pat.mesh.matrixWorld).toArray(); };
  return W;
}

// =====================================================================================================
// bell73: Joel Engel's office
// =====================================================================================================
export function buildBell73(renderer) {
  const scene = new THREE.Scene();
  const W = { scene, near: 0.03, far: 80 };
  scene.environment = studioEnv(renderer, 0.35); scene.environmentIntensity = 0.55;
  scene.background = new THREE.Color(0xcfd7de);
  room(W, { x0: -2.6, x1: 2.6, z0: -3.2, z1: 2.0, h: 2.9, wallM: surf("white_plaster_02", 2.5, { color: 0xdcd4c0, side: THREE.DoubleSide }), floorM: surf("laminate_floor", 1.3, { color: 0x9c8a72 }), window: [-1.8, 1.8, 0.9, 2.4], door: [0.55, 1.5, 2.12] });
  windowUnit(W, { x0: -1.8, x1: 1.8, y0: 0.9, y1: 2.4, z: -3.2, cols: 3, rows: 1, blinds: 0.9, blindsTo: 1.75, view: "trees", frameM: flat(0x8a8f94, 0.4, 0.5) });
  // the corridor outside the door
  const cor = new THREE.Group(); scene.add(cor);
  const cw = flat(0xcfc8b4, 0.85), cf = flat(0x8a8a84, 0.6);
  cor.add(box(6, 0.02, 3.4, cf, 0, -0.01, 3.7), box(6, 0.02, 3.4, flat(0xeceae4, 0.9), 0, 2.9, 3.7), box(6, 2.9, 0.05, cw, 0, 1.45, 5.4));
  const corL = new THREE.PointLight(0xf6f2ea, 3, 6, 1.6); corL.position.set(1, 2.6, 3.6); scene.add(corL);
  // the door frame and the door, open into the room against the wall
  const fm = flat(0x6d5a44, 0.55);
  scene.add(box(0.06, 2.15, 0.14, fm, 0.52, 1.075, 2.0), box(0.06, 2.15, 0.14, fm, 1.53, 1.075, 2.0), box(1.07, 0.06, 0.14, fm, 1.025, 2.15, 2.0));
  const doorP = new THREE.Group(); doorP.position.set(1.48, 0, 1.94); doorP.rotation.y = deg(-100); scene.add(doorP);
  doorP.add(shadows(box(0.92, 2.08, 0.04, flat(0x8a6a48, 0.5), -0.46, 1.04, 0)));
  doorP.add(cyl(0.03, 0.03, 0.06, flat(0xc9c2a8, 0.3, 0.9), 10, -0.82, 1.0, 0.05));
  const sun = makeSun(scene, [0.35, 0.7, -1], 0xfff2e0, 2.8, 2048); W.sun = sun;
  scene.add(new THREE.HemisphereLight(0xeef2f6, 0x6b5f50, 0.6));
  const roomL = new THREE.PointLight(0xf6f8ff, 3, 7, 1.6); roomL.position.set(0, 2.6, -0.6); scene.add(roomL);
  const ft = box(1.2, 0.02, 0.3, new THREE.MeshBasicMaterial({ color: 0xf7fbff }), 0, 2.88, -0.6); scene.add(ft);
  // the desk facing the door; Engel behind it facing +z
  const desk = model("metal_office_desk", 1); desk.position.set(0, 0, -1.45); desk.rotation.y = Math.PI; scene.add(desk);
  const TOP = 0.792;
  const chair = officeChair(0x4a4038); chair.position.set(0, 0, -2.2); scene.add(chair);
  const engel = dressed({ seed: 73, shirtTie: true, shirt: 0xe9ecef, tie: 0x2a3550, legs: 0x3b3b40, skin: 0xe8bd97, hair: 0x3a2a1c });
  scene.add(engel); W.engel = engel;
  // the phone at his right hand (his right is -x)
  const ph = phone70s(); ph.position.set(-0.55, TOP, -1.25); ph.rotation.y = Math.PI / 2 + deg(20); scene.add(ph); W.phone = ph;
  const hs = ph.handset; const hsHome = { p: hs.position.clone(), q: hs.quaternion.clone() };
  ph.remove(hs); scene.add(hs); // the handset moves in world space
  const cd = cord(0xd8ccb0, 80, 0.005); scene.add(cd);
  // desk things: papers, an in-tray, a mug, a pen set, binders on a shelf, a filing cabinet, a chart on the wall
  const R = mulberry32(731);
  for (let i = 0; i < 6; i++) { const s = plainSheet(10 + i); s.position.set(0.2 + (R() - 0.5) * 0.05, TOP + 0.001 + i * 0.0015, -1.3 + (R() - 0.5) * 0.04); s.rotation.z = (R() - 0.5) * 0.3; scene.add(s); }
  const tray = new THREE.Group(); tray.add(box(0.3, 0.01, 0.36, flat(0x5a5a5c, 0.5, 0.5), 0, 0.005, 0), box(0.3, 0.06, 0.01, flat(0x5a5a5c, 0.5, 0.5), 0, 0.03, 0.18), box(0.3, 0.06, 0.01, flat(0x5a5a5c, 0.5, 0.5), 0, 0.03, -0.18)); tray.position.set(0.68, TOP, -1.62); scene.add(shadows(tray));
  const mug = cyl(0.04, 0.038, 0.1, flat(0xb8442e, 0.4), 18, 0.62, TOP + 0.05, -1.15); scene.add(shadows(mug));
  const cab = new THREE.Group(); for (let i = 0; i < 4; i++) cab.add(box(0.46, 0.3, 0.02, flat(0x6f7a72, 0.45, 0.4), 0, 0.2 + i * 0.33, 0.31), box(0.12, 0.02, 0.03, flat(0xc9c2a8, 0.3, 0.9), 0, 0.3 + i * 0.33, 0.33)); cab.add(box(0.48, 1.36, 0.62, flat(0x6f7a72, 0.45, 0.4), 0, 0.68, 0)); cab.position.set(2.25, 0, -2.6); cab.rotation.y = -Math.PI / 2; scene.add(shadows(cab));
  const shelf = model("wooden_bookshelf_worn", 0.9); shelf.position.set(-2.32, 0, -1.2); shelf.rotation.y = Math.PI / 2; scene.add(shelf);
  for (const [y, nn] of [[0.38, 26], [0.78, 22], [1.17, 24], [1.56, 16]]) { const b = books(R, 1.1, nn, 0.28); b.position.set(-2.27, y, -1.2); b.rotation.y = Math.PI / 2; scene.add(b); }
  const chart = new THREE.Group(); chart.add(box(0.9, 0.6, 0.02, flat(0xf3f1ea, 0.9)), box(0.92, 0.62, 0.01, flat(0x333333), 0, 0, -0.012)); for (let i = 0; i < 7; i++) chart.add(box(0.07, 0.08 + 0.055 * i + 0.04 * Math.sin(i * 2.1), 0.004, flat(i % 2 ? 0x2d4a6a : 0x6a8aa0, 0.7), -0.33 + i * 0.11, -0.24 + (0.08 + 0.055 * i + 0.04 * Math.sin(i * 2.1)) / 2, 0.012));
  chart.add(box(0.8, 0.004, 0.004, flat(0x222222), 0, -0.245, 0.013), box(0.004, 0.5, 0.004, flat(0x222222), -0.4, 0.0, 0.013));
  chart.position.set(1.4, 1.65, -3.18); scene.add(shadows(chart));
  // poses
  const seated = () => {
    pose(engel, "sit");
    engel.position.set(0, 0.0, -2.15); engel.rotation.y = 0;
    engel.armL.sh.rotation.set(-0.95, 0, -0.1); engel.armL.el.rotation.set(-0.7, 0, 0);
    engel.armR.sh.rotation.set(-0.95, 0, 0.1); engel.armR.el.rotation.set(-0.7, 0, 0); engel.armR.wrist.rotation.set(0, 0, 0);
  };
  const DOWN = new THREE.Vector3(0, -1, 0), POLE = new THREE.Vector3(-0.5, -0.8, 0); // his right is -x
  /**
   * pick 0..1: 0 hands on the desk, 0.35 his hand on the handset in its cradle, 1 the handset at his ear, held.
   * ring: the line lamp flashes.
   */
  W.call = (pick, ring = false, t = 0) => {
    seated();
    engel.head.rotation.set(pick < 0.4 ? 0.25 * sm(clamp(pick / 0.2)) : 0.25 * (1 - sm(clamp((pick - 0.4) / 0.3))), pick < 0.5 ? -0.35 * sm(clamp(pick / 0.25)) : -0.35 * (1 - sm(clamp((pick - 0.5) / 0.3))), 0);
    engel.updateMatrixWorld(true);
    ph.updateMatrixWorld(true);
    const homeP = hsHome.p.clone().applyMatrix4(ph.matrixWorld), homeQ = ph.getWorldQuaternion(new THREE.Quaternion()).multiply(hsHome.q);
    // where the handset ends: at his right ear
    toEar(engel, hs, [0, 0.095, 0.045], 0.6);
    const earP = hs.position.clone(), earQ = hs.quaternion.clone();
    const f = sm(clamp((pick - 0.35) / 0.65));
    hs.position.lerpVectors(homeP, earP, f); hs.position.y += 0.1 * Math.sin(Math.PI * f);
    hs.quaternion.slerpQuaternions(homeQ, earQ, f);
    hs.updateMatrixWorld(true);
    // his right hand: from the desk to the handset, then round it
    if (pick < 0.35) {
      const rest = engel.armR.hand.localToWorld(new THREE.Vector3(0, -0.04, 0));
      const u = sm(pick / 0.35);
      grab(engel, engel.armR, rest.lerp(hs.localToWorld(new THREE.Vector3(0, 0, -0.03)), u), POLE, DOWN);
      engel.armR.hand.grip(0.25 + 0.6 * u, 0.2 + 0.5 * u);
    } else holdBack(engel, engel.armR, hs, 0, 0.03, 1, 0.3);
    const e = hs.end.getWorldPosition(new THREE.Vector3()).toArray();
    const c0 = ph.cordAt.getWorldPosition(new THREE.Vector3()).toArray();
    cd.set(c0, e, 0.18, 18);
    ph.lamps.forEach((m, i) => { m.emissiveIntensity = i === 1 ? (ring ? (Math.floor(t * 4) % 2 ? 1.6 : 0.1) : (pick > 0.5 ? 1.2 : 0)) : 0; });
  };
  W.reset = (t) => { W.call(0, false, t); sun.focus([0, 1, -1.3], 3.5); };
  return W;
}
