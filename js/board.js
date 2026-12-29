/* TT Honk Honk: one car park you can play. It keeps the position, the move count and the undo list, and turns taps,
   drags and keys into moves. Every move goes through HH.reach / HH.apply (js/rules.js), so only legal moves happen.
     drag a car         it follows your finger along its line, as far as the way is clear
     tap a car          if it can only go one way it drives as far as it can (and the red car always drives out if it
                        can, and a car with your brother's tip on it follows the tip); if it can go both ways, soft
                        blue squares show the free cells: tap one and the car drives into it. A stuck car honks
     keys               arrows move the yellow square; Space / Enter picks the car under it; the arrows push
                        it; Space / Enter lets go
   Counting moves the classic way: one move is one car driving any distance. Driving the same car again straight
   after is still the same move (so the count matches the solver's best), and driving it back where it was un-counts
   it. In TEAM play the brothers take turns, so each drop is a move of its own (opts.merge = false).
     HH.makeBoard(level, view, opts)  opts: { merge, canAct(), onMove(info), onWin(), onNope(), onStep(b), onPick(i) } */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});

  function makeBoard(level, view, opts = {}) {
    const spec = view.spec;
    const B = {
      level, spec, view, pos: spec.start.slice(), moves: 0, history: [], last: -1, won: false,
      drag: null, sel: -1, cursor: { x: 0, y: 0 }, held: -1, keyStart: null, cursorOn: false, color: opts.color || '#ffd400',
    };
    const merge = opts.merge !== false;
    const canAct = () => !B.won && (!opts.canAct || opts.canAct(B));
    const same = (a, b) => a.every((v, k) => v === b[k]);
    const at = (i) => [B.pos[2 * i], B.pos[2 * i + 1]];

    // the piece covering cell point (x, y) in cells, or -1
    function pieceAt(x, y) {
      for (let i = 0; i < spec.n; i++) {
        const [px, py] = at(i), [pw, ph] = spec.size[i];
        if (x >= px && x < px + pw && y >= py && y < py + ph) return i;
      }
      return -1;
    }

    // the shortest run of single-cell slides from a to b, for piece i (through the spots it can reach)
    function route(i, from, to) {
      if (from[0] === to[0] && from[1] === to[1]) return [];
      const spots = HH.reach(spec, B.pos, i);
      spots.push(at(i));
      const key = (p) => p[0] + ',' + p[1];
      const ok = new Set(spots.map(key));
      const prev = new Map([[key(from), null]]);
      const queue = [from];
      while (queue.length) {
        const p = queue.shift();
        if (p[0] === to[0] && p[1] === to[1]) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = [p[0] + dx, p[1] + dy];
          if (!ok.has(key(q)) || prev.has(key(q))) continue;
          prev.set(key(q), p);
          queue.push(q);
        }
      }
      if (!prev.has(key(to))) return [to];
      const out = [];
      for (let p = to; p && key(p) !== key(from); p = prev.get(key(p))) out.unshift(p);
      return out;
    }

    // Make the move: piece i to (x, y). Returns false (and changes nothing) unless it's legal.
    function commit(i, x, y, how = 'drag') {
      const before = B.pos;
      const next = HH.apply(spec, before, i, x, y);
      if (!next) return false;
      const hinted = view.hinted;
      if (merge && i === B.last && B.history.length) {
        // the same block again: still the same move; back where it was, and the move is gone
        const top = B.history[B.history.length - 1];
        if (same(top.pos, next)) {
          B.history.pop();
          B.moves--;
          B.last = top.last;
        }
      } else {
        B.history.push({ pos: before, last: B.last });
        B.moves++;
        B.last = i;
      }
      B.pos = next;
      view.hint(null);
      const info = { i, x, y, how, moves: B.moves, followed: !!(hinted && hinted.i === i && hinted.x === x && hinted.y === y) };
      if (HH.won(spec, B.pos)) {
        B.won = true;
        clearSelect();
        view.cursor(null);
      }
      if (opts.onMove) opts.onMove(info, B);
      if (B.won && opts.onWin) opts.onWin(B);
      return true;
    }

    // slide piece i to (x, y) along the board, then commit (taps, ghosts, your brother's tip, the CPU, tests)
    function moveTo(i, x, y, how = 'tap') {
      if (B.won || !HH.apply(spec, B.pos, i, x, y)) return false;
      const cells = route(i, at(i), [x, y]);
      view.path(i, cells);
      view.target(i, x, y);
      return commit(i, x, y, how);
    }

    const leads = (i, spots) => spots.map((s) => HH.lead(spec, B.pos, i, s[0], s[1]));
    function select(i) {
      B.sel = i;
      const spots = HH.reach(spec, B.pos, i);
      view.ghosts(i, leads(i, spots));
      view.lift(i, true);
      if (opts.onPick) opts.onPick(i);
    }
    function clearSelect() {
      if (B.sel >= 0) view.lift(B.sel, false);
      B.sel = -1;
      view.ghosts(-1);
    }

    // the one spot a tap means, or null if the player has to choose
    function tapSpot(i, spots) {
      const h = view.hinted;
      if (h && h.i === i) return [h.x, h.y];
      const out = i === 0 && spots.find((s) => s[1] === spec.h - spec.len[0]);
      if (out) return out;
      const [x, y] = at(i);
      const back = spots.filter((s) => s[0] < x || s[1] < y);
      if (back.length && back.length < spots.length) return null; // both ways are open
      return spots[spots.length - 1]; // HH.reach lists each way nearest first
    }

    // a tap on car i (no drag)
    function tapPiece(i) {
      const spots = HH.reach(spec, B.pos, i);
      if (!spots.length) {
        view.wiggle(i);
        clearSelect();
        if (opts.onNope) opts.onNope(i);
        return 'stuck';
      }
      const go = tapSpot(i, spots);
      if (go) {
        clearSelect();
        moveTo(i, go[0], go[1], 'tap');
        return 'moved';
      }
      if (B.sel === i) {
        clearSelect();
        return 'unselected';
      }
      clearSelect();
      select(i);
      return 'selected';
    }

    // the spot the selected car drives to when you tap the free cell at (x, y)
    function ghostAt(x, y) {
      if (B.sel < 0) return null;
      const cx = Math.floor(x), cy = Math.floor(y);
      return HH.reach(spec, B.pos, B.sel).find((s) => {
        const [lx, ly] = HH.lead(spec, B.pos, B.sel, s[0], s[1]);
        return lx === cx && ly === cy;
      }) || null;
    }

    // ---------------------------------------------------------------- pointer

    function down(ray, id) {
      if (!canAct() || B.drag) return false;
      const p = view.local(ray, true);
      if (!p) return false;
      const i = pieceAt(p.x, p.y);
      if (i < 0) {
        const f = view.local(ray, false);
        const g = f && ghostAt(f.x, f.y);
        if (g) {
          const s = B.sel;
          clearSelect();
          moveTo(s, g[0], g[1], 'ghost');
          return true;
        }
        const inside = p.x > -0.3 && p.y > -0.3 && p.x < spec.w + 0.3 && p.y < spec.h + 0.3;
        if (inside) clearSelect();
        return inside;
      }
      const [x0, y0] = at(i);
      const spots = HH.reach(spec, B.pos, i);
      B.drag = { id, i, start: [x0, y0], cur: [x0, y0], off: { x: p.x - x0, y: p.y - y0 }, down: { x: p.x, y: p.y }, moved: false, spots: spots.concat([[x0, y0]]) };
      view.lift(i, true);
      if (B.sel >= 0 && B.sel !== i) clearSelect();
      if (B.sel !== i) view.ghosts(i, leads(i, spots));
      if (opts.onPick) opts.onPick(i);
      return true;
    }

    function move(ray, id) {
      const d = B.drag;
      if (!d || d.id !== id || B.won) return;
      const p = view.local(ray, true);
      if (!p) return;
      if (Math.hypot(p.x - d.down.x, p.y - d.down.y) > 0.22) d.moved = true;
      if (!d.moved) return;
      const want = { x: p.x - d.off.x, y: p.y - d.off.y };
      const dist = (s) => Math.hypot(s[0] - want.x, s[1] - want.y);
      let best = d.cur, bd = dist(d.cur) - 0.08; // a little stickiness, so it doesn't flicker between two spots
      for (const s of d.spots) {
        const dd = dist(s);
        if (dd < bd) {
          bd = dd;
          best = s;
        }
      }
      if (best !== d.cur && (best[0] !== d.cur[0] || best[1] !== d.cur[1])) {
        view.path(d.i, routeWithin(d, d.cur, best));
        d.cur = [best[0], best[1]];
      }
      // lean toward the finger, but only where the block could actually go next
      const can = (dx, dy) => d.spots.some((s) => s[0] === d.cur[0] + dx && s[1] === d.cur[1] + dy);
      let rx = Math.max(-0.3, Math.min(0.3, want.x - d.cur[0])), ry = Math.max(-0.3, Math.min(0.3, want.y - d.cur[1]));
      if ((rx > 0 && !can(1, 0)) || (rx < 0 && !can(-1, 0))) rx = 0;
      if ((ry > 0 && !can(0, 1)) || (ry < 0 && !can(0, -1))) ry = 0;
      view.target(d.i, d.cur[0] + rx, d.cur[1] + ry);
    }

    // a path between two spots of a drag (the drag's own spot list: the position hasn't changed yet)
    function routeWithin(d, from, to) {
      const key = (p) => p[0] + ',' + p[1];
      const ok = new Set(d.spots.map(key));
      const prev = new Map([[key(from), null]]);
      const queue = [from];
      while (queue.length) {
        const p = queue.shift();
        if (p[0] === to[0] && p[1] === to[1]) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const q = [p[0] + dx, p[1] + dy];
          if (!ok.has(key(q)) || prev.has(key(q))) continue;
          prev.set(key(q), p);
          queue.push(q);
        }
      }
      const out = [];
      for (let p = to; p && key(p) !== key(from); p = prev.get(key(p))) out.unshift(p);
      return out;
    }

    function up(ray, id) {
      const d = B.drag;
      if (!d || d.id !== id) return;
      B.drag = null;
      view.lift(d.i, false);
      if (B.sel !== d.i) view.ghosts(-1);
      if (B.won) return;
      if (!d.moved) {
        view.target(d.i, d.start[0], d.start[1]);
        tapPiece(d.i);
        return;
      }
      view.target(d.i, d.cur[0], d.cur[1]);
      clearSelect();
      if (d.cur[0] !== d.start[0] || d.cur[1] !== d.start[1]) commit(d.i, d.cur[0], d.cur[1], 'drag');
    }

    function cancel() {
      const d = B.drag;
      if (!d) return;
      B.drag = null;
      view.lift(d.i, false);
      view.ghosts(-1);
      view.path(d.i, routeWithin(d, d.cur, d.start));
      view.target(d.i, d.start[0], d.start[1]);
    }

    // ---------------------------------------------------------------- keys

    // 'left' | 'right' | 'up' | 'down' | 'grab'
    function key(k) {
      if (!canAct()) return false;
      B.cursorOn = true;
      const dir = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k];
      if (k === 'grab') {
        if (B.held >= 0) return drop();
        const i = pieceAt(B.cursor.x + 0.5, B.cursor.y + 0.5);
        if (i < 0) {
          if (opts.onNope) opts.onNope(-1);
          return false;
        }
        B.held = i;
        B.keyStart = at(i);
        B.keyPos = at(i);
        clearSelect();
        view.lift(i, true);
        view.ghosts(i, leads(i, HH.reach(spec, B.pos, i)));
        if (opts.onPick) opts.onPick(i);
        showCursor();
        return true;
      }
      if (!dir) return false;
      if (B.held >= 0) {
        // push the held block one cell, if that cell is somewhere it can reach in this move
        const i = B.held, q = [B.keyPos[0] + dir[0], B.keyPos[1] + dir[1]];
        const ok = q[0] === B.keyStart[0] && q[1] === B.keyStart[1] || HH.reach(spec, B.pos, i).some((s) => s[0] === q[0] && s[1] === q[1]);
        if (!ok) {
          view.wiggle(i);
          if (opts.onNope) opts.onNope(i);
          return false;
        }
        B.keyPos = q;
        view.path(i, [q]);
        view.target(i, q[0], q[1]);
        B.cursor.x = Math.max(0, Math.min(spec.w - 1, B.cursor.x + dir[0]));
        B.cursor.y = Math.max(0, Math.min(spec.h - 1, B.cursor.y + dir[1]));
        showCursor();
        return true;
      }
      B.cursor.x = Math.max(0, Math.min(spec.w - 1, B.cursor.x + dir[0]));
      B.cursor.y = Math.max(0, Math.min(spec.h - 1, B.cursor.y + dir[1]));
      showCursor();
      return true;
    }
    function drop() {
      const i = B.held;
      if (i < 0) return false;
      B.held = -1;
      view.lift(i, false);
      view.ghosts(-1);
      const [x, y] = B.keyPos;
      if (x !== B.keyStart[0] || y !== B.keyStart[1]) commit(i, x, y, 'key');
      return true;
    }
    function showCursor() {
      if (B.cursorOn && !B.won) view.cursor(B.cursor.x, B.cursor.y, B.color);
    }

    // ---------------------------------------------------------------- undo, restart

    function undo() {
      if (B.won || !B.history.length) return false;
      if (B.drag) cancel();
      if (B.held >= 0) {
        view.lift(B.held, false);
        B.held = -1;
      }
      clearSelect();
      const e = B.history.pop();
      // the block that moved slides back the way it came
      const i = B.last;
      if (i >= 0) {
        const back = [e.pos[2 * i], e.pos[2 * i + 1]];
        view.path(i, route(i, at(i), back));
        view.target(i, back[0], back[1]);
      }
      B.pos = e.pos;
      B.last = e.last;
      B.moves--;
      view.hint(null);
      if (i < 0) view.set(B.pos);
      return true;
    }

    function restart() {
      B.pos = spec.start.slice();
      B.moves = 0;
      B.history = [];
      B.last = -1;
      B.won = false;
      B.drag = null;
      B.held = -1;
      B.sel = -1;
      view.set(B.pos);
      view.cursor(null);
      B.cursorOn = false;
    }

    view.set(B.pos);
    return Object.assign(B, { pieceAt, reachOf: (i) => HH.reach(spec, B.pos, i), commit, moveTo, tapPiece, down, move, up, cancel, key, undo, restart, at, clearSelect });
  }

  HH.makeBoard = makeBoard;
})();
