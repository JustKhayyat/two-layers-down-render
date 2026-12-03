// History places: the papers, drawn in code on canvases. All are our own drawings; the only real text on them is
// the memo's title and date ("Mobile Telephony – Wide Area Coverage", 11 Dec 1947) and the patent's number and
// grant date (3,663,762, May 16, 1972). Body text is illegible type marks, so nothing else can be read.
//   memoSheet()  the 1947 memo: title, date, typed lines, and a pencil sketch of one big tower in one big circle
//   hexSheet()   a 1947 engineering pad: a pencil honeycomb with masts where three hexagons meet; a car crosses
//   patentSheet() the 1972 patent-style ink drawing: cells, masts, a car, lines to the switching office
import { THREE, mulberry32, clamp, lerp } from "../../kit/core.js";
import { cellSites, siteOf } from "./common.js";

const PW = 1024, PH = 1325; // letter paper, 8.5 x 11 in
export const SHEET = { w: 0.216, h: 0.279 };
const TYPE = '"Courier New", Courier, "Liberation Mono", monospace';

function paperBase(c, tone, R, grain = 0.05) {
  c.fillStyle = tone; c.fillRect(0, 0, PW, PH);
  // soft grain and slightly darker edges
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(80,60,30,${grain * R()})`; c.fillRect(R() * PW, R() * PH, 2 + R() * 3, 1 + R() * 2); }
  const g = c.createRadialGradient(PW / 2, PH / 2, PH * 0.3, PW / 2, PH / 2, PH * 0.75);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(90,70,40,0.12)");
  c.fillStyle = g; c.fillRect(0, 0, PW, PH);
}
/** Lines of typed marks that read as typewritten text but can't be read. */
function typedLines(c, R, x0, y0, x1, n, lh = 30, o = {}) {
  c.fillStyle = o.color || "rgba(30,28,26,0.78)";
  for (let l = 0; l < n; l++) {
    let x = x0 + (l === 0 && o.indent ? 60 : 0);
    const end = l === n - 1 ? x0 + (x1 - x0) * (0.35 + 0.4 * R()) : x1;
    const y = y0 + l * lh;
    while (x < end) {
      const wl = 2 + Math.floor(R() * 8);
      for (let k = 0; k < wl && x < end; k++) {
        const tall = R() < 0.25, low = R() < 0.1;
        c.globalAlpha = 0.65 + 0.35 * R();
        c.fillRect(x + 1, y - (tall ? 15 : 10), 9, tall ? 15 : 10);
        if (low) c.fillRect(x + 3, y, 5, 5);
        x += 13;
      }
      x += 13;
    }
  }
  c.globalAlpha = 1;
}
/** A pencil stroke: two slightly wobbly passes. */
function pencil(c, pts, R, o = {}) {
  const w = o.w ?? 3, col = o.color ?? "60,60,64", a = o.a ?? 0.8, jit = o.jit ?? 1.6;
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = `rgba(${col},${a * (pass ? 0.55 : 1)})`; c.lineWidth = w * (pass ? 0.7 : 1); c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath();
    pts.forEach(([x, y], i) => { const jx = (R() - 0.5) * jit, jy = (R() - 0.5) * jit; i ? c.lineTo(x + jx, y + jy) : c.moveTo(x + jx, y + jy); });
    if (o.close) c.closePath();
    c.stroke();
  }
}
const circlePts = (cx, cy, r, n = 120) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)]);
const seg = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);

/** Pixel-space copy of the kit honeycomb's layout (pointy-top, odd rows shifted), so sketches match the film. */
export function hexLayout(size, cols, rows, cx, cy) {
  const w = Math.sqrt(3) * size, h = 1.5 * size, cells = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    cells.push({ i, j, x: cx + (i - (cols - 1) / 2) * w + (j % 2 ? w / 2 : 0), z: cy + (j - (rows - 1) / 2) * h });
  }
  const L = { cells, size, w, h };
  L.sites = cellSites(L, size);
  L.corner = (c, k) => { const a = (k * 60 * Math.PI) / 180; return [c.x + size * Math.sin(a), c.z - size * Math.cos(a)]; }; // k=0 is the -z (top) corner
  L.at = (x, z) => cells.reduce((b, c) => ((c.x - x) ** 2 + (c.z - z) ** 2 < (b.x - x) ** 2 + (b.z - z) ** 2 ? c : b), cells[0]);
  return L;
}

function makeSheet(w = SHEET.w, h = SHEET.h) {
  const cv = document.createElement("canvas"); cv.width = PW; cv.height = PH;
  const ctx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 }));
  mesh.receiveShadow = true;
  /** a point on the sheet in its own frame from pixel coords */
  const px = (x, y) => [(x / PW - 0.5) * w, (0.5 - y / PH) * h, 0.0005];
  return { cv, ctx, tex, mesh, px, w, h };
}

// ---------- the 1947 memo ----------
export function memoSheet() {
  const S = makeSheet();
  const R = mulberry32(1947);
  const c = S.ctx;
  paperBase(c, "#efe8d6", R);
  c.fillStyle = "rgba(24,22,20,0.9)"; c.font = `700 40px ${TYPE}`; c.textAlign = "center";
  c.fillText("MOBILE TELEPHONY – WIDE AREA COVERAGE", PW / 2, 150);
  c.fillRect(170, 162, PW - 340, 3);
  c.font = `400 34px ${TYPE}`; c.textAlign = "right";
  c.fillText("December 11, 1947", PW - 110, 230);
  typedLines(c, R, 110, 300, PW - 110, 5, 32, { indent: true });
  typedLines(c, R, 110, 485, PW - 110, 4, 32, { indent: true });
  // the sketch: one big tower inside one big circle
  const cx = PW / 2, cy = 960, r = 270;
  pencil(c, circlePts(cx, cy, r), R, { w: 4, a: 0.75 });
  pencil(c, circlePts(cx, cy, r - 3, 90), R, { w: 2, a: 0.35, jit: 2.5 });
  // the tower: a tall A-frame with cross bracing and a mast on top
  const base = cy + 70, top = cy - 120;
  pencil(c, [[cx - 46, base], [cx - 6, top]], R, { w: 4 });
  pencil(c, [[cx + 46, base], [cx + 6, top]], R, { w: 4 });
  for (let i = 0; i < 6; i++) {
    const y0 = lerp(base, top, i / 6), y1 = lerp(base, top, (i + 1) / 6), x0 = lerp(46, 6, i / 6), x1 = lerp(46, 6, (i + 1) / 6);
    pencil(c, [[cx - x0, y0], [cx + x1, y1]], R, { w: 2, a: 0.6 });
    pencil(c, [[cx + x0, y0], [cx - x1, y1]], R, { w: 2, a: 0.6 });
  }
  pencil(c, [[cx, top], [cx, top - 50]], R, { w: 3 });
  // radiating marks round the top
  for (const rr of [60, 95]) for (const s of [-1, 1]) {
    const arc = Array.from({ length: 13 }, (_, i) => { const a = ((-40 + i * 6.7) * Math.PI) / 180; return [cx + s * rr * Math.cos(a), top - 40 + rr * Math.sin(a)]; });
    pencil(c, arc, R, { w: 2.5, a: 0.55 });
  }
  // a few cars as small boxes far out in the circle
  for (const [a, d] of [[30, 200], [150, 215], [250, 180], [320, 120]]) {
    const x = cx + d * Math.cos((a * Math.PI) / 180), y = cy + d * Math.sin((a * Math.PI) / 180);
    pencil(c, [[x - 14, y - 8], [x + 14, y - 8], [x + 14, y + 8], [x - 14, y + 8]], R, { w: 2.5, a: 0.7, close: true });
  }
  typedLines(c, R, 110, 1290, PW - 110, 1, 30);
  S.tex.needsUpdate = true;
  S.title = S.px(PW / 2, 140); S.date = S.px(PW - 260, 222); S.sketch = S.px(cx, cy); S.tower = S.px(cx, top - 20);
  S.sketchR = (r / PW) * S.w;
  return S;
}

// ---------- the 1947 honeycomb pad ----------
export function hexSheet() {
  const S = makeSheet();
  const R0 = mulberry32(1948);
  const base = document.createElement("canvas"); base.width = PW; base.height = PH;
  const b = base.getContext("2d");
  paperBase(b, "#efe6c4", R0, 0.04);
  // engineering pad: faint green squares and a margin line
  b.strokeStyle = "rgba(70,140,110,0.25)"; b.lineWidth = 1.5;
  for (let x = 40; x < PW; x += 38) { b.beginPath(); b.moveTo(x, 0); b.lineTo(x, PH); b.stroke(); }
  for (let y = 60; y < PH; y += 38) { b.beginPath(); b.moveTo(0, y); b.lineTo(PW, y); b.stroke(); }
  b.strokeStyle = "rgba(190,70,60,0.45)"; b.lineWidth = 2; b.beginPath(); b.moveTo(96, 0); b.lineTo(96, PH); b.stroke();
  const L = hexLayout(100, 7, 9, PW / 2 + 30, PH / 2 + 30);
  S.L = L;
  for (const cell of L.cells) {
    const pts = [0, 1, 2, 3, 4, 5, 0].map((k) => L.corner(cell, k));
    pencil(b, pts.flatMap((p, i) => (i ? seg(pts[i - 1], p, 6).slice(1) : [p])), R0, { w: 3, a: 0.72 });
  }
  for (const s of L.sites) { // a small mast: a dot and three short panel strokes, one into each cell
    b.fillStyle = "rgba(50,50,54,0.85)"; b.beginPath(); b.arc(s.x, s.z, 6, 0, 7); b.fill();
    for (const cell of s.cells) {
      const dx = cell.x - s.x, dz = cell.z - s.z, d = Math.hypot(dx, dz);
      pencil(b, [[s.x + (dx / d) * 9, s.z + (dz / d) * 9], [s.x + (dx / d) * 24, s.z + (dz / d) * 24]], R0, { w: 3, a: 0.8, jit: 0.8 });
    }
  }
  // the road a car drives along (middle row), drawn as two light lines
  const row = L.cells.filter((c) => c.j === 4);
  const y = row[0].z + 18;
  pencil(b, seg([110, y - 14], [PW - 30, y - 14], 30), R0, { w: 2, a: 0.4 });
  pencil(b, seg([110, y + 14], [PW - 30, y + 14], 30), R0, { w: 2, a: 0.4 });
  // pick the crossing: two neighbours in that row served by different masts
  let A = row[2], B = row[3];
  for (let i = 1; i < row.length - 1; i++) if (siteOf(L.sites, row[i]) !== siteOf(L.sites, row[i + 1])) { A = row[i]; B = row[i + 1]; if (i >= 2) break; }
  S.A = A; S.B = B; S.roadY = y;
  S.cellPx = (cell) => S.px(cell.x, cell.z);
  const c = S.ctx;
  let lastKey = null;
  /** k 0..1: the car drives from the middle of A to the middle of B; the orange link hops at the border. */
  S.draw = (k = -1) => {
    const key = k < 0 ? -1 : Math.round(k * 400);
    if (key === lastKey) return;
    lastKey = key;
    c.drawImage(base, 0, 0);
    if (k >= 0) {
      const x = lerp(A.x - 10, B.x + 10, k);
      const cur = L.at(x, A.z);
      const st = siteOf(L.sites, cur);
      const R = mulberry32(7 + (cur === A ? 0 : 1));
      // light orange pencil hatching in the car's cell
      c.save();
      c.beginPath(); [0, 1, 2, 3, 4, 5].forEach((q, i) => { const [px, py] = L.corner(cur, q); i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); c.clip();
      c.strokeStyle = "rgba(228,87,15,0.28)"; c.lineWidth = 3;
      for (let d = -300; d < 300; d += 16) { c.beginPath(); c.moveTo(cur.x + d - 150, cur.z - 150); c.lineTo(cur.x + d + 150, cur.z + 150); c.stroke(); }
      c.restore();
      // the link from the car to its mast
      pencil(c, seg([x, y], [st.x, st.z], 10), R, { w: 4, a: 0.95, color: "228,87,15", jit: 1.2 });
      // the car: a little top-view box with a windscreen line and wheels
      c.save(); c.translate(x, y);
      c.fillStyle = "rgba(40,40,44,0.9)"; for (const [wx, wy] of [[-14, -13], [14, -13], [-14, 13], [14, 13]]) c.fillRect(wx - 6, wy - 3, 12, 6);
      c.fillStyle = "rgba(239,230,196,1)"; c.fillRect(-24, -11, 48, 22);
      pencil(c, [[-24, -11], [24, -11], [24, 11], [-24, 11]], R, { w: 3.5, a: 0.95, close: true, jit: 0.8 });
      pencil(c, [[8, -10], [8, 10]], R, { w: 2.5, a: 0.8, jit: 0.6 });
      c.restore();
    }
    S.tex.needsUpdate = true;
  };
  S.draw(-1);
  return S;
}

// ---------- the 1972 patent drawing ----------
export function patentSheet() {
  const S = makeSheet();
  const R0 = mulberry32(1972);
  const base = document.createElement("canvas"); base.width = PW; base.height = PH;
  const b = base.getContext("2d");
  b.fillStyle = "#f7f6f1"; b.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 1500; i++) { b.fillStyle = `rgba(60,60,60,${0.03 * R0()})`; b.fillRect(R0() * PW, R0() * PH, 2, 2); }
  const ink = "rgba(18,18,20,0.95)";
  b.fillStyle = ink; b.font = '400 30px "Times New Roman", Times, serif';
  b.textAlign = "left"; b.fillText("U.S. Patent", 70, 70);
  b.textAlign = "center"; b.fillText("May 16, 1972", PW / 2, 70);
  b.textAlign = "right"; b.fillText("3,663,762", PW - 70, 70);
  b.font = 'italic 700 46px "Times New Roman", Times, serif'; b.textAlign = "center"; b.fillText("FIG. 1", PW / 2, 150);
  const L = hexLayout(112, 5, 5, PW / 2, 520);
  S.L = L;
  const line = (pts, w = 3, col = ink, dash = null) => { b.save(); b.strokeStyle = col; b.lineWidth = w; b.lineJoin = "round"; if (dash) b.setLineDash(dash); b.beginPath(); pts.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y))); b.stroke(); b.restore(); };
  for (const cell of L.cells) line([0, 1, 2, 3, 4, 5, 0].map((k) => L.corner(cell, k)), 3);
  const num = (n, x, y, size = 30) => { b.fillStyle = ink; b.font = `italic 400 ${size}px "Times New Roman", Times, serif`; b.textAlign = "center"; b.fillText(String(n), x, y); };
  // the road through the middle row and the two cells the car crosses
  const row = L.cells.filter((c) => c.j === 2);
  let A = row[1], B = row[2];
  for (let i = 0; i < row.length - 1; i++) if (siteOf(L.sites, row[i]) !== siteOf(L.sites, row[i + 1]) && i >= 1) { A = row[i]; B = row[i + 1]; break; }
  const ry = A.z + 30;
  line([[40, ry - 16], [PW - 40, ry - 16]], 2, ink, [14, 10]); line([[40, ry + 16], [PW - 40, ry + 16]], 2, ink, [14, 10]);
  // masts: a small triangle with a mast line; each with its reference numeral
  let n = 10;
  for (const s of L.sites) {
    line([[s.x - 10, s.z + 12], [s.x, s.z - 10], [s.x + 10, s.z + 12], [s.x - 10, s.z + 12]], 2.5);
    line([[s.x, s.z - 10], [s.x, s.z - 26]], 2.5);
    s.n = n; n += 2;
  }
  num(A === row[1] ? 11 : 13, A.x - 40, A.z - 40); num(15, B.x + 40, B.z - 40);
  // the switching office and the control centre, with lines up to the masts of A and B
  const off = { x: PW / 2 - 110, y: 1050, w: 220, h: 110 }, ctl = { x: PW - 290, y: 1060, w: 180, h: 90 };
  line([[off.x, off.y], [off.x + off.w, off.y], [off.x + off.w, off.y + off.h], [off.x, off.y + off.h], [off.x, off.y]], 3.5);
  line([[ctl.x, ctl.y], [ctl.x + ctl.w, ctl.y], [ctl.x + ctl.w, ctl.y + ctl.h], [ctl.x, ctl.y + ctl.h], [ctl.x, ctl.y]], 3.5);
  num(30, off.x + off.w / 2, off.y + off.h / 2 + 10, 36); num(40, ctl.x + ctl.w / 2, ctl.y + ctl.h / 2 + 10, 36);
  line([[off.x + off.w, off.y + 55], [ctl.x, ctl.y + 45]], 3);
  line([[off.x, off.y + 55], [80, off.y + 55]], 3); num(50, 120, off.y + 40);
  const sA = siteOf(L.sites, A), sB = siteOf(L.sites, B);
  const trunk = (s, dx) => [[s.x, s.z + 12], [s.x, 960 + dx * 0], [off.x + off.w / 2 + dx, 960], [off.x + off.w / 2 + dx, off.y]];
  const tA = trunk(sA, -40), tB = trunk(sB, 40);
  line(tA, 2.5); line(tB, 2.5);
  num(sA.n, sA.x - 30, sA.z - 20, 26); num(sB.n, sB.x + 30, sB.z - 20, 26);
  num(20, A.x - 10, ry + 60);
  S.A = A; S.B = B; S.sA = sA; S.sB = sB; S.ry = ry;
  const c = S.ctx;
  let lastKey = null;
  /**
   * k: the car's way from A to B (0..1); hl: how strongly the call path is highlighted (0..1); sw: 0 = path via A,
   * 1 = path via B (the hand-over), in between = the switch drawing across.
   */
  S.draw = (k = 0.15, hl = 0, sw = 0) => {
    const key = [Math.round(k * 300), Math.round(hl * 40), Math.round(sw * 60)].join();
    if (key === lastKey) return;
    lastKey = key;
    c.drawImage(base, 0, 0);
    const x = lerp(A.x - 20, B.x + 20, k);
    const path = (s, t, a) => {
      if (a <= 0.01) return;
      const pts = [[x, ry], [s.x, s.z + 12], ...t.slice(1)];
      // draw the first fraction of the path's length
      const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
      const tot = lens.reduce((u, v) => u + v, 0);
      let left = tot * clamp(a);
      c.save(); c.strokeStyle = "rgba(228,87,15,0.95)"; c.lineWidth = 9; c.lineCap = "round"; c.lineJoin = "round";
      c.beginPath(); c.moveTo(...pts[0]);
      for (let i = 1; i < pts.length && left > 0; i++) {
        const f = Math.min(1, left / lens[i - 1]);
        c.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f));
        left -= lens[i - 1];
      }
      c.stroke(); c.restore();
    };
    path(sA, tA, hl * (1 - clamp(sw * 2)));
    path(sB, tB, hl * clamp(sw * 1.4 - 0.2));
    // the car (top view, ink)
    c.save(); c.translate(x, ry);
    c.fillStyle = "#f7f6f1"; c.strokeStyle = ink; c.lineWidth = 3.5;
    c.beginPath(); c.roundRect(-34, -16, 68, 32, 8); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(10, -15); c.lineTo(10, 15); c.stroke();
    c.beginPath(); c.moveTo(-18, -15); c.lineTo(-18, 15); c.stroke();
    c.restore();
    S.tex.needsUpdate = true;
  };
  S.carPx = (k) => S.px(lerp(A.x - 20, B.x + 20, k), ry);
  S.draw(0.15, 0, 0);
  return S;
}
