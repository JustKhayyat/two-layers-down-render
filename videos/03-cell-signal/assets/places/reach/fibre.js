// Inside the fibre (units: mm). The cable has been lifted out of its duct in the trench and cut open: a 15 mm black
// jacket, a central strength member, and twelve loose tubes (2.5 mm) in the standard colours fanning out. The blue tube
// runs on straight; its jacket slides back (W.open(k)) and its twelve fibres (0.242 mm coated) fan out (W.spread(k)).
// The blue fibre is the longest; its cut end shows the coating, the glass (0.125 mm) and the light channel (0.009 mm),
// with a hair (0.07 mm) beside it. Inside the light channel is a tunnel group for flying along with the light.
// Handles: W.open(k), W.spread(k), W.END (centre of the blue fibre's end face, world), W.HAIR (the hair's end),
// W.TUBE0 (a point on the blue tube's axis at x), W.tunnel (group) + W.pulses(t, k), W.show({cable, tunnel}), W.focus(c, r).
import { THREE, mulberry32, clamp, ORANGE } from "../../kit/core.js";
import { surf, flat } from "../../kit/load.js";
import { daySky } from "../../kit/sky.js";
import { mergeGeometries } from "../../kit/props.js";
import { canvasTex, rawColor, OUT, sstep } from "./util.js";

// TIA-598 fibre and tube colours, in order
export const TIA = [
  ["blue", 0x1f5fbf], ["orange", 0xee7a1c], ["green", 0x2e9a44], ["brown", 0x7a4a26], ["slate", 0x7d8790], ["white", 0xf0f0ec],
  ["red", 0xd0282d], ["black", 0x1c1c1e], ["yellow", 0xf2cf1f], ["violet", 0x7c4bb0], ["rose", 0xef8fb0], ["aqua", 0x3fc6c9],
];
export const R_TUBE = 1.25, R_RING = 4.8, R_JACKET = 7.5;
export const TH0 = (50 * Math.PI) / 180; // the blue tube's angle round the cable (from +y towards +z)
export const R_FAN0 = 15; // the blue tube's distance from the cable axis once fanned out
export const X_STRAIGHT = 45, X_TUBE_END = 121, X_TUBE_OPEN = 64, X_HERO = 117, RUN = 12;
const polar = (r, th) => [r * Math.cos(th), r * Math.sin(th)]; // -> [y, z]
export const AX0 = polar(R_FAN0, TH0); // the blue tube's axis (y, z) on its straight part
export const CORE = 0.0045, GLASS = 0.0625, COAT = 0.121, HAIR_R = 0.035;

