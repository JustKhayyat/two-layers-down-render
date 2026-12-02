// Two Layers Down kit: parts. Materials, the over-ear headphone (built from real parts), and a plane cabin.
import { THREE, mulberry32, lerp } from "./core.js";

const DS = THREE.DoubleSide;
export const M = {
  shell: new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.45, side: DS }),
  alu: new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 1, roughness: 0.35 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x222326, roughness: 0.72 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x26272a, roughness: 0.95, side: DS }),
  pcb: new THREE.MeshStandardMaterial({ color: 0x1f4a3a, roughness: 0.45, metalness: 0.1 }),
  chip: new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.35 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xc9a25a, metalness: 1, roughness: 0.3 }),
  part: new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.5 }),
  cone: new THREE.MeshStandardMaterial({ color: 0x7d8288, roughness: 0.55, side: DS }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 1, roughness: 0.22 }),
  ferrite: new THREE.MeshStandardMaterial({ color: 0x2e3033, roughness: 0.6 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 1, roughness: 0.38 }),
  baffle: new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.7, side: DS }),
};

function perforated() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#3a3c40"; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#16171a";
  for (let y = 0; y < 1024; y += 22) for (let x = (y / 22) % 2 ? 11 : 0; x < 1024; x += 22) {
    const r = Math.hypot(x - 512, y - 512);
    if (r < 470 && r > 330) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
}

const OV = 1.16; // ear cups are ovals, taller than wide
const cylX = (r, len, segs = 64) => new THREE.CylinderGeometry(r, r, len, segs).rotateZ(Math.PI / 2);
const latheX = (pts, segs = 128) =>
  new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), segs).rotateZ(-Math.PI / 2).scale(1, OV, 1);
export const mesh = (g, m) => new THREE.Mesh(g, m);

