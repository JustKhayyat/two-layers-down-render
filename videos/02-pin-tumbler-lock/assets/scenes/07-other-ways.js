// Scene 7, other ways in: the bump key (Newton's cradle, a split second, turn), the 1928 patent, why it works
// better on precise locks and ignores security pins; master keys (two shear-line heights, Blaze 2003);
// a key read from a photo 30 m away (UC San Diego, 2008).
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, RULE, line, text, dot, studio } from "../lib/draw2d.js";
import { D, spoolGeo, chamberX, rootY } from "../lib/lock.js";
import { chapter, sp, sideCam, seat, card, cross, keyProfile, dim, push, unpush, caption } from "../lib/kit.js";
import { events } from "../events.js";

const C = window.CUES;
const E = events(C);
const T0 = C.sections.other_ways_in.start, END = C.sections.how_burglars_really.start;
const BUMP = [T0, C.patent1928 - 0.2];
const CARD = [C.patent1928 - 0.2, C.noSlow - 0.6];
const BUMP2 = [C.noSlow - 0.6, C.master - 0.3];
const MASTER = [C.master - 0.3, C.pocket - 0.3];
const PHOTO = [C.pocket - 0.3, END];
let spoolG = null;

/** How far the drivers are thrown above their rest by a tap at time c (mm): fast up, spring back. */
const jump = (t, c, slow = 1) => {
  const u = (t - c) / slow;
  if (u < 0 || u > 0.7) return 0;
  return u < 0.12 ? 2.4 * oc(u / 0.12) : 2.4 * (1 - io((u - 0.12) / 0.58));
};

function bumpRig(t, S, taps, turnAt) {
  const { lock, bumpKey } = S;
  bumpKey.group.visible = true;
  const xk = lerp(-34, 0, io(seg(t, E.bumpIn[0], E.bumpIn[1])));
  let knock = 0;
  for (const [c] of taps) knock = Math.max(knock, t >= c - 0.08 && t < c + 0.1 ? Math.sin(((t - c + 0.08) / 0.18) * Math.PI) : 0);
  bumpKey.group.position.x = Math.min(0, xk) + 0.5 * knock;
  seat(S, S.BUMP, Math.min(0, xk));
  let J = 0;
  for (const [c, slow] of taps) J = Math.max(J, jump(t, c, slow));
  const turned = turnAt !== null && t >= turnAt + 0.1;
  lock.stacks.forEach((st) => {
    const rest = st.keyPin.position.y + st.len;
    const thrown = rest + J * (1.05 + 0.08 * st.i);
    st.setPins(st.keyPin.position.y, turned ? Math.max(D.SHEAR + 0.04, thrown) : thrown);
  });
  if (turnAt !== null) lock.plug.rotation.x = -0.55 * io(seg(t, turnAt + 0.08, turnAt + 0.9));
  return J;
}

