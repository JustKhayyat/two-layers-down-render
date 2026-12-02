// Scene 4, the idea is old: a paper timeline the camera pans along, one drawing per date.
// 411 BC three-toothed keys; wooden pin locks (still in Cairo in the 1800s); Bramah's 1784 lock and his sign;
// Hobbs in 1851; the "rogues" line from the 1853 book; Yale 1844 and 1865; still on most doors today.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, RULE, line, text, dot, studio, measure } from "../lib/draw2d.js";
import { card, keyProfile } from "../lib/kit.js";
import { D } from "../lib/lock.js";

const C = window.CUES;
const T0 = C.sections.the_idea_is.start, END = C.sections.layer_two_the.start;
const GAP = 1000, Y_ART = 400, Y_YEAR = 790, Y_CAP = 850, Y_LINE = 905;
const WOOD = "#b88a55", WOOD_D = "#8a6238", BRONZE = "#a77c45";

function greekKey(f, x, y, k, t) {
  // a Laconian key: a bronze rod bent at the end, with three teeth
  f.save(); f.globalAlpha = k; f.strokeStyle = BRONZE; f.lineWidth = 16; f.lineCap = "round"; f.lineJoin = "round";
  f.beginPath(); f.moveTo(x - 230, y - 40); f.lineTo(x + 120, y - 40); f.lineTo(x + 120, y + 70); f.stroke();
  f.beginPath(); f.arc(x - 250, y - 40, 26, 0, Math.PI * 2); f.lineWidth = 10; f.stroke();
  const kt = smooth(t, C.threeTeeth, C.threeTeeth + 0.6);
  f.lineWidth = 12;
  for (let i = 0; i < 3; i++) {
    f.strokeStyle = kt > 0.5 ? NOISE : BRONZE;
    f.beginPath(); f.moveTo(x + 120, y + 70 - i * 0); f.lineTo(x + 120 + 30 + i * 26, y + 70 - 0); f.stroke();
    f.beginPath(); f.moveTo(x + 150 + i * 26, y + 70); f.lineTo(x + 150 + i * 26, y + 105 + (i % 2) * 18); f.stroke();
  }
  f.restore();
  text(f, "three teeth", x + 190, y + 170, { size: 30, color: NOISE, align: "center", alpha: k * kt });
}
function woodLock(f, x, y, k, t) {
  // a wooden bolt with three holes; three pins in the case above drop into them; a peg key lifts them out
  const lift = io(seg(t, C.woodPins + 1.4, C.woodPins + 2.6)) * (1 - io(seg(t, C.cairo + 2.5, C.cairo + 3.0)));
  const slide = io(seg(t, C.woodPins + 3.0, C.woodPins + 4.2)) * (1 - io(seg(t, C.cairo + 2.0, C.cairo + 2.6)));
  const keyIn = io(seg(t, C.woodPins + 0.2, C.woodPins + 1.3));
  f.save(); f.globalAlpha = k;
  // the case
  f.fillStyle = WOOD_D; f.fillRect(x - 260, y - 190, 400, 120);
  // the bolt (slides right when the pins are lifted)
  const bx = x - 300 + slide * 120;
  f.fillStyle = WOOD; f.fillRect(bx, y - 70, 560, 90);
  f.strokeStyle = WOOD_D; f.lineWidth = 3; f.strokeRect(bx, y - 70, 560, 90);
  // the pins: drop into the bolt's holes until lifted
  for (let i = 0; i < 3; i++) {
    const px = x - 180 + i * 90;
    f.fillStyle = "#6f4c2a"; f.fillRect(px - 14, y - 160 - lift * 30 + 30, 28, 110);
  }
  // the key: a flat stick with three pegs, pushed into the hollow bolt, then lifted
  const kx = lerp(x + 420, x - 220, keyIn) + slide * 120;
  f.fillStyle = "#d7b27a"; f.fillRect(kx, y - 4 - lift * 30, 420, 18);
  for (let i = 0; i < 3; i++) f.fillRect(kx + 26 + i * 90, y - 30 - lift * 30, 20, 30);
  f.restore();
  text(f, "pins", x - 290, y - 120, { size: 28, color: SUB, align: "right", alpha: k });
  text(f, "bolt", x - 320, y - 10, { size: 28, color: SUB, align: "right", alpha: k });
  text(f, "key", kx + 440, y + 12 - lift * 30, { size: 28, color: SUB, alpha: k * keyIn });
}
function bramahSign(f, x, y, k, t) {
  // a shop window with the sign
  f.save(); f.globalAlpha = k;
  f.fillStyle = "#e6ebee"; f.fillRect(x - 330, y - 230, 660, 420);
  f.strokeStyle = INK; f.lineWidth = 8; f.strokeRect(x - 330, y - 230, 660, 420);
  line(f, x, y - 230, x, y - 120, INK, 4, 1);
  f.restore();
  const ks = k * smooth(t, C.sign - 0.2, C.sign + 0.5);
  card(f, x - 270, y - 150, 540, 280, ks);
  const lines = ["The artist who can make an instrument", "that will pick or open this lock shall", "receive 200 guineas the moment", "it is produced."];
  lines.forEach((s, i) => text(f, s, x, y - 90 + i * 44, { size: 26, weight: 400, align: "center", alpha: ks }));
  const kg = k * smooth(t, C.guineas, C.guineas + 0.5);
  const wl = measure(f, lines[2], 26, 400), w0 = measure(f, "receive ", 26, 400), wg = measure(f, "200 guineas", 26, 400);
  const gx = x - wl / 2 + w0;
  f.save(); f.globalAlpha = kg; f.strokeStyle = NOISE; f.lineWidth = 4; f.beginPath(); f.roundRect(gx - 8, y - 2 - 30, wg + 16, 42, 8); f.stroke(); f.restore();
  text(f, "the sign, as quoted in 1851", x, y + 230, { size: 24, weight: 400, color: SUB, align: "center", alpha: ks });
  const kd = k * smooth(t, C.decades, C.decades + 0.6);
  text(f, "for decades, nobody did", x, y + 268, { size: 30, color: INK, align: "center", alpha: kd });
}
function hobbs(f, x, y, k, t) {
  const rows = [
    [C.chubb, "Chubb's detector lock", "25 minutes"],
    [C.hours51 - 0.2, "Bramah's lock", "51 hours, over 16 days"],
    [C.paidUp - 0.2, "Bramah's firm pays 200 guineas", "under protest"],
  ];
  rows.forEach(([c, a, b], i) => {
    const kr = k * smooth(t, c, c + 0.5);
    const yy = y - 150 + i * 120;
    dot(f, x - 330, yy - 10, 9, i === 2 ? INK : NOISE, kr);
    text(f, a, x - 300, yy, { size: 34, weight: 400, alpha: kr });
    text(f, b, x - 300, yy + 46, { size: 40, weight: 700, color: i === 2 ? INK : NOISE, alpha: kr });
  });
}
function quote(f, x, y, k, t) {
  card(f, x - 380, y - 230, 760, 400, k);
  text(f, "“", x - 330, y - 110, { size: 140, weight: 900, color: NOISE, alpha: k });
  const lines = ["Rogues are very keen in their", "profession, and know already", "much more than we can", "teach them."];
  lines.forEach((s, i) => text(f, s, x - 250, y - 120 + i * 62, { size: 44, weight: 700, alpha: k * smooth(t, C.rogues - 0.3 + i * 0.25, C.rogues + 0.2 + i * 0.25) }));
  text(f, "A. C. Hobbs, Locks and Safes, 1853", x - 250, y + 140, { size: 26, weight: 400, color: SUB, alpha: k });
}
function patent(title, num, draw) {
  return (f, x, y, k, t) => {
    card(f, x - 230, y - 250, 460, 460, k);
    text(f, title, x, y - 200, { size: 24, weight: 700, align: "center", alpha: k });
    text(f, num, x, y - 168, { size: 22, weight: 400, color: SUB, align: "center", alpha: k });
    draw(f, x, y, k, t);
  };
}
function yale1844(f, x, y, k, t) {
  // the 1844 drawing: a round tumbler with spring-pressed pins of different lengths
  f.save(); f.globalAlpha = k; f.strokeStyle = INK; f.lineWidth = 3;
  f.beginPath(); f.arc(x, y + 40, 120, 0, Math.PI * 2); f.stroke();
  f.beginPath(); f.arc(x, y + 40, 70, 0, Math.PI * 2); f.stroke();
  const L = [40, 64, 30, 56, 46];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.33;
    const r0 = 70 - L[i] * 0.5, r1 = 70 + 30;
    f.strokeStyle = i === 2 ? NOISE : INK; f.lineWidth = 9;
    f.beginPath(); f.moveTo(x + Math.cos(a) * r0, y + 40 + Math.sin(a) * r0); f.lineTo(x + Math.cos(a) * r1, y + 40 + Math.sin(a) * r1); f.stroke();
  }
  f.restore();
}
function yale1865(f, x, y, k, t) {
  keyProfile(f, x - 190, y + 90, 14, [3, 6, 2, 8, 4], k, { fill: "#ecebe6" });
  f.save(); f.globalAlpha = k; f.strokeStyle = INK; f.lineWidth = 3;
  f.beginPath(); f.arc(x - 230, y + 30, 50, 0, Math.PI * 2); f.stroke(); f.restore();
  text(f, "a thin, flat key", x, y + 150, { size: 26, color: NOISE, align: "center", alpha: k * smooth(t, C.flatKey, C.flatKey + 0.5) });
}
function today(f, x, y, k, t) {
  f.save(); f.globalAlpha = k;
  f.fillStyle = "#2f4548"; f.fillRect(x - 120, y - 230, 240, 430);
  f.fillStyle = "#c09a5b"; f.beginPath(); f.arc(x + 75, y - 10, 13, 0, Math.PI * 2); f.fill();
  f.beginPath(); f.arc(x + 75, y + 40, 15, 0, Math.PI * 2); f.fill();
  f.strokeStyle = "#eeebe4"; f.lineWidth = 16; f.strokeRect(x - 128, y - 238, 256, 446);
  f.restore();
}