/** One ear cup. Local +x points away from the head. parts.{name}: { g, base, off, r } for the exploded view. */
export function buildCup(withParts) {
  const cup = new THREE.Group();
  const parts = {};
  const shell = new THREE.Group();
  shell.add(mesh(latheX([[0.47, 0], [0.482, 0.015], [0.486, 0.06], [0.482, 0.16], [0.468, 0.23], [0.44, 0.28], [0.39, 0.315], [0.3, 0.335], [0.15, 0.345], [0, 0.348]]), M.shell));
  const ring = mesh(new THREE.TorusGeometry(0.484, 0.012, 16, 128).rotateY(Math.PI / 2).scale(1, OV, 1), M.alu);
  ring.position.x = 0.012;
  shell.add(ring);
  const cap = mesh(cylX(0.17, 0.012).scale(1, OV, 1), new THREE.MeshStandardMaterial({ color: 0x8e9297, metalness: 1, roughness: 0.5 }));
  cap.position.x = 0.357;
  shell.add(cap);
  cup.add(shell);
  parts.shell = { g: shell, base: new THREE.Vector3(), off: 2.0, r: 0.56 };

  if (withParts) {
    const om = new THREE.Group();
    om.add(mesh(cylX(0.058, 0.06), M.chrome));
    const omMesh = mesh(cylX(0.052, 0.01), M.brass);
    omMesh.position.x = 0.032;
    om.add(omMesh);
    om.position.set(0.26, 0.3, 0);
    cup.add(om);
    parts.outerMic = { g: om, base: om.position.clone(), off: 1.3, r: 0.07 };

    const pcb = new THREE.Group();
    const s = new THREE.Shape();
    const bw = 0.44, bh = 0.36, br = 0.05;
    s.moveTo(-bw / 2 + br, -bh / 2);
    s.lineTo(bw / 2 - br, -bh / 2); s.quadraticCurveTo(bw / 2, -bh / 2, bw / 2, -bh / 2 + br);
    s.lineTo(bw / 2, bh / 2 - br); s.quadraticCurveTo(bw / 2, bh / 2, bw / 2 - br, bh / 2);
    s.lineTo(-bw / 2 + br, bh / 2); s.quadraticCurveTo(-bw / 2, bh / 2, -bw / 2, bh / 2 - br);
    s.lineTo(-bw / 2, -bh / 2 + br); s.quadraticCurveTo(-bw / 2, -bh / 2, -bw / 2 + br, -bh / 2);
    pcb.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false, curveSegments: 8 }).rotateY(Math.PI / 2), M.pcb));
    const chip = mesh(new THREE.BoxGeometry(0.022, 0.13, 0.13), M.chip);
    chip.position.set(0.029, 0.02, 0.0);
    pcb.add(chip);
    const rnd = mulberry32(7);
    for (let i = 0; i < 9; i++) {
      const c = mesh(new THREE.BoxGeometry(0.012, 0.022 + rnd() * 0.02, 0.03 + rnd() * 0.02), i % 3 === 0 ? M.chrome : M.part);
      const a = (i / 9) * Math.PI * 2;
      c.position.set(0.024, 0.02 + Math.sin(a) * 0.12, Math.cos(a) * 0.15);
      pcb.add(c);
    }
    for (let i = 0; i < 12; i++) {
      const p = mesh(new THREE.BoxGeometry(0.004, 0.018, 0.012), M.gold);
      p.position.set(0.02, -0.15, -0.15 + i * 0.027);
      pcb.add(p);
    }
    const chip2 = mesh(new THREE.BoxGeometry(0.016, 0.06, 0.08), M.chip);
    chip2.position.set(0.026, -0.09, 0.09);
    pcb.add(chip2);
    pcb.position.set(0.2, 0, 0);
    cup.add(pcb);
    parts.pcb = { g: pcb, base: pcb.position.clone(), off: 0.98, r: 0.19 };

    const drv = new THREE.Group();
    drv.add(mesh(latheX([[0.392, 0.004], [0.38, -0.012], [0.36, 0.0], [0.25, 0.03], [0.12, 0.065], [0.1, 0.072]], 128), M.cone));
    drv.add(mesh(latheX([[0.1, 0.072], [0.09, 0.062], [0.06, 0.048], [0, 0.042]], 64), M.ferrite));
    drv.add(mesh(new THREE.TorusGeometry(0.4, 0.014, 12, 128).rotateY(Math.PI / 2).scale(1, OV, 1), M.ferrite));
    const fer = mesh(cylX(0.165, 0.03), M.ferrite);
    fer.position.x = 0.09;
    drv.add(fer);
    const mag = mesh(cylX(0.14, 0.07), M.chrome);
    mag.position.x = 0.14;
    drv.add(mag);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const arm = mesh(new THREE.BoxGeometry(0.05, 0.022, 0.022), M.ferrite);
      arm.position.set(0.1, Math.sin(a) * 0.28 * OV, Math.cos(a) * 0.28);
      drv.add(arm);
    }
    drv.position.set(0.055, 0, 0);
    cup.add(drv);
    parts.driver = { g: drv, base: drv.position.clone(), off: 0.52, r: 0.47 };

    const bafG = new THREE.Group();
    bafG.add(mesh(cylX(0.465, 0.015, 96).scale(1, OV, 1), [M.baffle, perforated(), perforated()]));
    cup.add(bafG);
    parts.baffle = { g: bafG, base: new THREE.Vector3(), off: 0.14, r: 0.54 };

    const im = new THREE.Group();
    im.add(mesh(cylX(0.045, 0.045), M.chrome));
    const imMesh = mesh(cylX(0.04, 0.008), M.brass);
    imMesh.position.x = -0.025;
    im.add(imMesh);
    im.position.set(-0.035, -0.22, -0.14);
    cup.add(im);
    parts.innerMic = { g: im, base: im.position.clone(), off: -0.17, r: 0.06 };
  }

  const cush = new THREE.Group();
  cush.add(mesh(new THREE.TorusGeometry(0.37, 0.095, 32, 128).rotateY(Math.PI / 2).scale(0.75, OV, 1), M.leather));
  const scrim = mesh(cylX(0.3, 0.006).scale(1, OV, 1), M.fabric);
  scrim.position.x = 0.03;
  cush.add(scrim);
  cush.position.set(-0.085, 0, 0);
  cup.add(cush);
  parts.cushion = { g: cush, base: cush.position.clone(), off: -0.52, r: 0.5 };
  return { cup, parts };
}

/** Explode the cup's parts along its axis. e: 0 together .. 1 apart. Mics grow a little so they read when apart. */
export function explode(parts, e) {
  for (const [name, p] of Object.entries(parts)) {
    p.g.position.copy(p.base);
    p.g.position.x += p.off * e;
    if (name === "outerMic" || name === "innerMic") p.g.scale.setScalar(1 + 0.9 * e);
  }
}

