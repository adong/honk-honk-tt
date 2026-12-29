/* TT Honk Honk: the headless check of the rules (no page needed: tools/check.js runs it in node, game.check() in the page).
     levels   every level is a proper car park (the red car pointing down at the gate, every car straight, no more cars
              than there are names), the breadth-first solver gets it out, in exactly the "best" it has recorded; the
              NORMAL ladder only gets longer; no layout is used twice
     legal    thousands of random moves: every one comes from HH.reach, stays on the car's own line, and lands inside the
              car park with no two cars overlapping or jumped over; HH.apply turns down every other spot; one-cell steps agree
     board    the car park you play (js/board.js) with a stand-in for the 3D view: the solver's moves get out in exactly
              "best" moves; the same car driven on is still one move, and driven back un-counts it; undo works; a tap
              goes where it should
     hint     the solver's tip, from the start and from positions along random walks, is a legal move that brings the
              distance to the exit down by exactly one (distances from a separate search outward from the exit)
   HH.check({ sabotage, quick, seed }) returns { ok, groups: { name: { pass, fail, notes } }, failures: [...] }.
   Sabotage proves the check can fail: 'greedy' (the tip just pulls the red car toward the gate), 'ghost' (cars can
   drive through one car), 'best' (a level's recorded best is one short), 'stuck' (a level that can't be solved). */
