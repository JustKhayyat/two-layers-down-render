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

export function buildDoor() {
  const group = new THREE.Group();
  const { W, H, T } = DOOR;
  // the house wall around the opening
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(9000, 6000), sidingMat());
  wall.position.set(W / 2, 2400, -150);
  group.add(wall);
  // trim, step
  group.add(box(110, H + 110, 40, M.trim, -55, (H + 110) / 2, -110));
  group.add(box(110, H + 110, 40, M.trim, W + 55, (H + 110) / 2, -110));
  group.add(box(W + 220, 110, 40, M.trim, W / 2, H + 55, -110));
  group.add(box(W + 600, 160, 420, M.step, W / 2, -80, 60));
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
  lamp.position.set(W + 420, 1700, -130);
  group.add(lamp);
  const light = new THREE.PointLight(0xffc98a, 2.2, 0, 0);
  light.position.set(W + 420, 1660, 120);
  group.add(light);
  return { group, swing, bolt, knob, light };
}
