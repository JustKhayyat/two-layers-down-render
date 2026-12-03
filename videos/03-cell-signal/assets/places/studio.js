// The studio: the channel's signature "two layers down" cutaway, a light seamless room. It holds the 3D logo (an ink
// disc with a quarter cut away in steps down to an orange core; its layers peel for the two chapter stings) and the
// antenna physics: one cross radiating in every direction, a column of crosses whose waves add up straight ahead
// and cancel above and below (computed from the real sum of the waves), and the flat beam that results.
// Only one set shows at a time: reset() hides them all, shots call W.show("logo" | "cross" | "column").
import { THREE, studioEnv, box, cyl, shadows, ORANGE, TEAL, INKC, clamp, oc, io } from "../kit/core.js";
import { MAT } from "../kit/props.js";
import { shell, fan } from "../kit/radio.js";

export const assets = {};
export const worlds = { studio: (r) => buildStudio(r) };

const LAMBDA = 0.167; // one wave at 1.8 GHz, metres (the studio is at real scale)

function sectorShape(r0, r1, a0, a1, n = 48) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); const x = r1 * Math.cos(a), y = r1 * Math.sin(a); i ? s.lineTo(x, y) : s.moveTo(x, y); }
  if (r0 > 0) for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * (i / n); s.lineTo(r0 * Math.cos(a), r0 * Math.sin(a)); }
  else s.lineTo(0, 0);
  s.closePath();
  return s;
}
/** A solid annular sector: radii r0..r1, angles a0..a1 (radians, 0 = +x, anticlockwise), from z0 to z1. */
function sector(r0, r1, a0, a1, z0, z1, mat) {
  const g = new THREE.ExtrudeGeometry(sectorShape(r0, r1, a0, a1), { depth: z1 - z0, bevelEnabled: false, curveSegments: 48 });
  g.translate(0, 0, z0);
  return new THREE.Mesh(g, mat);
}

/** One dual-polarised element: two dipoles crossed at ±45° on a short stalk, facing +z. */
function crossElement(size = 0.15) {
  const g = new THREE.Group();
  const st = cyl(size * 0.07, size * 0.09, size * 0.45, MAT.alu, 10); st.rotation.x = Math.PI / 2; st.position.z = size * 0.22; g.add(st);
  const armMat = () => new THREE.MeshStandardMaterial({ color: 0xd7d9db, roughness: 0.3, metalness: 0.85 });
  const a = box(size, size * 0.1, size * 0.06, armMat(), 0, 0, size * 0.47); a.rotation.z = Math.PI / 4; g.add(a);
  const b = box(size, size * 0.1, size * 0.06, armMat(), 0, 0, size * 0.47); b.rotation.z = -Math.PI / 4; g.add(b);
  g.arms = [a, b];
  g.glow = (ka, kb) => {
    a.material.emissive.set(ORANGE); a.material.emissiveIntensity = 1.6 * ka;
    b.material.emissive.set(TEAL); b.material.emissiveIntensity = 1.6 * kb;
  };
  g.glow(0, 0);
  return shadows(g);
}

/** The field of a vertical column of n sources (spacing d), on the vertical plane straight in front of it. */
function waveField(n, d, L = 6, Hh = 3) {
  const geo = new THREE.PlaneGeometry(L, 2 * Hh, 1, 1);
  geo.translate(L / 2, 0, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { n: { value: n }, d: { value: d }, lam: { value: LAMBDA }, ph: { value: 0 }, a: { value: 0 }, reach: { value: L }, c: { value: new THREE.Color(TEAL) }, L: { value: L }, Hh: { value: Hh } },
    vertexShader: /* glsl */ `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float n; uniform float d; uniform float lam; uniform float ph; uniform float a; uniform float reach; uniform vec3 c; uniform float L; uniform float Hh;
      varying vec3 vP;
      void main() {
        float k = 6.2831853 / lam;
        vec2 s = vec2(0.0);
        for (int i = 0; i < 16; i++) {
          if (float(i) >= n) break;
          float yi = (float(i) - (n - 1.0) * 0.5) * d;
          float r = max(length(vec2(vP.x, vP.y - yi)), 0.03);
          float p = k * r;
          s += vec2(cos(p), sin(p)) / sqrt(r);
        }
        float rc = max(length(vP.xy), 0.15);
        float ref = n / sqrt(rc);                       // what the sum would be if every wave arrived in step
        float amp = length(s) / ref;                     // 1 straight ahead, ~0 where the waves cancel
        float field = (s.x * cos(ph) + s.y * sin(ph)) / ref;   // the wave at this instant
        float crest = smoothstep(0.15, 0.85, field);
        float al = 0.3 * amp + 1.1 * crest * amp;
        al *= smoothstep(0.0, 0.12, vP.x) * (1.0 - smoothstep(reach - 0.8, reach, vP.x));
        al *= 1.0 - smoothstep(Hh - 0.6, Hh, abs(vP.y));
        al *= 1.0 - smoothstep(L - 1.2, L, vP.x);
        gl_FragColor = vec4(c * (0.75 + 0.5 * crest), a * clamp(al, 0.0, 1.0) * 0.9);
      }`,
  });
  mat.fragmentShader = mat.fragmentShader.replace(/\}\s*$/, "  #include <colorspace_fragment>\n}"); // colours in sRGB on the way out
  const m = new THREE.Mesh(geo, mat);
  m.rotation.y = -Math.PI / 2; // local x (forward) -> world +z
  m.renderOrder = 8;
  m.set = (alpha, phase, reachM = L) => { mat.uniforms.a.value = alpha; mat.uniforms.ph.value = phase; mat.uniforms.reach.value = reachM; m.visible = alpha > 0.002; };
  m.set(0, 0);
  return m;
}