(function () {
  'use strict';
  const HH = (globalThis.HH = globalThis.HH || {});

  function check(opts = {}) {
    const sab = opts.sabotage || '';
    const rnd = HH.rng(opts.seed || 12345);
    const ri = (n) => Math.floor(rnd() * n);
    const groups = {};
    const failures = [];
    const group = (name) => (groups[name] = groups[name] || { pass: 0, fail: 0, notes: [] });
    const ok = (name, cond, msg) => {
      const g = group(name);
      if (cond) g.pass++;
      else {
        g.fail++;
        if (failures.length < 30) failures.push(`${name}: ${msg}`);
      }
      return cond;
    };
    const saved = Object.assign({}, HH.sabotage);
    HH.sabotage.greedy = sab === 'greedy';
    HH.sabotage.ghost = sab === 'ghost';
    const levels = HH.LEVELS.map((l) => Object.assign({}, l));
    if (sab === 'best') levels[levels.length - 1].best -= 1;
    if (sab === 'stuck') levels.push({ id: 'stuck', tier: 'normal', layout: 'X.../X.../aabb/....', best: 99 }); // a full row: nobody in it can move
    try {
      const specs = {};
      for (const l of levels) {
        try {
          specs[l.id] = HH.parse(l);
        } catch (e) {
          ok('levels', false, `${l.id} doesn't parse: ${e.message}`);
        }
      }
      // sabotaged runs stop at the first group that fails (a sabotaged solver can take ages on everything after)
      const stop = () => !!sab && failures.length > 0;
      legal();
      if (!stop()) levelsGroup();
      if (!stop()) boardGroup();
      if (!stop()) hintGroup();

      // ---------------------------------------------------------------- levels
      function levelsGroup() {
      const tiers = { easy: [], normal: [] };
      for (const l of levels) {
        const spec = specs[l.id];
        if (!spec) continue;
        const count = (k) => spec.kind.filter((c) => c === k).length;
        ok('levels', spec.kind[0] === 'X' && count('X') === 1 && spec.vert[0] && spec.gate === spec.start[0], `${l.id}: one red car, over the gate`);
        const names = HH.cast ? HH.cast(spec).map((c) => c.en) : null;
        ok('levels', count('C') <= 9 && count('T') <= 4 && (!names || new Set(names).size === names.length), `${l.id}: too many cars for the names`);
        ok('levels', !HH.won(spec, spec.start), `${l.id}: starts already out`);
        const s = HH.solve(spec, spec.start);
        if (!ok('levels', !!s, `${l.id}: the solver can't get it out`)) continue;
        ok('levels', s.moves === l.best, `${l.id}: best is recorded as ${l.best}, the solver says ${s.moves}`);
        // the solver's path is made of legal moves and ends at the gate
        let p = spec.start;
        for (const m of s.path) p = p && HH.apply(spec, p, m.i, m.x, m.y);
        ok('levels', !!p && HH.won(spec, p), `${l.id}: the solver's path doesn't play out`);
        if (tiers[l.tier]) tiers[l.tier].push(l.best);
      }
      ok('levels', tiers.easy.length >= 20 && tiers.normal.length >= 20 && tiers.easy.length + tiers.normal.length >= 40, '40+ levels, 20+ in each tier');
      ok('levels', tiers.normal.every((b, k) => k === 0 || b >= tiers.normal[k - 1]), 'normal: the levels should only get longer');
      ok('levels', new Set(levels.map((l) => l.layout)).size === levels.length, 'two levels are the same');
      group('levels').notes.push(`${levels.length} levels, best ${Math.min(...levels.map((l) => l.best))}..${Math.max(...levels.map((l) => l.best))}`);
      }

      // ---------------------------------------------------------------- legal
      function legal() {
      const occOk = (spec, pos) => {
        const seen = new Array(spec.w * spec.h).fill(0);
        for (let i = 0; i < spec.n; i++) {
          const [pw, ph] = spec.size[i], x = pos[2 * i], y = pos[2 * i + 1];
          if (x < 0 || y < 0 || x + pw > spec.w || y + ph > spec.h) return false;
          for (let dy = 0; dy < ph; dy++) for (let dx = 0; dx < pw; dx++) if (seen[(y + dy) * spec.w + x + dx]++) return false;
        }
        return true;
      };
      let steps = 0;
      for (const l of levels) {
        const spec = specs[l.id];
        if (!spec) continue;
        let pos = spec.start;
        for (let n = 0; n < (opts.quick ? 60 : 250); n++) {
          const i = ri(spec.n);
          const reach = HH.reach(spec, pos, i);
          // a spot it can't reach is turned down
          const x = ri(spec.w), y = ri(spec.h);
          const can = reach.some((s) => s[0] === x && s[1] === y);
          if (!can) ok('legal', HH.apply(spec, pos, i, x, y) === null, `${l.id}: apply allowed block ${i} to ${x},${y}`);
          // one-cell steps agree with reach
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const st = HH.step(spec, pos, i, dx, dy);
            const inReach = reach.some((s) => s[0] === pos[2 * i] + dx && s[1] === pos[2 * i + 1] + dy);
            ok('legal', !!st === inReach && (!st || occOk(spec, st)), `${l.id}: a one-cell step of block ${i} disagrees with reach`);
          }
          if (!reach.length) continue;
          const [tx, ty] = reach[ri(reach.length)];
          const next = HH.apply(spec, pos, i, tx, ty);
          if (!ok('legal', !!next && occOk(spec, next), `${l.id}: block ${i} to ${tx},${ty} overlaps or leaves the tray`)) break;
          // it stayed on its line, and nobody was parked between
          const v = spec.vert[i], ax = pos[2 * i], ay = pos[2 * i + 1];
          let clear = v ? tx === ax : ty === ay;
          const other = HH.occupancy(spec, pos);
          for (let a = Math.min(v ? ay : ax, v ? ty : tx), z = Math.max(v ? ay : ax, v ? ty : tx) + spec.len[i] - 1; a <= z; a++) {
            const o = other[v ? a * spec.w + ax : ay * spec.w + a];
            if (o && o !== i + 1) clear = false;
          }
          ok('legal', clear, `${l.id}: car ${i} left its line or drove through a car`);
          pos = next;
          steps++;
          if (HH.won(spec, pos)) pos = spec.start;
        }
      }
      group('legal').notes.push(`${steps} random moves`);
      }

      // ---------------------------------------------------------------- board
      function boardGroup() {
      if (HH.makeBoard) {
        for (const l of levels) {
          const spec = specs[l.id];
          if (!spec) continue;
          const view = stubView(spec);
          const b = HH.makeBoard(l, view, {});
          const s = HH.solve(spec, spec.start);
          if (!s) continue;
          let all = true;
          for (const m of s.path) all = b.moveTo(m.i, m.x, m.y) && all;
          ok('board', all && b.won && b.moves === l.best, `${l.id}: the tray took ${b.moves} moves for the solver's ${s.moves}${b.won ? '' : ' and isn\'t out'}`);
          // one block on and back: one move, then none (not on levels whose first move is already the way out)
          b.restart();
          if (s.path.length >= 2) {
          const i = s.path[0].i, x0 = spec.start[2 * i], y0 = spec.start[2 * i + 1];
          b.moveTo(i, s.path[0].x, s.path[0].y);
          const after1 = b.moves;
          const more = HH.reach(spec, b.pos, i).find((p) => !(p[0] === x0 && p[1] === y0));
          if (more) b.moveTo(i, more[0], more[1]);
          const after2 = b.moves;
          b.moveTo(i, x0, y0);
          if (!b.won) ok('board', after1 === 1 && after2 === 1 && b.moves === 0 && b.history.length === 0, `${l.id}: same block on and back counted ${after1}, ${after2}, ${b.moves}`);
          }
          // an illegal move is turned down and changes nothing
          const before = b.pos.join(',');
          const bad = b.moveTo(0, spec.w, spec.h);
          ok('board', !bad && b.pos.join(',') === before, `${l.id}: an illegal move went through`);
          // undo
          b.restart();
          if (s.path.length >= 3) {
            b.moveTo(s.path[0].i, s.path[0].x, s.path[0].y);
            b.moveTo(s.path[1].i, s.path[1].x, s.path[1].y);
            b.undo();
            b.undo();
            ok('board', b.moves === 0 && b.pos.join(',') === spec.start.join(','), `${l.id}: undo didn't get back to the start`);
          }
          // taps: stuck cars stay put, one open way means drive as far as it goes, two open ways means choose
          for (let i = 0; i < spec.n; i++) {
            b.restart();
            const spots = HH.reach(spec, b.pos, i), x = b.pos[2 * i], y = b.pos[2 * i + 1];
            const back = spots.filter((p) => p[0] < x || p[1] < y), fwd = spots.filter((p) => p[0] > x || p[1] > y);
            const got = b.tapPiece(i);
            const want = !spots.length ? 'stuck' : back.length && fwd.length ? 'selected' : 'moved';
            const end = want === 'moved' ? (back.length ? back : fwd).pop() : [x, y];
            ok('board', got === want && b.pos[2 * i] === end[0] && b.pos[2 * i + 1] === end[1], `${l.id}: a tap on car ${i} was ${got}, not ${want}`);
          }
          // a tap on the car with the tip follows the tip
          b.restart();
          view.hinted = s.path[0];
          b.tapPiece(s.path[0].i);
          ok('board', b.pos[2 * s.path[0].i] === s.path[0].x && b.pos[2 * s.path[0].i + 1] === s.path[0].y, `${l.id}: a tap didn't follow the tip`);
          view.hinted = null;
        }
      }

      }

      // ---------------------------------------------------------------- hint
      function hintGroup() {
      let tips = 0;
      for (const l of levels) {
        const spec = specs[l.id];
        if (!spec) continue;
        const tb = HH.table(spec, spec.start);
        const d0 = tb.distOf(spec.start);
        if (sab !== 'stuck' || l.id !== 'stuck') ok('hint', d0 === l.best || l.id === 'stuck', `${l.id}: the search from the exit says ${d0}, not ${l.best}`);
        const n = opts.quick ? 3 : tb.size < 3000 ? 24 : 6;
        let pos = spec.start;
        for (let k = 0; k < n; k++) {
          const d = tb.distOf(pos);
          if (d > 0) {
            const h = HH.hint(spec, pos);
            const next = h && HH.apply(spec, pos, h.i, h.x, h.y);
            ok('hint', !!next && tb.distOf(next) === d - 1, `${l.id}: the tip from ${d} to go leads to ${next ? tb.distOf(next) : 'an illegal move'}`);
            tips++;
          }
          // walk on a few random moves
          for (let r = 0; r < 1 + ri(6); r++) {
            const ms = HH.moves(spec, pos);
            if (ms.length) pos = ms[ri(ms.length)].pos;
          }
          if (HH.won(spec, pos)) pos = spec.start;
        }
      }
      group('hint').notes.push(`${tips} tips checked`);
      }
    } finally {
      Object.assign(HH.sabotage, { greedy: false, ghost: false }, saved);
    }
    const okAll = failures.length === 0 && Object.values(groups).every((g) => g.fail === 0);
    return { ok: okAll, sabotage: sab || null, groups, failures };
  }

  // a stand-in for the 3D tray (js/tray.js), so js/board.js runs without a page
  function stubView(spec) {
    const v = { spec, hinted: null, busy: false };
    for (const f of ['set', 'path', 'target', 'lift', 'wiggle', 'hop', 'ghosts', 'cursor', 'escape', 'update']) v[f] = () => {};
    v.hint = (m) => { v.hinted = m; };
    v.local = () => null;
    return v;
  }

  HH.check = check;
})();
