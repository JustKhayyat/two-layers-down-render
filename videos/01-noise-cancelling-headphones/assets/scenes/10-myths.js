// Scene 10, two myths: "98% of noise" is 18 dB, about a third as loud to the ear (10 dB ≈ half as loud);
// noise cancelling is not hearing protection, but people wearing it turn their music down.
import { seg, io, oc, lerp, win, smooth } from "../lib/core.js";
import { INK, SUB, NOISE, ANTI, line, text, dot, studio } from "../lib/draw2d.js";

const C = window.CUES;
const T0 = C.sections.two_myths.start, END = C.sections.ending.start;

function cross(f, x, y, r, k) {
  line(f, x - r, y - r, x + r, y + r, NOISE, 8, k);
  line(f, x + r, y - r, x - r, y + r, NOISE, 8, k);
}

export default {
  id: "myths",
  drift: true,
  to: END,
  render(t, Sx) {
    const { hp, fctx: f } = Sx;
    hp.rig.visible = false;
    studio(f, 1);
    const k0 = Math.min(smooth(t, T0, T0 + 0.6), 1 - smooth(t, END - 0.5, END));

    // ---- myth 1: "98%" ----
    const kA = k0 * win(t, T0, C.notProtection + 0.2, 0.6, 0.5);
    if (kA > 0) {
      text(f, "Myth 1", 260, 220, { size: 34, color: SUB, alpha: kA });
      const k98 = kA * smooth(t, C.pct98, C.pct98 + 0.6);
      text(f, "“Removes 98% of noise”", 260, 330, { size: 64, alpha: k98 });
      const keq = kA * smooth(t, C.db18, C.db18 + 0.6);
      text(f, "98.4% of the energy = 18 dB", 260, 420, { size: 44, color: SUB, weight: 400, alpha: kA * smooth(t, C.pct984, C.pct984 + 0.6) });
      // loudness to the ear: a bar shrinking to about a third (18 dB ≈ 2^(-1.8) ≈ 0.29)
      const shrink = lerp(1, 0.29, io(seg(t, C.third - 0.4, C.third + 1.0)));
      const bx = 260, by = 560, bw = 1200;
      f.save(); f.globalAlpha = keq; f.fillStyle = "#d6d9d5"; f.fillRect(bx, by, bw, 70); f.fillStyle = NOISE; f.fillRect(bx, by, bw * shrink, 70); f.restore();
      text(f, "how loud it sounds", bx, by - 20, { size: 30, weight: 400, color: SUB, alpha: keq });
      text(f, "about a third as loud", bx + bw * 0.29 + 24, by + 50, { size: 36, alpha: kA * smooth(t, C.third + 0.6, C.third + 1.2) });
      text(f, "Good. Not magic.", 260, 760, { size: 52, alpha: kA * smooth(t, C.notMagic - 0.3, C.notMagic + 0.4) });
    }

    // ---- myth 2: hearing protection ----
    const kB = k0 * smooth(t, C.notProtection, C.notProtection + 0.6);
    if (kB > 0) {
      text(f, "Myth 2", 260, 220, { size: 34, color: SUB, alpha: kB });
      text(f, "It isn't hearing protection", 260, 330, { size: 64, alpha: kB });
      // a concert speaker and a jackhammer, simple line drawings, crossed out
      const kc = kB * smooth(t, C.concert, C.concert + 0.6);
      f.save(); f.globalAlpha = kc; f.strokeStyle = INK; f.lineWidth = 5; f.fillStyle = "#2a2c2f";
      f.fillRect(360, 470, 160, 240); f.strokeRect(360, 470, 160, 240);
      f.fillStyle = "#6f747a"; f.beginPath(); f.arc(440, 540, 46, 0, Math.PI * 2); f.fill(); f.beginPath(); f.arc(440, 650, 30, 0, Math.PI * 2); f.fill();
      f.fillStyle = "#e9a100"; f.fillRect(700, 470, 60, 150); f.strokeRect(700, 470, 60, 150);
      f.fillStyle = "#2a2c2f"; f.fillRect(640, 450, 180, 30); f.fillRect(722, 620, 16, 100);
      f.restore();
      cross(f, 440, 590, 110, kc * smooth(t, C.concert + 0.8, C.concert + 1.3));
      cross(f, 730, 590, 110, kc * smooth(t, C.concert + 1.2, C.concert + 1.7));
      // but people turn their music down: a volume slider sliding down
      const kv = kB * smooth(t, C.quieterWay, C.quieterWay + 0.6);
      const v = lerp(0.85, 0.5, io(seg(t, C.turnDown, C.turnDown + 1.4)));
      const sx = 1120, sy = 600, sw = 520;
      line(f, sx, sy, sx + sw, sy, "#b6bbc1", 10, kv);
      line(f, sx, sy, sx + sw * v, sy, ANTI, 10, kv);
      dot(f, sx + sw * v, sy, 20, ANTI, kv);
      text(f, "music volume", sx, sy - 40, { size: 30, weight: 400, color: SUB, alpha: kv });
      text(f, "people turn it down", sx, sy + 80, { size: 40, alpha: kB * smooth(t, C.turnDown, C.turnDown + 0.6) });
      text(f, "they're not fighting the noise", sx, sy + 126, { size: 30, weight: 400, color: SUB, alpha: kB * smooth(t, C.turnDown + 0.8, C.turnDown + 1.4) });
    }
  },
};
