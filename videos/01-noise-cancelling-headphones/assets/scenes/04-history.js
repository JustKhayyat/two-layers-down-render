// Scene 4, the idea is old: a paper timeline the camera pans along, one drawing per date,
// then it pulls back to show the 56 years between the patent and the first headset for sale.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, wave, line, text, dot, studio } from "../lib/draw2d.js";

const C = window.CUES;
const T0 = C.sections.the_idea_is.start, END = C.sections.layer_two_the.start;
const GAP = 1000, Y_ART = 390, Y_YEAR = 770, Y_CAP = 830, Y_LINE = 890;
const CARDS = [
  { cue: C.y1878, year: "1878", cap: "Lord Rayleigh hears spots of silence", art: forks },
  { cue: C.y1933, year: "1933", cap: "Paul Lueg patents the whole idea", art: patent },
  { cue: C.y1953, year: "1953", cap: "RCA: a canceller behind your seat", art: seat },
  { cue: C.y1978, year: "1978", cap: "Amar Bose, Zurich to Boston", art: flight },
  { cue: C.y1986, year: "1986", cap: "Voyager flies around the world nonstop", art: voyager },
  { cue: C.y1989, year: "1989", cap: "The first one on sale. For pilots.", art: headset },
];

function forks(f, x, y, k, t) {
  const ph = t * 4;
  for (const dx of [-110, 110]) {
    // a tuning fork: two tines and a handle
    f.save(); f.globalAlpha = k; f.strokeStyle = INK; f.lineWidth = 7; f.lineCap = "round";
    f.beginPath(); f.moveTo(x + dx - 14, y - 120); f.lineTo(x + dx - 14, y - 20); f.quadraticCurveTo(x + dx, y, x + dx + 14, y - 20); f.lineTo(x + dx + 14, y - 120);
    f.moveTo(x + dx, y - 6); f.lineTo(x + dx, y + 70); f.stroke(); f.restore();
    // its sound, rings spreading out
    for (let i = 0; i < 4; i++) {
      const r = 40 + ((ph * 20 + i * 45) % 180);
      f.save(); f.globalAlpha = k * (1 - r / 220) * 0.7; f.strokeStyle = NOISE; f.lineWidth = 3;
      f.beginPath(); f.arc(x + dx, y - 70, r, dx < 0 ? -0.6 : Math.PI - 0.6, dx < 0 ? 0.6 : Math.PI + 0.6); f.stroke(); f.restore();
    }
  }
  const ks = k * smooth(t, C.forks, C.forks + 0.8);
  for (const dy of [-130, -70, -10]) {
    dot(f, x, y + dy, 9, ANTI, ks, true);
  }
  text(f, "silence", x, y + 40, { size: 28, align: "center", color: ANTI, alpha: ks });
}
function patent(f, x, y, k, t) {
  f.save(); f.globalAlpha = k; f.fillStyle = "#fbfaf6"; f.strokeStyle = "#c9c6bd"; f.lineWidth = 2;
  f.fillRect(x - 180, y - 190, 360, 360); f.strokeRect(x - 180, y - 190, 360, 360); f.restore();
  text(f, "Process of silencing", x, y - 160, { size: 22, weight: 700, align: "center", alpha: k });
  text(f, "sound oscillations", x, y - 132, { size: 22, weight: 700, align: "center", alpha: k });
  const ks = k * smooth(t, C.scheme, C.scheme + 1.2);
  // mic -> amplifier -> loudspeaker, as in the patent drawing
  const yy = y + 10;
  f.save(); f.globalAlpha = ks; f.strokeStyle = INK; f.lineWidth = 3;
  f.beginPath(); f.arc(x - 120, yy, 16, 0, Math.PI * 2); f.stroke();
  f.strokeRect(x - 40, yy - 24, 80, 48);
  f.beginPath(); f.moveTo(x + 100, yy - 14); f.lineTo(x + 120, yy - 14); f.lineTo(x + 145, yy - 34); f.lineTo(x + 145, yy + 34); f.lineTo(x + 120, yy + 14); f.lineTo(x + 100, yy + 14); f.closePath(); f.stroke();
  f.beginPath(); f.moveTo(x - 104, yy); f.lineTo(x - 40, yy); f.moveTo(x + 40, yy); f.lineTo(x + 100, yy); f.stroke();
  f.restore();
  text(f, "amp", x, yy + 8, { size: 22, align: "center", alpha: ks });
  const kw = k * smooth(t, C.silenceEach, C.silenceEach + 1);
  const ph = t * 6;
  wave(f, x - 160, x + 160, yy + 110, (xx) => 22 * Math.sin(xx / 18 - ph), NOISE, 3, kw * 0.8);
  wave(f, x - 160, x + 160, yy + 110, (xx) => -22 * Math.sin(xx / 18 - ph), ANTI, 3, kw * 0.8);
  line(f, x - 160, yy + 110, x + 160, yy + 110, INK, 3, kw);
  const kc = k * smooth(t, C.coanda, C.coanda + 0.6);
  text(f, "Coandă, France: a few weeks earlier", x, y + 215, { size: 26, weight: 400, color: SUB, align: "center", alpha: kc });
}
function seat(f, x, y, k, t) {
  f.save(); f.globalAlpha = k; f.strokeStyle = INK; f.lineWidth = 5; f.lineJoin = "round";
  f.fillStyle = "#3b4a66";
  f.beginPath(); f.moveTo(x - 60, y + 150); f.lineTo(x - 30, y + 150); f.quadraticCurveTo(x - 10, y - 20, x - 40, y - 160);
  f.quadraticCurveTo(x - 70, y - 175, x - 95, y - 150); f.quadraticCurveTo(x - 85, y, x - 60, y + 150); f.closePath(); f.fill(); f.stroke();
  f.beginPath(); f.moveTo(x - 40, y + 120); f.lineTo(x + 120, y + 120); f.lineTo(x + 120, y + 150); f.lineTo(x - 40, y + 150); f.fill(); f.stroke();
  // head and the little speaker behind it
  f.fillStyle = "#ecdcd0"; f.beginPath(); f.arc(x + 20, y - 110, 46, 0, Math.PI * 2); f.fill(); f.stroke();
  f.fillStyle = INK; f.beginPath(); f.arc(x - 62, y - 110, 14, 0, Math.PI * 2); f.fill();
  f.restore();
  const ks = k * smooth(t, C.seats, C.seats + 0.8);
  for (let i = 0; i < 3; i++) {
    const r = 30 + i * 22 + ((t * 30) % 22);
    f.save(); f.globalAlpha = ks * 0.7; f.strokeStyle = ANTI; f.lineWidth = 3;
    f.beginPath(); f.arc(x - 62, y - 110, r, -0.9, 0.9); f.stroke(); f.restore();
  }
}
function flight(f, x, y, k, t) {
  const A = [x - 230, y + 40], B = [x + 230, y + 40], top = y - 170;
  f.save(); f.globalAlpha = k; f.strokeStyle = SUB; f.lineWidth = 3; f.setLineDash([10, 10]);
  f.beginPath(); f.moveTo(...A); f.quadraticCurveTo(x, top, ...B); f.stroke(); f.restore();
  dot(f, A[0], A[1], 9, INK, k); dot(f, B[0], B[1], 9, INK, k);
  text(f, "Zurich", A[0], A[1] + 46, { size: 28, align: "center", alpha: k });
  text(f, "Boston", B[0], B[1] + 46, { size: 28, align: "center", alpha: k });
  const u = io(seg(t, C.zurich, C.landed + 0.5));
  const px = (1 - u) * (1 - u) * A[0] + 2 * u * (1 - u) * x + u * u * B[0];
  const py = (1 - u) * (1 - u) * A[1] + 2 * u * (1 - u) * top + u * u * B[1];
  dot(f, px, py, 12, NOISE, k * smooth(t, C.zurich - 0.2, C.zurich + 0.3));
  const kd = k * win(t, C.drowned, C.landed + 0.2, 0.3, 0.4);
  wave(f, px - 80, px + 80, py - 40, (xx) => 14 * Math.sin(xx / 6 - t * 12), NOISE, 3, kd);
  const kl = k * smooth(t, C.landed, C.landed + 0.8);
  // the plan, sketched on landing: noise plus its opposite
  wave(f, x - 120, x + 120, y + 150, (xx) => 18 * Math.sin(xx / 14 - t * 5), NOISE, 3, kl * 0.8);
  wave(f, x - 120, x + 120, y + 150, (xx) => -18 * Math.sin(xx / 14 - t * 5), ANTI, 3, kl * 0.8);
  line(f, x - 120, y + 150, x + 120, y + 150, INK, 3, kl);
}
function voyager(f, x, y, k, t) {
  f.save(); f.globalAlpha = k; f.strokeStyle = INK; f.lineWidth = 3;
  f.beginPath(); f.arc(x, y, 150, 0, Math.PI * 2); f.stroke();
  f.strokeStyle = "#b9bdc2"; f.lineWidth = 2;
  for (const r of [0.35, 0.7]) { f.beginPath(); f.ellipse(x, y, 150 * r, 150, 0, 0, Math.PI * 2); f.stroke(); }
  f.beginPath(); f.ellipse(x, y, 150, 55, 0, 0, Math.PI * 2); f.stroke();
  f.restore();
  const a = (t - C.y1986) * 0.9;
  const kp = k * smooth(t, C.y1986, C.y1986 + 0.6);
  f.save(); f.globalAlpha = kp; f.strokeStyle = NOISE; f.lineWidth = 3; f.setLineDash([8, 8]);
  f.beginPath(); f.ellipse(x, y, 185, 70, -0.25, 0, Math.PI * 2); f.stroke(); f.restore();
  dot(f, x + 185 * Math.cos(a) * Math.cos(-0.25) - 70 * Math.sin(a) * Math.sin(-0.25), y + 185 * Math.cos(a) * Math.sin(-0.25) + 70 * Math.sin(a) * Math.cos(-0.25), 12, NOISE, kp);
  text(f, "9 days, no refuelling", x, y + 215, { size: 26, weight: 400, color: SUB, align: "center", alpha: kp });
}
function headset(f, x, y, k, t) {
  f.save(); f.globalAlpha = k; f.strokeStyle = INK; f.lineWidth = 14; f.lineCap = "round";
  f.beginPath(); f.arc(x, y - 20, 140, Math.PI * 1.08, Math.PI * 1.92); f.stroke();
  f.fillStyle = "#2a2c2f";
  for (const dx of [-140, 140]) { f.beginPath(); f.ellipse(x + dx, y + 40, 52, 70, 0, 0, Math.PI * 2); f.fill(); }
  f.lineWidth = 8; f.beginPath(); f.moveTo(x - 140, y + 90); f.quadraticCurveTo(x - 120, y + 180, x - 20, y + 170); f.stroke();
  f.fillStyle = INK; f.beginPath(); f.arc(x - 12, y + 170, 14, 0, Math.PI * 2); f.fill();
  f.restore();
  for (let i = 0; i < 3; i++) {
    const r = 80 + ((t * 26 + i * 40) % 120);
    for (const dx of [-140, 140]) {
      f.save(); f.globalAlpha = k * 0.5 * (1 - (r - 80) / 120); f.strokeStyle = ANTI; f.lineWidth = 3;
      f.beginPath(); f.arc(x + dx, y + 40, r, dx < 0 ? Math.PI * 0.6 : -Math.PI * 0.4, dx < 0 ? Math.PI * 1.4 : Math.PI * 0.4); f.stroke(); f.restore();
    }
  }
}

