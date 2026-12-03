// Scene 5, layer two: the flaw. A perfect lock pinches all five pins at once; a real one is drilled a few
// hundredths of a millimetre off, so one pin binds first. Pick it to the shear line, the plug turns a hair,
// the driver sits on the ledge: click. Next pin. Overset, start again. Five clicks and it opens.
// Then "the binding defect" (MIT, 1991) and 100,000 guesses against 50 tries.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, RULE, line, text, dot, studio, logoMark } from "../lib/draw2d.js";
import { D } from "../lib/lock.js";
import { endView } from "../lib/endview.js";
import { topView, ERR } from "../lib/topview.js";
import { chapter, sp, sideCam, setHeight, clickMark, arrow, arc, card, dim, push, unpush, aimPick, caption } from "../lib/kit.js";
import { events, PICK_ORDER } from "../events.js";

const C = window.CUES;
const E = events(C);
const T0 = C.sections.layer_two_the.start, END = C.sections.security_pins.start;
const STING = T0 + 2.6; // the big peel, then the chapter mark
const TOP = [C.perfect - 0.3, C.pushUp - 0.2]; // the top view
const SIDE = [C.pushUp - 0.2, C.name - 0.2]; // picking in the cutaway
const SHEAR_SET = D.SHEAR + 0.04;

/** Every stack's pins, the pick tip and the plug's turn (end view), as a pure function of t. */
function picking(t, S) {
  const st = S.lock.stacks;
  const state = st.map((s) => ({ key: D.REST, drv: null }));
  const set = [false, false, false, false, false];
  let tip = { x: st[2].x, y: D.REST - 0.6 }, active = 2, turn = 0;
  const lift = (i, a, b, over = 0) => {
    const k = io(seg(t, a, b));
    const top = setHeight(st[i]) + 0.05 + over;
    state[i].key = lerp(D.REST, top, k);
    tip = { x: st[i].x, y: state[i].key };
    return k;
  };
  const released = t >= E.release;
  if (!released) {
    // pin 2: lift, set, pick drops away
    if (t >= E.set1.lift) {
      lift(2, E.set1.lift, E.set1.set + 0.05);
      if (t >= E.set1.set) { set[2] = true; state[2].drv = SHEAR_SET; turn = 0.035; }
      if (t >= E.set1.down) { const k = io(seg(t, E.set1.down, E.set1.down + 0.6)); state[2].key = lerp(setHeight(st[2]) + 0.05, D.REST, k); tip.y = state[2].key - 0.1; }
    }
    // pin 4
    if (t >= E.set2.move) {
      active = 4;
      const k = io(seg(t, E.set2.move, E.set2.move + 0.9));
      tip = { x: lerp(st[2].x, st[4].x, k), y: D.REST - 0.6 };
      if (t >= E.set2.lift) lift(4, E.set2.lift, E.set2.set + 0.05);
      if (t >= E.set2.set) { set[4] = true; state[4].drv = SHEAR_SET; turn = 0.06; }
      if (t >= E.set2.down) { const kd = io(seg(t, E.set2.down, E.set2.down + 0.5)); state[4].key = lerp(setHeight(st[4]) + 0.05, D.REST, kd); tip.y = state[4].key - 0.1; }
    }
    // pin 0, pushed too far
    if (t >= E.over.move) {
      active = 0;
      const k = io(seg(t, E.over.move, E.over.move + 0.9));
      tip = { x: lerp(st[4].x, st[0].x, k), y: D.REST - 0.6 };
      if (t >= E.over.lift) lift(0, E.over.lift, E.over.at, 1.6);
    }
    for (const i of [2, 4]) if (set[i] && state[i].drv === null) state[i].drv = SHEAR_SET;
  } else {
    // released: everything drops; then five quick sets
    const kr = io(seg(t, E.release, E.release + 0.5));
    for (let i = 0; i < 5; i++) state[i].key = D.REST;
    if (t < E.release + 0.5) {
      for (const i of [2, 4]) state[i].drv = lerp(SHEAR_SET, D.REST + st[i].len, kr);
      state[0].key = lerp(setHeight(st[0]) + 1.65, D.REST, kr);
      turn = lerp(0.06, 0, kr);
      tip = { x: st[0].x, y: state[0].key - 0.1 };
    }
    E.rapid.forEach((r, j) => {
      if (t >= r.lift) {
        active = r.pin;
        lift(r.pin, r.lift, r.set);
        if (t >= r.set) { set[r.pin] = true; state[r.pin].drv = SHEAR_SET; state[r.pin].key = lerp(setHeight(st[r.pin]) + 0.05, D.REST, io(seg(t, r.set, r.set + 0.25))); turn = 0.03 + 0.02 * (j + 1); }
      }
    });
    if (t >= E.open) turn = lerp(0.13, 1.1, io(seg(t, E.open, E.open + 1.0)));
  }
  return { state, set, tip, active, turn };
}

