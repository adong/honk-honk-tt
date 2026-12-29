#!/usr/bin/env node
/* Run the headless checks from a terminal, with the same files the page loads (js/rules.js, js/levels.js, js/board.js, js/check.js).
     node tools/check.js                      every level solvable in its recorded best, random moves all legal, the tray's
                                              move count, and the solver's tip always one step nearer the exit
     node tools/check.js --quick              fewer random moves and tips (a few seconds)
     node tools/check.js --sabotage greedy    proves the tip check can fail: a tip that just pulls the red car toward the gate
     node tools/check.js --sabotage ghost     proves the legality check can fail: cars drive through one car
     node tools/check.js --sabotage best      proves the level check can fail: the last level's best recorded one short
     node tools/check.js --sabotage stuck     proves the level check can fail: a level that can't be solved */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { console, Math, Number, JSON, Object, Array, Map, Set, Error, Infinity, Int8Array, String };
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['js/rules.js', 'js/levels.js', 'js/board.js', 'js/check.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
}
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : undefined;
};
const t0 = Date.now();
const out = ctx.HH.check({ sabotage: opt('sabotage'), quick: args.includes('--quick'), seed: opt('seed') ? +opt('seed') : undefined });
out.seconds = +((Date.now() - t0) / 1000).toFixed(1);
console.log(JSON.stringify(out, null, 1));
console.log(out.ok ? 'CHECK PASSED' : 'CHECK FAILED');
process.exitCode = out.ok ? 0 : 1;
