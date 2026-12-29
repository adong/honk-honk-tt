/* TT Honk Honk: the rules and the solver. No page code here, so tools/check.js runs the same file in node.
   A car park is w cells wide and h tall. Every car is 1 cell wide and 2 or 3 long, and only drives along its own
   line, forward and back; it never turns. The little red car (X, always piece 0) points down, and the gate is in the
   bottom wall under its column. A layout is a picture of the car park, row by row, one letter per car:
     '.X.a/.X.a/bb../....'
   One MOVE is one car driving any distance along its line. The red car is out when it stands at the gate.
     HH.parse(level)               a level's layout as { w, h, gate, kind, len, vert, size, start }: start is [x0, y0, x1, y1, ...]
     HH.reach(spec, pos, i)        every spot car i can drive to in one move, as [[x, y], ...]
     HH.lead(spec, pos, i, x, y)   the cell the car's leading end covers at that spot (what the page outlines)
     HH.apply(spec, pos, i, x, y)  the position after that move, or null if it isn't a legal move
     HH.step(spec, pos, i, dx, dy) one cell (a key press): the new position or null
     HH.won(spec, pos)             the red car is at the gate
     HH.solve(spec, pos)           breadth-first search: { moves, path: [{ i, x, y }] } with the fewest moves, or null
     HH.hint(spec, pos)            the solver's next move { i, x, y }, or null when there's nothing to do
     HH.table(spec, pos, limit)    every position reachable from pos with its distance to the exit (checks, level maker) */
