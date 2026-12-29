# TT Honk Honk

[![TT Honk Honk title screen](docs/screenshot.jpg)](https://adong.github.io/honk-honk-tt/)

Press **?** any time (or tap the round **?** button on the left edge) to see the keys. The game waits while you look.
Tap the language button under it (the A文 icon) to switch between English and 中文; the dashboard and every game remember the choice.

The car park is full and the little red car wants out! Cars only drive forward and back, so move the taxi, the ice cream van and the school bus out of the way until the red car can drive through the gate. 48 levels, from Tommy's tiny 4 × 4 car parks to a 45-move jam, a race mode, and your brother on call with the next move.

**中文：** 嘀嘀让一让：停车场堵满啦！车只能往前开、往后倒，把出租车、冰淇淋车和校车挪开，让小红车从出口开出去。48 关，从 4 × 4 的小停车场到要走 45 步的大堵车，还有比赛模式；叫兄弟来，他会告诉你下一步。

A sliding-car puzzle starring Teddy and Tommy, built with Claude Code from plain JavaScript and Three.js on the shared Claude Games kit. The engine started as a copy of TT Slide Escape. There are no image, model or audio files: the cars are built from rounded blocks, every texture is painted on a canvas, and every sound is synthesised. The puzzle type is a common wooden and plastic toy; the name, the cars, the art and all the levels are our own.

The name lives in one constant, `HH_TITLE` in `js/title.js`.

## Play

- **Double-click `index.html`.** It works offline because Three.js and the kit are copied into `kit/`. Without internet the title font falls back to Arial Black.
- **Send one file:** `dist/honk-honk-tt.html` is the whole game in one page. AirDrop or email it, then open it in a browser.
- Rebuild that file after any edit: `python3 kit/tools/bundle.py . --name honk-honk-tt`

### The puzzle

- **The cars** are 2 or 3 cells long and only drive along their own line. Every car in a level is a different one.
- **Drag a car** and it follows your finger as far as the way is clear.
- **Tap a car.** If only one way is open, it drives as far as it can. If both ways are open, soft blue squares show the free cells: tap one. If the red car can get out, a tap drives it out. A stuck car honks and shakes.
- **Keys:** the arrows (or W A S D) move a yellow square; Space or Enter gets in the car under it, the arrows drive it, Space or Enter gets out.
- **Counting:** one move is one car driving any distance. Driving the same car again straight after is still the same move, and driving it back where it started takes the move away.
- **↩️ undo** takes back a move; **🔄** starts the level again.
- **Stars:** ⭐⭐⭐ for the fewest moves (long levels allow one extra move per 8; the HUD shows the target), ⭐⭐ up to twice the fewest plus 2, ⭐ for any way out.

### The levels

- **🐣 EASY** (the default, for Tommy, 5): 24 levels. Six 4 × 4, six 5 × 5, then 6 × 6 car parks, 1 to 13 moves.
- **🔥 NORMAL** (for Teddy, 8): 24 levels on 6 × 6, from 13 moves up to 45. The ones that take 40 or more have a 👑.
- Every level is open. Stars are kept for Teddy, for Tommy and for the team separately.
- `tools/make-levels.js` made them all (about 7 minutes; it writes the same file every time).

### Modes

- **🧩 PUZZLES:** 1 player with your brother on call, or 2 players as a TEAM taking turns, one move each.
- **🏁 RACE:** the same puzzle in two car parks, first out wins the round, first to 2 rounds wins. 1 player races Froggy 🐸 (EASY) or Foxy 🦊 (NORMAL); 2 players race each other.

## Controls

| | Left car park (1 player: both work) | Right car park (2 players racing) | Touch |
|---|---|---|---|
| move the yellow square | W A S D | ← ↑ → ↓ | |
| get in the car · get out | Space or F | Enter | drag it, or tap it |
| drive the car you are in | W A S D | ← ↑ → ↓ | |
| undo a move | U or Z | Backspace | ↩️ |
| call your brother (2 players: high five) | T | T | his face, bottom right |
| start this level again | R | | 🔄 |
| pause · sound | P or Esc · M | | ⏸️ · 🔊 |
| menu: PUZZLES · RACE | 1 · 2 | | the two big tiles |
| menu: Teddy or Tommy · 1 or 2 players · level | ← → · ↑ ↓ · L | | the buttons under the tiles |

## Call your brother (companion mode)

**1 player:** press **T** or tap his face, any time and as often as you like. He pops in, does his signature move, tosses you a treat, and then the solver's next move glows: "TOMMY SAYS: MOVE THE TAXI!". Tap the glowing car and it follows the tip.

**2 players:** T is a high five.

## How it's tested

- `node tools/check.js`: every level is solvable in exactly its recorded best, thousands of random moves are all legal, taps go where they should, and the tip always brings the exit one move nearer. `--sabotage greedy`, `ghost`, `best` and `stuck` each make it fail, as they should.
- `tools/play-test.js`, run in the page: finishes all 48 levels with real pointer drags and again with real key presses, each in the fewest moves, and the EASY levels by following the tips. `playTest({ mirror: true })` swaps left and right and fails, as it should.
- `window.game` has the test hooks: `start({ level: 'n24', who: 'teddy' })`, `start({ mode: 'race', players: 1 })`, `hint()`, `solve()`, `step(secs)`, `info()`.

## Not verified

- Sound: tested muted, checked in code, never listened to.
- Real touch devices: layouts were checked at 390 × 844, 740 × 360, 1024 × 768 and 1200 × 750, drags with synthetic pointer events.
- How hard it is for real kids, and whether Froggy and Foxy are beatable.

Built with [Claude Code](https://claude.com/claude-code). Three.js is MIT licensed (`kit/three.LICENSE`); the kit's icons are Lucide (ISC).
