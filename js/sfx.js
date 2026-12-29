/* TT Honk Honk: the game's own sounds, built on Kit.sound.tone / hiss (all synthesised, no files).
   HH.sfx.kit(name, ...args) plays a kit effect; the rest are ours. Every call is a silent no-op until
   Kit.sound.init() has run from the first tap. */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});
  const S = Kit.sound;
  const tone = (o) => S.tone(o);
  const hiss = (o) => S.hiss(o);

  const sfx = {
    kit(name, ...args) {
      if (S[name]) S[name](...args);
    },
    // a car is picked: a soft click
    pick() { tone({ type: 'triangle', f: 640, to: 520, dur: 0.06, vol: 0.09 }); },
    // a car drives one cell: a little brum, deeper for the big ones
    slide(small) {
      tone({ type: 'sawtooth', f: small ? 120 : 75, to: small ? 170 : 105, dur: 0.1, vol: 0.05, lp: 700 });
      hiss({ filter: 'bandpass', f: 500, to: 300, q: 1, dur: 0.08, vol: 0.04 });
    },
    // honk honk! a stuck car (big ones have a deep horn)
    honk(big) {
      for (const at of [0, 0.15]) {
        for (const f of big ? [196, 247] : [392, 494]) tone({ type: 'square', f, at, dur: at ? 0.17 : 0.09, vol: 0.045, lp: 1800 });
      }
    },
    // the car stops: tok
    drop() {
      tone({ type: 'triangle', f: 420, to: 260, dur: 0.1, vol: 0.14 });
      hiss({ filter: 'lowpass', f: 1600, to: 400, dur: 0.06, vol: 0.06 });
    },
    // it can't go there: a gentle bonk
    nope() {
      tone({ f: 220, dur: 0.08, vol: 0.08 });
      tone({ f: 180, dur: 0.1, vol: 0.08, at: 0.09 });
    },
    // undo: a quick whoosh back
    undo() {
      hiss({ f: 2600, to: 700, dur: 0.18, vol: 0.06, q: 1.1 });
      tone({ type: 'triangle', f: 660, to: 440, dur: 0.14, vol: 0.06 });
    },
    // the cursor moves
    tick() { tone({ type: 'square', f: 1200, dur: 0.025, vol: 0.025, lp: 3000 }); },
    // honk honk, and the red car drives out
    escape() {
      sfx.honk(false);
      hiss({ f: 500, to: 4000, dur: 0.5, vol: 0.07, q: 0.9 });
      [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'square', f, at: 0.1 + i * 0.1, dur: 0.15, vol: 0.05, lp: 3000 }));
    },
    // the fanfare, then one ding per star
    win(stars = 3) {
      [523, 659, 784].forEach((f) => tone({ type: 'triangle', f: f * 2, at: 0.0, dur: 0.6, vol: 0.07 }));
      hiss({ filter: 'highpass', f: 6000, dur: 0.5, vol: 0.05 });
      for (let i = 0; i < stars; i++) tone({ type: 'triangle', f: 988 + i * 260, at: 0.55 + i * 0.28, dur: 0.3, vol: 0.1 });
    },
    // the other side won the race: a soft wah-wah, never harsh
    lose() {
      [392, 370, 349, 311].forEach((f, i) => tone({ type: 'triangle', f, at: i * 0.22, dur: i === 3 ? 0.5 : 0.22, vol: 0.09 }));
    },
    // 3, 2, 1, GO
    beep(go) { tone({ type: 'square', f: go ? 1046 : 523, dur: go ? 0.35 : 0.15, vol: 0.06, lp: 3200 }); },
    // a good move (the one your brother pointed at)
    nice() { [784, 988, 1319].forEach((f, i) => tone({ type: 'triangle', f, at: i * 0.06, dur: 0.18, vol: 0.1 })); },
    // your brother pops in (and out)
    pop() {
      tone({ f: 300, to: 900, dur: 0.12, vol: 0.1 });
      hiss({ f: 2000, to: 6000, dur: 0.15, vol: 0.05 });
    },
    // the high five: a clap
    clap() {
      hiss({ filter: 'bandpass', f: 1500, q: 0.8, dur: 0.09, vol: 0.22 });
      hiss({ filter: 'highpass', f: 3000, dur: 0.05, vol: 0.1, at: 0.01 });
    },
    // Froggy or Foxy is thinking: a ribbit or a yip
    think(fox) {
      if (fox) [880, 1175].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.06, vol: 0.04, at: i * 0.08 }));
      else tone({ type: 'square', f: 180, to: 140, dur: 0.12, vol: 0.04, lp: 900 });
    },
  };

  HH.sfx = sfx;
})();