export default {
  id: "history",
  drift: true,
  to: END,
  render(t, S) {
    const { hp, fctx: f } = S;
    hp.rig.visible = false;
    studio(f, 1);
    const fade = Math.min(smooth(t, T0, T0 + 0.6), 1 - smooth(t, END - 0.5, END));
    // pan: centre on the card being talked about
    let focus = -0.6;
    CARDS.forEach((c, i) => { focus = lerp(focus, i, smooth(t, c.cue - 0.6, c.cue + 0.6)); });
    // pull back at "why did it take more than fifty years"
    const back = smooth(t, C.fifty - 0.2, C.fifty + 1.4);
    const zoom = lerp(1, 0.36, back);
    const cxAll = (CARDS.length - 1) * GAP / 2;
    const camX = lerp(focus * GAP, cxAll, back);
    const sx = (wx) => 960 + (wx - camX) * zoom;
    f.save();
    f.globalAlpha = fade;
    // the timeline itself
    const x0 = sx(-GAP), x1 = sx((CARDS.length) * GAP);
    const ly = lerp(Y_LINE, 640, back);
    line(f, x0, ly, x1, ly, INK, 3, fade);
    CARDS.forEach((c, i) => {
      const wx = i * GAP, x = sx(wx);
      if (x < -500 || x > 2420) return;
      // cards away from the centre fade, so the neighbours don't clutter the frame
      const near = back > 0.5 ? 1 : Math.max(0, 1 - Math.abs(x - 960) / 1000);
      const k = fade * smooth(t, c.cue - 0.5, c.cue + 0.3) * Math.max(near, back);
      dot(f, x, ly, 10, i === 1 || i === 5 ? NOISE : INK, fade);
      f.save(); f.translate(x, lerp(Y_ART, 470, back)); f.scale(zoom * 1.35, zoom * 1.35);
      c.art(f, 0, 0, k, t);
      f.restore();
      text(f, c.year, x, lerp(Y_YEAR, 600, back), { size: lerp(84, 64, back), weight: 900, align: "center", alpha: Math.max(k, back * fade) * Math.max(near, back) });
      text(f, c.cap, x, Y_CAP, { size: 34, weight: 400, color: SUB, align: "center", alpha: k * (1 - back) });
    });
    // 1933 to 1989: fifty-six years
    const kb = fade * smooth(t, C.fifty + 0.6, C.fifty + 1.6);
    if (kb > 0) {
      const a = sx(GAP), b = sx(5 * GAP), yb = 740;
      line(f, a, yb, b, yb, NOISE, 4, kb);
      line(f, a, yb - 18, a, yb + 18, NOISE, 4, kb); line(f, b, yb - 18, b, yb + 18, NOISE, 4, kb);
      text(f, "56 years", (a + b) / 2, yb + 64, { size: 48, align: "center", color: NOISE, alpha: kb });
      text(f, "The electronics had to catch up.", 960, 920, { size: 40, align: "center", alpha: fade * smooth(t, C.catchUp, C.catchUp + 0.6) });
    }
    f.restore();
  },
};
