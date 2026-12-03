// Two Layers Down kit: a front door with a deadbolt, for the hook and the ending. 1 unit = 1 mm.
// The door's outside face is at z = 0, hinges on the left (x = 0), floor at y = 0. The deadbolt's keyway
// faces +z at DOOR.bolt; the key enters along -z. Everything is plain boxes, lathes and extrusions.
import { THREE } from "./core.js";

export const DOOR = { W: 915, H: 2030, T: 45, bolt: [800, 1150], knob: [800, 960] };
const DS = THREE.DoubleSide;
const M = {
  paint: new THREE.MeshStandardMaterial({ color: 0x2f4548, roughness: 0.55 }),
  trim: new THREE.MeshStandardMaterial({ color: 0xeeebe4, roughness: 0.6 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.9 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb59a6a, metalness: 1, roughness: 0.34 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 }),
  step: new THREE.MeshStandardMaterial({ color: 0x9c968c, roughness: 0.85 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.9, roughness: 0.3 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.5, metalness: 0.4 }),
};
const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const lathe = (pts, segs = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);

/** Siding: horizontal boards drawn on a canvas, so the wall reads as a house front, not a void. */
function sidingMat() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d");
  for (let i = 0; i < 8; i++) {
    const y = i * 64;
    const grd = g.createLinearGradient(0, y, 0, y + 64);
    grd.addColorStop(0, "#cfc8ba"); grd.addColorStop(0.85, "#dcd6ca"); grd.addColorStop(1, "#b9b2a4");
    g.fillStyle = grd; g.fillRect(0, y, 512, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 12);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
}

/** The deadbolt seen from outside: a rose, the cylinder collar, the plug face and its keyway. Faces +z. */
export function buildDeadbolt() {
  const g = new THREE.Group();
  const rose = new THREE.Mesh(lathe([[0, 0], [33, 0], [34, 1.5], [33.5, 4], [30, 6.5], [20, 8], [0, 8]]).rotateX(Math.PI / 2), M.brass);
  g.add(rose);
  const collar = new THREE.Mesh(lathe([[0, 0], [15.5, 0], [15.5, 9], [14.5, 11], [0, 11]]).rotateX(Math.PI / 2), M.brass);
  collar.position.z = 6;
  g.add(collar);
  // the plug face: a slightly different brass disc with the keyway cut through it
  const plug = new THREE.Group();
  const face = new THREE.Shape();
  face.absarc(0, 0, 7.6, 0, Math.PI * 2, false);
  const kw = new THREE.Path();
  // a Schlage-like keyway: a narrow slot with a step in it
  kw.moveTo(-1.2, -6.0); kw.lineTo(1.2, -6.0); kw.lineTo(1.2, -3.8); kw.lineTo(0.75, -3.3); kw.lineTo(0.75, -2.4); kw.lineTo(1.2, -1.9);
  kw.lineTo(1.2, 3.0); kw.lineTo(0.8, 3.45); kw.lineTo(-1.2, 3.45); kw.lineTo(-1.2, 0.4); kw.lineTo(-0.7, -0.1); kw.lineTo(-0.7, -1.0); kw.lineTo(-1.2, -1.5); kw.lineTo(-1.2, -6.0);
  face.holes.push(kw);
  const fg = new THREE.ExtrudeGeometry(face, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 2, curveSegments: 48 });
  plug.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xcfae70, metalness: 1, roughness: 0.28 })));
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 3, 32).rotateX(Math.PI / 2), M.dark);
  hole.position.z = -1.6;
  plug.add(hole);
  plug.position.z = 17;
  g.add(plug);
  return { group: g, plug };
}

/** A wood-plank floor texture. */
function planks() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  const tones = ["#b58a5c", "#a97f53", "#bd9466", "#a47a4f", "#b98d60", "#ad8357"];
  for (let i = 0; i < 8; i++) {
    g.fillStyle = tones[i % tones.length]; g.fillRect(0, i * 64, 512, 64);
    g.fillStyle = "rgba(60,40,20,0.35)"; g.fillRect(0, i * 64 + 62, 512, 2);
    g.fillRect(((i * 197) % 512), i * 64, 2, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / 1200, 1 / 1200); // ShapeGeometry UVs are in mm: one tile = 1.2 m, planks 150 mm wide
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
}
/** A plane in the XY plane with a rectangular hole, UVs in mm. */
function holedPlane(x0, y0, x1, y1, hx0, hy0, hx1, hy1) {
  const sh = new THREE.Shape();
  sh.moveTo(x0, y0); sh.lineTo(x1, y0); sh.lineTo(x1, y1); sh.lineTo(x0, y1); sh.lineTo(x0, y0);
  const h = new THREE.Path();
  h.moveTo(hx0, hy0); h.lineTo(hx0, hy1); h.lineTo(hx1, hy1); h.lineTo(hx1, hy0); h.lineTo(hx0, hy0);
  sh.holes.push(h);
  return new THREE.ShapeGeometry(sh);
}

