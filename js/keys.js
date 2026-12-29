/* The keys the ? panel shows. Press ? (Shift + /) in the game, or tap the round ? button.
   The panel and the freeze live in the shared kit: kit/help.js (Kit.help). */
Kit.help.setup({
  title: window.HH_TITLE, // the name lives in js/title.js
  cols: ['1 player · left car park', 'right car park (2 players racing)'],
  keys: [
    ['move the yellow square', 'W A S D', '← ↑ → ↓'],
    ['get in the car · get out', 'Space or F', 'Enter'],
    ['drive the car you are in', 'W A S D', '← ↑ → ↓'],
    ['undo a move', 'U or Z', 'Backspace'],
    ['call your brother (2 players: high five)', 'T', 'T'],
    ['start this level again', 'R', 'R'],
    ['pause · sound', 'P or Esc · M', 'P or Esc · M'],
    ['menu: PUZZLES · RACE', '1 · 2', '1 · 2'],
    ['menu: Teddy or Tommy · 1 or 2 players · level', '← → · ↑ ↓ · L', '← → · ↑ ↓ · L'],
  ],
  note: 'Cars only drive forward and back. Clear the way so the little red car can drive out of the gate at the bottom. One move = one car driving as far as you like. In 1 player both sets of keys work.',
  touch: 'Drag a car, or tap it: it drives by itself, or shows where it can go. Tap your brother\'s face (bottom right) for a tip.',
});
