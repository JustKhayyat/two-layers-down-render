// A stadium concert at night (S089-S091): 70,000 people (one InstancedMesh, jumping to the beat in the vertex shader,
// plus a finer one near the camera), phones held up, the stage at the +x end, a macro tower just outside, the few
// cells that cover the bowl, the tile grid above it, and a hero row whose seats turn see-through to show the
// under-seat antennas, each with its own tiny cell.
//   Bowl: a squircle, field 110 x 72 m at y = 0, lower tier rows 0-24, upper tier rows 0-29, roof ring at y 40.
//   Stage: x 46..62. Tower: (TOWER.x, 0, TOWER.z), 58 m. Hero phone: held up on the floor at HERO.
import { THREE, mulberry32, deg, clamp, ORANGE, TEAL, REUSE7, M, bake, bakeRod, merged, vcMat, latticeGeo, hexLayout, hexOverlay, skyDome } from "./common.js";
import { nightSky } from "../../kit/sky.js";
import { surf, flat } from "../../kit/load.js";
import { person, pose } from "../../kit/people.js";
import { phone } from "../../kit/props.js";
import { ring, tiles } from "../../kit/radio.js";

export const TOWER = { x: 205, z: 62, h: 58 };
export const HERO = { x: 30, z: 7.5 };
export const ROW = { tier: 0, r: 6 }; // the hero row for S091 (lower tier, row 6), on the -z side
const N4 = 4; // squircle exponent
const sq = (a, b, th) => { const c = Math.cos(th), s = Math.sin(th); return [a * Math.sign(c) * Math.pow(Math.abs(c), 2 / N4), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / N4)]; };
const LOWER = (r) => ({ a: 66 + r * 0.85, b: 46 + r * 0.85, y: 1.2 + r * 0.45 });
const UPPER = (r) => ({ a: 91 + r * 0.8, b: 71 + r * 0.8, y: 15.5 + r * 0.6 });
export const rowAt = (tier, r) => (tier ? UPPER(r) : LOWER(r));

