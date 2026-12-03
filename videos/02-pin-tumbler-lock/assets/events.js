// The film's mechanical events, as times on the film clock, from the cue times (window.CUES).
// One source of truth for the animation (scenes import it) and the sound (tools write events.json for audio.py).
// No imports here, so node can load it too.

export const PICK_ORDER = [2, 4, 0, 3, 1]; // binding order: largest drilling error first (see topview.js ERR)

export function events(C) {
  const E = {};
  // cold open
  E.keyIn = [C.rightKey - 0.7, C.rightKey + 1.2];
  E.keyTurn = C.turns1;
  E.doorOpen = C.turns1 + 0.7;
  E.wrongIn = [C.wrongKey, C.wrongKey + 0.7];
  E.wrongJiggle = [C.wrongKey + 0.85, C.wrongKey + 1.75];
  E.tensionIn = C.noKey - 0.3;
  E.pickIn = C.strips - 0.3;
  E.pickTurn = C.opens - 0.1;
  E.doorOpen2 = C.opens + 0.9;
  // the plug slides out (surface)
  E.plugOut = C.plugIn;
  E.plugBack = C.drilled - 0.6;
  // shear line
  E.drop = C.pushDown - 0.4;
  E.wrongKey2 = C.wrongKey2 - 0.2;
  E.rightKey2 = C.rightKey2 + 0.6;
  E.turn2 = C.plugTurns;
  // picking (layer two)
  E.set1 = { pin: 2, lift: C.pushUp + 0.6, set: C.hairMore, down: C.stuck };
  E.set2 = { pin: 4, move: C.different + 0.3, lift: C.findIt, set: C.findIt + 1.6, down: C.findIt + 2.4 };
  E.over = { pin: 0, move: C.findIt + 2.4, lift: C.tooFar, at: C.tooFar + 1.5 };
  E.release = C.startAgain;
  E.rapid = PICK_ORDER.map((pin, j) => ({ pin, lift: C.fiveTimes + 0.2 + j * 0.42, set: C.fiveTimes + 0.5 + j * 0.42 }));
  E.open = C.isOpen;
  // security pins
  E.falseSet = C.further;
  E.counter = C.backwards;
  E.spoolThrough = C.dropping + 0.4;
  E.serrClicks = [0, 1, 2, 3].map((i) => C.fakeClick - 0.6 + i * 0.45);
  // bumping
  E.bumpIn = [C.bumpKey + 0.6, C.bumpKey + 2.2];
  E.tap = C.tap + 0.9;
  E.bumpTurn = C.turnMoment + 0.2;
  E.tap2 = C.noSlow + 0.9;
  // ending
  E.endKeyIn = [C.checksAll - 0.4, C.checksAll + 1.4];
  E.endTurn = C.cheat + 0.4;
  return E;
}

/** The sound effects: [time, kind, gain]. Kinds: click, clunk, slide, tap, whoosh, tick. */
export function sfx(C) {
  const E = events(C);
  const s = [];
  s.push([E.keyIn[0] + 0.1, "slide", 0.7], [E.keyIn[1] - 0.15, "click", 0.5], [E.keyTurn + 0.55, "clunk", 0.9]);
  s.push([E.wrongIn[0] + 0.05, "slide", 0.6], [E.wrongJiggle[0] + 0.2, "tick", 0.5], [E.wrongJiggle[0] + 0.65, "tick", 0.5]);
  s.push([E.tensionIn + 0.3, "slide", 0.35], [E.pickIn + 0.3, "slide", 0.4]);
  for (let i = 0; i < 5; i++) s.push([C.strips + 1.6 + i * 0.4, "click", 0.25 + 0.05 * i]);
  s.push([E.pickTurn + 0.6, "clunk", 0.85]);
  s.push([E.plugOut, "whoosh", 0.5], [E.plugBack + 0.9, "click", 0.4]);
  s.push([E.drop + 0.55, "tick", 0.5], [E.wrongKey2 + 0.2, "slide", 0.6], [E.rightKey2, "slide", 0.6], [E.turn2 + 0.9, "clunk", 0.7]);
  s.push([E.set1.set, "click", 0.8], [C.click + 0.1, "click", 0.35], [E.set2.set, "click", 0.8], [E.release + 0.25, "tick", 0.6]);
  E.rapid.forEach((r) => s.push([r.set, "click", 0.6]));
  s.push([E.open + 0.8, "clunk", 0.8]);
  s.push([E.falseSet + 0.2, "click", 0.7], [E.counter + 0.3, "tick", 0.5], [E.spoolThrough + 0.2, "click", 0.6]);
  E.serrClicks.forEach((t) => s.push([t, "click", 0.45]));
  s.push([E.bumpIn[0] + 0.1, "slide", 0.6], [E.tap, "tap", 1.0], [E.bumpTurn + 0.6, "clunk", 0.8], [E.tap2, "tap", 0.9]);
  s.push([E.endKeyIn[0] + 0.1, "slide", 0.6], [E.endKeyIn[1] - 0.1, "click", 0.5], [E.endTurn + 0.7, "clunk", 0.8]);
  return s.map(([t, kind, gain]) => ({ t: +t.toFixed(3), kind, gain }));
}
