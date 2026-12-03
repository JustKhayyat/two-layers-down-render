// The town (set kit): café, street, rooftop mast, inside the building, under the street, the city from above.
// This module adds the film's own pieces to the kit's town: the phone opened in the air with the voice ribbon, its
// slices and packets, the wave and its ruler; the honeycomb, the ghost tower and the new small masts over the city;
// the time–frequency grid over the street; the 5G beams; the cable that lifts out of its duct; the 1973 brick phone.
import { THREE, box, cyl, rod, deg, mulberry32, shadows, ORANGE, TEAL } from "../kit/core.js";
import { flat } from "../kit/load.js";
import { buildTown, MAST_AT, ROOF } from "../kit/town.js";
import { honeycomb, tiles, link, shell, ring, streak } from "../kit/radio.js";
import { latticeTower, brickPhone, phone, MAT } from "../kit/props.js";
import { person, pose } from "../kit/people.js";

export const assets = {
  models: ["round_wooden_table_01", "dining_chair_02", "potted_plant_01", "potted_plant_02", "caged_hanging_light", "street_lamp_01", "fire_hydrant", "modular_street_seating", "planter_box_01"],
  tex: ["asphalt_02", "concrete_pavement", "red_brick_03", "plastered_wall", "wood_floor", "concrete_floor_02", "gravel_concrete", "sparse_grass", "excavated_soil_wall", "white_plaster_02", "concrete_wall_008", "metal_plate"],
  img: { sky: "assets/ph/sky/kloofendal_48d_sky.jpg" },
  hdr: { day: "assets/ph/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr" },
};
export const worlds = { town: (r) => extras(buildTown(r)) };

// where the opened phone floats over your table (world), and its table rest
export const TABLE_PHONE = [-1.85, 0.16 + 0.746 + 0.004, 10.75];
export const HOVER = [-1.85, 1.2, 10.62];
export const CAFE_CELL = [0, 139.4]; // the honeycomb cell your café sits in (the mast is at its top corner)

function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const basic = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...o });