export function buildStadium(renderer) {
  const scene = new THREE.Scene();
  const sky = nightSky(scene, renderer, { moonDir: [-0.5, 0.75, 0.45], moon: 0.55, env: 0.3, fogNear: 600, fogFar: 3500 });
  const W = { scene, sky, sun: sky.sun, near: 0.05, far: 8000 };
  W.dome = skyDome(scene, sky, { bright: 1 });
  const R = mulberry32(81);
  const world = new THREE.Group(); scene.add(world);
  const wash = new THREE.DirectionalLight(0xffc7a8, 0.75); wash.position.set(80, 25, 0); wash.target.position.set(0, 0, 0); scene.add(wash, wash.target);
  const wash2 = new THREE.DirectionalLight(0x9fb8ff, 0.35); wash2.position.set(-40, 60, -30); scene.add(wash2);

  // ---------- outside: car park, distant city at night ----------
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), surf("asphalt_02", 6, { color: 0x6c6c6c }));
  lot.rotation.x = -Math.PI / 2; lot.position.y = -0.02; lot.receiveShadow = true; world.add(lot);
  {
    const parts = [];
    for (let i = 0; i < 140; i++) {
      const a = R() * Math.PI * 2, d = 420 + R() * 900, w = 25 + R() * 40, h = 15 + R() * (d < 700 ? 70 : 40);
      parts.push(bake(new THREE.BoxGeometry(w, h, 20 + R() * 30), 0x4a4e55, [Math.cos(a) * d, h / 2, Math.sin(a) * d], [0, R() * 3, 0]));
    }
    const city = new THREE.Mesh(merged(parts), vcMat(0.9));
    city.material.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        if (abs(vWN.y) < 0.5) { float u = vWP.x + vWP.z; vec2 cell = floor(vec2(u / 3.2, vWP.y / 3.4));
          float lit = step(0.62, fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453));
          float win = step(0.25, fract(u / 3.2)) * step(fract(u / 3.2), 0.8) * step(0.3, fract(vWP.y / 3.4)) * step(fract(vWP.y / 3.4), 0.8);
          totalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * 0.9 * lit * win; }`);
    };
    city.material.customProgramCacheKey = () => "night-windows";
    world.add(city);
  }

  // ---------- the bowl: field, tiers, outer wall, roof ring ----------
  const field = new THREE.Mesh(new THREE.PlaneGeometry(132, 94), M(0x3b3d3a, 0.95)); // the floor is covered for the concert
  field.rotation.x = -Math.PI / 2; field.position.y = 0.01; field.receiveShadow = true; world.add(field);
  const SEG = 200;
  const tierGeo = (rows, at, col, rise) => {
    const pos = [], cols = [];
    const cTread = new THREE.Color(col), cRiser = new THREE.Color(rise);
    const push = (p, c) => { pos.push(...p); cols.push(c.r, c.g, c.b); };
    for (let r = 0; r < rows; r++) {
      const A0 = at(r), A1 = at(r + 1);
      for (let i = 0; i < SEG; i++) {
        const t0 = (i / SEG) * Math.PI * 2, t1 = ((i + 1) / SEG) * Math.PI * 2;
        const [x00, z00] = sq(A0.a, A0.b, t0), [x01, z01] = sq(A0.a, A0.b, t1), [x10, z10] = sq(A1.a, A1.b, t0), [x11, z11] = sq(A1.a, A1.b, t1);
        // tread at height A0.y from row r's front to row r+1's front
        push([x00, A0.y, z00], cTread); push([x10, A0.y, z10], cTread); push([x11, A0.y, z11], cTread);
        push([x00, A0.y, z00], cTread); push([x11, A0.y, z11], cTread); push([x01, A0.y, z01], cTread);
        // riser at row r+1's front from A0.y up to A1.y
        push([x10, A0.y, z10], cRiser); push([x10, A1.y, z10], cRiser); push([x11, A1.y, z11], cRiser);
        push([x10, A0.y, z10], cRiser); push([x11, A1.y, z11], cRiser); push([x11, A0.y, z11], cRiser);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals(); return g;
  };
  const bowl = [tierGeo(25, LOWER, 0x24508a, 0x5d6168), tierGeo(30, UPPER, 0x2a5a96, 0x5d6168)];
  // the front walls of each tier, the concourse slab between the tiers, the outer wall
  const wallRing = (a, b, y0, y1, color) => {
    const pos = []; for (let i = 0; i < SEG; i++) { const t0 = (i / SEG) * Math.PI * 2, t1 = ((i + 1) / SEG) * Math.PI * 2; const [x0, z0] = sq(a, b, t0), [x1, z1] = sq(a, b, t1); pos.push(x0, y0, z0, x0, y1, z0, x1, y1, z1, x0, y0, z0, x1, y1, z1, x1, y0, z1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const c = new THREE.Color(color), n = pos.length / 3, cc = new Float32Array(n * 3); for (let i = 0; i < n; i++) { cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(cc, 3)); return g;
  };
  bowl.push(wallRing(66, 46, 0, 1.2, 0x30343a), wallRing(LOWER(25).a, LOWER(25).b, LOWER(25).y, 15.5, 0x3a3e44), wallRing(91, 71, 13.2, 15.5, 0x2d3136));
  const flat2 = (a0, b0, a1, b1, y, color) => { const pos = []; for (let i = 0; i < SEG; i++) { const t0 = (i / SEG) * Math.PI * 2, t1 = ((i + 1) / SEG) * Math.PI * 2; const [x0, z0] = sq(a0, b0, t0), [x1, z1] = sq(a0, b0, t1), [X0, Z0] = sq(a1, b1, t0), [X1, Z1] = sq(a1, b1, t1); pos.push(x0, y, z0, X0, y, Z0, X1, y, Z1, x0, y, z0, X1, y, Z1, x1, y, z1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const c = new THREE.Color(color), n = pos.length / 3, cc = new Float32Array(n * 3); for (let i = 0; i < n; i++) { cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b; } g.setAttribute("color", new THREE.BufferAttribute(cc, 3)); return g; };
  bowl.push(flat2(LOWER(25).a, LOWER(25).b, 91, 71, 13.2, 0x55595f));
  const UT = UPPER(30);
  bowl.push(wallRing(UT.a, UT.b, 0, UT.y + 3, 0x2c3036), wallRing(UT.a + 0.6, UT.b + 0.6, 0, UT.y + 3, 0x3b3f46));
  bowl.push(flat2(UT.a, UT.b, UT.a + 0.6, UT.b + 0.6, UT.y + 3, 0x4a4e55));
  const bowlMesh = new THREE.Mesh(merged(bowl), vcMat(0.85, 0, { side: THREE.DoubleSide })); bowlMesh.receiveShadow = true; bowlMesh.castShadow = true; world.add(bowlMesh);
  // the roof: a ring of white membrane leaning inward, floodlight strips on its inner edge
  {
    const pos = [], y0 = UT.y + 3, y1 = UT.y + 7;
    for (let i = 0; i < SEG; i++) { const t0 = (i / SEG) * Math.PI * 2, t1 = ((i + 1) / SEG) * Math.PI * 2; const [x0, z0] = sq(UT.a + 0.6, UT.b + 0.6, t0), [x1, z1] = sq(UT.a + 0.6, UT.b + 0.6, t1), [X0, Z0] = sq(UT.a - 24, UT.b - 24, t0), [X1, Z1] = sq(UT.a - 24, UT.b - 24, t1); pos.push(x0, y0, z0, X0, y1, Z0, X1, y1, Z1, x0, y0, z0, X1, y1, Z1, x1, y0, z1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const roof = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd8dcdf, roughness: 0.7, side: THREE.DoubleSide })); roof.receiveShadow = true; world.add(roof);
    const lights = [];
    for (let i = 0; i < 64; i++) { const t = (i / 64) * Math.PI * 2; const [x, z] = sq(UT.a - 23, UT.b - 23, t); lights.push(bake(new THREE.BoxGeometry(2.2, 0.5, 0.6), 0xffffff, [x, y1 - 0.4, z], [0, -t, 0])); }
    const fl = new THREE.Mesh(merged(lights), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xfff4e0, emissiveIntensity: 0.9 })); world.add(fl);
    // columns under the roof's outer edge
    const cols = []; for (let i = 0; i < 40; i++) { const t = (i / 40) * Math.PI * 2; const [x, z] = sq(UT.a + 0.3, UT.b + 0.3, t); cols.push(bake(new THREE.BoxGeometry(0.8, 3.2, 0.8), 0x6a6e74, [x, y0 + 1.6 - 0.2, z])); }
    world.add(new THREE.Mesh(merged(cols), vcMat(0.7, 0.3)));
  }

  // ---------- the stage ----------
  const stage = [];
  stage.push(bake(new THREE.BoxGeometry(18, 2.4, 52), 0x1a1b1e, [55, 1.2, 0]));
  stage.push(bake(new THREE.BoxGeometry(1.2, 22, 56), 0x111214, [64, 11, 0]));
  for (const z of [-27, 27]) stage.push(bake(new THREE.BoxGeometry(14, 22, 1.2), 0x15161a, [57, 11, z]));
  for (const z of [-24, -16, 16, 24]) stage.push(bake(new THREE.BoxGeometry(2.2, 9, 2.2), 0x202226, [47.5, 4.5 + 2.4, z]));
  stage.push(bake(new THREE.BoxGeometry(16, 1.2, 1.2), 0x3a3d42, [55, 20, -26]), bake(new THREE.BoxGeometry(16, 1.2, 1.2), 0x3a3d42, [55, 20, 26]), bake(new THREE.BoxGeometry(1.2, 1.2, 54), 0x3a3d42, [48, 20, 0]), bake(new THREE.BoxGeometry(1.2, 1.2, 54), 0x3a3d42, [62, 20, 0]));
  stage.push(bake(new THREE.BoxGeometry(2, 1.2, 40), 0x2a2c30, [-20, 0.6, 0])); // the sound desk riser
  stage.push(bake(new THREE.BoxGeometry(1.2, 1.1, 74), 0x2a2c30, [42, 0.55, 0])); // the barrier in front of the stage
  const stageMesh = new THREE.Mesh(merged(stage), vcMat(0.6, 0.3)); stageMesh.castShadow = stageMesh.receiveShadow = true; world.add(stageMesh);
  // the big screen and the stage glow (emissive; it is light)
  const scv = document.createElement("canvas"); scv.width = 512; scv.height = 256; const sx = scv.getContext("2d");
  const gr = sx.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, "#3b1460"); gr.addColorStop(0.5, "#b0306a"); gr.addColorStop(1, "#f08a3c"); sx.fillStyle = gr; sx.fillRect(0, 0, 512, 256);
  sx.fillStyle = "rgba(255,255,255,0.12)"; for (let i = 0; i < 512; i += 6) sx.fillRect(i, 0, 2, 256);
  const stex = new THREE.CanvasTexture(scv); stex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false })); screen.position.set(63.3, 12.5, 0); screen.rotation.y = -Math.PI / 2; world.add(screen);
  W.screen = screen;
  // light beams from the truss (soft additive cones: stage light in the haze)
  W.beams = [];
  const beamMat = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, a: { value: 0.35 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 c; uniform float a; varying vec2 vUv; void main(){ float e = (1.0 - vUv.y); float s = 1.0 - abs(vUv.x - 0.5) * 2.0; gl_FragColor = vec4(c * a * e * e * s, 1.0); }" });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.CylinderGeometry(0.3, 7, 60, 16, 1, true); g.translate(0, -30, 0);
    const b = new THREE.Mesh(g, beamMat([0xffb070, 0xff5fa0, 0x8fb0ff, 0xffe0a0][i % 4]));
    b.position.set(48 + (i % 2) * 6, 20, -21 + i * 6); b.renderOrder = 20; world.add(b); W.beams.push(b);
  }

  // ---------- the crowd: one InstancedMesh for 70,000 people ----------
  const spots = [];
  // the floor: from the sound desk to the barrier, denser near the stage
  for (let x = -54; x < 40.5; x += 0.54) for (let z = -35; z < 35; z += 0.54) {
    const dens = x > 0 ? 1 : 0.7 + 0.3 * (x + 54) / 54;
    if (R() > dens) continue;
    if (Math.abs(x + 20) < 2.5 && Math.abs(z) < 21) continue; // the sound desk
    spots.push([x + (R() - 0.5) * 0.4, 0.02, z + (R() - 0.5) * 0.4, 0]);
  }
  const nFloor = spots.length;
  const standRows = (tier, rows) => {
    for (let r = 0; r < rows; r++) {
      const A0 = rowAt(tier, r), A1 = rowAt(tier, r + 1);
      const a = (A0.a + A1.a) / 2 + 0.05, b = (A0.b + A1.b) / 2 + 0.05;
      // walk round the squircle in steps of about 0.52 m
      let th = 0;
      while (th < Math.PI * 2) {
        const [x, z] = sq(a, b, th), [x2, z2] = sq(a, b, th + 0.001);
        const ds = Math.hypot(x2 - x, z2 - z) / 0.001;
        th += 0.48 / ds;
        if (x > 0 && Math.abs(Math.atan2(z / b, x / a)) < deg(42)) continue; // behind the stage: closed
        if (R() < 0.035) continue;
        spots.push([x, A0.y + 0.02, z, 1]);
      }
    }
  };
  standRows(0, 25); standRows(1, 30);
  W.crowdCount = spots.length;
  W.floorCount = nFloor;
  // a 16-triangle figure: a four-sided tapered body and an octahedron head; "part" 1 = clothes, 0 = skin
  const body = new THREE.CylinderGeometry(0.17, 0.13, 1.42, 4, 1, true); body.rotateY(Math.PI / 4); body.translate(0, 0.71, 0);
  // an indexed octahedron (6 vertices; the renderer is software, so shared vertices matter: 14 a figure, flat-shaded)
  const head = new THREE.BufferGeometry();
  head.setAttribute("position", new THREE.Float32BufferAttribute([0.108, 0, 0, -0.108, 0, 0, 0, 0.138, 0, 0, -0.138, 0, 0, 0, 0.114, 0, 0, -0.114], 3));
  head.setIndex([0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5]); head.computeVertexNormals(); head.translate(0, 1.56, 0);
  body.deleteAttribute("uv");
  const crowdGeo = (bg, hg) => {
    const g = merged([bg, hg].map((p, i) => { const n = p.attributes.position.count; p.setAttribute("part", new THREE.Float32BufferAttribute(new Float32Array(n).fill(i === 0 ? 1 : 0), 1)); return p; }));
    return g;
  };
  const beat = { value: 0 };
  const crowdMat = (jump = 1, flat = true) => {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: flat });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.beat = beat; sh.uniforms.jumpOn = { value: jump };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
        attribute float part; uniform float beat; uniform float jumpOn; varying vec3 vCrowd;
        float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
        float id = float(gl_InstanceID);
        float ph = h1(id * 1.7 + 0.3);
        float jumper = step(0.45, h1(id * 3.1 + 1.0));
        transformed.y += jumpOn * jumper * 0.16 * max(0.0, sin(6.2831853 * (beat + ph * 0.35)));
        transformed.x *= 0.9 + 0.25 * h1(id + 9.0); transformed.z *= 0.9 + 0.25 * h1(id + 9.0);
        vec3 skins[4]; skins[0] = vec3(0.75, 0.55, 0.42); skins[1] = vec3(0.5, 0.33, 0.24); skins[2] = vec3(0.86, 0.68, 0.55); skins[3] = vec3(0.33, 0.22, 0.16);
        vec3 tops[6]; tops[0] = vec3(0.08, 0.08, 0.09); tops[1] = vec3(0.6, 0.6, 0.62); tops[2] = vec3(0.12, 0.2, 0.35); tops[3] = vec3(0.45, 0.1, 0.12); tops[4] = vec3(0.85, 0.85, 0.82); tops[5] = vec3(0.2, 0.3, 0.2);
        vec3 legs[3]; legs[0] = vec3(0.09, 0.1, 0.13); legs[1] = vec3(0.15, 0.19, 0.3); legs[2] = vec3(0.32, 0.29, 0.23);
        vec3 hair[4]; hair[0] = vec3(0.04, 0.035, 0.03); hair[1] = vec3(0.16, 0.1, 0.06); hair[2] = vec3(0.3, 0.19, 0.1); hair[3] = vec3(0.55, 0.45, 0.3);
        vCrowd = part > 2.5 ? hair[int(h1(id * 2.3) * 3.99)] : part > 1.5 ? legs[int(h1(id * 4.1) * 2.99)] : part > 0.5 ? tops[int(h1(id * 7.0) * 5.99)] : skins[int(h1(id * 5.0) * 3.99)];`)
        .replace("#include <color_vertex>", "#include <color_vertex>");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vCrowd;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vCrowd;");
    };
    m.customProgramCacheKey = () => "crowd";
    return m;
  };
  const cg = crowdGeo(body, head);
  W.crowd = new THREE.InstancedMesh(cg, crowdMat(), spots.length);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(1, 1, 1);
  W.spots = spots;
  spots.forEach(([x, y, z], i) => {
    const yaw = Math.atan2(55 - x, 0 - z) + (R() - 0.5) * 0.5; // face the stage (+z of the figure toward it)
    Q.setFromAxisAngle(Y, yaw); S3.setScalar(0.92 + R() * 0.16); M4.compose(P3.set(x, y, z), Q, S3); W.crowd.setMatrixAt(i, M4);
  });
  W.crowd.instanceMatrix.needsUpdate = true; W.crowd.frustumCulled = false; W.crowd.castShadow = false; W.crowd.receiveShadow = false;
  world.add(W.crowd);

  // ---------- the hero: a fan on the floor holding a phone up ----------
  W.hero = person({ seed: 214, top: 0x2b2f3a, legs: 0x2a3442, skin: 0xc68c65, hair: 0x3a2615 });
  W.hero.position.set(HERO.x, 0.02, HERO.z); W.hero.rotation.y = Math.PI / 2; world.add(W.hero);
  W.heroPhone = phone({ back: 0x30353b }); scene.add(W.heroPhone.group);
  // hide the instanced people standing where the hero stands
  W.heroHide = spots.map((s, i) => (Math.hypot(s[0] - HERO.x, s[2] - HERO.z) < 0.5 ? i : -1)).filter((i) => i >= 0);
  for (const i of W.heroHide) { W.crowd.getMatrixAt(i, M4); M4.scale(new THREE.Vector3(0, 0, 0)); W.crowd.setMatrixAt(i, M4); }

  // ---------- the hero row (S091): real seats, people, and an antenna under every fourth seat ----------
  {
    const A0 = rowAt(ROW.tier, ROW.r), A1 = rowAt(ROW.tier, ROW.r + 1);
    const a = (A0.a + A1.a) / 2, b = (A0.b + A1.b) / 2;
    // a stretch of the row on the -z side, centred on x = 0: angles from -100 to -80 degrees
    const seats = [], ants = [];
    let th = deg(-112);
    while (th < deg(-68)) {
      const [x, z] = sq(a, b, th), [x2, z2] = sq(a, b, th + 0.001);
      const ds = Math.hypot(x2 - x, z2 - z) / 0.001;
      const tx = (x2 - x) / (ds * 0.001), tz = (z2 - z) / (ds * 0.001);
      seats.push({ x, y: A0.y, z, yaw: Math.atan2(-tz, tx) + Math.PI / 2 * 0 });
      th += 0.52 / ds;
    }
    W.rowSeats = seats;
    // seat: a pan and a back (the back toward the outside of the bowl), seat pan 0.45 m above the tread
    const sp = merged([
      bake(new THREE.BoxGeometry(0.46, 0.06, 0.42), 0x2e6bb0, [0, 0.45, 0.02]),
      bake(new THREE.BoxGeometry(0.46, 0.5, 0.06), 0x2e6bb0, [0, 0.72, -0.2], [deg(-8), 0, 0]),
      bake(new THREE.BoxGeometry(0.05, 0.42, 0.3), 0x55595e, [0, 0.21, -0.05]),
    ]);
    const seatMat = vcMat(0.5, 0, { transparent: true, opacity: 1 });
    W.seatMat = seatMat;
    const inst = new THREE.InstancedMesh(sp, seatMat, seats.length);
    // antennas: a white puck (about 25 x 18 x 7 cm) on the tread under every fourth seat, with its cable
    const ap = merged([bake(new THREE.BoxGeometry(0.26, 0.07, 0.19), 0xe8e9e6, [0, 0.04, -0.02]), bake(new THREE.BoxGeometry(0.03, 0.03, 0.4), 0x1d1f22, [0.08, 0.015, -0.28])]);
    W.ants = [];
    seats.forEach((s, i) => {
      // face the field: the seat's +z points inward (toward the centre of the bowl)
      const yaw = Math.atan2(-s.x, -s.z);
      Q.setFromAxisAngle(Y, yaw); M4.compose(P3.set(s.x, s.y, s.z), Q, S3.setScalar(1)); inst.setMatrixAt(i, M4);
      s.yaw = yaw;
      if (i % 4 === 1) W.ants.push(s);
    });
    inst.instanceMatrix.needsUpdate = true; inst.castShadow = true; inst.receiveShadow = true; inst.renderOrder = 5;
    world.add(inst); W.seats = inst;
    const ai = new THREE.InstancedMesh(ap, vcMat(0.5, 0.1), W.ants.length);
    W.ants.forEach((s, i) => { Q.setFromAxisAngle(Y, s.yaw); M4.compose(P3.set(s.x, s.y, s.z), Q, S3.setScalar(1)); ai.setMatrixAt(i, M4); });
    ai.instanceMatrix.needsUpdate = true; world.add(ai); W.antMesh = ai;
    W.antRings = W.ants.map(() => { const r = ring(TEAL, { width: 0.12 }); r.material.depthTest = true; world.add(r); return r; });
    // the people in this row and the rows either side are real figures, standing in front of their seats
    W.rowPeople = [];
    seats.forEach((s, i) => {
      if (i % 3 === 2) return;
      const p = person({ seed: 900 + i * 7 }); p.visible = false; world.add(p);
      p.seat = s; W.rowPeople.push(p);
    });
    // hide the instanced crowd in this stretch of rows (r-1..r+1): the real figures replace them
    W.rowHide = [];
    spots.forEach((s, i) => {
      if (!s[3]) return;
      const near = seats.some((q) => Math.hypot(q.x - s[0], q.z - s[2]) < 0.6) && Math.abs(s[1] - A0.y) < 0.3;
      if (near) { W.rowHide.push(i); W.crowd.getMatrixAt(i, M4); M4.scale(new THREE.Vector3(0, 0, 0)); W.crowd.setMatrixAt(i, M4); }
    });
    W.crowd.instanceMatrix.needsUpdate = true;
  }

  // ---------- the people near the camera: finer figures, phones in their hands ----------
  // S089 ends over the hero's shoulder in the floor crowd and S091 looks along the hero row, so the spots near those
  // two get a figure of about 370 triangles (legs, arms, a round head with hair) instead of the 16-triangle one.
  // About one floor person in six (one in fourteen in the stands) holds a phone up: in the hand for the finer figures,
  // over the head for the far ones. The three rows in front of the hero stretch are their own group, so S091 can
  // leave them empty for the camera.
  const hidden = new Set([...W.heroHide, ...W.rowHide]);
  const yR = (r) => rowAt(0, r).y + 0.02;
  const nearSet = [], pathSet = [], coarsePhones = [];
  const phoneUp = spots.map((s) => R() < (s[3] ? 0.07 : 0.16));
  spots.forEach((s, i) => {
    if (hidden.has(i)) return;
    const [x, y, z, st] = s;
    const path = st && z < 0 && Math.abs(x) < 14 && y > yR(ROW.r - 3) - 0.1 && y < yR(ROW.r - 1) + 0.1;
    const near = (!st && (Math.hypot(x - HERO.x, z - HERO.z) < 11 || (x > 17 && Math.abs(z - HERO.z) < 15))) || (st && z < 0 && Math.abs(x) < 22 && y > yR(ROW.r) - 0.1 && y < yR(ROW.r + 6) + 0.1);
    if (path) pathSet.push(i); else if (near) nearSet.push(i); else if (phoneUp[i]) coarsePhones.push(i);
  });
  const phoneGeo = new THREE.PlaneGeometry(0.075, 0.15), phoneMat = new THREE.MeshBasicMaterial({ color: 0xdde8ff, toneMapped: false, side: THREE.DoubleSide });
  W.phones = new THREE.InstancedMesh(phoneGeo, phoneMat, Math.max(1, coarsePhones.length));
  coarsePhones.forEach((i, k) => {
    const [x, y, z] = spots[i]; const yaw = Math.atan2(55 - x, 0 - z) + Math.PI;
    Q.setFromAxisAngle(Y, yaw); M4.compose(P3.set(x + 0.12, y + 2.0 + R() * 0.25, z + 0.05), Q, S3.setScalar(1)); W.phones.setMatrixAt(k, M4);
  });
  W.phones.count = coarsePhones.length; W.phones.instanceMatrix.needsUpdate = true; W.phones.frustumCulled = false; world.add(W.phones);
  const fineA = fineGeo(false), fineB = fineGeo(true), fineMat = crowdMat(1, false), fineMatUp = crowdMat(0, false);
  const handM = new THREE.Matrix4().compose(new THREE.Vector3(...HAND), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, Math.PI, 0, "YXZ")), new THREE.Vector3(1, 1, 1));
  const mkFine = (idx) => {
    const g = new THREE.Group();
    const inst = (geo, mat, list) => {
      const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      list.forEach((i, k) => { W.crowd.getMatrixAt(i, M4); m.setMatrixAt(k, M4); });
      m.count = list.length; m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; g.add(m); return m;
    };
    const up = idx.filter((i) => phoneUp[i]);
    inst(fineA, fineMat, idx.filter((i) => !phoneUp[i])); inst(fineB, fineMatUp, up);
    const ph = new THREE.InstancedMesh(phoneGeo, phoneMat, Math.max(1, up.length));
    up.forEach((i, k) => { W.crowd.getMatrixAt(i, M4); M4.multiply(handM); ph.setMatrixAt(k, M4); });
    ph.count = up.length; ph.instanceMatrix.needsUpdate = true; ph.frustumCulled = false; g.add(ph);
    world.add(g); return g;
  };
  W.nearCrowd = mkFine(nearSet); W.pathCrowd = mkFine(pathSet);
  for (const i of [...nearSet, ...pathSet]) { W.crowd.getMatrixAt(i, M4); M4.scale(new THREE.Vector3(0, 0, 0)); W.crowd.setMatrixAt(i, M4); }
  W.crowd.instanceMatrix.needsUpdate = true;

  // ---------- the macro tower just outside, the few cells over the bowl, the tile grid above ----------
  W.tower = new THREE.Mesh(latticeGeo(TOWER.h), vcMat(0.55, 0.45)); W.tower.position.set(TOWER.x, 0, TOWER.z); W.tower.rotation.y = deg(-60); world.add(W.tower);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3020, toneMapped: false })); beacon.position.set(TOWER.x, TOWER.h + 2.4, TOWER.z); world.add(beacon);
  // 110 m cells; offset so the stadium tower (TOWER) stands on a full three-cell site of the 7-colour plan
  const lay = hexLayout(110, 4, 3, -81, 7);
  W.cells = hexOverlay(lay, { y: UT.y + 9, width: 3.5, fog: false });
  world.add(W.cells);
  // the tile grid: a faint frame of big tiles, and tiny tiles that fill it until it jams
  const GX = 30, GY = 18, TS = 6;
  W.grid = new THREE.Group(); W.grid.position.set(0, 82, 0); W.grid.rotation.x = -Math.PI / 2; world.add(W.grid);
  W.gridEmpty = tiles(GX, GY, TS, TS, 0.1); W.gridEmpty.material.opacity = 0.18; W.grid.add(W.gridEmpty);
  for (let i = 0; i < GX * GY; i++) W.gridEmpty.place(i, ((i % GX) - (GX - 1) / 2) * TS, (Math.floor(i / GX) - (GY - 1) / 2) * TS, 1);
  const SUB = 3;
  W.tiny = tiles(GX * SUB, GY * SUB, TS / SUB, TS / SUB, 0.16); W.tiny.material.opacity = 0.92; W.grid.add(W.tiny);
  W.tinyOrder = []; { const RR = mulberry32(5); for (let i = 0; i < GX * SUB * GY * SUB; i++) W.tinyOrder.push(RR()); }
  for (let i = 0; i < W.tinyOrder.length; i++) { const tc = new THREE.Color(TEAL).offsetHSL((W.tinyOrder[i] - 0.5) * 0.04, 0, (((i * 7919) % 13) / 13 - 0.5) * 0.18); W.tiny.paint(i, tc.getHex()); }
  // the queue: tiles waiting above the full grid (they don't fit)
  W.queue = tiles(GX * SUB, 6, TS / SUB, TS / SUB, 0.16); W.queue.material.opacity = 0.7; W.queue.position.z = 0; W.grid.add(W.queue);
  W.G = { GX, GY, TS, SUB };

  W.reset = (t, S) => {
    beat.value = t * 2.0;
    W.cells.setFill(0); W.cells.setLine(0);
    W.grid.visible = false;
    W.seatMat.opacity = 1; W.seatMat.depthWrite = true; W.antMesh.visible = true;
    for (const r of W.antRings) r.set(1, 0);
    for (const p of W.rowPeople) p.visible = false;
    W.pathCrowd.visible = true;
    W.hero.visible = true; W.heroPhone.group.visible = true;
    // beams sweep slowly
    W.beams.forEach((b, i) => { b.rotation.set(0, 0, 0); b.rotation.z = -0.9 + 0.35 * Math.sin(t * 0.7 + i * 1.3); b.rotation.x = 0.35 * Math.sin(t * 0.53 + i); b.material.uniforms.a.value = 0.22 + 0.1 * Math.sin(t * 1.7 + i * 2.1); });
    W.sun.focus([HERO.x, 2, HERO.z], 30);
  };
  /** pose the hero with the phone held up (arm k 0..1) and place the phone in the hand */
  const _h = new THREE.Vector3();
  W.holdUp = (k = 1) => {
    const p = W.hero; pose(p, "stand");
    p.armR.sh.rotation.x = -2.55 * k; p.armR.sh.rotation.z = 0.12; p.armR.el.rotation.x = -0.35 * k;
    p.armL.sh.rotation.x = -0.2; p.head.rotation.x = -0.35 * k;
    p.armR.hand.grip(0.75, 0.6);
    p.updateMatrixWorld(true);
    p.armR.hand.getWorldPosition(_h);
    const g = W.heroPhone.group;
    g.position.set(_h.x - 0.035, _h.y + 0.02, _h.z); // the hand behind the phone, the screen toward the face
    g.rotation.set(0, -Math.PI / 2, 0); g.rotateX(-0.25);
    g.updateMatrixWorld(true);
  };
  W.beforeRender = (S) => { W.dome.follow(S.camera); };
  return W;
}

