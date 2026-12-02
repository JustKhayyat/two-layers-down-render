// Scene 6, security pins: the line-up (standard, spool, serrated, mushroom) and Yale's 1865 "notched pins";
// a spool in the cutaway: false set, counter-rotation, ease off and through; a serrated pin's fake clicks;
// twisting pins and a side bar; a stopwatch: ten minutes against an expert picker.
import { seg, io, oc, lerp, win, smooth, placeCamera } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, RULE, line, text, dot, studio, label } from "../lib/draw2d.js";
import { D, spoolGeo, serratedGeo } from "../lib/lock.js";
import { endView } from "../lib/endview.js";
import { chapter, sp, sideCam, setHeight, clickMark, arc, card, push, unpush } from "../lib/kit.js";
import { events } from "../events.js";

const C = window.CUES;
const E = events(C);
const T0 = C.sections.security_pins.start, END = C.sections.other_ways_in.start;
const LINEUP = [T0, C.waistCatches - 1.0];
const SPOOL = [C.waistCatches - 1.0, C.serrated - 0.4];
const SERR = [C.serrated - 0.4, C.expensive - 0.3];
const HIGH = [C.expensive - 0.3, C.noneOf - 0.2];
const NAMES = ["standard", "spool", "serrated", "mushroom"];
let spoolG = null, serrG = null;
const SPOOL_LEN = D.DRIVER;