const CARDS = [
  { cue: C.y411, year: "411 BC", cap: "A Greek comedy jokes about secret keys", art: greekKey },
  { cue: C.woodPins - 0.4, year: "Wooden pin locks", cap: "Still on doors in Cairo in the 1800s", art: woodLock },
  { cue: C.y1784, year: "1784", cap: "Joseph Bramah patents his lock", art: bramahSign },
  { cue: C.y1851, year: "1851", cap: "Alfred Hobbs, in London for the Great Exhibition", art: hobbs },
  { cue: C.secretPointless, year: "1853", cap: "Hobbs's book on locks", art: quote },
  { cue: C.y1844 - 0.4, year: "1844", cap: "Linus Yale: pins that must line up", art: patent("Door Lock", "US patent 3,630", yale1844) },
  { cue: C.y1865, year: "1865", cap: "Linus Yale Jr.: the cylinder lock", art: patent("Improvement in Locks", "US patent 48,475", yale1865) },
  { cue: C.stillOn - 0.3, year: "Today", cap: "Still on most front doors", art: today },
];

export default {
  id: "history",
  drift: true,
  to: END,
  render(t, S) {
    const { fctx: f } = S;
    S.world = null;
    studio(f, 1);
    const fade = Math.min(smooth(t, T0, T0 + 0.6), 1 - smooth(t, END - 0.5, END));
    let focus = -0.6;
    CARDS.forEach((c, i) => { focus = lerp(focus, i, smooth(t, c.cue - 0.7, c.cue + 0.5)); });
    const sx = (wx) => 960 + (wx - focus * GAP);
    f.save();
    f.globalAlpha = fade;
    line(f, sx(-GAP), Y_LINE, sx(CARDS.length * GAP), Y_LINE, INK, 3, fade);
    CARDS.forEach((c, i) => {
      const x = sx(i * GAP);
      if (x < -600 || x > 2520) return;
      const near = Math.max(0, 1 - Math.abs(x - 960) / 1000);
      const k = fade * smooth(t, c.cue - 0.5, c.cue + 0.3) * near;
      dot(f, x, Y_LINE, 10, i === 6 ? NOISE : INK, fade);
      c.art(f, x, Y_ART, k, t);
      text(f, c.year, x, Y_YEAR, { size: 76, weight: 900, align: "center", alpha: k });
      text(f, c.cap, x, Y_CAP, { size: 34, weight: 400, color: SUB, align: "center", alpha: k });
    });
    f.restore();
  },
};