/** where a finer figure's raised hand holds its phone (figure frame: faces +z, the right hand on -x) */
const HAND = [-0.17, 2.03, 0.22];
/** a finer crowd figure (about 220 triangles, indexed, smooth), "part": 0 skin, 1 top, 2 legs, 3 hair; up: the right arm raised */
function fineGeo(up) {
  const parts = [];
  const add = (g, part) => { g.deleteAttribute("uv"); g.setAttribute("part", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(part), 1)); parts.push(g); };
  const rod = (a, b, r0, r1, seg, part) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true); g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate(a[0], a[1], a[2]);
    add(g, part);
  };
  rod([-0.095, 0, 0], [-0.095, 0.9, 0], 0.06, 0.078, 6, 2); rod([0.095, 0, 0], [0.095, 0.9, 0], 0.06, 0.078, 6, 2);
  const t = new THREE.CylinderGeometry(0.2, 0.16, 0.64, 8, 1, true); t.scale(1, 1, 0.62); t.translate(0, 1.15, 0); add(t, 1);
  const sh = new THREE.SphereGeometry(0.2, 8, 2, 0, Math.PI * 2, 0, Math.PI / 2); sh.scale(1, 0.4, 0.62); sh.translate(0, 1.47, 0); add(sh, 1);
  rod([0.235, 1.47, 0], [0.29, 0.9, 0.04], 0.052, 0.042, 5, 1);
  if (up) { rod([-0.235, 1.47, 0], [-0.21, 1.76, 0.17], 0.052, 0.046, 5, 1); rod([-0.21, 1.76, 0.17], [HAND[0], HAND[1] - 0.05, HAND[2]], 0.044, 0.036, 5, 0); }
  else rod([-0.235, 1.47, 0], [-0.29, 0.9, 0.04], 0.052, 0.042, 5, 1);
  const hd = new THREE.SphereGeometry(0.105, 8, 6); hd.scale(0.9, 1.12, 1.0); hd.translate(0, 1.655, 0); add(hd, 0);
  const hr = new THREE.SphereGeometry(0.112, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.56); hr.scale(0.93, 1.1, 1.05); hr.translate(0, 1.665, -0.01); add(hr, 3);
  return merged(parts);
}