export function buildStudio(renderer) {
  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer, 0.5);
  scene.background = new THREE.Color(0xe4e6e3);
  scene.fog = new THREE.Fog(0xe4e6e3, 14, 40);
  const W = { scene, near: 0.02, far: 200 };

  // the seamless room: floor curving up into the back wall (a quarter pipe), light grey, soft
  const roomMat = new THREE.MeshStandardMaterial({ color: 0xdfe1de, roughness: 0.92, side: THREE.DoubleSide });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), roomMat); floor.rotation.x = -Math.PI / 2; floor.position.z = 4; floor.receiveShadow = true; scene.add(floor);
  const cove = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 80, 32, 1, true, Math.PI, Math.PI / 2), roomMat);
  cove.rotation.z = Math.PI / 2; cove.position.set(0, 6, -16); cove.receiveShadow = true; scene.add(cove);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), roomMat); wall.position.set(0, 21, -22); scene.add(wall);

  const key = new THREE.DirectionalLight(0xfff2e2, 2.2); key.position.set(-4, 7, 6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 }); key.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight(0xe2ecff, 1.4); rim.position.set(5, 3, -5);
  scene.add(key, key.target, rim, new THREE.HemisphereLight(0xffffff, 0xcfd2ce, 0.5));
  W.key = key;

  const sets = {};
  // ---------- the logo: a disc standing on its edge, facing +z; the quarter cut away is the top right ----------
  {
    const g = new THREE.Group(); g.position.set(0, 1.25, 0); scene.add(g); sets.logo = g;
    const R = 1.1, D = 0.55, s = 0.13; // radius, thickness, step depth
    const r1 = R * 40 / 58, r2 = R * 22 / 58;
    const ink = new THREE.MeshStandardMaterial({ color: INKC, roughness: 0.42, metalness: 0.15 });
    const light = new THREE.MeshStandardMaterial({ color: 0xc9ccc8, roughness: 0.5 });
    const mid = new THREE.MeshStandardMaterial({ color: 0x7d8389, roughness: 0.5 });
    const core = new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.4, emissive: ORANGE, emissiveIntensity: 0.15 });
    const z0 = -D / 2, zT = D / 2, z1 = zT - s, z2 = zT - 2 * s, z3 = zT - 3 * s;
    const Q = Math.PI / 2;
    g.add(sector(0, R, Q, 2 * Math.PI, z0, zT, ink)); // the body (three quarters)
    g.add(sector(r1, R, 0, Q, z0, z1, light), sector(r2, r1, 0, Q, z0, z2, mid), sector(0, r2, 0, Q, z0, z3, core));
    // the lids that peel: L1 the ink skin of the quarter, L2 the inside of layer one, L3 the inside of layer two
    const L1 = sector(0, R, 0, Q, z1, zT, ink), L2 = sector(0, r1, 0, Q, z2, z1, light), L3 = sector(0, r2, 0, Q, z3, z2, mid);
    const lids = [L1, L2, L3].map((m) => { const p = new THREE.Group(); p.add(m); g.add(p); return p; });
    shadows(g);
    W.logo = g;
    /** peel lid i (0, 1, 2) by k 0..1: it lifts off the face, then slides away up and to the right, turning */
    W.peel = (i, k) => {
      const p = lids[i];
      const a = io(clamp(k / 0.35)), b = io(clamp((k - 0.3) / 0.7));
      p.position.set(1.8 * b, 1.4 * b, 0.35 * a + 0.6 * b);
      p.rotation.set(-0.5 * b, 0.6 * b, -0.4 * b);
      p.visible = k < 0.999;
    };
    W.logoPeels = (k1, k2, k3) => { W.peel(0, k1); W.peel(1, k2); W.peel(2, k3); };
    W.logoCentre = [0, 1.25, 0];
    // where the two layers' faces are, for leaders: middle of the quarter on each step
    W.layerAt = (i) => { const r = [(r1 + R) / 2, (r2 + r1) / 2, r2 / 2][i]; const z = [z1, z2, z3][i]; return [r * Math.cos(Math.PI / 4), 1.25 + r * Math.sin(Math.PI / 4), z]; };
  }

  // ---------- one cross on a small plinth, radiating in every direction ----------
  {
    const g = new THREE.Group(); scene.add(g); sets.cross = g;
    const pole = cyl(0.025, 0.03, 1.2, MAT.steel, 12, 0, 0.6, -0.06); g.add(pole);
    g.add(cyl(0.25, 0.27, 0.04, MAT.steel, 32, 0, 0.02, -0.06));
    const el = crossElement(0.3); el.position.set(0, 1.3, -0.1); g.add(el); // upright, facing +z, as on a panel
    shadows(g);
    W.cross = el;
    W.crossCentre = [0, 1.3, 0.05];
    const shells = [0, 1, 2, 3, 4, 5].map(() => { const m = shell(TEAL); m.position.set(0, 1.3, 0.05); g.add(m); return m; });
    /** waves spreading out: speed m/s (slowed right down), a: opacity */
    W.crossWaves = (t, a = 1, speed = 0.45, maxR = 3.0) => {
      shells.forEach((m, i) => {
        const r = ((t * speed + i * (maxR / shells.length)) % maxR);
        m.set(Math.max(r, 0.05), a * 0.55 * (1 - r / maxR) * clamp(r / 0.25));
      });
    };
  }

  // ---------- a column of crosses on a reflector strip, the computed wave field in front, and the flat beam ----------
  {
    const g = new THREE.Group(); scene.add(g); sets.column = g;
    const N = 10, d = 0.8 * LAMBDA * 1.0, cy = 1.6; // ten elements 13 cm apart: a column 1.3 m tall
    const strip = box(0.22, N * d + 0.12, 0.012, MAT.alu, 0, cy, -0.02); g.add(strip);
    g.add(box(0.012, N * d + 0.12, 0.06, MAT.alu, -0.11, cy, 0.0), box(0.012, N * d + 0.12, 0.06, MAT.alu, 0.11, cy, 0.0));
    const stand = cyl(0.04, 0.05, cy - (N * d) / 2 + 0.02, MAT.steel, 12, 0, (cy - (N * d) / 2) / 2, -0.06); g.add(stand);
    const foot = cyl(0.35, 0.38, 0.05, MAT.steel, 32, 0, 0.025, -0.06); g.add(foot);
    W.elements = [];
    for (let i = 0; i < N; i++) { const e = crossElement(0.12); e.position.set(0, cy + (i - (N - 1) / 2) * d, -0.01); g.add(e); W.elements.push(e); }
    shadows(g);
    const field = waveField(N, d, 6.5, 3.2); field.position.set(0, cy, 0.02); g.add(field);
    W.field = field;
    W.columnCentre = [0, cy, 0];
    W.columnN = N; W.columnD = d;
    // the flat beam: 65° wide, about 6° thick, pointing +z from the column
    const beam = fan(TEAL, 65, 6, 6.5, { layers: 5 }); beam.rotation.y = Math.PI; beam.position.set(0, cy, 0.03); g.add(beam);
    W.beam = beam;
    W.beamWidth = 65; W.beamThick = 6;
  }

  W.show = (name) => { for (const [n, g] of Object.entries(sets)) g.visible = n === name; };
  W.reset = (t) => {
    W.show("logo");
    W.logoPeels(0, 0, 0);
    W.crossWaves(t, 0);
    W.cross.glow(0, 0);
    for (const e of W.elements) e.glow(0, 0);
    W.field.set(0, 0);
    W.beam.set(0, 1);
    key.target.position.set(0, 1, 0); key.position.set(-4, 7, 6); key.target.updateMatrixWorld();
  };
  W.reset(0);
  return W;
}
