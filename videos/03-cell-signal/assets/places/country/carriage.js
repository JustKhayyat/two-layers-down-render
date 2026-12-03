// Inside Sam's carriage (car 4 of the train in rail.js): 2 + 2 seats facing forward (+x), windows both sides, luggage
// racks, ceiling light strips. Sam sits in a window seat on the south side (+z) wearing the olive jacket, on the phone.
// Outside, the country streams past at the train's speed (the same 30 m/s as the story shots): fields, trees and the
// catenary masts every 60 m. The train runs toward +x, so the world outside moves toward -x.
//   Car interior: x -12.5..12.5, z -1.45..1.45, floor y = 0. Sam: seat at x = 1.0, z = 1.08.
import { THREE, mulberry32, deg, M, bake, merged, vcMat, makeFields, paintFields, canvasTex, treeGeo, instanced, skyDome } from "./common.js";
import { daySky } from "../../kit/sky.js";
import { surf } from "../../kit/load.js";
import { person, pose, SAM } from "../../kit/people.js";
import { STORY_V } from "./rail.js";

export const SAM_AT = { x: 1.0, z: 1.08 };

export function buildCarriage(renderer) {
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 160, fogNear: 300, fogFar: 4000, env: 0.75 });
  const W = { scene, sky, sun: sky.sun, near: 0.03, far: 8000 };
  W.dome = skyDome(scene, sky);
  W.beforeRender = (S) => W.dome.follow(S.camera);
  const R = mulberry32(77);
  const world = new THREE.Group(); scene.add(world);
  const L = 25, HW = 1.45, WH = 2.05; // length, half width, wall height

  // ---------- the shell: floor, walls with window holes, ceiling, end walls ----------
  const fc = document.createElement("canvas"); fc.width = 64; fc.height = 512; const fx = fc.getContext("2d");
  fx.fillStyle = "#4a5260"; fx.fillRect(0, 0, 64, 512);
  fx.fillStyle = "#3d4450"; fx.fillRect(0, 512 * (HW - 0.3) / (2 * HW), 64, 512 * 0.6 / (2 * HW));
  for (let i = 0; i < 64; i += 8) { fx.fillStyle = "rgba(255,255,255,0.03)"; fx.fillRect(i, 0, 3, 512); }
  const ft = canvasTex(fc, { wrap: true }); ft.repeat.set(L / 0.5, 1);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L, 2 * HW), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(floor);
  const wallMat = M(0xe9eae6, 0.6);
  const winX = [];
  for (let x = -L / 2 + 1.6; x < L / 2 - 1.4; x += 2.0) winX.push(x);
  W.winX = winX;
  for (const side of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(-L / 2, 0); sh.lineTo(L / 2, 0); sh.lineTo(L / 2, WH); sh.lineTo(-L / 2, WH); sh.closePath();
    for (const x of winX) {
      const h = new THREE.Path(); const x0 = x - 0.78, x1 = x + 0.78, y0 = 0.82, y1 = 1.66, r = 0.12;
      h.moveTo(x0 + r, y0); h.lineTo(x1 - r, y0); h.quadraticCurveTo(x1, y0, x1, y0 + r); h.lineTo(x1, y1 - r); h.quadraticCurveTo(x1, y1, x1 - r, y1);
      h.lineTo(x0 + r, y1); h.quadraticCurveTo(x0, y1, x0, y1 - r); h.lineTo(x0, y0 + r); h.quadraticCurveTo(x0, y0, x0 + r, y0);
      sh.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -0.06);
    const m = new THREE.Mesh(g, wallMat); m.position.z = side * (HW + 0.06); m.castShadow = m.receiveShadow = true; world.add(m);
    // window glass (slightly tinted), and a lower wall panel colour band
    for (const x of winX) {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.84), new THREE.MeshStandardMaterial({ color: 0xcfe0e6, roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false }));
      gl.position.set(x, 1.24, side * (HW + 0.1)); world.add(gl);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.08), M(0x9aa0a6, 0.4, 0.5)); sill.position.set(0, 0.79, side * (HW - 0.02)); world.add(sill);
  }
  // ceiling: a flat centre and two sloped coves, light strips, luggage racks
  const ceil = merged([
    bake(new THREE.BoxGeometry(L, 0.05, 1.5), 0xf2f2ef, [0, 2.36, 0]),
    bake(new THREE.BoxGeometry(L, 0.05, 0.62), 0xeeeeea, [0, 2.22, 1.03], [deg(-25), 0, 0]),
    bake(new THREE.BoxGeometry(L, 0.05, 0.62), 0xeeeeea, [0, 2.22, -1.03], [deg(25), 0, 0]),
    bake(new THREE.BoxGeometry(L, 0.3, 0.12), 0xe9eae6, [0, WH + 0.1, HW]), bake(new THREE.BoxGeometry(L, 0.3, 0.12), 0xe9eae6, [0, WH + 0.1, -HW]),
  ]);
  const ceilM = new THREE.Mesh(ceil, vcMat(0.7)); ceilM.castShadow = true; ceilM.receiveShadow = true; world.add(ceilM);
  for (const z of [-0.45, 0.45]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(L - 1, 0.02, 0.16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6ea, emissiveIntensity: 1.4 }));
    s.position.set(0, 2.33, z); world.add(s);
  }
  const rack = [];
  for (const side of [-1, 1]) {
    rack.push(bake(new THREE.BoxGeometry(L - 1, 0.03, 0.42), 0xb9bec2, [0, 1.98, side * (HW - 0.24)]));
    rack.push(bake(new THREE.BoxGeometry(L - 1, 0.05, 0.03), 0x8d9297, [0, 1.98, side * (HW - 0.45)]));
    for (let x = -L / 2 + 1; x < L / 2; x += 2) rack.push(bake(new THREE.BoxGeometry(0.03, 0.22, 0.4), 0x8d9297, [x, 2.08, side * (HW - 0.25)]));
  }
  // end walls with a glass door
  for (const ex of [-L / 2, L / 2]) {
    rack.push(bake(new THREE.BoxGeometry(0.1, 2.4, 0.95), 0xdfe1de, [ex, 1.2, -0.95]), bake(new THREE.BoxGeometry(0.1, 2.4, 0.95), 0xdfe1de, [ex, 1.2, 0.95]));
    rack.push(bake(new THREE.BoxGeometry(0.1, 0.35, 0.95), 0xdfe1de, [ex, 2.2, 0]));
    rack.push(bake(new THREE.BoxGeometry(0.06, 2.0, 0.94), 0x31404c, [ex, 1.0, 0]));
  }
  const rackM = new THREE.Mesh(merged(rack), vcMat(0.45, 0.3)); rackM.castShadow = rackM.receiveShadow = true; world.add(rackM);

  // ---------- seats: 2 + 2, rows every 1.0 m, facing +x ----------
  const seatParts = (x, z) => [
    bake(new THREE.BoxGeometry(0.5, 0.13, 0.48), 0x2f3a49, [x, 0.46, z]),
    bake(new THREE.BoxGeometry(0.12, 0.8, 0.48), 0x2f3a49, [x - 0.27, 0.9, z], [0, 0, deg(-10)]),
    bake(new THREE.BoxGeometry(0.13, 0.22, 0.42), 0xd5d9dc, [x - 0.34, 1.33, z], [0, 0, deg(-10)]),
    bake(new THREE.BoxGeometry(0.05, 0.4, 0.06), 0x9aa0a6, [x - 0.05, 0.2, z]),
    bake(new THREE.BoxGeometry(0.42, 0.05, 0.05), 0x262b31, [x - 0.05, 0.66, z + 0.25]),
  ];
  const seats = [];
  W.rows = [];
  for (let x = -L / 2 + 1.4; x < L / 2 - 0.9; x += 1.0) {
    W.rows.push(x);
    for (const z of [-1.08, -0.56, 0.56, 1.08]) seats.push(...seatParts(x, z));
    // a fold-down table on the seat back in front of each row
  }
  const seatM = new THREE.Mesh(merged(seats), vcMat(0.85)); seatM.castShadow = seatM.receiveShadow = true; world.add(seatM);

  // ---------- Sam and the other passengers ----------
  const sam = person({ ...SAM });
  sam.position.set(SAM_AT.x + 0.02, 0.07, SAM_AT.z); sam.rotation.y = Math.PI / 2; world.add(sam); W.sam = sam;
  const ph = new THREE.Group();
  ph.add(new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.147, 0.009), M(0x24272b, 0.3, 0.6)));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.14), new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.2 }));
  scr.position.z = 0.005; ph.add(scr);
  ph.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  sam.head.add(ph); W.samPhone = ph;
  const others = [];
  const spots = [[-3.6, 1.08], [-4.6, -0.56], [6.4, -1.08], [-1.0, -1.08], [5.4, 1.08], [-7.6, 1.08], [-8.6, -0.56], [8.4, 1.08], [-10.6, 0.56], [3.4, -1.08]];
  spots.forEach(([dx, z], i) => {
    const x = W.rows.reduce((b, r) => (Math.abs(r - dx) < Math.abs(b - dx) ? r : b), W.rows[0]);
    const p = person({ seed: 900 + i * 31 }); p.position.set(x + 0.02, 0.07, z); p.rotation.y = Math.PI / 2; world.add(p); others.push(p);
    p.kind = i % 3;
  });
  W.others = others;

  // ---------- outside: the country moving past ----------
  const out = new THREE.Group(); scene.add(out); W.out = out;
  const PX = 2000; // one repeat of the painted fields, metres
  const fl = makeFields(0, PX, 0, 900, 12, { maxSide: 420, minArea: 90 * 120 });
  const pf = paintFields(fl, 0, PX, 0, 900, 2048, 13);
  pf.ctx.fillStyle = "rgba(52,74,36,0.9)"; pf.ctx.fillRect(0, 0, 4, pf.canvas.height); // the seam reads as a hedge
  const gt = canvasTex(pf.canvas, { wrap: true });
  const groundM = new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 });
  W.grounds = [];
  for (const side of [-1, 1]) { // south fields (+z) and north fields (-z), 900 m deep each
    const g = new THREE.Mesh(new THREE.PlaneGeometry(PX * 3, 900), groundM.clone());
    g.material.map = gt.clone(); g.material.map.repeat.set(3, side > 0 ? 1 : -1); g.material.map.needsUpdate = true;
    g.rotation.x = -Math.PI / 2; g.position.set(0, -2.1, side * (8.5 + 450)); g.receiveShadow = true; out.add(g); W.grounds.push(g);
  }
  // the track bed beside and under the car (the other track to the north), sleepers scrolling
  const sc = document.createElement("canvas"); sc.width = 32; sc.height = 256; const sx = sc.getContext("2d");
  sx.fillStyle = "#77736b"; sx.fillRect(0, 0, 32, 256);
  for (const zc of [-4.8, 0]) { const v0 = ((zc + 8.5 - 1.3) / 17) * 256, v1 = ((zc + 8.5 + 1.3) / 17) * 256; sx.fillStyle = "#b3aea4"; sx.fillRect(4, v0, 13, v1 - v0); }
  const st = canvasTex(sc, { wrap: true }); st.repeat.set(400 / 0.6, 1);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(400, 17), new THREE.MeshStandardMaterial({ map: st, roughness: 0.95 }));
  bed.rotation.x = -Math.PI / 2; bed.position.set(0, -1.32, -2.4 + 0); bed.receiveShadow = true; out.add(bed); W.bed = bed;
  const railM = M(0xb9bcbe, 0.35, 0.85);
  for (const zc of [-4.8, 0]) for (const s of [-0.7175, 0.7175]) { const r = new THREE.Mesh(new THREE.BoxGeometry(400, 0.17, 0.08), railM); r.position.set(0, -1.23, zc + s); out.add(r); }
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 1200), surf("sparse_grass", 3, { color: 0x9fb07a }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(0, -2.15, 0); out.add(grass);
  // trees and masts: positions wrap as the train moves
  const treeSpots = [];
  for (let i = 0; i < 260; i++) {
    const side = R() < 0.5 ? -1 : 1, d = 14 + Math.pow(R(), 1.6) * 420;
    treeSpots.push({ x0: R() * 1600 - 800, x: 0, y: -2.1, z: side * d - 2.4 * 0, s: 8 + R() * 9, sx: 7 + R() * 7, r: R() * 6 });
  }
  W.treeSpots = treeSpots;
  W.trees = instanced(treeGeo(5, 0x557338, 3), vcMat(0.9, 0, { flatShading: true }), treeSpots, 3);
  out.add(W.trees);
  const mastG = merged([
    bake(new THREE.BoxGeometry(0.3, 8.2, 0.3), 0x9a9ea2, [0, 4.1, 0]),
    bake(new THREE.BoxGeometry(0.08, 0.08, 4.4), 0x9a9ea2, [0, 7.2, -2.2]),
  ]);
  W.masts = new THREE.InstancedMesh(mastG, vcMat(0.5, 0.5), 60); W.masts.castShadow = true; out.add(W.masts);
  for (const y of [6.72 - 2.2, 7.95 - 2.2]) for (const zc of [-4.8, 0]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 400, 4), M(0x3b3e42, 0.5, 0.6)); w.rotation.z = Math.PI / 2; w.position.set(0, y, zc); out.add(w); }
  // distant low hills
  const hills = new THREE.Mesh(new THREE.CylinderGeometry(3200, 3200, 120, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x7d9064, roughness: 1, side: THREE.BackSide }));
  hills.position.y = 20; out.add(hills);

  const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _S = new THREE.Vector3(), _P = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
  W.reset = (t, S) => {
    const d = STORY_V * t; // metres travelled
    for (const g of W.grounds) g.material.map.offset.x = (d / PX) % 1;
    st.offset.x = (d / 0.6) % 1 * 0 + ((d % 400) / 400) * (400 / 0.6) % 1;
    treeSpots.forEach((s, i) => {
      const x = ((((s.x0 - d) % 1600) + 1600) % 1600) - 800;
      _Q.setFromAxisAngle(_Y, s.r); _M.compose(_P.set(x, s.y, s.z), _Q, _S.set(s.sx, s.s, s.sx)); W.trees.setMatrixAt(i, _M);
    });
    W.trees.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 30; i++) {
      const x = ((((i * 60 - d) % 1800) + 1800) % 1800) - 900;
      _Q.identity(); _M.compose(_P.set(x, -2.1, 3.6), _Q, _S.set(1, 1, 1)); W.masts.setMatrixAt(i, _M);
      _Q.setFromAxisAngle(_Y, Math.PI); _M.compose(_P.set(x + 30, -2.1, -8.4), _Q, _S.set(1, 1, 1)); W.masts.setMatrixAt(30 + i, _M);
    }
    W.masts.instanceMatrix.needsUpdate = true;
    // Sam on the phone (left hand, the aisle side), talking
    pose(sam, "sit");
    // the left hand holds the phone against the left ear (solved so the palm covers the phone's back: the elbow
    // forward at shoulder height, the forearm up beside the jaw, fingers up)
    const A = sam.armL; A.sh.rotation.set(-1.775, -0.466, -0.314); A.el.rotation.x = -2.681; A.wrist.rotation.set(1.57, -0.056, 0.552);
    A.hand.grip(0.3, 0.45);
    sam.armR.sh.rotation.set(-0.3, 0, -0.06); sam.armR.el.rotation.x = -1.3;
    sam.head.rotation.set(0, 0, 0.06);
    ph.position.set(0.112, 0.1, 0.035); ph.rotation.set(deg(-8), deg(90), deg(12));
    ph.visible = true;
    for (const p of others) {
      pose(p, "sit");
      if (p.kind === 0) { p.armR.sh.rotation.x = -0.75; p.armR.el.rotation.x = -1.2; p.armL.sh.rotation.x = -0.75; p.armL.el.rotation.x = -1.2; p.head.rotation.x = 0.35; }
      else if (p.kind === 1) { p.armR.sh.rotation.x = -0.3; p.armL.sh.rotation.x = -0.3; p.head.rotation.set(0, 0.5, 0); }
    }
    W.sun.focus([0, 1, 0], 14);
  };
  return W;
}
