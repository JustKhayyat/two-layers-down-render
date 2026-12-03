// The countryside (S031, S084): rolling farmland with a lattice tower on a low hill, and one huge rural cell.
// The tower stands at (0, 0) on top of the hill, where three cells meet. The cell S084 draws lies to its north-west
// (the tower is that hexagon's corner k = 5, served by the panel facing azimuth 240), 17 km centre-to-corner (29 km
// across): "tens of kilometres". The farm road of S031 runs
// north toward the hill; the walker is 4.5 km from the tower.
// Ground: one displaced plane, denser near the hill, textured from two painted canvases picked in the shader by
// world position: a 3 m/px corridor round the road and the flight path, and a 60 m/px map of everything else.
import { THREE, mulberry32, deg, clamp, ORANGE, TEAL, M, bake, bakeRod, merged, vcMat, makeFields, paintFields, canvasTex, treeGeo, instanced, latticeGeo, hexCorner, bakeHouse, noise2, fbm, skyDome, beam, farPole } from "./common.js";
import { daySky } from "../../kit/sky.js";
import { A, surf } from "../../kit/load.js";
import { shell } from "../../kit/radio.js";
import { person } from "../../kit/people.js";
import { phone } from "../../kit/props.js";

export const CELL = 17000, HILL_H = 92, TOWER_H = 40;
export const WALKER = { x: 640, z: 4500 }; // where S031's walker is at the middle of the shot

/** terrain height (m): a smooth hill under the tower plus gentle rolling land */
export function makeHeight(seed = 9) {
  const n = noise2(seed);
  return (x, z) => {
    const r2 = x * x + z * z;
    const hill = HILL_H * Math.exp(-r2 / (2 * 1150 * 1150));
    const roll = 9 * (fbm(n, x / 2600 + 3.1, z / 2600 + 1.7, 3) - 0.5) + 22 * (fbm(n, x / 11000 + 7, z / 11000 + 2, 2) - 0.5);
    return hill + roll;
  };
}