export default {
  id: "other-ways",
  to: END,
  build() { spoolG = spoolGeo(); },
  render(t, S) {
    const { lock, fctx: f } = S;
    chapter(f, t, T0, "Other ways in", 1, END);
    for (const st of lock.stacks) S.tint(st, 1, 1);

    // ---- the bump key ----
    if (t < BUMP[1] + 0.4) {
      S.world = "lock";
      studio(f, 1 - smooth(t, T0, T0 + 0.5));
      sideCam(S, 0.18, 0);
      const J = bumpRig(t, S, [[E.tap, 1], [C.splitSec - 0.3, 3.2], [E.bumpTurn, 1]], E.bumpTurn);
      const a = sp(S, -1.5, D.SHEAR, 0.1), b = sp(S, D.LEN + 1.5, D.SHEAR, 0.1);
      const clear = J > 1.0 ? 1 : 0;
      line(f, a.x, a.y, b.x, b.y, NOISE, clear ? 6 : 3, 0.9);
      const k9 = win(t, C.bumpKey + 1.4, C.tap, 0.4, 0.3);
      S.BUMP.forEach((d, i) => { const p = sp(S, chamberX(i), D.BLADE_BOTTOM - 1.2, 0); text(f, "9", p.x, p.y + 40, { size: 40, weight: 900, color: NOISE, align: "center", alpha: k9 }); });
      caption(f, "every cut at the deepest depth", 1010, { size: 36, align: "center", alpha: k9 });
      text(f, "tap", sp(S, -30, 0, 0).x, sp(S, -30, 0, 0).y - 40, { size: 44, weight: 900, color: NOISE, align: "center", alpha: win(t, C.tap, C.kick, 0.2, 0.3) });
      caption(f, "for a split second, the line is clear", 1010, { size: 36, align: "center", color: NOISE, alpha: win(t, C.splitSec, C.turnMoment - 0.2, 0.3, 0.3) });
      caption(f, "turn at that moment", 1010, { size: 36, align: "center", alpha: win(t, C.turnMoment, BUMP[1], 0.3, 0.3) });
      // Newton's cradle, top right
      const kn = win(t, C.cradle - 0.3, C.turnMoment, 0.4, 0.4);
      if (kn > 0) {
        const cx = 520, cy = 330, r = 26, n = 5;
        const ph = ((t - C.cradle) * 1.6) % 2;
        const swingL = ph < 1 ? -Math.max(0, Math.sin(ph * Math.PI)) : 0;
        const swingR = ph >= 1 ? Math.max(0, Math.sin((ph - 1) * Math.PI)) : 0;
        line(f, cx - 160, cy - 140, cx + 160, cy - 140, INK, 4, kn);
        for (let i = 0; i < n; i++) {
          const a = i === 0 ? swingL * 0.6 : i === n - 1 ? swingR * 0.6 : 0;
          const px = cx + (i - 2) * 2 * r, hx = px + Math.sin(a) * 140, hy = cy - 140 + Math.cos(a) * 140;
          line(f, px, cy - 140, hx, hy, SUB, 2, kn);
          dot(f, hx, hy, r, i === n - 1 ? ANTI : i === 0 ? NOISE : "#9aa0a6", kn);
        }
        text(f, "like a Newton's cradle", cx, cy + 70, { size: 30, weight: 400, color: SUB, align: "center", alpha: kn });
      }
    }

    // ---- the 1928 patent, and the strange part ----
    if (t >= CARD[0] && t < CARD[1] + 0.4) {
      const k = win(t, CARD[0], CARD[1] + 0.4, 0.4, 0.4);
      studio(f, 1);
      push(f, t, CARD[0], CARD[1], 0.05);
      card(f, 460, 250, 1000, 330, k);
      text(f, "US patent 1,667,223, Hiram R. Simpson, 1928", 960, 330, { size: 32, weight: 400, color: SUB, align: "center", alpha: k });
      text(f, "“a few taps upon the end of the slug key”", 960, 430, { size: 48, align: "center", alpha: k });
      text(f, "so a locksmith can open a lock when the keys are lost", 960, 500, { size: 30, weight: 400, color: SUB, align: "center", alpha: k });
      const ks = k * smooth(t, C.betterExpensive - 0.2, C.betterExpensive + 0.4);
      text(f, "works better on precise, expensive locks", 960, 720, { size: 46, color: NOISE, align: "center", alpha: ks });
      text(f, "tight parts carry the tap cleanly", 960, 780, { size: 32, weight: 400, color: SUB, align: "center", alpha: ks });
    }

    unpush(f);
    // ---- bumping ignores security pins ----
    if (t >= BUMP2[0] && t < BUMP2[1] + 0.4) {
      S.world = "lock";
      sideCam(S, 0.35, 2);
      for (const i of [1, 3]) lock.stacks[i].setDriverGeo(spoolG, D.DRIVER);
      S.bumpKey.group.visible = true;
      bumpRig(t, S, [[E.tap2, 1.4]], null);
      S.bumpKey.group.position.x = 0;
      const a = sp(S, -1.5, D.SHEAR, 0.1), b = sp(S, D.LEN + 1.5, D.SHEAR, 0.1);
      line(f, a.x, a.y, b.x, b.y, NOISE, 3, 0.9);
      for (const i of [1, 3]) { const p = sp(S, chamberX(i), D.TOWER_TOP + 1.2, 0); text(f, "spool", p.x, p.y, { size: 30, color: ANTI, align: "center", alpha: 1 }); }
      caption(f, "security pins jump just the same", 1010, { size: 38, align: "center", alpha: smooth(t, C.noSlow, C.noSlow + 0.5) });
      studio(f, win(t, BUMP2[0] - 0.3, BUMP2[0] + 0.4, 0.3, 0.3));
    }

    // ---- master keys: two shear-line heights ----
    if (t >= MASTER[0] && t < MASTER[1] + 0.4) {
      const k = win(t, MASTER[0], MASTER[1] + 0.4, 0.4, 0.4);
      studio(f, 1);
      push(f, t, MASTER[0], MASTER[1], 0.05);
      const s = 34, X = 640, Ysh = 520; // one stack, drawn big: housing above the line, plug below
      f.save(); f.globalAlpha = k;
      f.fillStyle = "#e6d3a6"; f.fillRect(X - 150, Ysh - 420, 300, 420);
      f.fillStyle = "#efe0bb"; f.fillRect(X - 150, Ysh, 300, 300);
      f.fillStyle = "#8f7448"; f.fillRect(X - D.PIN_R * s, Ysh - 400, 2 * D.PIN_R * s, 680);
      f.restore();
      const W = 2 * D.STEP; // a master wafer two steps thick
      const keyLen = 5.0, waf = W, drv = D.DRIVER;
      // your key: the key pin's top on the line. master key: cut deeper by the wafer, so the wafer's top lands on the line.
      const useMaster = io(seg(t, C.moreLines + 0.2, C.moreLines + 1.4)) * (1 - io(seg(t, C.design + 1.6, C.design + 2.6)));
      const kb = -keyLen - W * useMaster; // key pin bottom, mm relative to the line: the master key's cut is one wafer deeper
      const P = (ymm) => Ysh - ymm * s;
      const rect = (y0, h, col, a2) => { f.save(); f.globalAlpha = k * a2; f.fillStyle = col; f.fillRect(X - D.PIN_R * s + 3, P(y0 + h), 2 * D.PIN_R * s - 6, h * s); f.restore(); };
      rect(kb, keyLen, NOISE, 1);
      rect(kb + keyLen, waf, INK, smooth(t, C.disc - 0.2, C.disc + 0.4));
      rect(kb + keyLen + waf * smooth(t, C.disc - 0.2, C.disc + 0.4), drv, ANTI, 1);
      line(f, X - 200, Ysh, X + 200, Ysh, NOISE, 4, k);
      text(f, "the shear line", X - 220, Ysh + 12, { size: 30, color: NOISE, align: "right", alpha: k });
      text(f, "master wafer", X + 220, P(kb + keyLen + waf / 2) + 10, { size: 30, color: INK, alpha: k * smooth(t, C.disc, C.disc + 0.5) });
      const lab = useMaster > 0.5 ? "master key: the wafer's top on the line" : "your key: the key pin's top on the line";
      text(f, lab, X, 920, { size: 38, align: "center", alpha: k * smooth(t, C.moreLines - 0.2, C.moreLines + 0.3) });
      text(f, "two heights open it", X, 980, { size: 34, weight: 400, color: SUB, align: "center", alpha: k * smooth(t, C.design, C.design + 0.5) });
      // Blaze, 2003
      const kc = k * smooth(t, C.y2003 - 0.3, C.y2003 + 0.3);
      card(f, 1080, 300, 680, 420, kc);
      text(f, "Matt Blaze, 2003", 1420, 380, { size: 34, weight: 400, color: SUB, align: "center", alpha: kc });
      text(f, "From one lock and its own key:", 1420, 470, { size: 34, align: "center", alpha: kc });
      text(f, "the building's master key,", 1420, 520, { size: 34, align: "center", alpha: kc });
      text(f, "in a few minutes", 1420, 600, { size: 46, color: NOISE, align: "center", alpha: kc * smooth(t, C.fewMinutes - 0.2, C.fewMinutes + 0.4) });
      text(f, "with a few blank keys and a file", 1420, 660, { size: 30, weight: 400, color: SUB, align: "center", alpha: kc * smooth(t, C.fewMinutes, C.fewMinutes + 0.5) });
    }

    unpush(f);
    // ---- a key read from a photo ----
    if (t >= PHOTO[0]) {
      const k = Math.min(smooth(t, PHOTO[0], PHOTO[0] + 0.5), 1 - smooth(t, END - 0.4, END));
      studio(f, 1);
      // a long-lens view: a table, a key on it, a viewfinder
      f.save(); f.globalAlpha = k;
      f.fillStyle = "#cdb89a"; f.fillRect(360, 260, 1200, 560);
      f.restore();
      const zoom = io(seg(t, C.y2008, C.thirtyM));
      const s = lerp(16, 34, zoom), x0 = 960 - 12 * s, yb = 540 + 4 * s;
      keyProfile(f, x0, yb, s, S.BIT, k, { fill: "#d6d4cc" });
      f.save(); f.globalAlpha = k; f.strokeStyle = "#f1f2f0"; f.lineWidth = 4;
      for (const [cx, cy, dx, dy] of [[380, 280, 1, 1], [1540, 280, -1, 1], [380, 800, 1, -1], [1540, 800, -1, -1]]) {
        f.beginPath(); f.moveTo(cx, cy + dy * 60); f.lineTo(cx, cy); f.lineTo(cx + dx * 60, cy); f.stroke();
      }
      f.restore();
      text(f, "30 m away", 1500, 780, { size: 34, color: "#f1f2f0", align: "right", alpha: k * smooth(t, C.thirtyM - 0.3, C.thirtyM + 0.3) });
      // reading the cuts
      const kr = k * smooth(t, C.thirtyM - 0.6, C.thirtyM + 0.6);
      S.BIT.forEach((d, i) => {
        const x = x0 + chamberX(i) * s, y = yb - (rootY(d) - D.BLADE_BOTTOM) * s;
        dot(f, x, y, 7, NOISE, kr);
        text(f, `${d}`, x, yb - D.BLADE_H * s - 30, { size: 44, weight: 900, color: NOISE, align: "center", alpha: kr });
      });
      text(f, "UC San Diego, 2008: keys decoded from photos", 960, 900, { size: 36, align: "center", alpha: k * smooth(t, C.y2008, C.y2008 + 0.5) });
      text(f, "good enough to cut a copy", 960, 960, { size: 34, weight: 400, color: SUB, align: "center", alpha: k * smooth(t, C.copy, C.copy + 0.5) });
    }
  },
};
