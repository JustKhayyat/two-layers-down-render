// Set kit: daylight and night for outdoor worlds. Day uses a real sky (Poly Haven HDRI "kloofendal_48d_partly_cloudy",
// CC0) for both the picture behind and the light, turned so its sun sits where the scene wants it; a shadow-casting
// sun is lined up with it. Night is a gradient sky with a dim cool fill.
import { THREE, makeSun, deg, studioEnv } from "./core.js";
import { A } from "./load.js";

/** Brightest direction in an equirectangular HDR texture: [azimuth (rad, 0 = +z... see below), elevation (rad)]. */
function sunOf(tex) {
  const { data, width, height } = tex.image;
  const half = data instanceof Uint16Array;
  const get = (i) => (half ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]);
  let best = -1, bi = 0;
  const step = 4; // channels RGBA
  for (let y = 0; y < height / 2; y += 2) for (let x = 0; x < width; x += 2) {
    const i = (y * width + x) * step, l = get(i) + get(i + 1) + get(i + 2);
    if (l > best) { best = l; bi = y * width + x; }
  }
  const u = (bi % width) / width, v = Math.floor(bi / width) / height;
  // three.js equirect: u = atan(dir.z, dir.x) / 2π + 0.5, v = asin(dir.y) / π + 0.5 (v measured from the bottom in UV,
  // but the image rows run top-down), so the elevation is (0.5 - v) * π.
  const phi = (u - 0.5) * 2 * Math.PI, el = (0.5 - v) * Math.PI;
  return { phi, el };
}

/**
 * Daylight. sunAz: the compass direction the sun should come from, degrees in scene terms (0 = from +z, 90 = from +x).
 * Returns { sun, hemi, setExposure }.
 */
export function daySky(scene, renderer, o = {}) {
  const hdr = A.hdr.day, img = A.img.sky;
  const s = sunOf(hdr);
  // direction of the HDR's sun in three's equirect convention
  const dir0 = new THREE.Vector3(Math.cos(s.el) * Math.cos(s.phi), Math.sin(s.el), Math.cos(s.el) * Math.sin(s.phi));
  const az0 = Math.atan2(dir0.x, dir0.z); // 0 = +z
  const want = deg(o.sunAz ?? 70);
  const rotY = want - az0; // rotating the sky by rotY about y moves the sun to the wanted azimuth
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentRotation = new THREE.Euler(0, rotY, 0);
  img.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = img;
  scene.backgroundRotation = new THREE.Euler(0, rotY, 0);
  scene.backgroundIntensity = o.bg ?? 1.0;
  scene.environmentIntensity = o.env ?? 0.9;
  const sd = new THREE.Vector3(Math.sin(want) * Math.cos(s.el), Math.sin(o.sunEl ? deg(o.sunEl) : s.el), Math.cos(want) * Math.cos(s.el));
  const sun = makeSun(scene, sd.toArray(), 0xfff0dc, o.sun ?? 2.4, o.map ?? 2048);
  const hemi = new THREE.HemisphereLight(0xdfe9f5, 0x8a8478, o.hemi ?? 0.35);
  scene.add(hemi);
  if (o.fog !== false) scene.fog = new THREE.Fog(o.fogColor ?? 0xc9d6e2, o.fogNear ?? 600, o.fogFar ?? 4200);
  return { sun, hemi, rotY };
}

/** A night sky: deep blue gradient, a cool moon light, a dim env so metal and glass still read. */
export function nightSky(scene, renderer, o = {}) {
  const c = document.createElement("canvas"); c.width = 8; c.height = 256;
  const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#0b1322"); g.addColorStop(0.45, "#1a2740"); g.addColorStop(0.5, "#2c3550"); g.addColorStop(1, "#141a26");
  x.fillStyle = g; x.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = t;
  scene.environment = studioEnv(renderer, 0.12);
  scene.environmentIntensity = o.env ?? 0.35;
  const moon = makeSun(scene, o.moonDir ?? [-0.4, 0.8, 0.5], 0x9fb4d8, o.moon ?? 0.6, 2048);
  const hemi = new THREE.HemisphereLight(0x3a4a6a, 0x1a1712, 0.35);
  scene.add(hemi);
  scene.fog = new THREE.Fog(0x1a2238, o.fogNear ?? 300, o.fogFar ?? 2500);
  return { sun: moon, hemi };
}
