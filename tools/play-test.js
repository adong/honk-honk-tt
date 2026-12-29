/* Plays the page with real pointer and key events (not game.move or the autopilot). Paste it in the page's console, or
   let a test runner load it, then: await playTest()  →  { ok, failures, ... }.  playTest({ mirror: true }) swaps left and
   right on purpose, to prove the direction checks can fail. */
window.playTest = async (opts = {}) => {
  const fails = [], G = game.G, HH = window.HH, ST = HH.stage, V = THREE.Vector3;
  const ok = (c, m) => { if (!c && fails.length < 20) fails.push(m); return c; };
  const cv = document.getElementById('game');
  const cell = (x, y, top = true) => { // the middle of cell (x, y) on the screen
    const b = G.boards[0], s = b.spec;
    b.view.group.updateMatrixWorld(true);
    return ST.toScreen(new V(x + 0.5 - s.w / 2, top ? HH.trayDims.TOP : HH.trayDims.FLOOR, y + 0.5 - s.h / 2).applyMatrix4(b.view.group.matrixWorld));
  };
  const ptr = (type, p) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: p.x, clientY: p.y, bubbles: true }));
  const key = (k) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); };
  const right = opts.mirror ? 'ArrowLeft' : 'ArrowRight', left = opts.mirror ? 'ArrowRight' : 'ArrowLeft';
  game.hold(true);
  let drags = 0, presses = 0, taps = 0;
  const finish = (l, how) => {
    const b = G.boards[0];
    ok(b.won && b.moves === l.best, `${l.id} ${how}: won ${b.won} in ${b.moves}, best ${l.best}`);
    game.step(3.2);
    ok(G.state === 'result', `${l.id} ${how}: no win panel (${G.state})`);
  };
  for (const l of HH.LEVELS) {
    const path = HH.solve(HH.parse(l), HH.parse(l).start).path;
    // drags
    game.start({ level: l.id, who: 'tommy', players: 1 });
    game.step(0.3);
    let b = G.boards[0];
    for (const m of path) {
      const [x, y] = b.at(m.i), a = cell(x, y), z = cell(m.x, m.y);
      ptr('pointerdown', a);
      for (let k = 1; k <= 6; k++) ptr('pointermove', { x: a.x + ((z.x - a.x) * k) / 6, y: a.y + ((z.y - a.y) * k) / 6 });
      ptr('pointerup', z);
      drags++;
      if (!ok(b.pos[2 * m.i] === m.x && b.pos[2 * m.i + 1] === m.y, `${l.id}: drag of car ${m.i} ended at ${b.at(m.i)}, not ${m.x},${m.y}`)) break;
      game.step(0.1);
    }
    finish(l, 'drags');
    // keys: the arrows move the square the way they point on the screen, and drive the car
    game.start({ level: l.id, who: 'teddy', players: 1 });
    game.step(0.3);
    b = G.boards[0];
    for (const m of path) {
      const go = (tx, ty, at) => {
        for (let n = 0; n < 12; n++) {
          const [cx, cy] = at();
          if (cx === tx && cy === ty) return true;
          const was = cell(cx, cy);
          const horiz = cx !== tx, k = horiz ? (tx > cx ? right : left) : ty > cy ? 'ArrowDown' : 'ArrowUp';
          key(k);
          presses++;
          const [nx, ny] = at(), now = cell(nx, ny);
          if (!ok(horiz ? (now.x - was.x) * (tx - cx) > 0 : (now.y - was.y) * (ty - cy) > 0, `${l.id}: ${k} went the wrong way`)) return false;
        }
        return false;
      };
      if (!go(...b.at(m.i), () => [b.cursor.x, b.cursor.y])) break;
      key('Enter');
      if (!go(m.x, m.y, () => b.keyPos)) break;
      key('Enter');
    }
    finish(l, 'keys');
    // taps with your brother's tip, on the EASY levels
    if (l.tier === 'easy') {
      game.start({ level: l.id, who: 'tommy', players: 1 });
      game.step(0.3);
      b = G.boards[0];
      for (let n = 0; n < l.best && !b.won; n++) {
        key('t');
        game.step(4);
        const h = b.view.hinted;
        if (!ok(h, `${l.id}: no tip came`)) break;
        const p = cell(...b.at(h.i));
        ptr('pointerdown', p);
        ptr('pointerup', p);
        taps++;
      }
      finish(l, 'tips');
    }
    if (fails.length) break;
  }
  return { ok: !fails.length, failures: fails, drags, presses, taps };
};