(function () {
  'use strict';
  const HH = (globalThis.HH = globalThis.HH || {});
  HH.sabotage = { greedy: false, ghost: false };

  function parse(level) {
    const rows = level.layout.split('/');
    const h = rows.length, w = rows[0].length;
    const cells = new Map();
    for (let y = 0; y < h; y++) {
      if (rows[y].length !== w) throw new Error(`${level.id}: row ${y} is ${rows[y].length} wide, not ${w}`);
      for (let x = 0; x < w; x++) {
        const c = rows[y][x];
        if (c === '.') continue;
        if (!cells.has(c)) cells.set(c, []);
        cells.get(c).push([x, y]);
      }
    }
    if (!cells.has('X')) throw new Error(`${level.id}: no red car`);
    const names = ['X', ...[...cells.keys()].filter((c) => c !== 'X')];
    const kind = [], len = [], vert = [], size = [], start = [];
    for (const c of names) {
      const at = cells.get(c), [x0, y0] = at[0], n = at.length;
      const v = n > 1 && at[1][0] === x0;
      const straight = at.every(([x, y], k) => (v ? x === x0 && y === y0 + k : y === y0 && x === x0 + k));
      if (n < 2 || n > 3 || !straight) throw new Error(`${level.id}: car ${c} is broken`);
      kind.push(c === 'X' ? 'X' : n === 3 ? 'T' : 'C');
      len.push(n);
      vert.push(v);
      size.push(v ? [1, n] : [n, 1]);
      start.push(x0, y0);
    }
    if (!vert[0] || len[0] !== 2) throw new Error(`${level.id}: the red car must be 2 long and point down`);
    return { id: level.id, w, h, gate: start[0], kind, len, vert, size, start, n: kind.length };
  }

  // which car covers each cell (index + 1, 0 for empty)
  function occupancy(spec, pos, out) {
    const { w, h, len, vert, n } = spec;
    const occ = out || new Int8Array(w * h);
    occ.fill(0);
    for (let i = 0; i < n; i++) {
      const at = pos[2 * i + 1] * w + pos[2 * i], d = vert[i] ? w : 1;
      for (let k = 0; k < len[i]; k++) occ[at + k * d] = i + 1;
    }
    return occ;
  }

  const free = (spec, o) => o === 0 || (HH.sabotage.ghost && o === spec.n); // sabotage: drive through the last car

  // calls fn(x, y) for every spot car i can drive to: back along its line until something is in the way, then forward
  function drive(spec, occ, pos, i, fn) {
    const { w, h } = spec, v = spec.vert[i], L = spec.len[i];
    const x = pos[2 * i], y = pos[2 * i + 1], at = v ? y : x, end = v ? h : w;
    const cell = (k) => (v ? k * w + x : y * w + k);
    for (let k = at - 1; k >= 0 && free(spec, occ[cell(k)]); k--) v ? fn(x, k) : fn(k, y);
    for (let k = at + 1; k + L <= end && free(spec, occ[cell(k + L - 1)]); k++) v ? fn(x, k) : fn(k, y);
  }

  function reach(spec, pos, i) {
    const out = [];
    drive(spec, occupancy(spec, pos), pos, i, (x, y) => out.push([x, y]));
    return out;
  }

  function lead(spec, pos, i, x, y) {
    const more = spec.len[i] - 1;
    if (spec.vert[i]) return [x, y > pos[2 * i + 1] ? y + more : y];
    return [x > pos[2 * i] ? x + more : x, y];
  }

  function put(pos, i, x, y) {
    const next = pos.slice();
    next[2 * i] = x;
    next[2 * i + 1] = y;
    return next;
  }

  function apply(spec, pos, i, x, y) {
    if (!(i >= 0 && i < spec.n)) return null;
    return reach(spec, pos, i).some((p) => p[0] === x && p[1] === y) ? put(pos, i, x, y) : null;
  }

  function step(spec, pos, i, dx, dy) {
    if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
    return apply(spec, pos, i, pos[2 * i] + dx, pos[2 * i + 1] + dy);
  }

  const won = (spec, pos) => pos[1] === spec.h - spec.len[0];

  // A position's name for the search: how far along its line each car is, 3 bits a car (a plain number).
  function key(spec, pos) {
    let k = 0;
    for (let i = 0; i < spec.n; i++) k = k * 8 + pos[2 * i + (spec.vert[i] ? 1 : 0)];
    return k;
  }

  // every position one move away, as [{ i, x, y, pos }]
  function moves(spec, pos, occ) {
    occ = occupancy(spec, pos, occ);
    const out = [];
    for (let i = 0; i < spec.n; i++) drive(spec, occ, pos, i, (x, y) => out.push({ i, x, y, pos: put(pos, i, x, y) }));
    return out;
  }

  // Breadth-first search from pos to the exit. Returns { moves, path } with the fewest moves, or null if there's no way out.
  function solve(spec, pos, limit = 400000) {
    if (won(spec, pos)) return { moves: 0, path: [] };
    const occ = new Int8Array(spec.w * spec.h);
    const k0 = key(spec, pos);
    const seen = new Map([[k0, null]]);
    let frontier = [pos];
    while (frontier.length && seen.size < limit) {
      const next = [];
      for (const p of frontier) {
        const pk = key(spec, p);
        for (const m of moves(spec, p, occ)) {
          const k = key(spec, m.pos);
          if (seen.has(k)) continue;
          seen.set(k, { from: pk, i: m.i, x: m.x, y: m.y });
          if (won(spec, m.pos)) {
            const path = [];
            for (let at = k; at !== k0; at = seen.get(at).from) {
              const s = seen.get(at);
              path.unshift({ i: s.i, x: s.x, y: s.y });
            }
            return { moves: path.length, path, explored: seen.size };
          }
          next.push(m.pos);
        }
      }
      frontier = next;
    }
    return null;
  }

  // The solver's next move from here: the first move of a shortest way out.
  function hint(spec, pos) {
    if (won(spec, pos)) return null;
    if (HH.sabotage.greedy) {
      // sabotage: any move that brings the red car nearer the gate, else the first legal move
      const ms = moves(spec, pos).sort((a, b) => b.pos[1] - a.pos[1]);
      return ms.length ? { i: ms[0].i, x: ms[0].x, y: ms[0].y } : null;
    }
    const s = solve(spec, pos);
    return s && s.path.length ? s.path[0] : null;
  }

  // Every position reachable from pos, each with its distance to the exit (-1 if it can't get out): first a search
  // that finds them all and the escaped ones among them, then a second search outward from the escaped ones.
  // Moves can always be undone, so distance from the exit is distance to the exit. Null if there are over `limit`.
  function table(spec, pos, limit = Infinity) {
    const occ = new Int8Array(spec.w * spec.h);
    const at = new Map([[key(spec, pos), pos]]);
    const goals = won(spec, pos) ? [pos] : [];
    let frontier = [pos];
    while (frontier.length) {
      const next = [];
      for (const p of frontier) {
        for (const m of moves(spec, p, occ)) {
          const k = key(spec, m.pos);
          if (at.has(k)) continue;
          at.set(k, m.pos);
          if (at.size > limit) return null;
          if (won(spec, m.pos)) goals.push(m.pos);
          next.push(m.pos);
        }
      }
      frontier = next;
    }
    const dist = new Map();
    for (const g of goals) dist.set(key(spec, g), 0);
    let far = goals.length ? 0 : -1;
    frontier = goals;
    for (let d = 1; frontier.length; d++) {
      const next = [];
      for (const p of frontier) {
        for (const m of moves(spec, p, occ)) {
          const k = key(spec, m.pos);
          if (dist.has(k)) continue;
          dist.set(k, d);
          far = d;
          next.push(m.pos);
        }
      }
      frontier = next;
    }
    return { at, dist, far, size: at.size, distOf: (p) => (dist.has(key(spec, p)) ? dist.get(key(spec, p)) : -1) };
  }

  // a small seeded random number generator (the checks and the level maker repeat exactly)
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5;
      s >>>= 0;
      return s / 4294967296;
    };
  }

  // the stars for a solve: ★★★ at the best count (a little slack on long levels), ★★ up to about twice it
  function stars(best, moves) {
    if (moves <= best + Math.floor(best / 8)) return 3;
    if (moves <= best * 2 + 2) return 2;
    return 1;
  }

  Object.assign(HH, { parse, occupancy, reach, lead, apply, step, won, key, moves, solve, hint, table, rng, stars });
})();
