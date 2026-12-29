/* TT Honk Honk: one car park in 3D. Tarmac with the bays painted on, a kerb and a hedge all round, the gate with its
   red and white barrier in the bottom wall, and EXIT / 出口 painted on the road outside. The cars are js/cars.js.
     HH.makeTray(spec, opts)           a car park view; its group goes in the scene (the game places it)
       set(pos)                        every car straight to its spot
       local(ray, top)                 a camera ray as a point on the car park, in cells (0, 0 is the top-left corner)
       path(i, cells) / target(i, x, y)  drive car i along cells, then ease to (x, y) (floats in cells)
       lift(i, on), wiggle(i)          a held car rises a little; a car that's stuck shakes
       ghosts(i, spots)                the free cells car i can drive into, as soft blue squares; ghosts(-1) clears them
       hint(m)                         your brother's tip: car m.i glows gold, a gold outline where it goes, a 👇
       cursor(x, y, color)             the keyboard's square (null hides it)
       escape()                        the barrier lifts and the red car drives out
       corners()                       world points for the camera to fit */
(function () {
  'use strict';
  const T = THREE;
  const HH = (window.HH = window.HH || {});
  const { makeCanvas, toTexture, std, emojiTexture, roundRect, FONT } = Kit.gfx;
  const slab = HH.slab;

  const C = 1, GAP = 0.07, RIM = 0.4, BASE_H = 0.3, WALL_H = 0.3, BLOCK_H = 0.6;
  const FLOOR = BASE_H, TOP = FLOOR + BLOCK_H;
  const SPEED = 13; // cells a second when a car drives along a path
  const ZH_FONT = '"Kaiti SC", "STKaiti", KaiTi, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';

  // the tarmac: painted bays, and a dashed gold bay with arrows where the red car has to get to
  function floorTexture(spec) {
    const U = 96;
    const [cv, g] = makeCanvas(spec.w * U, spec.h * U);
    g.fillStyle = '#6d7285';
    g.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < spec.w * spec.h * 60; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
      g.fillRect(Math.random() * cv.width, Math.random() * cv.height, 3, 3);
    }
    g.strokeStyle = 'rgba(255,255,255,0.42)';
    g.lineWidth = 4;
    for (let y = 0; y < spec.h; y++) {
      for (let x = 0; x < spec.w; x++) {
        roundRect(g, x * U + 6, y * U + 6, U - 12, U - 12, 12);
        g.stroke();
      }
    }
    const gx = spec.gate * U, gy = (spec.h - 2) * U;
    g.fillStyle = 'rgba(255,212,0,0.28)';
    roundRect(g, gx + 6, gy + 6, U - 12, 2 * U - 12, 18);
    g.fill();
    g.setLineDash([16, 11]);
    g.lineWidth = 7;
    g.strokeStyle = '#ffd400';
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 12;
    g.lineCap = g.lineJoin = 'round';
    for (const k of [0.55, 1.05]) {
      g.beginPath();
      g.moveTo(gx + U * 0.27, gy + U * k);
      g.lineTo(gx + U * 0.5, gy + U * (k + 0.22));
      g.lineTo(gx + U * 0.73, gy + U * k);
      g.stroke();
    }
    return toTexture(cv);
  }

  // EXIT (出口) painted on the road outside the gate, with an arrow
  function exitTexture() {
    const [cv, g] = makeCanvas(192, 384);
    g.fillStyle = '#5c6072';
    g.fillRect(0, 0, 192, 384);
    g.fillStyle = '#ffffff';
    g.fillRect(8, 0, 8, 384);
    g.fillRect(176, 0, 8, 384);
    const word = Kit.lang ? Kit.lang.t('EXIT') : 'EXIT';
    const zh = Kit.lang && Kit.lang.is('zh');
    g.font = zh ? `900 74px ${ZH_FONT}` : `54px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 10;
    g.strokeStyle = '#14121f';
    g.fillStyle = '#ffd400';
    g.strokeText(word, 96, 130);
    g.fillText(word, 96, 130);
    g.font = `80px ${FONT}`;
    g.strokeText('▼', 96, 240);
    g.fillText('▼', 96, 240);
    return toTexture(cv);
  }

  function frameTexture() {
    const [cv, g] = makeCanvas(128, 128);
    g.lineWidth = 12;
    g.strokeStyle = '#ffffff';
    roundRect(g, 8, 8, 112, 112, 22);
    g.stroke();
    return toTexture(cv);
  }

  const shared = {};
  function sharedMats() {
    if (shared.kerb) return shared;
    shared.kerb = std('#d9d6e0', { roughness: 0.8 });
    shared.hedge = std('#3f9e3a', { roughness: 0.9 });
    shared.post = std('#ffcc33', { roughness: 0.5 });
    shared.cap = std('#e23b2e', { roughness: 0.4 });
    shared.white = std('#ffffff', { roughness: 0.5 });
    shared.frame = frameTexture();
    return shared;
  }

  // ---------------------------------------------------------------- a tray

  function makeTray(spec, opts = {}) {
    const M = sharedMats();
    const group = new T.Group();
    const W = spec.w * C, H = spec.h * C;
    const ox = -W / 2, oz = -H / 2; // the top-left corner of cell (0, 0), in the group's space
    const who = HH.cast(spec);

    // the kerb, the tarmac and the hedge
    const base = new T.Mesh(slab(W + 2 * RIM, H + 2 * RIM, BASE_H, 0.3, 0.05), M.kerb);
    base.position.y = 0;
    group.add(base);
    const floor = new T.Mesh(new T.PlaneGeometry(W, H), std('#ffffff', { map: floorTexture(spec), roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR + 0.004;
    group.add(floor);
    const hedge = (x0, x1, z0, z1) => {
      const w = x1 - x0, d = z1 - z0;
      if (w <= 0.01 || d <= 0.01) return;
      const m = new T.Mesh(slab(w, d, WALL_H, Math.min(0.14, w / 2, d / 2), 0.05), M.hedge);
      m.position.set((x0 + x1) / 2, FLOOR, (z0 + z1) / 2);
      group.add(m);
    };
    hedge(ox - RIM, ox + W + RIM, oz - RIM, oz); // top
    hedge(ox - RIM, ox, oz, oz + H + RIM); // left
    hedge(ox + W, ox + W + RIM, oz, oz + H + RIM); // right
    const g0 = ox + spec.gate * C, g1 = g0 + C;
    hedge(ox, g0, oz + H, oz + H + RIM); // bottom, left of the gate
    hedge(g1, ox + W, oz + H, oz + H + RIM); // bottom, right of the gate
    for (const x of [g0, g1]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.85, 12), M.post);
      post.position.set(x, FLOOR + 0.42, oz + H + RIM / 2);
      group.add(post);
      const cap = new T.Mesh(new T.SphereGeometry(0.17, 12, 8), M.cap);
      cap.position.set(x, FLOOR + 0.9, oz + H + RIM / 2);
      group.add(cap);
    }
    // the barrier: a red and white arm on the right post, over the gate until the red car is out
    const arm = new T.Group();
    arm.position.set(g1, FLOOR + 0.62, oz + H + RIM / 2);
    for (let k = 0; k < 4; k++) {
      const bit = new T.Mesh(new T.BoxGeometry(0.24, 0.12, 0.1), k % 2 ? M.white : M.cap);
      bit.position.x = -0.14 - k * 0.24;
      arm.add(bit);
    }
    group.add(arm);
    // the road out of the gate
    const pathLen = 2.3;
    const exitMat = new T.MeshStandardMaterial({ map: exitTexture(), roughness: 1 });
    const pathMesh = new T.Mesh(new T.PlaneGeometry(C + 0.2, pathLen), exitMat);
    pathMesh.rotation.x = -Math.PI / 2;
    pathMesh.position.set((g0 + g1) / 2, 0.02, oz + H + RIM + pathLen / 2 - 0.05);
    group.add(pathMesh);

    // the cars: the red one points at the gate, the others face either way along their line
    const blocks = who.map((c, i) => {
      const [pw, ph] = spec.size[i];
      const holder = new T.Group();
      const car = HH.buildCar(c, spec.len[i]);
      const flip = i % 2 === 0;
      car.group.rotation.y = i === 0 ? 0 : spec.vert[i] ? (flip ? Math.PI : 0) : flip ? Math.PI / 2 : -Math.PI / 2;
      holder.add(car.group);
      group.add(holder);
      return {
        i, c, pw, ph, holder, car, mat: car.mat, disp: { x: 0, y: 0 }, tgt: { x: 0, y: 0 }, queue: [], lift: 0, liftTo: 0, wob: 9, hopV: 0, hopY: 0, glow: 0,
        fwd: i === 0 ? 1 : flip === spec.vert[i] ? -1 : 1,
      };
    });
    function relabel() {
      if (exitMat.map) exitMat.map.dispose();
      exitMat.map = exitTexture();
      exitMat.needsUpdate = true;
    }
    relabel();

    // the ghosts (where a held block can go), your brother's gold one, his 👇, and the keyboard square
    const ghostPool = [];
    const ghostMat = new T.MeshBasicMaterial({ color: '#4cc3ff', transparent: true, opacity: 0.5, depthWrite: false });
    const hintMat = new T.MeshBasicMaterial({ color: '#ffd400', transparent: true, opacity: 0.6, depthWrite: false });
    const ghostGeo = {};
    function ghostMesh(k, pw, ph, mat) {
      const key = pw + 'x' + ph;
      if (!ghostGeo[key]) ghostGeo[key] = slab(pw * C - GAP - 0.04, ph * C - GAP - 0.04, 0.1, 0.18, 0.04);
      let g = ghostPool[k];
      if (!g) {
        g = new T.Mesh(ghostGeo[key], mat);
        g.renderOrder = 3;
        ghostPool[k] = g;
        group.add(g);
      }
      g.geometry = ghostGeo[key];
      g.material = mat;
      g.visible = true;
      return g;
    }
    const st = { ghostFor: -1, spots: [], hint: null, t: 0, escaping: -1, cursor: null };
    const finger = new T.Sprite(new T.SpriteMaterial({ map: emojiTexture('👇'), depthTest: false, depthWrite: false, transparent: true }));
    finger.scale.setScalar(0.9);
    finger.renderOrder = 25;
    finger.visible = false;
    group.add(finger);
    const star = new T.Sprite(new T.SpriteMaterial({ map: emojiTexture('⭐'), depthTest: false, depthWrite: false, transparent: true }));
    star.scale.setScalar(0.6);
    star.renderOrder = 24;
    star.visible = false;
    group.add(star);
    const cursorMat = new T.MeshBasicMaterial({ map: M.frame, color: '#ffd400', transparent: true, depthTest: false, depthWrite: false });
    const cursor = new T.Mesh(new T.PlaneGeometry(C * 0.98, C * 0.98), cursorMat);
    cursor.rotation.x = -Math.PI / 2;
    cursor.renderOrder = 23;
    cursor.visible = false;
    group.add(cursor);

    const centreX = (x, pw) => ox + (x + pw / 2) * C;
    const centreZ = (y, ph) => oz + (y + ph / 2) * C;

    function set(pos) {
      st.escaping = -1;
      blocks.forEach((b) => {
        b.disp.x = b.tgt.x = pos[2 * b.i];
        b.disp.y = b.tgt.y = pos[2 * b.i + 1];
        b.queue.length = 0;
        b.lift = b.liftTo = 0;
        b.wob = 9;
        b.hopY = b.hopV = 0;
        b.holder.visible = true;
        b.holder.scale.setScalar(1);
        b.holder.rotation.set(0, 0, 0);
      });
      ghosts(-1);
      hint(null);
      arm.rotation.z = 0;
      place();
    }

    function place() {
      for (const b of blocks) {
        if (b.i === st.escaping) continue;
        const wob = b.wob < 0.4 ? Math.sin(b.wob * 40) * 0.07 * (1 - b.wob / 0.4) : 0;
        b.holder.position.set(centreX(b.disp.x, b.pw), FLOOR + b.lift + b.hopY, centreZ(b.disp.y, b.ph));
        b.holder.rotation.y = wob;
      }
    }

    // A camera ray as a point on this tray, in cells; `top` = at the height of the block tops (else the floor).
    const plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hitV = new T.Vector3(), inv = new T.Matrix4(), localRay = new T.Ray();
    function local(ray, top = true) {
      group.updateMatrixWorld(true);
      inv.copy(group.matrixWorld).invert();
      localRay.copy(ray).applyMatrix4(inv);
      plane.constant = -(top ? TOP : FLOOR + 0.06);
      if (!localRay.intersectPlane(plane, hitV)) return null;
      return { x: (hitV.x - ox) / C, y: (hitV.z - oz) / C };
    }

    function path(i, cells) {
      const b = blocks[i];
      for (const [x, y] of cells) b.queue.push({ x, y });
    }
    function target(i, x, y) {
      blocks[i].tgt.x = x;
      blocks[i].tgt.y = y;
    }
    const lift = (i, on) => { if (blocks[i]) blocks[i].liftTo = on ? 0.16 : 0; };
    const wiggle = (i) => { if (blocks[i]) blocks[i].wob = 0; };
    const hop = (i) => { if (blocks[i] && blocks[i].hopY < 0.02) blocks[i].hopV = 2.4; };

    function ghosts(i, spots = []) {
      st.ghostFor = i;
      st.spots = i >= 0 ? spots : [];
      layoutGhosts();
    }
    // your brother's tip { i, x, y } (null clears it)
    function hint(m) {
      st.hint = m;
      layoutGhosts();
    }
    function layoutGhosts() {
      let k = 0;
      if (st.ghostFor >= 0) {
        const b = blocks[st.ghostFor];
        for (const [x, y] of st.spots) {
          const g = ghostMesh(k++, 1, 1, ghostMat);
          g.position.set(centreX(x, 1), FLOOR + 0.02, centreZ(y, 1));
        }
      }
      if (st.hint) {
        const b = blocks[st.hint.i];
        const g = ghostMesh(k++, b.pw, b.ph, hintMat);
        g.position.set(centreX(st.hint.x, b.pw), FLOOR + 0.03, centreZ(st.hint.y, b.ph));
        star.position.set(centreX(st.hint.x, b.pw), FLOOR + 0.45, centreZ(st.hint.y, b.ph));
      }
      for (; k < ghostPool.length; k++) if (ghostPool[k]) ghostPool[k].visible = false;
      finger.visible = star.visible = !!st.hint;
    }

    function setCursor(x, y, color = '#ffd400') {
      st.cursor = x === null || x === undefined ? null : { x, y };
      cursor.visible = !!st.cursor;
      if (st.cursor) {
        cursorMat.color.set(color);
        cursor.position.set(centreX(x, 1), TOP + 0.03, centreZ(y, 1));
      }
    }

    function escape() {
      const b = blocks[0];
      st.escaping = 0;
      st.escT = 0;
      b.from = b.holder.position.clone();
    }

    function update(dt) {
      st.t += dt;
      for (const b of blocks) {
        const wasX = b.disp.x, wasY = b.disp.y;
        if (b.queue.length) {
          let left = SPEED * dt;
          while (left > 0 && b.queue.length) {
            const q = b.queue[0];
            const dx = q.x - b.disp.x, dy = q.y - b.disp.y, d = Math.hypot(dx, dy);
            if (d <= left) {
              b.disp.x = q.x;
              b.disp.y = q.y;
              b.queue.shift();
              left -= d;
              if (opts.onStep) opts.onStep(b);
            } else {
              b.disp.x += (dx / d) * left;
              b.disp.y += (dy / d) * left;
              left = 0;
            }
          }
        } else {
          const k = 1 - Math.exp(-28 * dt);
          b.disp.x += (b.tgt.x - b.disp.x) * k;
          b.disp.y += (b.tgt.y - b.disp.y) * k;
        }
        b.lift += (b.liftTo - b.lift) * (1 - Math.exp(-18 * dt));
        b.wob += dt;
        b.hopV -= 16 * dt;
        b.hopY = Math.max(0, b.hopY + b.hopV * dt);
        if (b.hopY === 0 && b.hopV < 0) b.hopV = 0;
        const glow = st.hint && st.hint.i === b.i ? 0.35 + 0.3 * Math.sin(st.t * 7) : b.liftTo > 0 ? 0.18 : 0;
        b.glow += (glow - b.glow) * (1 - Math.exp(-14 * dt));
        b.mat.emissiveIntensity = b.glow;
        const went = (b.disp.x - wasX + b.disp.y - wasY) * b.fwd;
        if (went) for (const w of b.car.wheels) w.rotation.x += went / 0.17;
        b.car.lights.forEach((m, k) => { m.emissiveIntensity = Math.sin(st.t * 9) > 0 === (k === 0) ? 0.9 : 0.1; });
      }
      place();
      if (st.hint) {
        const b = blocks[st.hint.i];
        finger.position.set(b.holder.position.x, TOP + 0.75 + Math.abs(Math.sin(st.t * 5)) * 0.3, b.holder.position.z);
        star.material.rotation = st.t * 2;
      }
      for (const g of ghostPool) if (g && g.visible) g.material.opacity = (g.material === hintMat ? 0.5 : 0.45) + 0.13 * Math.sin(st.t * 6);
      cursorMat.opacity = 0.75 + 0.25 * Math.sin(st.t * 8);
      if (st.escaping >= 0) {
        // the barrier lifts, then out through the gate and down the road, with a hop at the end
        const b = blocks[st.escaping];
        st.escT += dt;
        arm.rotation.z = -Math.min(1, st.escT / 0.3) * 1.35;
        const u = Math.max(0, Math.min(1, (st.escT - 0.2) / 0.9));
        const e = u * u * (3 - 2 * u);
        const dropped = Math.min(1, Math.max(0, (e * (RIM + 1.95) - RIM - 0.6) / 0.5)); // off the kerb, onto the road
        const hopT = st.escT - 1.1;
        b.holder.position.set(b.from.x, FLOOR - (BASE_H - 0.02) * dropped + (hopT > 0 ? Math.abs(Math.sin(hopT * 6)) * 0.35 * Math.exp(-hopT * 1.5) : 0), b.from.z + e * (RIM + 1.95));
        if (u < 1) for (const w of b.car.wheels) w.rotation.x += dt * 14;
      }
    }

    // world points round the tray and its path, for the camera
    function corners(out = []) {
      group.updateMatrixWorld(true);
      const pts = [[ox - RIM, 0, oz - RIM], [ox + W + RIM, 0, oz - RIM], [ox - RIM, 0, oz + H + RIM + pathLen * 0.8], [ox + W + RIM, 0, oz + H + RIM + pathLen * 0.8], [ox - RIM, TOP, oz - RIM], [ox + W + RIM, TOP, oz - RIM]];
      for (const p of pts) out.push(new T.Vector3(p[0], p[1], p[2]).applyMatrix4(group.matrixWorld));
      return out;
    }

    // a block's centre in world space (for flyers and the brother to point at)
    function blockWorld(i, out = new T.Vector3()) {
      group.updateMatrixWorld(true);
      return blocks[i].holder.getWorldPosition(out);
    }
    // a cell spot's centre in world space for piece i standing at (x, y)
    function spotWorld(i, x, y, out = new T.Vector3()) {
      group.updateMatrixWorld(true);
      const b = blocks[i];
      return out.set(centreX(x, b.pw), TOP, centreZ(y, b.ph)).applyMatrix4(group.matrixWorld);
    }

    function dispose() {
      group.traverse((o) => {
        if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      });
      for (const b of blocks) {
        b.mat.dispose();
        b.car.lights.forEach((m) => m.dispose());
      }
      if (exitMat.map) exitMat.map.dispose();
      if (group.parent) group.parent.remove(group);
    }

    return {
      spec, group, who, blocks, set, local, path, target, lift, wiggle, hop, ghosts, hint, cursor: setCursor, escape, update,
      corners, blockWorld, spotWorld, relabel, dispose,
      get busy() { return blocks.some((b) => b.queue.length > 0); },
      get hinted() { return st.hint; },
      get ghostSpots() { return st.ghostFor >= 0 ? { i: st.ghostFor, spots: st.spots.slice() } : null; },
      size: { w: W + 2 * RIM, h: H + 2 * RIM, pathLen },
    };
  }

  HH.makeTray = makeTray;
  HH.trayDims = { C, RIM, TOP, FLOOR };
})();
