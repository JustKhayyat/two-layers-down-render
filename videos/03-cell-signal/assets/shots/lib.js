// Helpers shared by the lead's shot files (not a shot file itself: it is not in shots/index.js).
import { THREE, clamp, lerp } from "../kit/core.js";

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
/** A phone in a person's right hand: "look" (screen toward the eyes, in front of the chest) or "ear" (at the right ear). */
export function phoneInHand(scene, fig, P, mode = "look") {
  if (P.group.parent !== scene) scene.attach(P.group);
  fig.updateMatrixWorld(true);
  fig.getWorldQuaternion(_q);
  fig.head.getWorldPosition(_b);
  const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(_q), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(_q), up = new THREE.Vector3(0, 1, 0);
  if (mode === "ear") {
    const eye = _b.clone().addScaledVector(up, 0.1);
    P.group.position.copy(eye).addScaledVector(right, 0.1).addScaledVector(fwd, 0.03);
    // upright along the cheek: phone top (+y) up and a little forward, screen (+z) toward the head
    _m.lookAt(P.group.position, eye.clone().addScaledVector(right, -0.2), up);
    P.group.quaternion.setFromRotationMatrix(_m);
    P.group.rotateY(Math.PI);
    P.group.rotateX(-0.3);
  } else {
    fig.armR.hand.getWorldPosition(_a);
    P.group.position.copy(_a).addScaledVector(up, 0.04);
    const eye = _b.clone().addScaledVector(up, 0.1);
    _m.lookAt(eye, P.group.position, up); // +z of the phone (its screen) toward the eyes
    P.group.quaternion.setFromRotationMatrix(_m);
  }
}

/** A 2D power dial: a half-circle gauge from 0 to max, the needle at v (0..1). */
export function dial(f, x, y, r, v, label, a = 1) {
  if (a <= 0.001) return;
  f.save(); f.globalAlpha = a;
  f.fillStyle = "rgba(21,23,26,0.92)"; f.beginPath(); f.roundRect(x - r - 34, y - r - 40, 2 * r + 68, r + 110, 26); f.fill();
  f.lineCap = "round";
  f.strokeStyle = "rgba(255,255,255,0.18)"; f.lineWidth = 16; f.beginPath(); f.arc(x, y, r, Math.PI, 2 * Math.PI); f.stroke();
  f.strokeStyle = "#e4570f"; f.beginPath(); f.arc(x, y, r, Math.PI, Math.PI + Math.PI * clamp(v)); f.stroke();
  const ang = Math.PI + Math.PI * clamp(v);
  f.strokeStyle = "#ffffff"; f.lineWidth = 5; f.beginPath(); f.moveTo(x, y); f.lineTo(x + (r - 22) * Math.cos(ang), y + (r - 22) * Math.sin(ang)); f.stroke();
  f.fillStyle = "#fff"; f.beginPath(); f.arc(x, y, 8, 0, 7); f.fill();
  f.font = '700 26px "Inter", sans-serif'; f.textAlign = "center"; f.fillStyle = "#c9ccc8"; f.fillText(label, x, y + 46);
  f.restore();
}

/** Blend two numbers by k (for pose blends). */
export const mix = (a, b, k) => lerp(a, b, clamp(k));