export default {
  id: "flaw",
  to: END,
  render(t, S) {
    const { lock, tension, pick, fctx: f } = S;
    for (const st of lock.stacks) S.tint(st, 1, 1);

    // ---- the sting: the second layer peels ----
    if (t < STING + 0.4) {
      studio(f, 1);
      const k = win(t, T0, STING + 0.4, 0.4, 0.5);
      logoMark(f, 960, 450, 150, lerp(0.35, 1, io(seg(t, T0 + 0.2, T0 + 1.4))), k);
      text(f, "Layer two", 960, 700, { size: 34, color: SUB, align: "center", alpha: k });
      text(f, "The flaw", 960, 770, { size: 72, weight: 900, align: "center", alpha: k });
    }
    chapter(f, t, STING, "Layer two: the flaw", 1, END);

    // ---- the question: the cutaway with the two tools in ----
    if (t >= STING && t < TOP[0] + 0.3) {
      S.world = "lock";
      sideCam(S, lerp(0.2, 0.35, seg(t, STING, TOP[0])), 2);
      tension.group.visible = true;
      pick.group.visible = true;
      aimPick(S, lock.stacks[2].x, D.REST - 0.6);
      studio(f, 1 - smooth(t, STING, STING + 0.4));
      const a = sp(S, -2, D.KEYWAY_BOTTOM + 0.6, 0), b = sp(S, -14, D.REST - 1.6, 0);
      text(f, "tension wrench", a.x - 30, a.y + 120, { size: 32, align: "right", color: INK, alpha: smooth(t, STING + 0.6, STING + 1.1) });
      text(f, "pick", b.x, b.y - 30, { size: 32, align: "center", color: INK, alpha: smooth(t, STING + 0.9, STING + 1.4) });
    }

    // ---- the top view ----
    if (t >= TOP[0] && t < TOP[1] + 0.4) {
      const kin = smooth(t, TOP[0], TOP[0] + 0.5), kout = 1 - smooth(t, TOP[1] - 0.2, TOP[1] + 0.4);
      studio(f, Math.min(kin, kout) > 0 ? 1 : 0);
      const a = Math.min(kin, kout);
      const perfect = 1 - io(seg(t, C.noPerfect, C.noPerfect + 1.6));
      const torque = t < C.noPerfect ? io(seg(t, C.turnLittle, C.turnLittle + 1.0)) * (1 - io(seg(t, C.noPerfect - 0.3, C.noPerfect + 0.3)))
        : io(seg(t, C.slideOut - 0.3, C.slideOut + 1.2));
      push(f, t, TOP[0], TOP[1], 0.06);
      const X = 960, Y = 520, s = 42;
      const r = topView(f, X, Y, s, { amp: 50, torque, perfect: perfect > 0.995 ? 1 : perfect, alpha: a });
      text(f, "looking down on the plug", X, 210, { size: 30, weight: 400, color: SUB, align: "center", alpha: a });
      // torque arrow
      const ka = a * Math.min(1, torque * 3);
      if (ka > 0) { arrow(f, X - 560, Y + 230, X - 560, Y + 120, INK, 5, ka); text(f, "turn", X - 560, Y + 280, { size: 30, align: "center", alpha: ka }); }
      text(f, "a perfect lock", X, 900, { size: 44, align: "center", alpha: a * win(t, C.perfect, C.noPerfect, 0.4, 0.4) });
      text(f, "all five pinched at once", X, 960, { size: 36, weight: 400, color: NOISE, align: "center", alpha: a * win(t, C.pinchedAll, C.noPerfect, 0.4, 0.4) });
      text(f, "= guessing the key", X, 1015, { size: 36, weight: 400, color: SUB, align: "center", alpha: a * win(t, C.backGuess, C.noPerfect, 0.4, 0.4) });
      text(f, "a real lock (errors drawn 50× bigger)", X, 900, { size: 44, align: "center", alpha: a * win(t, C.machines, C.pushUp, 0.4, 0.4) });
      // the largest error, measured
      const kd = a * win(t, C.fewHundredths - 0.2, C.turnGently, 0.4, 0.4);
      if (kd > 0) {
        const cx = X - ((D.LEN + 1) * s) / 2 + (D.FIRST + 0.5 + 2 * D.SPACING) * s;
        dim(f, cx + 90, Y, cx + 90, Y + ERR[2] * 50 * s, "", kd);
        line(f, cx + 104, Y + 20, X + 470, Y - 330, NOISE, 2, kd);
        text(f, "0.026 mm off the line", X + 480, Y - 322, { size: 34, color: NOISE, alpha: kd });
      }
      if (r.bind >= 0 && t > C.slideOut) {
        const cx = X - ((D.LEN + 1) * s) / 2 + (D.FIRST + 0.5 + r.bind * D.SPACING) * s;
        text(f, "the binding pin", cx, Y - 120, { size: 38, color: NOISE, align: "center", alpha: a * smooth(t, C.bindingPin - 0.2, C.bindingPin + 0.4) });
        for (let i = 0; i < 5; i++) if (i !== r.bind) {
          const x = X - ((D.LEN + 1) * s) / 2 + (D.FIRST + 0.5 + i * D.SPACING) * s;
          text(f, "loose", x, Y + 110, { size: 28, weight: 400, color: SUB, align: "center", alpha: a * smooth(t, C.othersLoose, C.othersLoose + 0.5) });
        }
      }
    }

    unpush(f);
    // ---- picking, in the cutaway, with the end view ----
    if (t >= SIDE[0] && t < SIDE[1] + 0.4) {
      S.world = "lock";
      const opening = smooth(t, E.open, E.open + 1.0);
      sideCam(S, 0.42, 3.5);
      tension.group.visible = true;
      pick.group.visible = true;
      const P = picking(t, S);
      lock.stacks.forEach((st, i) => st.setPins(P.state[i].key, P.state[i].drv === null ? undefined : P.state[i].drv));
      aimPick(S, P.tip.x, P.tip.y);
      lock.plug.rotation.x = -0.02 * Math.min(1, P.turn / 0.06) - 0.5 * opening;
      // the shear line
      const a = sp(S, -1.5, D.SHEAR, 0.1), b = sp(S, D.LEN + 1.5, D.SHEAR, 0.1);
      line(f, a.x, a.y, b.x, b.y, NOISE, 3, 0.9);
      // the binding pin, ringed
      const kb = t < E.release ? 1 : 0;
      const bindNow = t < E.set1.set ? 2 : t < E.set2.set ? 4 : 0;
      if (kb && !(t > E.set1.set && t < C.different)) {
        const p = sp(S, lock.stacks[bindNow].x, D.SHEAR, D.PIN_R + 0.2);
        f.save(); f.strokeStyle = NOISE; f.lineWidth = 4; f.globalAlpha = 0.9; f.beginPath(); f.arc(p.x, p.y, 34, 0, Math.PI * 2); f.stroke(); f.restore();
      }
      // clicks
      const clicks = [E.set1.set, C.click + 0.1, E.set2.set, ...E.rapid.map((r) => r.set)];
      const pins = [2, 2, 4, ...E.rapid.map((r) => r.pin)];
      clicks.forEach((c, j) => { const p = sp(S, lock.stacks[pins[j]].x, D.SHEAR + 1.4, D.PIN_R); clickMark(f, p.x, p.y, seg(t, c, c + 0.7)); });
      // too far
      const ko = win(t, E.over.at - 0.6, E.release + 0.2, 0.3, 0.3);
      if (ko > 0) {
        const p = sp(S, lock.stacks[0].x, D.SHEAR, D.PIN_R + 0.2);
        f.save(); f.globalAlpha = ko; f.strokeStyle = NOISE; f.lineWidth = 5; f.beginPath(); f.arc(p.x, p.y, 36, 0, Math.PI * 2); f.stroke(); f.restore();
        text(f, "too far: the key pin now crosses", p.x - 20, sp(S, 0, D.TOWER_TOP + 1.5, 0).y, { size: 32, color: NOISE, alpha: ko });
      }
      caption(f, "start again", 990, { size: 40, align: "center", alpha: win(t, C.startAgain, C.fiveTimes + 0.2, 0.3, 0.3) });
      caption(f, "open", 990, { size: 48, weight: 900, color: NOISE, align: "center", alpha: smooth(t, E.open + 0.4, E.open + 0.9) * (1 - smooth(t, SIDE[1] - 0.3, SIDE[1] + 0.2)) });
      // the end view of the active stack
      const st = lock.stacks[P.active];
      const sv = P.state[P.active];
      const ke = 1 - smooth(t, SIDE[1] - 0.3, SIDE[1] + 0.2);
      endView(f, 1610, 600, 15, { turn: P.turn, keyPin: sv.key, keyLen: st.len, driver: sv.drv, alpha: ke * smooth(t, SIDE[0] + 0.3, SIDE[0] + 0.9), ledge: win(t, C.ledge - 0.2, C.click + 1.2, 0.4, 0.4) });
      text(f, "end view", 1610, 220, { size: 28, weight: 400, color: SUB, align: "center", alpha: ke });
      text(f, "the ledge", 1610, 1000, { size: 34, color: NOISE, align: "center", alpha: win(t, C.ledge, C.click + 1.2, 0.4, 0.4) });
      text(f, "turns a hair", 1610, 1000, { size: 34, color: INK, align: "center", alpha: win(t, C.hairMore - 0.2, C.ledge - 0.1, 0.3, 0.3) });
      studio(f, 1 - smooth(t, SIDE[0] + 0.3, SIDE[0] + 0.8)); // the fade-in from the top view, drawn over everything in this shot
    }

    // ---- the binding defect ----
    const kn = win(t, C.name - 0.2, C.realFlaw + 0.1, 0.5, 0.4);
    if (kn > 0) {
      studio(f, Math.min(1, kn * 2));
      push(f, t, C.name, C.realFlaw, 0.05);
      card(f, 560, 330, 800, 380, kn);
      text(f, "lock pickers have a name for this", 960, 500, { size: 40, weight: 400, align: "center", alpha: kn * (1 - smooth(t, C.mit - 0.3, C.mit)) });
      text(f, "MIT Guide to Lock Picking, 1991", 960, 420, { size: 34, weight: 400, color: SUB, align: "center", alpha: kn * smooth(t, C.mit, C.mit + 0.5) });
      text(f, "the binding defect", 960, 560, { size: 76, weight: 900, color: NOISE, align: "center", alpha: kn * smooth(t, C.bindingDefect - 0.2, C.bindingDefect + 0.4) });
      text(f, "only one pin binds at a time", 960, 640, { size: 36, weight: 400, align: "center", alpha: kn * smooth(t, C.bindingDefect + 0.6, C.bindingDefect + 1.1) });
    }

    unpush(f);
    // ---- all at once against one at a time ----
    const kc = smooth(t, C.realFlaw - 0.1, C.realFlaw + 0.5) * (1 - smooth(t, END - 0.5, END));
    if (kc > 0) {
      studio(f, 1);
      push(f, t, C.realFlaw, END, 0.05);
      const L = 560, R = 1360;
      const kf = kc * (1 - smooth(t, C.checkAll - 0.6, C.checkAll - 0.1));
      text(f, "the real flaw", 960, 540, { size: 80, weight: 900, color: NOISE, align: "center", alpha: kf });
      text(f, "what a lock is meant to check", L, 250, { size: 36, weight: 400, color: SUB, align: "center", alpha: kc * smooth(t, C.checkAll - 0.4, C.checkAll + 0.2) });
      text(f, "what the flaw lets a picker check", R, 250, { size: 36, weight: 400, color: SUB, align: "center", alpha: kc * smooth(t, C.oneTime - 0.4, C.oneTime + 0.2) });
      // five bars: rising together (left) and one by one (right)
      for (let i = 0; i < 5; i++) {
        const hL = 40 + 150 * io(seg(t, C.checkAll, C.checkAll + 1.2));
        const hR = 40 + 150 * io(seg(t, C.oneTime + i * 0.35, C.oneTime + 0.3 + i * 0.35));
        const kl = kc * smooth(t, C.checkAll - 0.4, C.checkAll + 0.2), kr = kc * smooth(t, C.oneTime - 0.4, C.oneTime + 0.2);
        f.save();
        f.globalAlpha = kl; f.fillStyle = NOISE; f.fillRect(L - 210 + i * 90, 560 - hL, 60, hL);
        f.globalAlpha = kr; f.fillStyle = NOISE; f.fillRect(R - 210 + i * 90, 560 - hR, 60, hR);
        f.restore();
      }
      text(f, "all five at once", L, 630, { size: 40, align: "center", alpha: kc * smooth(t, C.checkAll + 0.6, C.checkAll + 1.1) });
      text(f, "one at a time", R, 630, { size: 40, align: "center", alpha: kc * smooth(t, C.oneTime + 0.6, C.oneTime + 1.1) });
      const kg = kc * smooth(t, C.insteadOf, C.insteadOf + 0.5);
      text(f, "100,000", L, 790, { size: 90, weight: 900, align: "center", alpha: kg });
      text(f, "guesses", L, 850, { size: 36, weight: 400, color: SUB, align: "center", alpha: kg });
      const kp = kc * smooth(t, C.puzzles, C.puzzles + 0.5);
      text(f, "5 × 10", R, 790, { size: 90, weight: 900, color: NOISE, align: "center", alpha: kp * (1 - smooth(t, C.fifty - 0.3, C.fifty + 0.1)) });
      text(f, "50", R, 790, { size: 110, weight: 900, color: NOISE, align: "center", alpha: kp * smooth(t, C.fifty - 0.1, C.fifty + 0.3) });
      text(f, "tries at most", R, 850, { size: 36, weight: 400, color: SUB, align: "center", alpha: kp });
    }
  },
};