export function buildCountry(renderer) {
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 55, fogNear: 2500, fogFar: 16000, hemi: 0.45 });
  const W = { scene, sky, sun: sky.sun, near: 0.3, far: 160000 };
  W.dome = skyDome(scene, sky);
  const R = mulberry32(51);
  const height = makeHeight(9);
  W.height = height;
  const world = new THREE.Group(); scene.add(world);

  // ---------- the two painted maps ----------
  const BIG = { x0: -60000, x1: 60000, z0: -60000, z1: 60000 };
  const COR = { x0: -3000, x1: 3000, z0: -1500, z1: 12000 };
  const bigFields = makeFields(BIG.x0, BIG.x1, BIG.z0, BIG.z1, 61, { maxSide: 1500, minArea: 300 * 300 });
  const big = paintFields(bigFields, BIG.x0, BIG.x1, BIG.z0, BIG.z1, 2048, 62);
  const corFields = makeFields(COR.x0, COR.x1, COR.z0, COR.z1, 63, { maxSide: 620 });
  const cor = paintFields(corFields, COR.x0, COR.x1, COR.z0, COR.z1, 2048, 64);
  // the farm road: a gravel lane running north to the hill, a few side lanes
  const road = [];
  for (let z = 11800; z >= 300; z -= 100) road.push([WALKER.x + 220 * Math.sin((z - WALKER.z) / 1700) - 220 * Math.sin(0), z]);
  W.road = road;
  const strokeRoad = (pf, pts, w, col) => {
    const g = pf.ctx; g.strokeStyle = col; g.lineWidth = Math.max(1, w * pf.sx); g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); pts.forEach(([x, z], i) => { const [u, v] = pf.toPx(x, z); i ? g.lineTo(u, v) : g.moveTo(u, v); }); g.stroke();
  };
  strokeRoad(cor, road, 9, "#7d8a5a"); strokeRoad(cor, road, 4.2, "#b1a68e"); strokeRoad(cor, road, 1.2, "#9d927a");
  for (const zz of [2600, 6900, 9800]) { const pts = [[COR.x0, zz + 140], [WALKER.x, zz], [COR.x1, zz - 160]]; strokeRoad(cor, pts, 3.4, "#a99f88"); }
  strokeRoad(big, road, 30, "#a99f88");
  // the hilltop: rough grass, no crops, round the tower
  for (const pf of [cor, big]) {
    const [u, v] = pf.toPx(0, 0); const rr = 700 * pf.sx;
    const gr = pf.ctx.createRadialGradient(u, v, 0, u, v, rr);
    gr.addColorStop(0, "rgba(124,138,84,1)"); gr.addColorStop(0.65, "rgba(124,138,84,0.95)"); gr.addColorStop(1, "rgba(124,138,84,0)");
    pf.ctx.fillStyle = gr; pf.ctx.beginPath(); pf.ctx.arc(u, v, rr, 0, 7); pf.ctx.fill();
  }
  strokeRoad(cor, [[0, 14], [60, 160], [WALKER.x + 220 * Math.sin((300 - WALKER.z) / 1700), 300]], 3.5, "#a99f88"); // the access track up the hill
  const bigTex = canvasTex(big.canvas, { aniso: 8 }), corTex = canvasTex(cor.canvas, { aniso: 8 });

  // ---------- the ground: one plane, finer near the hill and the corridor ----------
  const N = 280;
  const g = new THREE.PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2);
  const warp = (u) => Math.sign(u) * 60000 * (0.06 * Math.abs(u) + 0.94 * Math.pow(Math.abs(u), 3.2));
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = warp(pos.getX(i)), z = warp(pos.getZ(i)) + 4000 * (1 - Math.abs(pos.getZ(i))) * 0; // centred on the hill
    pos.setXYZ(i, x, height(x, z), z);
  }
  g.computeVertexNormals();
  const gm = new THREE.MeshStandardMaterial({ map: bigTex, roughness: 0.95 });
  const det = A.tex.sparse_grass && A.tex.sparse_grass.map ? A.tex.sparse_grass.map.clone() : null;
  if (det) { det.wrapS = det.wrapT = THREE.RepeatWrapping; det.needsUpdate = true; }
  gm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      corMap: { value: corTex }, detMap: { value: det },
      bigBox: { value: new THREE.Vector4(BIG.x0, BIG.z0, BIG.x1 - BIG.x0, BIG.z1 - BIG.z0) },
      corBox: { value: new THREE.Vector4(COR.x0, COR.z0, COR.x1 - COR.x0, COR.z1 - COR.z0) },
    });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vXZ;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D corMap; uniform sampler2D detMap; uniform vec4 bigBox; uniform vec4 corBox; varying vec2 vXZ;")
      .replace("#include <map_fragment>", `
        vec2 bu = (vXZ - bigBox.xy) / bigBox.zw; vec2 cu = (vXZ - corBox.xy) / corBox.zw;
        vec4 tb = texture2D(map, vec2(bu.x, 1.0 - bu.y));
        vec4 tc = texture2D(corMap, vec2(clamp(cu.x, 0.0, 1.0), 1.0 - clamp(cu.y, 0.0, 1.0)));
        vec2 e = min(cu, 1.0 - cu) * corBox.zw; float inC = smoothstep(0.0, 400.0, min(e.x, e.y));
        diffuseColor *= mix(tb, tc, inC);
        float vd = length(vViewPosition);
        vec3 d1 = texture2D(detMap, vXZ / 3.0).rgb, d2 = texture2D(detMap, vXZ / 23.0 + 0.37).rgb;
        float l1 = clamp(dot(d1, vec3(0.333)) / 0.36, 0.35, 1.8), l2 = clamp(dot(d2, vec3(0.333)) / 0.36, 0.6, 1.4);
        diffuseColor.rgb *= mix(1.0, l1, 0.55 * (1.0 - smoothstep(250.0, 700.0, vd))) * mix(1.0, l2, 0.3 * (1.0 - smoothstep(1500.0, 4000.0, vd)));
      `);
  };
  gm.customProgramCacheKey = () => "country-ground";
  const ground = new THREE.Mesh(g, gm); ground.receiveShadow = true; ground.frustumCulled = false; world.add(ground);
  // the height of the ground mesh itself (its grid is ~200 m apart out at the walker, so it can sit up to ~0.5 m off the
  // exact terrain): everything standing on the land uses this, so feet, posts and the road touch the drawn ground
  const gx = []; for (let i = 0; i <= N; i++) gx.push(warp(-1 + (2 * i) / N));
  const cellOf = (v) => { let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (gx[m] <= v) lo = m; else hi = m; } return lo; };
  const groundY = (x, z) => {
    const ix = cellOf(x), iz = cellOf(z), fx = clamp((x - gx[ix]) / (gx[ix + 1] - gx[ix])), fz = clamp((z - gx[iz]) / (gx[iz + 1] - gx[iz]));
    const Y = (i, j) => pos.getY(j * (N + 1) + i);
    const ha = Y(ix, iz), hb = Y(ix, iz + 1), hc = Y(ix + 1, iz + 1), hd = Y(ix + 1, iz);
    return fx + fz <= 1 ? ha + (hd - ha) * fx + (hb - ha) * fz : hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz);
  };
  W.height = groundY;

  // ---------- trees: hedgerows and woods in the corridor, sparse woods further out ----------
  const spots = [];
  for (const f of corFields) {
    if (!f.hedge) continue;
    for (let i = 0; i < f.poly.length; i++) {
      const a = f.poly[i], b = f.poly[(i + 1) % f.poly.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L; s += 18 + R() * 30) {
        if (R() < 0.5) continue;
        const x = a[0] + (b[0] - a[0]) * (s / L), z = a[1] + (b[1] - a[1]) * (s / L);
        if (Math.hypot(x, z) < 500) continue;
        if (Math.abs(x - roadX(z)) < 7) continue;
        spots.push({ x, y: groundY(x, z) - 0.3, z, s: 9 + R() * 8, sx: 8 + R() * 7 });
      }
    }
  }
  for (let i = 0; i < 70; i++) { // woods
    const cx = (R() - 0.5) * 16000, cz = -4000 + R() * 20000;
    if (Math.hypot(cx, cz) < 1200 || Math.abs(cx - roadX(cz)) < 160) continue;
    const far = Math.abs(cx) > 3000 || cz > 12000;
    for (let k = 0; k < (far ? 22 : 14); k++) { const x = cx + (R() - 0.5) * 260, z = cz + (R() - 0.5) * 200; spots.push({ x, y: groundY(x, z) - 0.3, z, s: 12 + R() * 7, sx: 11 + R() * 6 }); }
  }
  function roadX(z) { return WALKER.x + 220 * Math.sin((z - WALKER.z) / 1700); }
  W.roadX = roadX;
  W.trees = instanced(treeGeo(7, 0x557236, 2), vcMat(0.9, 0, { flatShading: true }), spots, 8);
  world.add(W.trees);
  // farmsteads
  const farm = [];
  for (let i = 0; i < 40; i++) {
    const x = (R() - 0.5) * 12000, z = -3000 + R() * 17000;
    if (Math.hypot(x, z) < 1500 || Math.abs(x - roadX(z)) < 60) continue;
    const rot = R() * 3, y = groundY(x, z) - 0.2;
    farm.push(bakeHouse(x, z, 10 + R() * 6, 8 + R() * 3, 5 + R() * 2, 0xe2dccd, [0x7a3b2e, 0x5b5f63, 0x8a4a33][i % 3], rot, y));
    farm.push(bakeHouse(x + 18 * Math.cos(rot), z - 18 * Math.sin(rot), 26 + R() * 8, 13, 6.5, [0x8b3a2b, 0x6a6e70, 0x9a8a6a][i % 3], 0x4f5356, rot, y));
  }
  // a farmhouse by the road near the walker
  farm.push(bakeHouse(roadX(3950) - 40, 3950, 12, 9, 5.5, 0xe6dfcf, 0x7a3b2e, 0.1, groundY(roadX(3950) - 40, 3950) - 0.2));
  farm.push(bakeHouse(roadX(3950) - 70, 3925, 28, 13, 6.5, 0x8b3a2b, 0x4f5356, 0.1, groundY(roadX(3950) - 70, 3925) - 0.2));
  const farmMesh = new THREE.Mesh(merged(farm), vcMat(0.85)); farmMesh.castShadow = farmMesh.receiveShadow = true; world.add(farmMesh);
  // fence posts along the road near the walker
  const posts = [];
  for (let z = 3600; z < 5600; z += 3.2) for (const s of [-1, 1]) { const x = roadX(z) + s * 3.4; posts.push(bake(new THREE.BoxGeometry(0.1, 1.1, 0.1), 0x6b5a45, [x, groundY(x, z) + 0.45, z])); }
  for (const s of [-1, 1]) { const pts = []; for (let z = 3600; z < 5600; z += 25) { const x = roadX(z) + s * 3.4; pts.push(new THREE.Vector3(x, groundY(x, z) + 0.85, z)); } for (let i = 0; i < pts.length - 1; i++) posts.push(bakeRod(pts[i].toArray(), pts[i + 1].toArray(), 0.012, 0x7d7a74, 3)); }
  const postMesh = new THREE.Mesh(merged(posts), vcMat(0.9)); postMesh.castShadow = true; world.add(postMesh);
  // the road surface as geometry near the walker (so it has real texture up close)
  {
    const gravel = surf("gravel_concrete", 2.5, { color: 0xc9bfa8 });
    const pts = [], uvs = [];
    let along = 0;
    for (let z = 3300; z <= 5800; z += 5) {
      const x = roadX(z), dx = roadX(z + 1) - x, L = Math.hypot(dx, 1), nx = 1 / L, nz = -dx / L;
      for (const s of [-1, 1]) { const px = x + s * 2.1 * nx, pz = z + s * 2.1 * nz; pts.push(px, groundY(px, pz) + 0.06, pz); uvs.push(s * 2.1 / 2.5, along / 2.5); }
      along += 5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    const idx = []; for (let i = 0; i < pts.length / 6 - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, gravel); m.receiveShadow = true; world.add(m);
  }

  // ---------- the tower on the hill, with its compound ----------
  const ty = groundY(0, 0);
  W.towerY = ty;
  const tower = new THREE.Mesh(latticeGeo(TOWER_H), vcMat(0.55, 0.45)); tower.position.set(0, ty - 0.2, 0); tower.castShadow = tower.receiveShadow = true; world.add(tower);
  const pole = farPole(TOWER_H, null, { k: 0.0012 }); pole.position.set(0, ty - 0.2, 0); world.add(pole);
  W.tower = tower;
  W.panelTop = [0, ty + TOWER_H - 2, 1.5];
  const comp = [bake(new THREE.BoxGeometry(18, 0.15, 18), 0x9c968a, [0, 0, 0]), bake(new THREE.BoxGeometry(2.4, 2.1, 1.2), 0xd6d8d2, [5.5, 1.05, 5]), bake(new THREE.BoxGeometry(1.6, 1.8, 1.0), 0xcfd1cc, [5.5, 0.9, 2.6])];
  for (let i = 0; i < 4; i++) for (let k = 0; k <= 9; k++) {
    const a = [[-9, -9], [9, -9], [9, 9], [-9, 9]][i], b = [[9, -9], [9, 9], [-9, 9], [-9, -9]][i];
    const x = a[0] + (b[0] - a[0]) * k / 9, z = a[1] + (b[1] - a[1]) * k / 9; comp.push(bake(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 4), 0x8c9094, [x, 1.1, z]));
  }
  const cm = new THREE.Mesh(merged(comp), vcMat(0.6, 0.3)); cm.position.set(0, ty - 0.1, 0); cm.castShadow = cm.receiveShadow = true; world.add(cm);
  const fence = new THREE.Mesh(new THREE.BoxGeometry(18, 2.1, 18), new THREE.MeshStandardMaterial({ color: 0x9aa0a4, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4 }));
  fence.position.set(0, ty + 1.0, 0); world.add(fence);

  // ---------- the huge cell: an outline draped on the land, drawn from the tower's corner ----------
  // The cell lies north-west of the tower (the tower is its lower-right corner, k = 5), served by the panel facing
  // azimuth 240. S084 flies in from the south-east, over the tower, and rises over the cell.
  const cell = { x: -Math.sqrt(3) / 2 * CELL, z: -CELL / 2 };
  W.cell = cell;
  const corners = []; for (let k = 0; k < 6; k++) corners.push(hexCorner(cell, CELL, k));
  W.corners = corners;
  const sideA = [5, 0, 1, 2], sideB = [5, 4, 3, 2];
  const drape = (ks) => { const pts = []; for (let i = 0; i < ks.length - 1; i++) { const a = corners[ks[i]], b = corners[ks[i + 1]]; const n = 120; for (let s = 0; s < n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, z = a[1] + (b[1] - a[1]) * s / n; pts.push([x, groundY(x, z), z]); } } const e = corners[ks[ks.length - 1]]; pts.push([e[0], groundY(e[0], e[1]), e[1]]); return pts; };
  // an outline ribbon drawn to a length (cut 0..1 from the tower) whose width grows with distance from the camera, so it
  // keeps about the same width on screen from 200 m up to 40 km: half-width = max(min, distance * k)
  const mkOutline = (pts) => {
    const pos = [], off = [], al = [];
    let acc = 0; const L = [0];
    for (let i = 0; i < pts.length - 1; i++) { acc += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]); L.push(acc); }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      const va = [a, -1, L[i]], vb = [b, -1, L[i + 1]], vc = [b, 1, L[i + 1]], vd = [a, 1, L[i]];
      for (const [p, sd, d] of [va, vb, vc, va, vc, vd]) { pos.push(p[0], p[1], p[2]); off.push(nx * sd, nz * sd); al.push(d / acc); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("off", new THREE.Float32BufferAttribute(off, 2)); g.setAttribute("along", new THREE.Float32BufferAttribute(al, 1));
    const u = { cut: { value: 1 }, hwk: { value: 0.003 }, hwMin: { value: 2 } };
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 off; attribute float along; uniform float hwk; uniform float hwMin; varying float vAl;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat hwv = max(hwMin, distance(cameraPosition, (modelMatrix * vec4(transformed, 1.0)).xyz) * hwk);\ntransformed.xz += off * hwv; transformed.y += 3.0 + 0.4 * hwv; vAl = along;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float cut; varying float vAl;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vAl > cut) discard;");
    };
    mat.customProgramCacheKey = () => "cell-outline";
    const r = new THREE.Mesh(g, mat); r.renderOrder = 9; r.frustumCulled = false;
    r.set = (k, a, wk = 0.003, wmin = 2) => { u.cut.value = k; u.hwk.value = wk; u.hwMin.value = wmin; mat.opacity = a; r.visible = a > 0.002 && k > 0.0005; };
    return r;
  };
  W.lineA = mkOutline(drape(sideA)); W.lineB = mkOutline(drape(sideB));
  world.add(W.lineA, W.lineB);
  // a faint fill for the cell (flat, just above the land; hidden under the hill near the tower)
  {
    const sh = new THREE.Shape(); corners.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)));
    const fg = new THREE.ShapeGeometry(sh); fg.rotateX(-Math.PI / 2);
    W.fill = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    W.fill.position.y = 30; W.fill.renderOrder = 8; world.add(W.fill);
  }

  // ---------- S031's walker with the phone at the ear, and the radio shell ----------
  W.walker = person({ seed: 77, top: 0x9b6a2f, legs: 0x3b2f2a, jacket: 0x4a5a6a });
  world.add(W.walker);
  W.phone = phone({ back: 0x2e3338 }); W.phone.group.scale.setScalar(1); scene.add(W.phone.group);
  W.shells = [shell(ORANGE), shell(ORANGE)]; scene.add(...W.shells);
  W.beam = beam(ORANGE); scene.add(W.beam);

  W.reset = (t, S) => {
    for (const s of W.shells) s.set(1, 0);
    W.beam.visible = false;
    W.lineA.set(0, 0); W.lineB.set(0, 0);
    W.fill.material.opacity = 0; W.fill.visible = false;
    W.walker.visible = true; W.phone.group.visible = true;
    W.sun.focus([WALKER.x, groundY(WALKER.x, WALKER.z), WALKER.z], 60);
  };
  W.beforeRender = (S) => {
    W.dome.follow(S.camera);
    const h = Math.max(0, S.camera.position.y - 60);
    scene.fog.near = 2500 + h * 2.2; scene.fog.far = 16000 + h * 4.5;
  };
  return W;
}