export default {
  id: "security-pins",
  to: END,
  build() { spoolG = spoolGeo(); serrG = serratedGeo(); },
  render(t, S) {
    const { lock, tension, pick, lineup, lineupPins, camera, fctx: f } = S;
    chapter(f, t, T0, "Layer two: security pins", 1, END);
    for (const st of lock.stacks) S.tint(st, 1, 1);

    // ---- the line-up ----
    if (t < LINEUP[1] + 0.4) {
      S.world = "lock";
      lock.group.visible = false;
      lineup.visible = true;
      const focus = io(seg(t, C.spool - 0.3, C.spool + 1.0));
      const zoom = io(seg(t, C.waist - 0.3, C.waist + 0.8));
      const px = lerp(0, lineupPins[1].position.x, focus);
      camera.position.set(px, lerp(6, 4, zoom), lerp(31, 18, zoom));
      camera.lookAt(px, 2.1, 0);
      camera.updateMatrixWorld();
      lineupPins.forEach((m, i) => { m.rotation.y = t * 0.6 + i; m.visible = i === 1 || focus < 0.99; });
      studio(f, 1 - smooth(t, T0, T0 + 0.5));
      lineupPins.forEach((m, i) => {
        const p = sp({ lock: { group: lineup }, camera }, m.position.x, -0.8, 0);
        const k = smooth(t, T0 + 0.6 + i * 0.25, T0 + 1.0 + i * 0.25) * (i === 1 ? 1 : 1 - focus);
        text(f, NAMES[i], p.x, p.y + 50, { size: 36, align: "center", color: i === 1 && focus > 0.5 ? NOISE : INK, alpha: k * (1 - zoom) });
      });
      // Yale, 1865: notched pins
      const kc = win(t, C.patent1865 - 0.2, C.spool - 0.2, 0.5, 0.4);
      card(f, 1300, 790, 560, 230, kc);
      text(f, "US patent 48,475, Linus Yale Jr., 1865", 1580, 850, { size: 26, weight: 400, color: SUB, align: "center", alpha: kc });
      text(f, "pins notched", 1580, 920, { size: 46, align: "center", color: NOISE, alpha: kc * smooth(t, C.notched - 0.2, C.notched + 0.4) });
      text(f, "to make picking harder", 1580, 970, { size: 34, weight: 400, align: "center", alpha: kc * smooth(t, C.notched, C.notched + 0.5) });
      const kw = win(t, C.waist, LINEUP[1], 0.5, 0.3);
      if (kw > 0) {
        const p = sp({ lock: { group: lineup }, camera }, lineupPins[1].position.x + D.PIN_R * 0.62, SPOOL_LEN / 2, 0);
        label(f, "a narrow waist", p.x, p.y, p.x + 360, p.y - 80, kw, { align: "left", color: NOISE });
        text(f, "like a cotton reel", p.x + 360, p.y - 20, { size: 32, weight: 400, color: SUB, alpha: kw * smooth(t, C.reel, C.reel + 0.5) });
      }
    }

    // ---- the spool in the cutaway ----
    if (t >= SPOOL[0] && t < SPOOL[1] + 0.4) {
      S.world = "lock";
      studio(f, win(t, SPOOL[0] - 0.3, SPOOL[0] + 0.4, 0.3, 0.3));
      sideCam(S, 0.5, 4);
      tension.group.visible = pick.group.visible = true;
      const st = lock.stacks[2];
      st.setDriverGeo(spoolG, SPOOL_LEN);
      // stage 1: lift until the bottom flange clears the line, the waist sits in the gap (false set)
      const base = setHeight(st); // key pin bottom when the joint is on the line
      const k1 = io(seg(t, C.waistCatches, C.further + 0.2));
      const k2 = io(seg(t, C.backwards, C.backwards + 1.6)); // lifting the spool tips the plug back
      const k3 = io(seg(t, C.dropping - 0.2, E.spoolThrough)); // eased tension: it slides through and sets
      const falseLift = 2.1; // driver bottom below the line by this much at the false set
      let keyB = lerp(D.REST, base - falseLift, k1);
      keyB = lerp(keyB, base - falseLift * 0.45, k2);
      keyB = lerp(keyB, base + 0.05, k3);
      const set = t >= E.spoolThrough;
      st.setPins(set ? lerp(base + 0.05, D.REST, io(seg(t, E.spoolThrough + 0.3, E.spoolThrough + 0.9))) : keyB, set ? D.SHEAR + 0.04 : undefined);
      pick.group.position.set(st.x, set ? st.keyPin.position.y : keyB, 0);
      // the plug's turn (end view): a normal hair, then the false set's bigger turn, then pushed back
      let turn = lerp(0.02, 0.16, io(seg(t, C.further - 0.2, C.further + 0.6)));
      turn = lerp(turn, 0.07, k2);
      turn = lerp(turn, 0.05, k3);
      lock.plug.rotation.x = -turn * 0.3;
      const a = sp(S, -1.5, D.SHEAR, 0.1), b = sp(S, D.LEN + 1.5, D.SHEAR, 0.1);
      line(f, a.x, a.y, b.x, b.y, NOISE, 3, 0.9);
      const kE = win(t, SPOOL[0] + 0.3, SPOOL[1] + 0.2, 0.5, 0.4);
      endView(f, 1610, 600, 15, { turn, keyPin: st.keyPin.position.y, keyLen: st.len, driver: st.driver.position.y, spool: true, alpha: kE });
      text(f, "end view", 1610, 220, { size: 28, weight: 400, color: SUB, align: "center", alpha: kE });
      const kf = win(t, C.further, C.backwards - 0.2, 0.4, 0.4);
      text(f, "a false set", 1610, 1000, { size: 40, color: NOISE, align: "center", alpha: kf });
      text(f, "it turns further, but nothing is set", 960, 990, { size: 34, weight: 400, align: "center", alpha: kf * smooth(t, C.isnt - 0.2, C.isnt + 0.4) });
      const kb = win(t, C.backwards, C.easeOff + 0.6, 0.4, 0.4);
      text(f, "counter-rotation", 1610, 1000, { size: 40, color: ANTI, align: "center", alpha: kb });
      arc(f, 1610, 600, 230, -0.9, -1.6, ANTI, 6, kb);
      const ke = win(t, C.easeOff, E.spoolThrough + 1.2, 0.4, 0.4);
      text(f, "ease off the turn, let it through", 960, 990, { size: 34, weight: 400, align: "center", alpha: ke });
      const p = sp(S, st.x, D.SHEAR + 1.4, D.PIN_R);
      clickMark(f, p.x, p.y, seg(t, E.spoolThrough, E.spoolThrough + 0.7));
    }

    // ---- the serrated pin: fake clicks ----
    if (t >= SERR[0] && t < SERR[1] + 0.4) {
      S.world = "lock";
      studio(f, win(t, SERR[0] - 0.3, SERR[0] + 0.4, 0.3, 0.3));
      const zoomIn = io(seg(t, SERR[0], SERR[0] + 1.5));
      sideCam(S, lerp(0.5, 0.85, zoomIn), 0);
      tension.group.visible = pick.group.visible = true;
      const st = lock.stacks[2];
      st.setDriverGeo(serrG, D.DRIVER);
      const lift = io(seg(t, C.serrated + 0.6, C.fakeClick + 1.4));
      const kb = lerp(D.REST, setHeight(st) - 2.2, lift);
      st.setPins(kb);
      pick.group.position.set(st.x, kb, 0);
      const a = sp(S, -1.5, D.SHEAR, 0.1), b = sp(S, D.LEN + 1.5, D.SHEAR, 0.1);
      line(f, a.x, a.y, b.x, b.y, NOISE, 3, 0.9);
      E.serrClicks.forEach((c) => { const p = sp(S, st.x, D.SHEAR + 1.4, D.PIN_R); clickMark(f, p.x, p.y, seg(t, c, c + 0.5)); });
      const p = sp(S, st.x + D.PIN_R, st.driver.position.y + D.DRIVER / 2, 0);
      label(f, "serrated pin", p.x, p.y, p.x + 420, p.y - 120, win(t, C.serrated, SERR[1], 0.5, 0.3), { align: "left", color: ANTI });
      text(f, "every groove: a fake click", 960, 1000, { size: 40, align: "center", color: NOISE, alpha: win(t, C.fakeClick - 0.4, SERR[1], 0.4, 0.3) });
    }

    // ---- high security: pins that twist, a side bar ----
    if (t >= HIGH[0] && t < HIGH[1] + 0.4) {
      const k = win(t, HIGH[0], HIGH[1] + 0.4, 0.4, 0.4);
      studio(f, 1);
      push(f, t, HIGH[0], HIGH[1], 0.05);
      text(f, "higher-security locks", 960, 220, { size: 40, align: "center", alpha: k });
      const X0 = 560, Y = 520, R = 70;
      const tw = io(seg(t, C.twistAngle, C.twistAngle + 1.6));
      const drop = io(seg(t, C.secondBar + 0.2, C.secondBar + 1.0));
      const start = [0.9, -1.2, 2.0, -0.4, 1.4];
      for (let i = 0; i < 5; i++) {
        const x = X0 + i * 200;
        const ang = lerp(start[i], 0, tw);
        f.save(); f.globalAlpha = k;
        f.fillStyle = "#c9a868"; f.strokeStyle = INK; f.lineWidth = 3;
        f.beginPath(); f.arc(x, Y, R, 0, Math.PI * 2); f.fill(); f.stroke();
        // the notch the side bar needs, facing down when right
        const nx = x + Math.sin(ang) * R, ny = Y + Math.cos(ang) * R;
        f.fillStyle = "#f1f2f0"; f.beginPath(); f.arc(nx, ny, 18, 0, Math.PI * 2); f.fill();
        f.restore();
        arc(f, x, Y, R + 26, -2.2, -0.9, SUB, 3, k * win(t, C.twistAngle - 0.2, C.twistAngle + 1.8, 0.3, 0.3));
      }
      text(f, "each pin must also twist to the right angle", 960, 400 - 60, { size: 34, weight: 400, color: SUB, align: "center", alpha: k * smooth(t, C.twistAngle, C.twistAngle + 0.5) });
      // the side bar
      const kb = k * smooth(t, C.secondBar - 0.3, C.secondBar + 0.2);
      const by = lerp(Y + R + 110, Y + R + 4, drop);
      f.save(); f.globalAlpha = kb; f.fillStyle = ANTI; f.fillRect(X0 - 60, by, 920, 26); f.restore();
      text(f, "a side bar drops in only when every notch lines up", 960, by + 110, { size: 34, weight: 400, align: "center", alpha: kb });
    }

    unpush(f);
    // ---- slow is the point ----
    const ks = smooth(t, C.noneOf - 0.2, C.noneOf + 0.3) * (1 - smooth(t, END - 0.5, END));
    if (ks > 0) {
      studio(f, 1);
      const cx = 960, cy = 470, R = 190;
      const sweep = io(seg(t, C.slow, C.tenMin + 0.4));
      f.save(); f.globalAlpha = ks; f.strokeStyle = INK; f.lineWidth = 8;
      f.beginPath(); f.arc(cx, cy, R, 0, Math.PI * 2); f.stroke();
      f.fillStyle = NOISE; f.globalAlpha = ks * 0.18;
      f.beginPath(); f.moveTo(cx, cy); f.arc(cx, cy, R - 10, -Math.PI / 2, -Math.PI / 2 + sweep * Math.PI * 2 * 0.999); f.closePath(); f.fill();
      f.globalAlpha = ks; f.fillStyle = INK; f.fillRect(cx - 24, cy - R - 46, 48, 30);
      for (let m = 0; m < 12; m++) { const a = (m / 12) * Math.PI * 2; line(f, cx + Math.sin(a) * (R - 22), cy - Math.cos(a) * (R - 22), cx + Math.sin(a) * (R - 6), cy - Math.cos(a) * (R - 6), INK, 4, ks); }
      const ha = -Math.PI / 2 + sweep * Math.PI * 2;
      line(f, cx, cy, cx + Math.cos(ha) * (R - 40), cy + Math.sin(ha) * (R - 40), NOISE, 7, ks);
      f.restore();
      dot(f, cx, cy, 10, INK, ks);
      const mins = Math.floor(sweep * 10);
      text(f, `${String(mins).padStart(2, "0")}:00`, cx, cy + R + 100, { size: 64, weight: 900, align: "center", alpha: ks });
      text(f, "not impossible to pick, just slow", cx, 220, { size: 40, align: "center", alpha: ks * smooth(t, C.slow, C.slow + 0.5) });
      text(f, "UL 437 high-security rating: 10 minutes against an expert picker", cx, cy + R + 170, { size: 32, weight: 400, color: SUB, align: "center", alpha: ks * smooth(t, C.rating, C.rating + 0.6) });
    }
  },
};