export function buildFibre(renderer) {
  const R = mulberry32(21);
  const scene = new THREE.Scene();
  const sky = daySky(scene, renderer, { sunAz: 150, fogNear: 4000, fogFar: 20000, map: 2048 });
  const W = { scene, sky, sun: sky.sun, TIA };
  W.focus = (c, r) => sky.sun.focus(c, r);
  const cable = new THREE.Group(); scene.add(cable); W.cable = cable;

  // ---------- the trench: soil wall behind, a sandy floor with pebbles, the duct the cable came out of ----------
  const mUV = (g, sx, sy) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return g; };
  const soil = surf("excavated_soil_wall", 1500, { color: 0xa8957c });
  const wall = new THREE.Mesh(mUV(new THREE.PlaneGeometry(4000, 1600), 4000, 1600), soil); wall.position.set(0, 250, -300); wall.receiveShadow = true; cable.add(wall);
  const wall2 = new THREE.Mesh(mUV(new THREE.PlaneGeometry(4000, 1600), 4000, 1600), soil); wall2.position.set(0, 250, 900); wall2.rotation.y = Math.PI; wall2.receiveShadow = true; cable.add(wall2);
  for (const [x, ry] of [[-5000, Math.PI / 2], [3000, -Math.PI / 2]]) {
    const ew = new THREE.Mesh(mUV(new THREE.PlaneGeometry(1300, 1600), 1300, 1600), soil); ew.position.set(x, 250, 300); ew.rotation.y = ry; ew.receiveShadow = true; cable.add(ew);
  }
  const floor = new THREE.Mesh(mUV(new THREE.PlaneGeometry(4000, 1300), 4000, 1300).rotateX(-Math.PI / 2), surf("coast_sand_01", 900, { color: 0xb3a07f }));
  floor.position.set(0, -170, 300); floor.receiveShadow = true; cable.add(floor);
  const duct = new THREE.Mesh(new THREE.CylinderGeometry(55, 55, 2400, 48, 1, true).rotateZ(Math.PI / 2), flat(0x3a3c40, 0.55, 0, { side: THREE.DoubleSide }));
  duct.position.set(-1500, -115, -120); duct.castShadow = duct.receiveShadow = true; cable.add(duct);
  const pg = new THREE.IcosahedronGeometry(1, 2), pm = flat(0x8d8478, 0.85, 0);
  const peb = new THREE.InstancedMesh(pg, pm, 260), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
  for (let i = 0; i < 260; i++) {
    const s = 3 + 12 * Math.pow(R(), 2);
    Q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)); S.set(s, s * (0.6 + 0.3 * R()), s * (0.8 + 0.3 * R()));
    M.compose(P.set(-700 + R() * 1400, -170 + s * 0.4, -280 + R() * 700), Q, S); peb.setMatrixAt(i, M);
    const v = 0.75 + 0.35 * R(); C.setRGB(0.55 * v, 0.5 * v, 0.44 * v); peb.setColorAt(i, C);
  }
  peb.castShadow = peb.receiveShadow = true; cable.add(peb);

  // ---------- the cable: jacket (printed), its cut face, the strength member ----------
  // the jacket comes up out of the duct's mouth and runs level to the cut (u along the cable, v round it)
  const jc = new THREE.CatmullRomCurve3([[-2600, -115, -120], [-330, -115, -120], [-200, -70, -70], [-90, -8, -8], [-30, 0, 0], [0, 0, 0]].map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const jl = jc.getLength();
  const print = canvasTex(2048, 512, (x, w, h) => {
    x.fillStyle = "#18191b"; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(235,235,230,0.85)"; x.font = '600 34px "Inter", Arial, sans-serif'; x.textAlign = "left";
    x.fillText("OPTICAL FIBRE CABLE  ·  144F  ·  SM G.652.D  ·  0438 m", 40, h * 0.3);
  }, { repeat: true });
  print.repeat.set(jl / 188, 1);
  const jacketM = new THREE.MeshStandardMaterial({ map: print, roughness: 0.42, metalness: 0 });
  const jacket = new THREE.Mesh(new THREE.TubeGeometry(jc, 400, R_JACKET, 64, false), jacketM);
  jacket.castShadow = jacket.receiveShadow = true; cable.add(jacket);
  const face = new THREE.Mesh(new THREE.RingGeometry(R_RING + R_TUBE + 0.15, R_JACKET, 64).rotateY(Math.PI / 2), flat(0x101113, 0.6));
  cable.add(face);
  const inside = new THREE.Mesh(new THREE.CircleGeometry(R_RING + R_TUBE + 0.15, 48).rotateY(Math.PI / 2).translate(-0.6, 0, 0), flat(0x0c0d0e, 0.9));
  cable.add(inside);
  const csm = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 26, 24).rotateZ(Math.PI / 2).translate(12, 0, 0), flat(0xd9d6c9, 0.45));
  csm.castShadow = true; cable.add(csm);
  cable.add(new THREE.Mesh(new THREE.CircleGeometry(1.25, 24).rotateY(Math.PI / 2).translate(25.01, 0, 0), flat(0xbdb9aa, 0.6)));

  // ---------- twelve loose tubes fanning out ----------
  const tubeMats = TIA.map(([, c]) => flat(c, 0.32, 0.0));
  const capG = new THREE.CircleGeometry(R_TUBE, 24).rotateY(Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const th = TH0 + (i * Math.PI) / 6, Rf = i === 0 ? R_FAN0 : 13 + 5 * ((i * 7) % 3) / 2;
    const tw = 0.25 * ((i % 3) - 1) * 0; // no twist
    const pts = [[-2, R_RING, th], [8, R_RING * 1.15, th], [22, R_RING + (Rf - R_RING) * 0.55, th + tw], [37, Rf - 0.12, th + tw], [X_STRAIGHT, Rf, th + tw]];
    const xEnd = i === 0 ? X_STRAIGHT : 70 + ((i * 5) % 7) * 3.5;
    if (i !== 0) pts.push([xEnd, Rf + 1.2 * Math.sin(i), th + tw]);
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, r, a]) => new THREE.Vector3(x, ...polar(r, a))), false, "centripetal");
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, R_TUBE, 20, false), tubeMats[i]);
    m.castShadow = m.receiveShadow = true; cable.add(m);
    if (i !== 0) { // the cut end: the tube wall ring and the dark bundle inside
      const e = curve.getPoint(1), tdir = curve.getTangent(1);
      const cap = new THREE.Mesh(capG, flat(0x15161a, 0.7)); cap.position.copy(e); cap.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tdir); cable.add(cap);
    }
  }
  // the blue tube's straight part: it slides back as it opens
  const tube0 = new THREE.Mesh(new THREE.CylinderGeometry(R_TUBE, R_TUBE, 1, 24, 1, true).rotateZ(Math.PI / 2).translate(0.5, 0, 0), tubeMats[0]);
  tube0.castShadow = tube0.receiveShadow = true; tube0.position.set(X_STRAIGHT - 0.2, ...AX0); cable.add(tube0);
  const tube0End = new THREE.Mesh(new THREE.RingGeometry(0.95, R_TUBE, 24).rotateY(Math.PI / 2), flat(0x1a4f9f, 0.4));
  cable.add(tube0End);
  // gel residue inside the tube end (dark, glossy)
  const gel = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24).rotateY(Math.PI / 2), flat(0x2a2c22, 0.15, 0, { transparent: true, opacity: 0.5 }));
  cable.add(gel);
  W.TUBE0 = (x) => [x, ...AX0];
  W.HOFF = [0, 0, 0];

  // ---------- the twelve fibres in the blue tube: straight in the tube, fanning out where the tube ends ----------
  const bundle = [];
  for (let i = 0; i < 12; i++) {
    const inner = i >= 9, a = inner ? ((i - 9) * 2 * Math.PI) / 3 + 0.4 : (i * 2 * Math.PI) / 9;
    const r0 = inner ? 0.16 : 0.52, rMax = inner ? 1.5 : 3.0 + 0.4 * ((i * 4) % 3);
    bundle.push({ i, a, r0, dir: [Math.cos(a) * rMax, Math.sin(a) * rMax], xEnd: i === 0 ? X_HERO : 96.5 + ((i * 5) % 12) * 0.55 });
  }
  const geos = [];
  for (const b of bundle) {
    const L = b.xEnd - 50;
    const g = new THREE.CylinderGeometry(COAT, COAT, L, 16, 160, true).rotateZ(Math.PI / 2).translate(50 + L / 2, AX0[0] + b.r0 * Math.cos(b.a), AX0[1] + b.r0 * Math.sin(b.a));
    const n = g.attributes.position.count, col = new Float32Array(n * 3), fd = new Float32Array(n * 2), cc = new THREE.Color(TIA[b.i][1]);
    for (let k = 0; k < n; k++) { col.set([cc.r, cc.g, cc.b], k * 3); fd.set(b.dir, k * 2); }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("fdir", new THREE.BufferAttribute(fd, 2));
    geos.push(g);
  }
  const fibU = { uSpread: { value: 0 }, uXe: { value: X_TUBE_END } };
  const fibM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0 });
  fibM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, fibU);
    sh.vertexShader = "attribute vec2 fdir;\nuniform float uSpread;\nuniform float uXe;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>
       float fs = uSpread * smoothstep(uXe, uXe + ${RUN.toFixed(1)}, position.x);
       transformed.y += fdir.x * fs; transformed.z += fdir.y * fs;`);
  };
  fibM.customProgramCacheKey = () => "reach-fibres";
  const fibres = new THREE.Mesh(mergeGeometries(geos), fibM); fibres.castShadow = fibres.receiveShadow = true; fibres.frustumCulled = false; cable.add(fibres);
  // end caps of the eleven other fibres (glass face inside the coloured coating)
  const glassM = new THREE.MeshStandardMaterial({ color: 0xdfe8ea, roughness: 0.12, metalness: 0.1 });
  const capC = new THREE.CircleGeometry(GLASS, 20).rotateY(Math.PI / 2), capR = new THREE.RingGeometry(GLASS, COAT, 24).rotateY(Math.PI / 2);
  const caps = bundle.map((b) => { const g = new THREE.Group(); g.add(new THREE.Mesh(capC, glassM), new THREE.Mesh(capR, flat(TIA[b.i][1], 0.3))); cable.add(g); return g; });
  const capPos = (b, s, xe) => {
    const fs = s * sstep(xe, xe + RUN, b.xEnd);
    return [b.xEnd + 0.002, AX0[0] + b.r0 * Math.cos(b.a) + b.dir[0] * fs, AX0[1] + b.r0 * Math.sin(b.a) + b.dir[1] * fs];
  };

  // ---------- the blue fibre's end face: coating ring, glass, the light channel; a hair beside it ----------
  const end = new THREE.Group(); cable.add(end); W.endFace = end;
  const coreM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  coreM.color.copy(rawColor(ORANGE)).multiplyScalar(1.0);
  const glassFace = new THREE.Mesh(new THREE.CircleGeometry(GLASS, 96).rotateY(Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { core: { value: CORE } },
    vertexShader: /* glsl */ `varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float core; varying vec3 vL;
      void main(){ float r = length(vL.yz);
        vec3 g = mix(vec3(0.80, 0.88, 0.90), vec3(0.62, 0.74, 0.78), smoothstep(0.0, ${GLASS.toFixed(4)}, r));
        float glow = exp(-pow(r / (core * 2.2), 2.0));
        vec3 o = vec3(${new THREE.Color().setHex(ORANGE, THREE.LinearSRGBColorSpace).toArray().map((v) => v.toFixed(4)).join(",")});
        vec3 col = mix(g, o * 1.2, glow * 0.75);
        col = mix(col, vec3(1.0, 0.9, 0.75), step(r, core) * 0.35 + step(r, core) * 0.0);
        if (r < core) col = mix(o * 1.4, vec3(1.0, 0.85, 0.6), 0.35);
        gl_FragColor = vec4(col, 1.0); }`,
  }));
  glassFace.position.x = 0.0012; end.add(glassFace);
  end.add(new THREE.Mesh(new THREE.RingGeometry(GLASS, COAT, 128).rotateY(Math.PI / 2), flat(TIA[0][1], 0.35)));
  // a slight bevel ring where the cleave meets the coating
  const bevel = new THREE.Mesh(new THREE.RingGeometry(GLASS - 0.002, GLASS + 0.002, 128).rotateY(Math.PI / 2), flat(0x9fb3b8, 0.2)); bevel.position.x = 0.0013; end.add(bevel);
  const heroB = bundle[0];
  const heroC = capPos(heroB, 1, X_TUBE_OPEN);
  heroC[0] = X_HERO;
  end.position.set(...heroC);
  caps[0].visible = false;
  W.END = heroC;
  // the hair: 0.07 mm, lying alongside, its cut end just short of the fibre's
  const hairTex = canvasTex(64, 512, (x, w, h) => {
    x.fillStyle = "#3a281c"; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 7) { x.strokeStyle = "rgba(255,230,200,0.10)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + 4 + (y % 3)); x.stroke(); }
    for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(20,12,6,${0.15 + 0.05 * i})`; x.fillRect(i * 11, 0, 4, h); }
  }, { repeat: true });
  hairTex.repeat.set(1, 30);
  const hOff = new THREE.Vector3(0, Math.cos(TH0 + 1.9), Math.sin(TH0 + 1.9)).multiplyScalar(0.19);
  const hairEnd = [X_HERO - 0.06, heroC[1] + hOff.y, heroC[2] + hOff.z];
  const hair = new THREE.Mesh(new THREE.CylinderGeometry(HAIR_R, HAIR_R * 1.05, 30, 32, 1, true).rotateZ(Math.PI / 2).translate(-15, 0, 0), new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.45, metalness: 0 }));
  hair.position.set(...hairEnd); hair.rotation.set(0.0, 0.01, 0.012); hair.castShadow = hair.receiveShadow = true; cable.add(hair);
  const hcap = new THREE.Mesh(new THREE.CircleGeometry(HAIR_R, 32).rotateY(Math.PI / 2), new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec3 vL; void main(){ float r = length(vL.yz) / ${HAIR_R.toFixed(4)};
      vec3 c = mix(vec3(0.16, 0.10, 0.06), vec3(0.30, 0.20, 0.12), smoothstep(0.85, 0.3, r)); c = mix(c, vec3(0.38, 0.30, 0.22), 1.0 - smoothstep(0.08, 0.18, r));
      gl_FragColor = vec4(c, 1.0); ${OUT} }`,
  }));
  hcap.position.set(0.0005, 0, 0); hair.add(hcap);
  W.HAIR = hairEnd; W.HOFF = hOff.toArray();

  // ---------- the tunnel: inside the light channel of the blue fibre, looking back along it ----------
  const tunnel = new THREE.Group(); tunnel.position.set(X_HERO - 0.0002, heroC[1], heroC[2]); cable.add(tunnel); W.tunnel = tunnel;
  const TL = 3;
  const NB = 7;
  const tU = { t: { value: 0 }, o: { value: rawColor(ORANGE) }, bx: { value: new Array(NB).fill(-9) }, bs: { value: new Array(NB).fill(0) } };
  const tg = new THREE.CylinderGeometry(CORE, CORE, TL, 48, 400, true).rotateZ(Math.PI / 2).translate(-TL / 2, 0, 0);
  const tm = new THREE.ShaderMaterial({
    uniforms: tU, side: THREE.BackSide,
    vertexShader: /* glsl */ `varying vec3 vL; varying vec3 vW; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float t; uniform vec3 o; uniform float bx[${NB}]; uniform float bs[${NB}]; varying vec3 vL; varying vec3 vW;
      void main(){
        float d = distance(vW, cameraPosition);
        float a = atan(vL.z, vL.y) / 6.2831853 + 0.5;
        float x = vL.x;
        // the glass wall seen from inside the light channel: teal, with a glassy sheen where we see it edge-on
        vec3 nrm = -normalize(vec3(0.0, vL.y, vL.z)), vv = normalize(cameraPosition - vW);
        float sheen = pow(1.0 - abs(dot(nrm, vv)), 3.0);
        vec3 g = vec3(0.010, 0.045, 0.05) + vec3(0.05, 0.17, 0.18) * sheen * exp(-d / 0.5);
        // streaks in the glass along the flow, in dashes that rush past as we move (the speed)
        float lanes = a * 28.0, la = fract(lanes), id = floor(lanes);
        float thin = smoothstep(0.3, 0.5, la) * (1.0 - smoothstep(0.5, 0.7, la));
        float h = fract(sin(id * 91.7) * 4375.85);
        float dash = smoothstep(0.7, 0.95, fract(x * 18.0 + h * 7.0));
        g += vec3(0.06, 0.22, 0.22) * thin * dash * exp(-d / 0.3);
        // the light: the wall glows orange beside each pulse, and faintly everywhere
        float glow = 0.0;
        for (int i = 0; i < ${NB}; i++) glow += bs[i] * exp(-pow((x - bx[i]) / 0.014, 2.0));
        g += o * (0.015 + 0.55 * glow);
        // far ahead the channel closes into a point of light
        g = mix(g, o * 0.85 + vec3(0.2, 0.1, 0.03), smoothstep(0.3, 1.6, d));
        gl_FragColor = vec4(g, 1.0); ${OUT} }`,
  });
  const tmesh = new THREE.Mesh(tg, tm); tmesh.frustumCulled = false; tunnel.add(tmesh);
  // pulses: soft bright blobs in the middle of the channel
  const blobM = new THREE.ShaderMaterial({
    uniforms: { o: { value: rawColor(ORANGE) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 o; varying vec3 vN; varying vec3 vV; void main(){ float c = pow(abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(mix(o, vec3(1.0, 0.9, 0.75), c * 0.6) * c * 1.3, c); }`,
  });
  const blobs = [];
  for (let i = 0; i < NB; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), blobM); b.scale.set(0.004, 0.0024, 0.0024); b.frustumCulled = false; tunnel.add(b); blobs.push(b); }
  W.pulses = (t, cx) => { // cx: the camera's x in the tunnel's frame; pulses run ahead of it (towards -x)
    blobs.forEach((b, i) => {
      const ph = ((i / blobs.length + t * 0.9) % 1), g = sstep(0, 0.2, ph);
      b.position.set(cx - 0.03 - ph * 0.6, 0, 0); b.scale.set(0.009 * g, 0.0022 * g, 0.0022 * g);
      tU.bx.value[i] = b.position.x; tU.bs.value[i] = g;
    });
    tU.t.value = t;
  };

  // ---------- state ----------
  W.open = (k) => {
    const xe = X_TUBE_END + (X_TUBE_OPEN - X_TUBE_END) * clamp(k);
    tube0.scale.x = xe - tube0.position.x;
    tube0End.position.set(xe, ...AX0); gel.position.set(xe - 0.05, ...AX0);
    fibU.uXe.value = xe; W._xe = xe;
    W.spread(W._s ?? 0);
  };
  W.spread = (s) => {
    fibU.uSpread.value = s; W._s = s;
    bundle.forEach((b, i) => { caps[i].position.set(...capPos(b, s, W._xe ?? X_TUBE_END)); });
  };
  W.show = (o) => { tunnel.visible = !!o.tunnel; };
  W.reset = () => {
    W._s = 0; W.open(1); W.spread(1); W.show({ tunnel: false });
    W.focus([40, 0, 0], 140);
    scene.environmentIntensity = 0.9;
  };
  W.near = 0.5; W.far = 8000;
  return W;
}