/** The hallway behind the door: lit, light walls, a floor, a rug, a console table with a lamp, a picture. */
function buildHall(W, H, Z) {
  const g = new THREE.Group();
  const D = 3800, L = -1400, R = W + 1600, CEIL = 2650;
  const wallM = new THREE.MeshStandardMaterial({ color: 0xe9e3d7, roughness: 0.92, side: THREE.DoubleSide });
  const floorG = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(L, 0), new THREE.Vector2(R, 0), new THREE.Vector2(R, D), new THREE.Vector2(L, D)]));
  const floor = new THREE.Mesh(floorG, planks());
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, Z); // the shape's +y runs into the house (-z)
  floor.scale.y = 1;
  g.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(R - L, CEIL), wallM);
  back.position.set((L + R) / 2, CEIL / 2, Z - D);
  g.add(back);
  for (const x of [L, R]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(D, CEIL), wallM);
    side.rotation.y = Math.PI / 2; side.position.set(x, CEIL / 2, Z - D / 2);
    g.add(side);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(R - L, D), new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: 0.95, side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set((L + R) / 2, CEIL, Z - D / 2);
  g.add(ceil);
  // skirting along the back wall
  g.add(box(R - L, 110, 18, M.trim, (L + R) / 2, 55, Z - D + 9));
  // a runner rug leading in from the door
  const rug = box(900, 8, 2400, new THREE.MeshStandardMaterial({ color: 0x8c4a32, roughness: 0.95 }), W / 2, 4, Z - 1500);
  g.add(rug);
  g.add(box(760, 9, 2260, new THREE.MeshStandardMaterial({ color: 0xb8644a, roughness: 0.95 }), W / 2, 5, Z - 1500));
  // a console table on the right wall, with a lamp
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.6 });
  const tx = R - 230, tz = Z - 1700;
  g.add(box(420, 36, 1100, wood, tx, 800, tz));
  for (const [dx, dz] of [[-170, -500], [170, -500], [-170, 500], [170, 500]]) g.add(box(36, 782, 36, wood, tx + dx, 391, tz + dz));
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xffe2b0, emissiveIntensity: 0.6, roughness: 0.6 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(120, 170, 220, 32, 1, true), lampM);
  shade.position.set(tx, 1180, tz - 250);
  g.add(shade);
  g.add(box(26, 300, 26, M.brass, tx, 970, tz - 250));
  // a framed picture on the back wall
  const frame = box(1100, 760, 40, new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.5 }), W / 2 + 150, 1550, Z - D + 25);
  g.add(frame);
  const art = document.createElement("canvas"); art.width = 512; art.height = 352;
  const a = art.getContext("2d");
  a.fillStyle = "#efe6d6"; a.fillRect(0, 0, 512, 352);
  a.fillStyle = "#d9b98c"; a.fillRect(0, 230, 512, 122);
  a.fillStyle = "#9db3b0"; a.beginPath(); a.moveTo(0, 240); a.lineTo(150, 120); a.lineTo(300, 240); a.fill();
  a.fillStyle = "#7f9894"; a.beginPath(); a.moveTo(180, 240); a.lineTo(340, 90); a.lineTo(512, 240); a.fill();
  a.fillStyle = "#e4570f"; a.beginPath(); a.arc(400, 80, 34, 0, Math.PI * 2); a.fill();
  const artTex = new THREE.CanvasTexture(art); artTex.colorSpace = THREE.SRGBColorSpace;
  const print = new THREE.Mesh(new THREE.PlaneGeometry(1000, 660), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.8 }));
  print.position.set(W / 2 + 150, 1550, Z - D + 46);
  g.add(print);
  // a coat rack on the left wall
  g.add(box(30, 30, 700, wood, L + 15, 1750, Z - 900));
  for (let i = 0; i < 4; i++) g.add(box(120, 22, 22, M.brass, L + 70, 1740, Z - 650 - i * 170));
  // warm light inside (no shadows, so it only reaches surfaces that face it)
  const lamp = new THREE.PointLight(0xffe0b8, 1.8, 0, 0);
  lamp.position.set(W / 2, 2300, Z - 1600);
  g.add(lamp);
  return g;
}

