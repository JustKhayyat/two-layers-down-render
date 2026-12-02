// Scene 3, layer one: the shear line. The gap between plug and housing; no key (drivers across it);
// a wrong key (too low, too high); the right key (every joint on the line) and the plug turns.
// Then the key as a list of heights: ten depths 0.38 mm apart, 100,000 keys, about 80,000 after the MACS rule.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, RULE, text, line, dot, studio } from "../lib/draw2d.js";
import { D, chamberX, rootY } from "../lib/lock.js";
import { endView } from "../lib/endview.js";
import { chapter, sp, sideCam, seat, setHeight, dim, cross, count, keyProfile, arc, push, unpush } from "../lib/kit.js";

const C = window.CUES;
const T0 = C.sections.layer_one_the.start, END = C.sections.the_idea_is.start;
const TWO_D = C.wholeTrick - 0.1; // from here the key is drawn flat

export default {
  id: "shear-line",
  to: END,
  render(t, S) {
    const { lock, key, wrongKey, fctx: f } = S;
    chapter(f, t, T0, "Layer one: the shear line", 0.35, END);
    const kTint = 1;
    for (const st of lock.stacks) S.tint(st, kTint, kTint);

    if (t < TWO_D + 0.3) {
      S.world = "lock";
      // camera: close on the stacks, then wide enough for the key
      const wide = smooth(t, C.wrongKey2 - 1.0, C.wrongKey2 + 0.4);
      sideCam(S, lerp(0.72, 0.12, wide), lerp(5, 0, wide));

      // ---- pins ----
      if (t < C.wrongKey2) {
        // no key: the stacks start lined up (as if a key had just left), then the springs push them down
        const drop = io(seg(t, C.pushDown - 0.4, C.pushDown + 0.5));
        for (const st of lock.stacks) st.setPins(lerp(setHeight(st), D.REST, drop));
      } else {
        // the wrong key in, then out; then the right key in
        const xw = lerp(-34, 0, io(seg(t, C.wrongKey2 - 0.2, C.wrongKey2 + 1.8))) - 34 * io(seg(t, C.rightKey2 - 0.6, C.rightKey2 + 0.5));
        const xr = lerp(-34, 0, io(seg(t, C.rightKey2 + 0.6, C.rightKey2 + 2.6)));
        const useRight = t > C.rightKey2 + 0.5;
        wrongKey.group.visible = !useRight;
        key.group.visible = useRight;
        wrongKey.group.position.x = xw;
        key.group.position.x = xr;
        seat(S, useRight ? S.BIT : S.WRONG, useRight ? xr : xw);
      }
      // the plug turns once the right key is home
      lock.plug.rotation.x = -0.55 * io(seg(t, C.plugTurns, C.plugTurns + 1.2));

      // ---- the shear line ----
      const kl = smooth(t, C.lookGap + 0.2, C.lookGap + 1.6);
      const a = sp(S, -1.5, D.SHEAR, 0.1), b = sp(S, D.LEN + 1.5, D.SHEAR, 0.1);
      line(f, a.x, a.y, lerp(a.x, b.x, kl), lerp(a.y, b.y, kl), NOISE, 4, kl * (1 - smooth(t, TWO_D - 0.3, TWO_D)));
      const kt = win(t, C.shearLine, C.noKeyIn, 0.5, 0.4);
      text(f, "the shear line", b.x + 18, b.y + 12, { size: 38, color: NOISE, alpha: kt });
      text(f, "nothing may cross it", b.x + 18, b.y + 56, { size: 30, weight: 400, color: SUB, alpha: kt * smooth(t, C.nothingCross, C.nothingCross + 0.5) });

      // ---- what's crossing the line ----
      const ringAt = (st, col, k) => { const p = sp(S, st.x, D.SHEAR, D.PIN_R + 0.2); f.save(); f.globalAlpha = k; f.strokeStyle = col; f.lineWidth = 4; f.beginPath(); f.arc(p.x, p.y, 34, 0, Math.PI * 2); f.stroke(); f.restore(); return p; };
      const kh = win(t, C.halfHalf, C.wrongKey2 - 0.3, 0.4, 0.4);
      if (kh > 0) lock.stacks.forEach((st, i) => ringAt(st, INK, kh * smooth(t, C.halfHalf + i * 0.12, C.halfHalf + 0.3 + i * 0.12)));
      // the plug can't move: an end view with the driver across the line
      const kc = win(t, C.cantMove - 0.3, C.wrongKey2 - 0.2, 0.5, 0.4);
      if (kc > 0) {
        const st = lock.stacks[2];
        const wig = 0.025 * Math.sin(seg(t, C.cantMove, C.cantMove + 1.6) * Math.PI * 4);
        endView(f, 1600, 640, 16, { turn: wig, keyPin: st.keyPin.position.y, keyLen: st.len, driver: st.driver.position.y, alpha: kc });
        text(f, "end view", 1600, 240, { size: 28, weight: 400, color: SUB, align: "center", alpha: kc });
        text(f, "blocked", 1600, 1010, { size: 36, color: INK, align: "center", alpha: kc * smooth(t, C.cantMove + 0.4, C.cantMove + 0.9) });
      }
      // wrong key: too low (driver across), too high (key pin across)
      const kw = win(t, C.tooLow - 0.2, C.rightKey2 - 0.6, 0.4, 0.4);
      if (kw > 0) {
        lock.stacks.forEach((st) => {
          const lowBad = st.driver.position.y < D.SHEAR - 0.06, highBad = st.keyPin.position.y + st.len > D.SHEAR + 0.06;
          if (lowBad) { ringAt(st, ANTI, kw); const q = sp(S, st.x, D.TOWER_TOP + 1.2, 0); text(f, "too low", q.x, q.y, { size: 30, align: "center", color: ANTI, alpha: kw }); }
          const kH = kw * smooth(t, C.tooHigh - 0.2, C.tooHigh + 0.3);
          if (highBad) { ringAt(st, NOISE, kH); const q = sp(S, st.x, -D.R_HOUSE - 1.2, 0); text(f, "too high", q.x, q.y + 30, { size: 30, align: "center", color: NOISE, alpha: kH }); }
        });
      }
      // the right key: each joint lands on the line
      const kj = win(t, C.jointLands - 0.2, TWO_D, 0.3, 0.4);
      if (kj > 0) lock.stacks.forEach((st, i) => {
        const p = sp(S, st.x, D.SHEAR, D.PIN_R + 0.2);
        dot(f, p.x, p.y, 9, INK, kj * smooth(t, C.jointLands + i * 0.45, C.jointLands + 0.3 + i * 0.45));
      });
      const ka = win(t, C.allFive, C.plugTurns + 1.6, 0.3, 0.4);
      const top = sp(S, D.LEN / 2, D.TOWER_TOP + 1.5, 0);
      text(f, "all five on the line", top.x, top.y, { size: 40, align: "center", color: NOISE, alpha: ka });
      const kp = win(t, C.plugTurns + 0.2, TWO_D, 0.4, 0.3);
      if (kp > 0) { const c = sp(S, -4, 0, 0); arc(f, c.x - 40, c.y, 120, -2.4, -0.6, INK, 5, kp); }
    }

    // ---- a key is a list of heights ----
    const k2 = smooth(t, TWO_D - 0.3, TWO_D + 0.3);
    studio(f, k2 * (t < TWO_D + 0.3 ? 1 : 1));
    if (k2 > 0) {
      if (t > TWO_D + 0.3) S.world = null;
      push(f, t, TWO_D, END, 0.05);
      const s = 40, x0 = lerp(300, 150, smooth(t, C.tenDepths - 0.6, C.tenDepths)), yb = 640;
      const kk = smooth(t, TWO_D + 0.1, TWO_D + 0.8) * (1 - smooth(t, C.notAll - 0.4, C.notAll));
      keyProfile(f, x0, yb, s, S.BIT, kk);
      // heights: one bar per cut, from the bottom of the blade to the cut
      const kb = win(t, C.listHeights - 0.3, C.notAll, 0.5, 0.4);
      S.BIT.forEach((d, i) => {
        const x = x0 + chamberX(i) * s, h = (rootY(d) - D.BLADE_BOTTOM) * s;
        const k = kb * smooth(t, C.listHeights - 0.3 + i * 0.15, C.listHeights + 0.2 + i * 0.15);
        line(f, x, yb - 4, x, yb - h + 6, NOISE, 6, k);
        dot(f, x, yb - h, 8, NOISE, k);
        text(f, `${d}`, x, yb - D.BLADE_H * s - 50, { size: 52, align: "center", color: NOISE, alpha: k });
      });
      // ten depths, 0.38 mm apart: a magnified panel of the first cut
      const kd = win(t, C.tenDepths - 0.3, C.fiveCuts + 0.4, 0.5, 0.4);
      if (kd > 0) {
        const xc = x0 + chamberX(0) * s, yc = yb - (rootY(S.BIT[0]) - D.BLADE_BOTTOM) * s;
        const PX = 1500, PY = 560, Z = 105; // panel centre and its scale (px per mm)
        f.save(); f.globalAlpha = kd;
        f.strokeStyle = RULE; f.lineWidth = 2; f.beginPath(); f.arc(xc, yc - 40, 70, 0, Math.PI * 2); f.stroke();
        line(f, xc + 70, yc - 40, PX - 300, PY - 120, RULE, 2, 1);
        f.fillStyle = "#fbfaf6"; f.strokeStyle = RULE; f.beginPath(); f.roundRect(PX - 300, PY - 300, 600, 600, 16); f.fill(); f.stroke();
        f.beginPath(); f.roundRect(PX - 300, PY - 300, 600, 600, 16); f.clip();
        // the blade around cut 1, magnified
        keyProfile(f, PX - chamberX(0) * Z, PY + 6.8 * Z, Z, S.BIT, 1);
        f.restore();
        for (let d = 0; d <= 9; d++) {
          const y = PY + 6.8 * Z - (rootY(d) - D.BLADE_BOTTOM) * Z;
          const k = kd * smooth(t, C.tenDepths - 0.2 + d * 0.06, C.tenDepths + 0.2 + d * 0.06);
          line(f, PX - 230, y, PX + 230, y, d === S.BIT[0] ? NOISE : SUB, d === S.BIT[0] ? 3 : 1.5, k);
          text(f, `${d}`, PX - 245, y + 10, { size: 28, weight: 700, color: d === S.BIT[0] ? NOISE : SUB, align: "right", alpha: k });
        }
        const y0 = PY + 6.8 * Z - (rootY(0) - D.BLADE_BOTTOM) * Z, y1 = PY + 6.8 * Z - (rootY(1) - D.BLADE_BOTTOM) * Z;
        const ks = kd * smooth(t, C.step, C.step + 0.5);
        dim(f, PX + 160, y0, PX + 160, y1, "", ks);
        text(f, "0.38 mm", PX + 180, (y0 + y1) / 2 - 30, { size: 34, color: INK, alpha: ks });
        text(f, "ten depths", PX, PY - 324, { size: 36, align: "center", color: INK, alpha: kd });
      }
      // 10 x 10 x 10 x 10 x 10 = 100,000
      const kn = win(t, C.fiveCuts - 0.2, END, 0.4, 0.4);
      if (kn > 0) {
        const parts = ["10", "×", "10", "×", "10", "×", "10", "×", "10"];
        let x = 960 - 330;
        parts.forEach((p, i) => {
          const k = kn * smooth(t, C.fiveCuts + i * 0.1, C.fiveCuts + 0.3 + i * 0.1);
          text(f, p, x, 880, { size: 60, color: p === "×" ? SUB : INK, alpha: k * (1 - smooth(t, C.notAll - 0.4, C.notAll)) });
          x += p === "×" ? 56 : 92;
        });
        const kh = kn * smooth(t, C.hundredK, C.hundredK + 0.5);
        const total = t < C.eightyK - 0.5 ? "100,000" : count(t, C.eightyK - 0.5, C.eightyK + 0.6, 100000, 79666);
        const ty = lerp(880, 560, smooth(t, C.notAll - 0.4, C.notAll + 0.3));
        const tx = lerp(1360, 960, smooth(t, C.notAll - 0.4, C.notAll + 0.3));
        text(f, (t < C.notAll - 0.4 ? "= " : "") + total, tx, ty, { size: lerp(60, 110, smooth(t, C.notAll - 0.4, C.notAll + 0.3)), weight: 900, align: t < C.notAll - 0.4 ? "left" : "center", alpha: kh });
        text(f, "possible keys", tx, ty + 70, { size: 36, weight: 400, color: SUB, align: "center", alpha: kh * smooth(t, C.notAll, C.notAll + 0.5) });
        text(f, "about 80,000 really used", 960, 760, { size: 40, color: NOISE, align: "center", alpha: kh * smooth(t, C.eightyK + 0.4, C.eightyK + 0.9) });
      }
      // the cliff: a 0 right next to a 9
      const kc = win(t, C.notAll + 0.3, C.eightyK - 0.3, 0.5, 0.4);
      if (kc > 0) {
        const s2 = 34, x1 = 520, yb2 = 1000;
        keyProfile(f, x1, yb2, s2, [5, 0, 9, 4, 6], kc);
        const xa = x1 + chamberX(1) * s2, xb = x1 + chamberX(2) * s2;
        const ya = yb2 - (rootY(0) - D.BLADE_BOTTOM) * s2, ybb = yb2 - (rootY(9) - D.BLADE_BOTTOM) * s2;
        text(f, "0", xa, ya - 26, { size: 40, align: "center", color: INK, alpha: kc });
        text(f, "9", xb, ybb - 26, { size: 40, align: "center", color: INK, alpha: kc });
        const kk2 = kc * smooth(t, C.cliff - 0.2, C.cliff + 0.4);
        cross(f, (xa + xb) / 2, (ya + ybb) / 2 - 10, 26, NOISE, kk2);
        text(f, "too steep for the pins", (xa + xb) / 2 + 60, (ya + ybb) / 2 - 80, { size: 34, color: NOISE, alpha: kk2 });
        text(f, "so neighbouring cuts may differ by 7 steps at most", 960, 340, { size: 38, weight: 400, color: SUB, align: "center", alpha: kk2 });
      }
      unpush(f);
    }
  },
};
