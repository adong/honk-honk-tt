#!/usr/bin/env node
/* Makes js/levels.js: the 48 levels. Run it again only to change the ladder.
     node tools/make-levels.js          writes js/levels.js (the same file every time: the random numbers are seeded)
   How: each row of the ladder names a car park size, how many cars and how many moves the best solve takes. The maker
   parks cars at random, finds every position they can drive to (js/rules.js HH.table) and how far each one is from the
   exit. If none is far enough it changes one car at a time, keeping changes that make the longest solve longer. Then
   it picks a position exactly `best` moves from the exit, with the red car as near the top as it can be.
   All the levels are made here; none is copied from a published puzzle. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { console, Math, Map, Set, Int8Array, String, Array, Object, Error, Infinity };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/rules.js'), 'utf8'), ctx, { filename: 'js/rules.js' });
const HH = ctx.HH;

// [size, other cars (fewest, most), best moves]
const EASY = [
  [4, 1, 2, 1], [4, 1, 2, 2], [4, 2, 3, 2], [4, 3, 4, 3], [4, 3, 4, 4], [4, 4, 5, 5],
  [5, 3, 4, 3], [5, 4, 5, 4], [5, 4, 6, 5], [5, 5, 6, 6], [5, 5, 7, 7], [5, 6, 7, 8],
  [6, 5, 7, 4], [6, 5, 7, 5], [6, 6, 8, 6], [6, 6, 8, 7], [6, 7, 9, 7], [6, 7, 9, 8],
  [6, 7, 9, 9], [6, 8, 10, 9], [6, 8, 10, 10], [6, 8, 10, 11], [6, 8, 11, 12], [6, 8, 11, 13],
];
const NORMAL = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30, 32, 34, 36, 38, 40, 42, 45].map((b) => [6, 8, 12, b]);
const MAX_LONG = 4, MAX_SHORT = 9; // every car in a level has its own name (js/cars.js)

const rnd = HH.rng(20261229);
const ri = (n) => Math.floor(rnd() * n);

// cars are { x, y, len, v }; the red car is first
const cellsOf = (c) => Array.from({ length: c.len }, (_, k) => (c.v ? [c.x, c.y + k] : [c.x + k, c.y]));
function gridOf(n, cars) {
  const g = Array.from({ length: n }, () => new Array(n).fill('.'));
  cars.forEach((c, i) => cellsOf(c).forEach(([x, y]) => { g[y][x] = i ? String.fromCharCode(96 + i) : 'X'; }));
  return g;
}
const layoutOf = (n, cars) => gridOf(n, cars).map((r) => r.join('')).join('/');

// park one more car at random; null if it can't
function add(n, cars) {
  const g = gridOf(n, cars), gate = cars[0].x;
  const long = cars.filter((c) => c.len === 3).length, short = cars.length - 1 - long;
  for (let t = 0; t < 60; t++) {
    const len = n > 4 && rnd() < 0.35 ? 3 : 2, v = rnd() < 0.5;
    if (len === 3 ? long >= MAX_LONG : short >= MAX_SHORT) continue;
    const c = { x: ri(v ? n : n - len + 1), y: ri(v ? n - len + 1 : n), len, v };
    if (v && c.x === gate) continue; // it could never get out of the red car's way
    if (cellsOf(c).every(([x, y]) => g[y][x] === '.')) return cars.concat([c]);
  }
  return null;
}

function scan(n, cars) {
  const spec = HH.parse({ id: 'gen', layout: layoutOf(n, cars) });
  const tb = HH.table(spec, spec.start, 60000);
  return tb && tb.far > 0 ? { spec, tb } : null;
}

function find([n, lo, hi, best], used) {
  for (let attempt = 0; attempt < 4000; attempt++) {
    const gate = n === 4 ? 1 + ri(2) : 1 + ri(n - 2);
    let cars = [{ x: gate, y: 0, len: 2, v: true }];
    const want = lo + ri(hi - lo + 1);
    while (cars && cars.length - 1 < want) cars = add(n, cars);
    let cur = cars && scan(n, cars);
    if (!cur) continue;
    // too easy: change one car at a time while the longest solve doesn't get shorter
    for (let t = 0; cur.tb.far < best && t < (best > 12 ? 700 : 40); t++) {
      let next = cars.slice();
      if (next.length > lo + 1 && (next.length > hi || rnd() < 0.8)) next.splice(1 + ri(next.length - 1), 1);
      while (next && next.length - 1 < lo) next = add(n, next);
      if (next && next.length - 1 < hi && rnd() < 0.85) next = add(n, next);
      const s = next && scan(n, next);
      if (s && s.tb.far >= cur.tb.far) {
        cars = next;
        cur = s;
      }
    }
    const { spec, tb } = cur;
    if (tb.far < best) continue;
    let top = 99, picks = [];
    for (const [k, d] of tb.dist) {
      if (d !== best) continue;
      const p = tb.at.get(k);
      const l = layoutOf(n, spec.len.map((len, i) => ({ x: p[2 * i], y: p[2 * i + 1], len, v: spec.vert[i] })));
      if (used.has(l) || p[1] > top) continue;
      if (p[1] < top) {
        top = p[1];
        picks = [];
      }
      picks.push(l);
    }
    if (!picks.length || (best > 1 && top > (best > 25 ? 2 : 0))) continue;
    // nobody should be parked where nothing can ever move them on the small levels (a dull level)
    if (n < 6 && spec.kind.some((_, i) => ![...tb.at.values()].some((p) => p[2 * i] !== spec.start[2 * i] || p[2 * i + 1] !== spec.start[2 * i + 1]))) continue;
    return picks[ri(picks.length)];
  }
  throw new Error(`no ${n} x ${n} start with ${best} moves`);
}

const used = new Set();
const out = [];
for (const [tier, list] of [['easy', EASY], ['normal', NORMAL]]) {
  list.forEach((row, k) => {
    const layout = find(row, used);
    used.add(layout);
    const level = { id: `${tier[0]}${k + 1}`, tier, layout, best: row[3] };
    const spec = HH.parse(level);
    const s = HH.solve(spec, spec.start);
    if (!s || s.moves !== level.best) throw new Error(`${level.id}: the solver says ${s && s.moves}, not ${level.best}`);
    out.push(level);
    console.log(level.id, layout, level.best, `${spec.n} cars`);
  });
}

const lines = out.map((l) => `    { id: '${l.id}', tier: '${l.tier}', layout: '${l.layout}', best: ${l.best} },`);
const file = `/* TT Honk Honk: the levels, made by tools/make-levels.js (run it again to change them; don't edit by hand).
   ${EASY.length} 🐣 EASY levels for Tommy (tiny 4 x 4 car parks up to 6 x 6) and ${NORMAL.length} 🔥 NORMAL levels for Teddy, the last one
   ${out[out.length - 1].best} moves long. "best" is the fewest moves (one move = one car driving any distance); tools/check.js proves
   every level can be solved in exactly that many. */
(function () {
  'use strict';
  const HH = (globalThis.HH = globalThis.HH || {});
  HH.LEVELS = [
${lines.join('\n')}
  ];
})();
`;
fs.writeFileSync(path.join(__dirname, '..', 'js/levels.js'), file);
console.log(`wrote js/levels.js: ${out.length} levels`);