export function buildDoor() {
  const group = new THREE.Group();
  const { W, H, T } = DOOR;
  const WF = 25, WB = -155; // the house wall: outside face at z = 25, inside face at z = -155 (the door sits in its thickness)
  // the outside wall, with the doorway cut out of it
  const siding = sidingMat();
  siding.map.repeat.set(1 / 1440, 1 / 1440); // ShapeGeometry UVs are mm: 8 boards per 1.44 m
  const wall = new THREE.Mesh(holedPlane(-4500, -200, W + 4500, 5600, 0, 0, W, H), siding);
  wall.position.z = WF;
  group.add(wall);
  // the reveals (the jamb's inside faces) and the head
  group.add(box(20, H, WF - WB, M.trim, -10, H / 2, (WF + WB) / 2));
  group.add(box(20, H, WF - WB, M.trim, W + 10, H / 2, (WF + WB) / 2));
  group.add(box(W + 40, 20, WF - WB, M.trim, W / 2, H + 10, (WF + WB) / 2));
  // casing on the outside face, and the step
  group.add(box(110, H + 110, 40, M.trim, -55 - 20, (H + 110) / 2, WF + 20));
  group.add(box(110, H + 110, 40, M.trim, W + 55 + 20, (H + 110) / 2, WF + 20));
  group.add(box(W + 260, 110, 40, M.trim, W / 2, H + 55 + 20, WF + 20));
  group.add(box(W + 600, 160, 420, M.step, W / 2, -80, WF + 190));
  // the hallway behind it
  group.add(buildHall(W, H, WB));
  // the door itself hangs from its hinge side so it can swing
  const swing = new THREE.Group();
  swing.position.set(0, 0, -T);
  group.add(swing);
  const slab = new THREE.Group();
  slab.add(box(W, H, T, M.paint, W / 2, H / 2, T / 2));
  // six raised panels
  const cols = [[115, 400], [480, 730]];
  const rows = [[150, 830], [960, 1500], [1640, 1880]];
  for (const [x0, x1] of cols) for (const [y0, y1] of rows) {
    slab.add(box(x1 - x0, y1 - y0, 6, M.paint, (x0 + x1) / 2, (y0 + y1) / 2, T + 3));
    slab.add(box(x1 - x0 - 50, y1 - y0 - 50, 6, M.paint, (x0 + x1) / 2, (y0 + y1) / 2, T + 9));
  }
  swing.add(slab);
  // hardware on the outside face
  const bolt = buildDeadbolt();
  bolt.group.position.set(DOOR.bolt[0], DOOR.bolt[1], T);
  swing.add(bolt.group);
  const knob = new THREE.Group();
  knob.add(new THREE.Mesh(lathe([[0, 0], [30, 0], [31, 2], [26, 7], [11, 10], [10, 38], [22, 46], [29, 58], [28, 68], [20, 75], [0, 77]]).rotateX(Math.PI / 2), M.brass));
  knob.position.set(DOOR.knob[0], DOOR.knob[1], T);
  swing.add(knob);
  // a wall lantern
  const lamp = new THREE.Group();
  lamp.add(box(90, 150, 30, M.iron, 0, 0, 0));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(70, 85, 240, 6, 1, true), M.iron);
  shade.position.set(0, 60, 120);
  lamp.add(shade);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(60, 75, 210, 6), M.glass);
  glow.position.set(0, 60, 120);
  lamp.add(glow);
  lamp.add(box(70, 20, 140, M.iron, 0, 0, 60));
  lamp.position.set(W + 420, 1480, WF + 15);
  group.add(lamp);
  const light = new THREE.PointLight(0xffc98a, 2.2, 0, 0);
  light.position.set(W + 420, 1440, WF + 270);
  group.add(light);
  return { group, swing, bolt, knob, light };
}