/** The full headphones: rig.left is the hero cup (with parts); rig.rest is the headband + yokes + right cup. */
export function buildHeadphones() {
  const rig = new THREE.Group();
  const left = buildCup(true);
  left.cup.position.set(-1, 0, 0);
  left.cup.rotation.y = Math.PI;
  rig.add(left.cup);
  const rest = new THREE.Group();
  rig.add(rest);
  const right = buildCup(false);
  right.cup.position.set(1, 0, 0);
  rest.add(right.cup);
  for (const cx of [-1, 1]) {
    const yoke = new THREE.CatmullRomCurve3([[-0.02, -0.575], [0.36, -0.53], [0.62, -0.3], [0.7, 0], [0.62, 0.3], [0.36, 0.53], [-0.02, 0.575]].map(([y, z]) => new THREE.Vector3(cx, y, z)));
    rest.add(mesh(new THREE.TubeGeometry(yoke, 96, 0.028, 16), M.alu));
    for (const z of [-0.555, 0.555]) {
      const pin = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 32).rotateX(Math.PI / 2), M.alu);
      pin.position.set(cx, -0.02, z);
      rest.add(pin);
    }
    const rod = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 24), M.alu);
    rod.position.set(cx, 0.84, 0);
    rest.add(rod);
    const block = mesh(new THREE.BoxGeometry(0.09, 0.1, 0.13), M.shell);
    block.position.set(cx, 0.99, 0);
    rest.add(block);
  }
  const band = (rx, ry, a0, a1) => new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => {
    const a = lerp(a0, a1, i / 40);
    return new THREE.Vector3(Math.cos(a) * rx, 0.99 + Math.sin(a) * ry, 0);
  }));
  rest.add(mesh(new THREE.TubeGeometry(band(1.0, 0.86, 0, Math.PI), 160, 0.05, 20), M.shell));
  rest.add(mesh(new THREE.TubeGeometry(band(0.955, 0.8, 0.3, Math.PI - 0.3), 140, 0.058, 20), M.leather));
  return { rig, left, rest };
}

// ---------- plane cabin ----------
function rr(p, x, y, w, h, r) {
  p.moveTo(x - w / 2 + r, y - h / 2);
  p.lineTo(x + w / 2 - r, y - h / 2); p.absarc(x + w / 2 - r, y - h / 2 + r, r, -Math.PI / 2, 0);
  p.lineTo(x + w / 2, y + h / 2 - r); p.absarc(x + w / 2 - r, y + h / 2 - r, r, 0, Math.PI / 2);
  p.lineTo(x - w / 2 + r, y + h / 2); p.absarc(x - w / 2 + r, y + h / 2 - r, r, Math.PI / 2, Math.PI);
  p.lineTo(x - w / 2, y - h / 2 + r); p.absarc(x - w / 2 + r, y - h / 2 + r, r, Math.PI, Math.PI * 1.5);
  return p;
}
function skyTexture() {
  const c = document.createElement("canvas");
  c.width = 2048; c.height = 1300;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 1300);
  grad.addColorStop(0, "#5f9bd3"); grad.addColorStop(0.55, "#a9cbe8"); grad.addColorStop(1, "#e4eef5");
  g.fillStyle = grad; g.fillRect(0, 0, 2048, 1300);
  const rnd = mulberry32(11);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 2048, y = 650 + rnd() * 600, rx = 60 + rnd() * 160, ry = 18 + rnd() * 40;
    const cg = g.createRadialGradient(x, y, 0, x, y, rx);
    cg.addColorStop(0, "rgba(255,255,255,0.85)"); cg.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = cg;
    g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y);
    g.beginPath(); g.arc(x, y, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function seatFabric() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#2c3a54"; g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(5);
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? "#33435f" : "#263249"; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  return tex;
}

/**
 * A cabin side wall with windows, an overhead bin, and a row of seats in front, seen from across the aisle.
 * Returns { group, mats, setOpacity(a) }. The windows sit at x = windowsX, the wall at z ~ -2.9.
 */
