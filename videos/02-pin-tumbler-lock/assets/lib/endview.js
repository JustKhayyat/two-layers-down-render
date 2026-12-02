// Two Layers Down kit: the lock seen end-on, cut across one pin chamber, drawn in 2D at true proportions.
// Shows what the side view can't: the plug turning a hair, its chamber sliding out from under the housing's,
// and a driver pin caught on the ledge that this opens up.
import { INK, SUB, NOISE, ANTI, line, text } from "./draw2d.js";
import { D } from "./lock.js";

const HOUSE = "#e6d3a6", HOUSE_EDGE = "#b8955c", PLUG = "#efe0bb", PLUG_EDGE = "#c4a56c", HOLE = "#8f7448";

/**
 * Draws the end view centred at (X, Y) with s px per mm.
 * o: { turn (radians, plug rotation, + = clockwise on screen), keyPin: y of key pin tip (mm), keyLen, driver: y of driver bottom,
 *      driverLen, keyCol, drvCol, alpha, keyway (bool), ledge (0..1 highlight) }
 * Pins in the plug turn with the plug; the driver stays in the housing's chamber unless it is below the shear line.
 */
export function endView(ctx, X, Y, s, o = {}) {
  const { turn = 0, keyPin = D.REST, keyLen = 5, driver = null, driverLen = D.DRIVER, keyCol = NOISE, drvCol = ANTI, alpha = 1, keyway = true, ledge = 0, spool = false } = o;
  const RP = D.R_PLUG, RB = D.R_BORE, RH = D.R_HOUSE, PR = D.PIN_R, TW = D.TOWER_W / 2, TT = D.TOWER_TOP;
  const P = (x, y) => [X + x * s, Y - y * s];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  // housing: circle + tower, with the bore and the upper chamber
  ctx.beginPath();
  const yJ = Math.sqrt(RH * RH - TW * TW);
  ctx.moveTo(...P(-TW, TT - 1.6));
  ctx.lineTo(...P(-TW, yJ));
  ctx.arc(X, Y, RH * s, -Math.atan2(yJ, -TW), -Math.atan2(yJ, TW), true);
  ctx.lineTo(...P(TW, TT - 1.6));
  ctx.quadraticCurveTo(...P(TW, TT), ...P(TW - 1.6, TT));
  ctx.lineTo(...P(-TW + 1.6, TT));
  ctx.quadraticCurveTo(...P(-TW, TT), ...P(-TW, TT - 1.6));
  ctx.closePath();
  ctx.fillStyle = HOUSE; ctx.fill();
  ctx.strokeStyle = HOUSE_EDGE; ctx.lineWidth = 2.5; ctx.stroke();
  // bore
  ctx.beginPath(); ctx.arc(X, Y, RB * s, 0, Math.PI * 2); ctx.fillStyle = "#cdb88a"; ctx.fill();
  // upper chamber (fixed)
  ctx.fillStyle = HOLE;
  ctx.fillRect(X - PR * s, Y - D.CH_TOP * s, 2 * PR * s, (D.CH_TOP - RB + 0.6) * s);

  // plug, turned
  ctx.save();
  ctx.translate(X, Y);
  ctx.rotate(turn);
  ctx.beginPath(); ctx.arc(0, 0, RP * s, 0, Math.PI * 2);
  ctx.fillStyle = PLUG; ctx.fill(); ctx.strokeStyle = PLUG_EDGE; ctx.lineWidth = 2.5; ctx.stroke();
  // lower chamber and keyway, in the plug
  ctx.fillStyle = HOLE;
  ctx.fillRect(-PR * s, -RP * s, 2 * PR * s, (RP - D.KEYWAY_TOP + 0.2) * s);
  if (keyway) {
    ctx.beginPath();
    ctx.rect(-D.KEYWAY_HALF * s, -D.KEYWAY_TOP * s, 2 * D.KEYWAY_HALF * s, (D.KEYWAY_TOP - D.KEYWAY_BOTTOM) * s);
    ctx.fill();
  }
  // key pin rides with the plug
  pin(ctx, 0, keyPin, keyLen, s, keyCol, true);
  // a driver still below the shear line also turns with the plug (it is what blocks it)
  ctx.restore();

  // the driver: in the housing's chamber; if its bottom is below the plug's surface it is drawn sitting on the plug
  const dBottom = driver === null ? keyPin + keyLen : driver;
  pin(ctx, X - X, dBottom, driverLen, s, drvCol, false, X, Y, spool);

  // the ledge: the edge of the plug's chamber, turned out from under the housing's chamber; the driver rests beside it
  if (ledge > 0.001) {
    const ex = -PR * s, ey = -RP * s;
    const lx = X + ex * Math.cos(turn) - ey * Math.sin(turn), ly = Y + ex * Math.sin(turn) + ey * Math.cos(turn);
    ctx.globalAlpha = alpha * ledge;
    ctx.strokeStyle = NOISE; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(lx, ly, 18, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function pin(ctx, x, y0, len, s, col, nose, X = 0, Y = 0, spool = false) {
  const PR = D.PIN_R;
  const xl = X + (x - PR) * s, w = 2 * PR * s, yt = Y - (y0 + len) * s, h = len * s;
  ctx.save();
  ctx.fillStyle = col;
  ctx.beginPath();
  if (nose) {
    ctx.moveTo(xl, yt);
    ctx.lineTo(xl + w, yt);
    ctx.lineTo(xl + w, yt + h - PR * s);
    ctx.quadraticCurveTo(xl + w, yt + h, xl + w / 2, yt + h);
    ctx.quadraticCurveTo(xl, yt + h, xl, yt + h - PR * s);
  } else if (spool) {
    // full width for 1 mm at each end, a narrow waist between (as spoolGeo in lock.js)
    const wq = (1 - 0.62) * PR * s, f1 = 1.0 * s, f2 = 1.45 * s;
    ctx.moveTo(xl, yt); ctx.lineTo(xl + w, yt); ctx.lineTo(xl + w, yt + f1); ctx.lineTo(xl + w - wq, yt + f2);
    ctx.lineTo(xl + w - wq, yt + h - f2); ctx.lineTo(xl + w, yt + h - f1); ctx.lineTo(xl + w, yt + h); ctx.lineTo(xl, yt + h);
    ctx.lineTo(xl, yt + h - f1); ctx.lineTo(xl + wq, yt + h - f2); ctx.lineTo(xl + wq, yt + f2); ctx.lineTo(xl, yt + f1);
  } else ctx.rect(xl, yt, w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(21,23,26,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}