function extras(T) {
  const P = T.phone;
  const RIB = { len: 0.26, w: 0.026, n: 10, y1: -P.size.H / 2 - 0.004 }; // the voice ribbon ends at the mic hole

  // ---------- the opened phone: float(k) lifts it off the table and turns it a little toward the camera side ----------
  const rest = new THREE.Vector3(...TABLE_PHONE), hov = new THREE.Vector3(...HOVER);
  const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.38, 0, deg(-18), "XYZ"));
  T.float = (k, explode = 0) => {
    if (P.group.parent !== T.cafe) T.cafe.add(P.group);
    P.group.position.lerpVectors(rest, hov, k);
    P.group.quaternion.slerpQuaternions(q0, q1, k);
    P.explode(explode, 0.05);
  };
  /** a point in the phone's own frame, in world space */
  const _v = new THREE.Vector3();
  T.onPhone = (x, y, z = 0) => { P.group.updateMatrixWorld(true); return _v.set(x, y, z).applyMatrix4(P.group.matrixWorld).toArray(); };

  // ---------- your voice: a ribbon into the mic, cut into cards (20 ms slices), squeezed into numbered packets ----------
  const voiceTex = canvasTex(128, 2048, (c, w, h) => {
    const R = mulberry32(7);
    c.clearRect(0, 0, w, h);
    c.strokeStyle = "#e4570f"; c.lineWidth = 5; c.lineJoin = "round"; c.beginPath();
    for (let y = 0; y <= h; y += 2) {
      const env = 0.25 + 0.75 * Math.abs(Math.sin(y / 260)) * (0.6 + 0.4 * Math.sin(y / 61));
      const x = w / 2 + (w * 0.42) * env * (0.6 * Math.sin(y / 5.1) + 0.3 * Math.sin(y / 2.3 + 1) + 0.25 * (R() - 0.5));
      y === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
  });
  const voice = new THREE.Group(); P.group.add(voice); T.voice = voice;
  const ribGeo = new THREE.PlaneGeometry(RIB.w, 1); ribGeo.translate(0, 0.5, 0);
  const ribbon = new THREE.Mesh(ribGeo, basic({ map: voiceTex }));
  ribbon.position.set(0.012, RIB.y1 - RIB.len, 0.0005); voice.add(ribbon);
  const cards = [], packets = [];
  for (let i = 0; i < RIB.n; i++) {
    const tx = voiceTex.clone(); tx.repeat.set(1, 1 / RIB.n); tx.offset.set(0, i / RIB.n); tx.needsUpdate = true;
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(RIB.w, RIB.len / RIB.n * 0.98), basic({ map: tx, color: 0xffffff }));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(RIB.w * 1.08, RIB.len / RIB.n * 1.04), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7, side: THREE.DoubleSide }));
    back.position.z = -0.0003; cm.add(back);
    voice.add(cm); cards.push(cm);
    const pt = canvasTex(96, 96, (c, w, h) => { c.fillStyle = "#e4570f"; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 14); c.fill(); c.fillStyle = "#fff"; c.font = "800 54px Inter, sans-serif"; c.textAlign = "center"; c.fillText(String(i + 1), w / 2, h / 2 + 19); });
    const pk = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.012), basic({ map: pt, transparent: true }));
    voice.add(pk); packets.push(pk);
  }
  /** the ribbon flowing in: grow 0..1 of its length reaches the mic; flow scrolls the wave */
  T.ribbon = (grow, flow = 0, a = 1) => {
    ribbon.visible = grow > 0.001 && a > 0.01;
    ribbon.scale.y = RIB.len * Math.max(grow, 1e-3);
    ribbon.position.y = RIB.y1 - RIB.len * grow;
    voiceTex.repeat.set(1, grow); voiceTex.offset.set(0, (flow % 1 + 1) % 1);
    ribbon.material.opacity = a;
  };
  /** cut 0..1: the ribbon is cut into cards that part and stand up like cards in a row; then pack 0..1 squeezes each into a packet */
  T.cards = (cut, pack = 0) => {
    cards.forEach((cm, i) => {
      const yc = RIB.y1 - RIB.len + (i + 0.5) * RIB.len / RIB.n;
      const gap = 0.006 * cut;
      cm.position.set(0.012, yc - (RIB.n - 1 - i) * gap, 0.0005 + 0.009 * cut);
      cm.rotation.set(-1.25 * Math.min(1, cut * 1.3), 0, 0);
      const s = 1 - 0.85 * pack;
      cm.scale.setScalar(Math.max(s, 1e-3));
      cm.visible = cut > 0.001 && pack < 0.98;
      cm.material.opacity = 1 - pack;
      const pk = packets[i];
      pk.position.copy(cm.position); pk.position.z += 0.006;
      pk.rotation.copy(cm.rotation);
      pk.scale.setScalar(Math.max(pack, 1e-3)); pk.visible = pack > 0.01;
    });
  };
  T.cardAt = (i) => T.onPhone(cards[i].position.x, cards[i].position.y, cards[i].position.z);
  /** the packets fly in a line into the radio chip (go 0..1, staggered) */
  T.packetsGo = (go) => {
    const chip = new THREE.Vector3(0.014, 0.038, 0.004 + P.layers[2].position.z);
    const mic = new THREE.Vector3(0.012, RIB.y1, 0.002);
    packets.forEach((pk, i) => {
      const e = THREE.MathUtils.clamp(go * 1.8 - i * 0.08, 0, 1);
      const from = new THREE.Vector3(0.012, RIB.y1 - RIB.len + (i + 0.5) * RIB.len / RIB.n, 0.009);
      const p = e < 0.6 ? from.clone().lerp(mic, e / 0.6) : mic.clone().lerp(chip, (e - 0.6) / 0.4);
      pk.position.copy(p); pk.position.z += 0.004;
      pk.rotation.set(-1.25 * (1 - e), 0, 0);
      const s = e > 0.92 ? (1 - e) / 0.08 : 1; pk.scale.setScalar(Math.max(s, 1e-3)); pk.visible = s > 0.01;
    });
  };

  // ---------- the radio wave leaving the frame (1.8 GHz: one wave = 16.7 cm) and its ruler ----------
  const LAM = 0.1667, top = P.size.H / 2;
  const wavePts = [];
  for (let s = 0; s <= 3 * LAM; s += LAM / 60) wavePts.push([0.018 * Math.sin((2 * Math.PI * s) / LAM), top + 0.012 + s, 0]);
  T.wave = streak(wavePts, ORANGE, 0.0016, { segs: 400 }); P.group.add(T.wave);
  const rulerTex = canvasTex(1024, 64, (c, w, h) => {
    c.fillStyle = "#f2efe6"; c.fillRect(0, 0, w, h); c.fillStyle = "#15171a";
    for (let i = 0; i <= 167; i++) { const x = 6 + (i / 167) * (w - 12); const L = i % 10 === 0 ? 34 : i % 5 === 0 ? 24 : 14; c.fillRect(x - 1, 0, 2, L); }
    c.font = "700 20px Inter, sans-serif"; for (let i = 0; i <= 16; i += 2) c.fillText(String(i), 6 + (i * 10 / 167) * (w - 12) + 4, 56);
  });
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.012, LAM, 0.002), [flat(0xe9e6dd), flat(0xe9e6dd), flat(0xe9e6dd), flat(0xe9e6dd), new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.6 }), flat(0xe9e6dd)]);
  rulerTex.rotation = Math.PI / 2; rulerTex.center.set(0.5, 0.5);
  ruler.position.set(-0.042, top + 0.012 + LAM / 2, 0.001); P.group.add(ruler); T.ruler = ruler;
  T.waveOut = (head, a = 1, rulerA = 0) => {
    T.wave.set(head, a, 1, 0.35);
    ruler.visible = rulerA > 0.01; ruler.scale.set(1, Math.max(rulerA, 1e-3), 1); ruler.position.y = top + 0.012 + (LAM * rulerA) / 2;
  };

  // ---------- the 1973 brick phone, on your table for the ending ----------
  T.brick = brickPhone(); T.brick.visible = false; T.cafe.add(T.brick);

  // ---------- over the city: the honeycomb, the ghost tower, new small masts ----------
  const hex = honeycomb(150, 9, 11);
  hex.position.set(-129.9, 1.2, 139.4);
  hex.traverse((o) => { if (o.material) { o.material.depthTest = false; } });
  T.fx.add(hex); T.hex = hex;
  T.cafeCell = hex.cells.find((c) => Math.abs(c.x - 129.9) < 1 && Math.abs(c.z) < 1);
  T.cellAt = (c) => [c.x + hex.position.x, hex.position.y, c.z + hex.position.z];
  // the nearest cell with the café cell's colour (the reuse distance, about 4.6 cell radii)
  T.twin = hex.cells.filter((c) => c !== T.cafeCell && c.c === T.cafeCell.c).sort((a, b) => Math.hypot(a.x - T.cafeCell.x, a.z - T.cafeCell.z) - Math.hypot(b.x - T.cafeCell.x, b.z - T.cafeCell.z))[0];
  T.cellRings = [ring(TEAL, { width: 0.04 }), ring(TEAL, { width: 0.04 })];
  for (const r of T.cellRings) { r.material.depthTest = false; T.fx.add(r); }
  // smaller cells in a busy district (centred on the twin's neighbour toward the café), and their new masts
  const small = honeycomb(50, 9, 9);
  T.district = [T.cafeCell.x + hex.position.x - 260, T.cafeCell.z + hex.position.z - 225];
  small.position.set(T.district[0], 1.4, T.district[1]);
  small.traverse((o) => { if (o.material) o.material.depthTest = false; });
  small.cells = small.cells.filter((c) => { const keep = Math.hypot(c.x, c.z) < 150; if (!keep) { c.mesh.visible = c.line.visible = false; c.mesh.removeFromParent(); c.line.removeFromParent(); } return keep; });
  T.fx.add(small); T.small = small;
  T.newMasts = small.cells.map((c, i) => {
    const g = new THREE.Group();
    g.add(cyl(0.12, 0.14, 7, MAT.galv, 10, 0, 3.5, 0));
    for (let k = 0; k < 3; k++) { const a = deg(k * 120 + 60); g.add(box(0.3, 1.4, 0.18, MAT.radome, 0.6 * Math.sin(a), 6.2, 0.6 * Math.cos(a)).rotateY(a)); }
    g.position.set(c.x + small.position.x, 0, c.z + small.position.z);
    const rr = ring(TEAL, { width: 0.08 }); rr.material.depthTest = false; rr.position.set(g.position.x, 1.6, g.position.z); T.fx.add(rr);
    shadows(g); T.world.add(g); g.visible = false;
    return { g, ring: rr, cell: c };
  });
  // the ghost tower: one giant mast for the whole city (grey, see-through)
  const ghost = latticeTower(40);
  const gm = new THREE.MeshStandardMaterial({ color: 0x8c9196, roughness: 0.6, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false });
  ghost.group.traverse((o) => { if (o.isMesh) { o.material = gm; o.castShadow = false; } });
  ghost.group.scale.setScalar(8); ghost.group.position.set(0, 0, 120); T.world.add(ghost.group); T.ghost = ghost.group; T.ghostMat = gm;
  T.ghostShell = shell(TEAL); T.ghostShell.position.set(0, 300, 120); T.fx.add(T.ghostShell);

  // ---------- the time–frequency grid in the air over the street ----------
  const GX = 48, GY = 18, GS = 0.42;
  const grid = new THREE.Group(); grid.position.set(4, 10.2, -0.5); T.fx.add(grid); T.grid = grid;
  const empty = tiles(GX, GY, GS, GS, 0.14); empty.material.opacity = 0.3; grid.add(empty);
  const full = tiles(GX, GY, GS, GS, 0.14); full.material.opacity = 0.9; grid.add(full);
  const fr = basic({ color: 0xffffff, opacity: 0.55 });
  const Wg = GX * GS, Hg = GY * GS;
  for (const [w, h, x, y] of [[Wg + 0.1, 0.05, 0, Hg / 2 + 0.05], [Wg + 0.1, 0.05, 0, -Hg / 2 - 0.05], [0.05, Hg + 0.1, -Wg / 2 - 0.05, 0], [0.05, Hg + 0.1, Wg / 2 + 0.05, 0]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fr); m.position.set(x, y, 0); grid.add(m);
  }
  T.gridSize = { GX, GY, GS, Wg, Hg };
  const VIDEO = 0x5b7a99, BUS = 0x2aa39a;
  /** who owns tile (global column col, row) */
  const owner = (col, row) => {
    if (col % 20 === 0 && row >= 4 && row <= 5) return ORANGE; // you: a few tiles every 20 ms
    if (row >= 9 && row <= 15 && (col % 6) < 4) return VIDEO; // the video: a big block
    if (row <= 2 && col % 3 !== 1) return BUS; // the bus passengers
    const r = mulberry32(col * 131 + row * 7)();
    return r < 0.42 ? TEAL : null;
  };
  T.owner = owner;
  /**
   * draw the grid: build 0..1 (tiles appear column by column), fill 0..1 (owners appear column by column),
   * scroll = how many columns have moved past (time), only = a colour to keep (others dimmed), a = overall opacity
   */
  T.gridDraw = (build, fill, scroll = 0, only = null, a = 1) => {
    grid.visible = a > 0.01 && build > 0.001;
    if (!grid.visible) return;
    const c0 = Math.floor(scroll), fr0 = scroll - c0;
    empty.material.opacity = 0.16 * a; full.material.opacity = 0.9 * a; fr.opacity = 0.55 * a;
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const id = j * GX + i, x = (i - (GX - 1) / 2 - fr0) * GS, y = (j - (GY - 1) / 2) * GS;
      const col = i + c0;
      const bk = THREE.MathUtils.clamp(build * (GX + 6) - i, 0, 1);
      const inside = x > -Wg / 2 - 1e-6;
      empty.place(id, x, y, inside ? bk : 0);
      const o = owner(col, j);
      const fk = THREE.MathUtils.clamp(fill * (GX + 6) - i, 0, 1);
      let c = o;
      if (only && o && o !== only) c = 0x9aa3a8;
      full.place(id, x, y, o && inside ? fk * bk : 0);
      if (o) full.paint(id, c);
    }
  };
  T.tileAt = (col, row) => { const { GX, GY, GS } = T.gridSize; const v = new THREE.Vector3((col - (GX - 1) / 2) * GS, (row - (GY - 1) / 2) * GS, 0); grid.updateMatrixWorld(true); return v.applyMatrix4(grid.matrixWorld).toArray(); };

  // ---------- 5G beams: narrow glowing cones from the square panel ----------
  const cone = (color) => {
    const g = new THREE.CylinderGeometry(0.02, 1, 1, 24, 1, true); g.translate(0, -0.5, 0); g.rotateX(-Math.PI / 2); // narrow at the origin, wide at z = 1 (lookAt aims +z)
    const m = new THREE.Mesh(g, basic({ color, opacity: 0.3, blending: THREE.AdditiveBlending }));
    m.renderOrder = 12;
    m.set = (a, b, alpha, r = 0.9) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
      m.position.copy(A); m.lookAt(B); m.scale.set(r, r, L); m.material.opacity = 0.32 * alpha; m.visible = alpha > 0.01; return m;
    };
    m.visible = false; return m;
  };
  T.beams5 = [cone(ORANGE), cone(TEAL)]; T.fx.add(...T.beams5);
  T.dash = link(TEAL, { dash: 24 }); T.fx.add(T.dash);
  T.rings = [ring(ORANGE, { width: 0.05 }), ring(TEAL, { width: 0.05 })]; T.fx.add(...T.rings);

  // ---------- the cable that lifts out of the orange duct and splits open ----------
  const cab = new THREE.Group(); cab.position.set(31, -1.0, T.CUT.z0 + 0.35 + 0.26); T.world.add(cab); T.cable = cab;
  const half = (s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 20, 1, false, s ? 0 : Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.55, side: THREE.DoubleSide })); m.rotation.z = Math.PI / 2; return m; };
  const hA = half(0), hB = half(1); const gA = new THREE.Group(), gB = new THREE.Group(); gA.add(hA); gB.add(hB); cab.add(gA, gB);
  const TUBES = [0x2f6fd6, 0xe4570f, 0x3c9a3c, 0x8a5a2b, 0x7d858c, 0xf2f2ee, 0xd03030, 0x1b1b1b, 0xe6c21e, 0x7d4fb0, 0xe58fb0, 0x35c4c4];
  const tubes = TUBES.map((c, i) => { const a = (i / 12) * Math.PI * 2, r = i < 6 ? 0.011 : 0.019; const m = cyl(0.0045, 0.0045, 2.3, flat(c, 0.45), 8); m.rotation.z = Math.PI / 2; m.position.set(0, r * Math.sin(a), r * Math.cos(a)); cab.add(m); return m; });
  shadows(cab);
  T.cableSet = (lift, open) => {
    cab.visible = lift > 0.001;
    cab.position.y = -1.0 + 0.75 * lift;
    gA.position.z = 0.05 * open; gB.position.z = -0.05 * open; gA.rotation.x = 0.5 * open; gB.rotation.x = -0.5 * open;
    tubes.forEach((m) => (m.visible = open > 0.01));
  };

  // ---------- the side-on cut through the street (x = 0.3): a soil face under the ground line ----------
  const secTex = canvasTex(1024, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#4a4743"); g.addColorStop(0.06, "#6d5f4f"); g.addColorStop(1, "#4b3f33");
    c.fillStyle = g; c.fillRect(0, 0, w, h); const R = mulberry32(3);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${0.05 + 0.1 * R()})`; c.fillRect(R() * w, 8 + R() * (h - 8), 2 + 3 * R(), 2 + 2 * R()); }
  });
  secTex.wrapS = THREE.RepeatWrapping; secTex.repeat.set(12, 1);
  const sec = new THREE.Mesh(new THREE.PlaneGeometry(1400, 30), new THREE.MeshStandardMaterial({ map: secTex, roughness: 0.95, emissive: 0xffffff, emissiveMap: secTex, emissiveIntensity: 0.45 }) /* lit from inside: it faces away from the sun */);
  sec.rotation.y = Math.PI / 2; sec.position.set(0.25, -15.02, 0); T.world.add(sec); T.section = sec; sec.visible = false;
  /** cut the whole town at x = 0.3 (keep x < 0.3) for the side-on view; call T.uncut(S) after the render */
  const clip = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.3)];
  T.cut = (S) => { S.renderer.clippingPlanes = clip; sec.visible = true; };
  T.uncut = (S) => { S.renderer.clippingPlanes = []; };

  // ---------- someone on the bench watching a video ----------
  const viewer = personOnBench(T); T.viewer = viewer;

  // ---------- every frame: put the extras back, then the kit's own reset ----------
  const baseReset = T.reset;
  T.reset = (t, S) => {
    baseReset(t, S);
    T.float(0, 0);
    T.ribbon(0); T.cards(0, 0); packets.forEach((p) => (p.visible = false));
    T.waveOut(0, 0, 0);
    P.antennas.forEach((a) => { a.material.color.set(0x7d838a); });
    P.gaps.forEach((g) => { g.material.color.set(0x2b2d31); g.material.emissive && g.material.emissive.set(0); });
    T.brick.visible = false; P.group.visible = true; P.group.scale.setScalar(1);
    hex.visible = false; hex.cells.forEach((c) => c.set(0, 0));
    small.visible = false; small.cells.forEach((c) => c.set(0, 0));
    for (const m of T.newMasts) { m.g.visible = false; m.ring.set(1, 0); }
    for (const r of T.cellRings) r.set(1, 0);
    T.ghost.visible = false; T.ghostShell.set(1, 0);
    grid.visible = false;
    for (const b of T.beams5) b.visible = false;
    T.dash.visible = false;
    for (const r of T.rings) { r.set(1, 0); r.material.uniforms.c.value.set(r === T.rings[0] ? ORANGE : TEAL); }
    T.cableSet(0, 0);
    T.mast.radios.forEach((r) => (r.led.material.emissiveIntensity = 0.4));
    T.mast.panels.forEach((Pn) => { Pn.tiltG.rotation.x = deg(4); Pn.rod.position.y = 0; Pn.shifters.forEach((s, i) => (s.position.x = 0.1)); });
    T.beam.rotation.set(0, 0, 0);
    P.screen.face.material.color.setScalar(1);
    sec.visible = false;
  };
  T.reset(0);
  return T;
}

/** a person sitting on the street bench, holding a phone that plays a video */
function personOnBench(T) {
  const fig = person({ seed: 515 });
  pose(fig, "sit"); fig.position.set(-14, 0.05, 7.75); fig.rotation.y = Math.PI; // the bench faces the road (-z)
  fig.armR.sh.rotation.x = -0.55; fig.armR.el.rotation.x = -1.15; fig.armL.sh.rotation.x = -0.55; fig.armL.el.rotation.x = -1.15; fig.head.rotation.x = 0.45;
  T.world.add(fig);
  const P = phone(); T.world.add(P.group);
  fig.updateMatrixWorld(true);
  const h = new THREE.Vector3(); fig.armR.hand.getWorldPosition(h);
  P.group.position.copy(h).add(new THREE.Vector3(0.08, 0.05, 0));
  P.group.rotation.set(-0.6, Math.PI, Math.PI / 2); // held sideways, screen toward the face
  P.screen.draw("video", (c, w, hh) => {
    c.fillStyle = "#0b0e14"; c.fillRect(0, 0, w, hh);
    const g = c.createLinearGradient(0, 0, w, hh); g.addColorStop(0, "#3b6fb6"); g.addColorStop(1, "#d6a21e");
    c.fillStyle = g; c.fillRect(20, 120, w - 40, hh - 240);
    c.fillStyle = "rgba(255,255,255,0.9)"; c.beginPath(); c.moveTo(w / 2 - 40, hh / 2 - 60); c.lineTo(w / 2 + 60, hh / 2); c.lineTo(w / 2 - 40, hh / 2 + 60); c.closePath(); c.fill();
  });
  shadows(fig);
  return { fig, P };
}