export function buildCabin(windowsX = [-4.9, -1.35, 1.75, 5.2]) {
  const group = new THREE.Group();
  const mats = [];
  const T = (m) => { m.transparent = true; mats.push(m); return m; };

  const wallShape = new THREE.Shape();
  wallShape.moveTo(-9, -5); wallShape.lineTo(9, -5); wallShape.lineTo(9, 6); wallShape.lineTo(-9, 6); wallShape.lineTo(-9, -5);
  for (const x of windowsX) wallShape.holes.push(rr(new THREE.Path(), x, 1.05, 0.82, 1.18, 0.38));
  const wall = mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 4, curveSegments: 24 }),
    T(new THREE.MeshStandardMaterial({ color: 0xe7e5e0, roughness: 0.62 })));
  wall.position.z = -2.85;
  group.add(wall);
  const frameMat = T(new THREE.MeshStandardMaterial({ color: 0xbdbab3, roughness: 0.7 }));
  const shadeMat = T(new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.8 }));
  windowsX.forEach((x, i) => {
    const fs = rr(new THREE.Shape(), x, 1.05, 0.98, 1.34, 0.46);
    fs.holes.push(rr(new THREE.Path(), x, 1.05, 0.8, 1.16, 0.37));
    const f = mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.03, bevelEnabled: false, curveSegments: 24 }), frameMat);
    f.position.z = -2.58;
    group.add(f);
    // a pulled-down shade on one window, for life
    if (i === 3) {
      const sh = mesh(new THREE.PlaneGeometry(0.78, 0.55), shadeMat);
      sh.position.set(x, 1.36, -2.62);
      group.add(sh);
    }
  });
  const skyMat = T(new THREE.MeshBasicMaterial({ map: skyTexture(), toneMapped: false }));
  const sky = mesh(new THREE.PlaneGeometry(18, 10), skyMat);
  sky.position.set(0, 1, -3.8);
  group.add(sky);

  // overhead bin: a long rounded box hanging from the wall top, with a lip and a seam line per bin
  const binMat = T(new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.5 }));
  const binShape = new THREE.Shape();
  binShape.moveTo(0, 0); binShape.lineTo(0.95, 0); binShape.quadraticCurveTo(1.12, 0.02, 1.15, 0.22);
  binShape.lineTo(1.12, 0.62); binShape.lineTo(0, 0.62); binShape.lineTo(0, 0);
  const bin = mesh(new THREE.ExtrudeGeometry(binShape, { depth: 18, bevelEnabled: false, curveSegments: 12 }).rotateY(Math.PI / 2), binMat);
  bin.position.set(9, 2.5, -2.62);
  group.add(bin);
  const seamMat = T(new THREE.MeshStandardMaterial({ color: 0xc8c6bf, roughness: 0.6 }));
  for (let x = -8; x <= 8; x += 2.3) {
    const s = mesh(new THREE.BoxGeometry(0.02, 0.6, 0.02), seamMat);
    s.position.set(x, 2.82, -1.49);
    group.add(s);
  }
  const lightMat = T(new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false }));
  const strip = mesh(new THREE.BoxGeometry(18, 0.03, 0.06), lightMat);
  strip.position.set(0, 2.47, -1.5);
  group.add(strip);

  // seats: a row along the wall, seen from the side (backrest, cushion, armrest, headrest cover)
  const fab = T(new THREE.MeshStandardMaterial({ map: seatFabric(), roughness: 0.92 }));
  const cover = T(new THREE.MeshStandardMaterial({ color: 0xe9e6de, roughness: 0.85 }));
  const plastic = T(new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.55 }));
  const back = new THREE.Shape();
  back.moveTo(0, 0); back.lineTo(0.2, 0); back.quadraticCurveTo(0.26, 0.6, 0.2, 1.25); back.quadraticCurveTo(0.12, 1.42, -0.06, 1.38);
  back.quadraticCurveTo(-0.1, 0.7, 0, 0);
  // the backrest profile is drawn in the XY plane (seen side-on by the camera) and extruded across the seat's width (z)
  const backGeo = new THREE.ExtrudeGeometry(back, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 16 });
  for (const x of [-6.1, -3.1, -0.1, 2.9, 5.9]) {
    const seat = new THREE.Group();
    const b = mesh(backGeo, fab); b.rotation.z = 0.12; seat.add(b); // reclined a little
    const hc = mesh(new THREE.BoxGeometry(0.3, 0.32, 0.62), cover); hc.position.set(-0.02, 1.2, 0.25); hc.rotation.z = 0.12; seat.add(hc);
    const cu = mesh(new THREE.BoxGeometry(0.66, 0.17, 0.6), fab); cu.position.set(0.46, 0.06, 0.25); seat.add(cu);
    const arm = mesh(new THREE.BoxGeometry(0.6, 0.07, 0.08), plastic); arm.position.set(0.45, 0.4, 0.6); seat.add(arm);
    const armPost = mesh(new THREE.BoxGeometry(0.07, 0.34, 0.06), plastic); armPost.position.set(0.2, 0.22, 0.6); seat.add(armPost);
    seat.position.set(x, -1.8, -2.1);
    group.add(seat);
  }
  return {
    group, mats,
    setOpacity(a) {
      group.visible = a > 0.002;
      for (const m of mats) { m.opacity = a; m.depthWrite = a > 0.98; }
    },
  };
}
