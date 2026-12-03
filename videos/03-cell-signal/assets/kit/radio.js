// Set kit: things that carry energy, drawn as light. Radio rings and shells, beams (fans), links between a phone
// and an antenna, light running down a fibre, plus map overlays (coverage slices, the honeycomb of cells).
// Glow is only for energy (radio, light in fibre, current); everything else in the kit is solid and lit.
import { THREE, clamp, ORANGE, TEAL } from "./core.js";

const VS = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vP;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
  gl_Position = projectionMatrix * mv;
}`;

function glowMat(fs, uniforms, o = {}) {
  return new THREE.ShaderMaterial({
    // colorspace_fragment: the colours are given in sRGB (three converts them to linear), so convert back on the way out
    vertexShader: VS, fragmentShader: fs.replace(/\}\s*$/, "  #include <colorspace_fragment>\n}"), uniforms,
    transparent: true, depthWrite: false, toneMapped: false, side: o.side ?? THREE.DoubleSide,
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
const col = (c) => new THREE.Color(c);

/** An expanding radio shell (a glowing sphere seen as a ring). set(radius, opacity). */
export function shell(color = ORANGE, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), glowMat(/* glsl */ `
    uniform vec3 c; uniform float a; varying vec3 vN; varying vec3 vV;
    void main() {
      float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      float rim = pow(f, 3.0);
      gl_FragColor = vec4(c * (1.0 + 0.6 * rim), a * (0.05 + 0.95 * rim));
    }`, { c: { value: col(color) }, a: { value: 1 } }, { side: THREE.FrontSide, add: o.add }));
  m.renderOrder = 10;
  m.set = (r, a) => { m.scale.setScalar(Math.max(r, 1e-4)); m.material.uniforms.a.value = a; m.visible = a > 0.002; return m; };
  m.set(1, 0);
  // seen from inside (the wave has already passed the camera), draw the far wall; from outside, the near one
  m.onBeforeRender = (r, sc, cam) => {
    m.getWorldPosition(_p); m.getWorldScale(_s);
    m.material.side = cam.getWorldPosition(_c).distanceTo(_p) < _s.x ? THREE.BackSide : THREE.FrontSide;
  };
  return m;
}
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();

/** A flat ring on a plane (radio seen from above): a bright edge with a soft fill behind it. set(radius, opacity). */
export function ring(color = TEAL, o = {}) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 128), glowMat(/* glsl */ `
    uniform vec3 c; uniform float a; uniform float w; varying vec2 vUv;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float edge = smoothstep(1.0 - w, 1.0 - w * 0.35, r) * (1.0 - smoothstep(0.985, 1.0, r));
      float fill = 0.10 * smoothstep(0.2, 1.0, r) * (1.0 - smoothstep(0.98, 1.0, r));
      gl_FragColor = vec4(c, a * (edge + fill));
    }`, { c: { value: col(color) }, a: { value: 1 }, w: { value: o.width ?? 0.06 } }, { add: o.add }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 11;
  m.set = (r, a) => { m.scale.set(Math.max(r, 1e-4), Math.max(r, 1e-4), 1); m.material.uniforms.a.value = a; m.visible = a > 0.002; return m; };
  m.set(1, 0);
  return m;
}

/**
 * A glowing link between two points, with an optional pulse travelling along it.
 * set(a, b, opacity, pulse = -1 (none) or 0..1 position, width)
 */
export function link(color = ORANGE, o = {}) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  g.translate(0, 0.5, 0);
  const m = new THREE.Mesh(g, glowMat(/* glsl */ `
    uniform vec3 c; uniform float a; uniform float p; uniform float dash; uniform float ph; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main() {
      float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
      float puls = p < 0.0 ? 0.0 : exp(-pow((vUv.y - p) * 18.0, 2.0)) * 1.6;
      float d = dash > 0.0 ? step(0.5, fract(vUv.y * dash - ph)) : 1.0;
      gl_FragColor = vec4(c * (1.0 + puls), a * (0.25 + 0.75 * core) * d + a * puls * core);
    }`, { c: { value: col(color) }, a: { value: 1 }, p: { value: -1 }, dash: { value: o.dash ?? 0 }, ph: { value: 0 } }, { add: o.add }));
  m.renderOrder = 12;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  m.set = (a, b, alpha = 1, pulse = -1, w = 0.05, phase = 0) => {
    A.set(...a); B.set(...b);
    const len = A.distanceTo(B);
    m.position.copy(A);
    m.quaternion.setFromUnitVectors(up, B.clone().sub(A).normalize());
    m.scale.set(w, Math.max(len, 1e-4), w);
    m.material.uniforms.a.value = alpha; m.material.uniforms.p.value = pulse; m.material.uniforms.ph.value = phase;
    m.visible = alpha > 0.002;
    return m;
  };
  m.visible = false;
  return m;
}

/**
 * A flat beam (the "pancake"): a sector of a disc, width degrees wide, reach long, with a few layers to show its
 * thickness (thick degrees). Points along its local -z; tilt it by rotating the group about x.
 * set(opacity, reachK 0..1)
 */
export function fan(color = TEAL, width = 65, thick = 6, reach = 100, o = {}) {
  const grp = new THREE.Group();
  const layers = o.layers ?? 5;
  const mats = [];
  for (let i = 0; i < layers; i++) {
    const el = layers === 1 ? 0 : (i / (layers - 1) - 0.5) * thick;
    const g = new THREE.CircleGeometry(1, 96, Math.PI / 2 - THREE.MathUtils.degToRad(width / 2), THREE.MathUtils.degToRad(width));
    const mat = glowMat(/* glsl */ `
      uniform vec3 c; uniform float a; uniform float k; uniform float edge; varying vec2 vUv; varying vec3 vP;
      void main() {
        float r = length(vP.xy);
        float ang = atan(vP.x, vP.y);
        float side = 1.0 - smoothstep(0.75, 1.0, abs(ang) / edge);
        float along = smoothstep(0.0, 0.08, r) * (1.0 - smoothstep(k * 0.85, k, r));
        gl_FragColor = vec4(c, a * along * side * (0.55 - 0.35 * r));
      }`, { c: { value: col(color) }, a: { value: 1 }, k: { value: 1 }, edge: { value: THREE.MathUtils.degToRad(width / 2) } }, { add: o.add });
    mats.push(mat);
    const m = new THREE.Mesh(g, mat);
    // the circle lies in xy with "forward" = +y; turn it so forward is -z and it lies flat
    m.rotation.x = -Math.PI / 2;
    const tiltLayer = new THREE.Group();
    tiltLayer.rotation.x = THREE.MathUtils.degToRad(el);
    m.scale.setScalar(reach);
    tiltLayer.add(m);
    grp.add(tiltLayer);
  }
  grp.renderOrder = 9;
  grp.set = (a, k = 1) => { for (const mt of mats) { mt.uniforms.a.value = a / Math.sqrt(layers); mt.uniforms.k.value = Math.max(k, 0.001); } grp.visible = a > 0.002; return grp; };
  grp.set(0);
  return grp;
}

/**
 * Light running along a path (fibre): a thin tube along the curve with a bright head and a fading tail.
 * set(head 0..1, opacity, tail length 0..1)
 */
export function streak(points, color = ORANGE, radius = 0.03, o = {}) {
  const curve = typeof points.getPoint === "function" ? points : new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "centripetal", 0.2);
  const g = new THREE.TubeGeometry(curve, o.segs ?? 400, radius, 8, false);
  const m = new THREE.Mesh(g, glowMat(/* glsl */ `
    uniform vec3 c; uniform float a; uniform float h; uniform float tl; uniform float base; varying vec2 vUv;
    void main() {
      float x = vUv.x;
      float tail = smoothstep(h - tl, h, x) * step(x, h + 0.002);
      float head = exp(-pow((x - h) * 160.0, 2.0));
      float al = a * (base + tail * 0.9 + head);
      gl_FragColor = vec4(c * (1.0 + head * 1.5), clamp(al, 0.0, 1.0));
    }`, { c: { value: col(color) }, a: { value: 1 }, h: { value: 0 }, tl: { value: 0.2 }, base: { value: o.base ?? 0 } }, { add: o.add }));
  m.renderOrder = 12;
  m.curve = curve;
  m.set = (head, a = 1, tail = 0.2, base) => {
    const u = m.material.uniforms;
    u.h.value = head; u.a.value = a; u.tl.value = tail; if (base !== undefined) u.base.value = base;
    m.visible = a > 0.002;
    return m;
  };
  m.set(0, 0);
  return m;
}

/** A coverage slice on the ground: a tinted pie from the mast, angle a0..a1 (degrees, 0 = +z), radius r. set(opacity, grow). */
export function slice(color, a0, a1, r, o = {}) {
  const t0 = THREE.MathUtils.degToRad(a0), t1 = THREE.MathUtils.degToRad(a1);
  // CircleGeometry measures angles from +x anticlockwise in its own plane; after rotation.x = -90°, +y maps to -z
  const g = new THREE.CircleGeometry(1, 64, Math.PI / 2 + t0, t1 - t0);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, mat);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = Math.PI; // so 0° points along +z (toward the viewer of a top-down map with north = -z)
  m.renderOrder = 8;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false }));
  m.add(edge);
  m.set = (a, k = 1) => { m.scale.set(r * Math.max(k, 1e-3), r * Math.max(k, 1e-3), 1); mat.opacity = 0.32 * a; edge.material.opacity = 0.9 * a; m.visible = a > 0.002; return m; };
  m.set(0);
  return m;
}

/**
 * The honeycomb of cells over a map. size: centre-to-corner radius (m). cols x rows cells, centred on the origin.
 * Seven-colour reuse pattern (i + 2j mod 7 ... the classic N=7 layout, so the same colour never touches itself).
 * cells[i]: { x, z, c (0..6), mesh, line }; setAll(fill, line), cell.set(fill opacity, line opacity, lift, colour)
 */
export const REUSE7 = [0xe4570f, 0x0e8a84, 0x3b6fb6, 0xd6a21e, 0x8a4fb0, 0x4c9a3a, 0xc23a5a];
export function honeycomb(size, cols, rows, o = {}) {
  const grp = new THREE.Group();
  const hex = new THREE.CircleGeometry(size * 0.985, 6);
  hex.rotateZ(Math.PI / 6); // flat-topped? no: pointy-topped hexes in the xy plane before laying flat
  const ring = new THREE.EdgesGeometry(new THREE.CircleGeometry(size, 6).rotateZ(Math.PI / 6));
  const w = Math.sqrt(3) * size, h = 1.5 * size;
  const cells = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = (i - (cols - 1) / 2) * w + (j % 2 ? w / 2 : 0), z = (j - (rows - 1) / 2) * h;
      // axial coords for the 7-colour pattern
      const q = i - (j - (j & 1)) / 2, r = j;
      const c = (((q + 3 * r) % 7) + 7) % 7;
      const mat = new THREE.MeshBasicMaterial({ color: REUSE7[c], transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(hex, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0, z);
      mesh.renderOrder = 7;
      const lmat = new THREE.LineBasicMaterial({ color: o.line ?? 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      const line = new THREE.LineSegments(ring, lmat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.05, z);
      line.renderOrder = 8;
      grp.add(mesh, line);
      const cell = { x, z, c, i, j, mesh, line, base: REUSE7[c] };
      cell.set = (fa, la, lift = 0, color = null) => {
        mat.opacity = fa; lmat.opacity = la; mesh.position.y = lift; line.position.y = lift + 0.05;
        mat.color.set(color ?? cell.base);
        mesh.visible = fa > 0.002; line.visible = la > 0.002;
      };
      cell.set(0, 0);
      cells.push(cell);
    }
  }
  grp.cells = cells;
  grp.setAll = (fa, la, color = null) => cells.forEach((c) => c.set(fa, la, 0, color));
  grp.near = (x, z) => cells.reduce((b, c) => ((c.x - x) ** 2 + (c.z - z) ** 2 < (b.x - x) ** 2 + (b.z - z) ** 2 ? c : b), cells[0]);
  return grp;
}

/** Glowing tiles (the time–frequency grid), as an instanced field. setTile(i, colour, opacity). */
export function tiles(nx, ny, w, h, gap = 0.12) {
  const g = new THREE.PlaneGeometry(w * (1 - gap), h * (1 - gap));
  const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, vertexColors: false });
  const m = new THREE.InstancedMesh(g, mat, nx * ny);
  const M = new THREE.Matrix4(), C = new THREE.Color();
  m.nx = nx; m.ny = ny;
  m.place = (i, x, y, s = 1) => { M.makeScale(s, s, 1).setPosition(x, y, 0); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; };
  m.paint = (i, c) => { C.set(c); m.setColorAt(i, C); if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { m.place(j * nx + i, (i - (nx - 1) / 2) * w, (j - (ny - 1) / 2) * h, 0); m.paint(j * nx + i, 0xffffff); }
  m.renderOrder = 13;
  m.frustumCulled = false;
  return m;
}

export { clamp };
