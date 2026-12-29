/* TT Honk Honk: the cars. Chunky toy cars built from rounded blocks, with googly eyes on the bonnet: the boys' little red
   car (always car 0), nine other cars 2 cells long, and four big ones 3 cells long. Every car in a level is a
   different one, so your brother can name the one to move.
     HH.cast(spec)       who each car is: { type, en, zh, color }
     HH.buildCar(c, len) a car: { group, mat, wheels, lights }. It stands on y = 0 and points down the +z axis; `mat` is
                         the paint (it glows for a tip), `lights` are the police car's and the ambulance's blinkers */
(function () {
  'use strict';
  const T = THREE;
  const HH = (window.HH = window.HH || {});
  const { std } = Kit.gfx;

  const HERO = { type: 'hero', en: 'RED CAR', zh: '小红车', color: '#ff3b30' };
  const SHORT = [
    { type: 'taxi', en: 'TAXI', zh: '出租车', color: '#ffc21a' },
    { type: 'police', en: 'POLICE CAR', zh: '警车', color: '#2f6bff' },
    { type: 'icecream', en: 'ICE CREAM VAN', zh: '冰淇淋车', color: '#ff9ecb' },
    { type: 'car', en: 'GREEN CAR', zh: '绿色小车', color: '#35c45a' },
    { type: 'ambulance', en: 'AMBULANCE', zh: '救护车', color: '#ffffff' },
    { type: 'car', en: 'PURPLE CAR', zh: '紫色小车', color: '#9a5cf0' },
    { type: 'pickup', en: 'PICKUP TRUCK', zh: '皮卡车', color: '#18b8c9' },
    { type: 'car', en: 'BROWN CAR', zh: '棕色小车', color: '#a8693c' },
    { type: 'car', en: 'BLACK CAR', zh: '黑色小车', color: '#4a4a5c' },
  ];
  const LONG = [
    { type: 'bus', en: 'SCHOOL BUS', zh: '校车', color: '#ff9f1c' },
    { type: 'dump', en: 'DUMP TRUCK', zh: '翻斗车', color: '#f2c200' },
    { type: 'milk', en: 'MILK TRUCK', zh: '牛奶车', color: '#5cb8ff' },
    { type: 'garbage', en: 'GARBAGE TRUCK', zh: '垃圾车', color: '#3f9e52' },
  ];

  function cast(spec) {
    let s = 0, l = 0;
    return spec.kind.map((k) => (k === 'X' ? HERO : k === 'T' ? LONG[l++ % LONG.length] : SHORT[s++ % SHORT.length]));
  }

  // A rounded slab, w wide (x), d deep (z) and h tall, standing on y = 0. Shapes are kept and shared by every car.
  const geos = new Map();
  function keep(key, make) {
    if (!geos.has(key)) {
      const g = make();
      g.userData.shared = true;
      geos.set(key, g);
    }
    return geos.get(key);
  }
  function slab(w, d, h, r, bevel = 0.04) {
    return keep(['s', w, d, h, r, bevel].map((v) => (+v ? (+v).toFixed(3) : v)).join(), () => {
      const s = new T.Shape();
      const x = -w / 2 + bevel, y = -d / 2 + bevel, ww = w - 2 * bevel, dd = d - 2 * bevel, rr = Math.max(0.01, r - bevel);
      s.moveTo(x + rr, y);
      s.lineTo(x + ww - rr, y);
      s.quadraticCurveTo(x + ww, y, x + ww, y + rr);
      s.lineTo(x + ww, y + dd - rr);
      s.quadraticCurveTo(x + ww, y + dd, x + ww - rr, y + dd);
      s.lineTo(x + rr, y + dd);
      s.quadraticCurveTo(x, y + dd, x, y + dd - rr);
      s.lineTo(x, y + rr);
      s.quadraticCurveTo(x, y, x + rr, y);
      const g = new T.ExtrudeGeometry(s, { depth: h - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, bevel, 0);
      return g;
    });
  }
  const ball = (r) => keep('b' + r, () => new T.SphereGeometry(r, 14, 10));
  const tube = (r, h) => keep('t' + r + ',' + h, () => new T.CylinderGeometry(r, r, h, 16));
  const cone = (r, h) => keep('c' + r + ',' + h, () => new T.ConeGeometry(r, h, 14));

  const M = {
    glass: std('#bfeaff', { roughness: 0.15, metalness: 0.1 }), tyre: std('#24222e', { roughness: 0.9 }), hub: std('#e8e8f0', { roughness: 0.4 }),
    white: std('#ffffff', { roughness: 0.5 }), black: std('#14121f', { roughness: 0.5 }), lamp: std('#fff3a8', { roughness: 0.3 }),
    red: std('#ff3b30', { roughness: 0.5 }), yellow: std('#ffd400', { roughness: 0.5 }), grey: std('#8d8fa0', { roughness: 0.6 }),
    cream: std('#fff1d6', { roughness: 0.7 }), wafer: std('#d99a4e', { roughness: 0.8 }), sand: std('#c99a5b', { roughness: 1 }), cheek: std('#ff8fa8', { roughness: 0.7 }),
  };

  function buildCar(c, len) {
    const group = new T.Group();
    const L = len - 0.16, W = 0.78;
    const mat = std(c.color, { roughness: 0.42 });
    mat.emissive = new T.Color('#ffd400');
    mat.emissiveIntensity = 0;
    const wheels = [], lights = [];
    const add = (geo, m, x, y, z, parent = group) => {
      const o = new T.Mesh(geo, m);
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    };
    // wheels
    const zs = len === 3 ? [-L / 2 + 0.42, L / 2 - 0.42, -L / 2 + 0.84] : [-L / 2 + 0.38, L / 2 - 0.38];
    for (const z of zs) {
      for (const s of [-1, 1]) {
        const w = add(tube(0.17, 0.14), M.tyre, s * (W / 2 - 0.03), 0.17, z);
        w.rotation.z = Math.PI / 2;
        add(tube(0.085, 0.16), M.hub, 0, 0, 0, w);
        wheels.push(w);
      }
    }
    // paint, bumper and lamps
    add(slab(W, L, 0.3, 0.2, 0.06), mat, 0, 0.13, 0);
    for (const s of [-1, 1]) {
      add(ball(0.075), M.lamp, s * 0.26, 0.29, L / 2 - 0.03);
      add(ball(0.055), M.red, s * 0.27, 0.3, -L / 2 + 0.03);
    }
    const front = L / 2, back = -L / 2;
    // a cab with windows all round: from z0 to z1, painted roof on top
    const cab = (z0, z1, h = 0.27, roof = mat) => {
      const d = z1 - z0, z = (z0 + z1) / 2;
      add(slab(W - 0.12, d, h, 0.14, 0.05), M.glass, 0, 0.41, z);
      add(slab(W - 0.14, d - 0.14, 0.09, 0.12, 0.035), roof, 0, 0.41 + h - 0.02, z);
      for (const zz of d > 0.75 ? [z] : []) add(slab(W - 0.1, 0.08, h, 0.03, 0.01), roof, 0, 0.41, zz);
      return 0.41 + h + 0.07;
    };
    let eyeZ = front - 0.24, eyeY = 0.5;
    if (c.type === 'bus') {
      add(slab(W - 0.04, L - 0.42, 0.42, 0.14, 0.05), mat, 0, 0.36, -0.17);
      for (let k = 0; k < 4; k++) add(slab(W, 0.36, 0.2, 0.05, 0.02), M.glass, 0, 0.5, back + 0.36 + k * 0.5);
      add(slab(W + 0.01, L - 0.5, 0.05, 0.03, 0.01), M.black, 0, 0.4, -0.17);
      for (const z of [-0.75, 0.35]) add(slab(0.36, 0.36, 0.07, 0.06, 0.02), M.white, 0, 0.77, z);
    } else if (c.type === 'dump') {
      cab(front - 0.98, front - 0.42);
      add(slab(W, 1.55, 0.4, 0.1, 0.05), M.grey, 0, 0.38, back + 0.82);
      for (const [x, z, r] of [[-0.12, 0.4, 0.26], [0.14, 0.8, 0.28], [-0.08, 1.2, 0.26]]) add(ball(r), M.sand, x, 0.72, back + z).scale.y = 0.6;
    } else if (c.type === 'milk') {
      cab(front - 0.98, front - 0.42);
      const t = add(tube(0.36, 1.5), M.white, 0, 0.72, back + 0.82);
      t.rotation.x = Math.PI / 2;
      for (const z of [0.3, 0.82, 1.34]) {
        const r = add(tube(0.375, 0.09), mat, 0, 0.72, back + z);
        r.rotation.x = Math.PI / 2;
      }
    } else if (c.type === 'garbage') {
      cab(front - 0.98, front - 0.42);
      add(slab(W, 1.35, 0.58, 0.16, 0.06), mat, 0, 0.38, back + 0.9);
      add(slab(W - 0.1, 0.34, 0.44, 0.1, 0.05), M.grey, 0, 0.38, back + 0.18);
      for (const z of [0.55, 0.95, 1.35]) add(slab(W - 0.12, 0.1, 0.06, 0.03, 0.02), M.yellow, 0, 0.95, back + z);
    } else if (c.type === 'icecream') {
      add(slab(W - 0.04, L - 0.5, 0.4, 0.14, 0.05), M.cream, 0, 0.38, -0.2);
      add(slab(W + 0.02, 0.62, 0.22, 0.05, 0.02), M.glass, 0, 0.48, -0.28);
      add(slab(W + 0.06, L - 0.46, 0.08, 0.12, 0.03), mat, 0, 0.76, -0.2);
      const k = add(cone(0.17, 0.4), M.wafer, 0, 1.0, -0.25);
      k.rotation.x = Math.PI;
      add(ball(0.2), mat, 0, 1.24, -0.25);
      add(ball(0.07), M.red, 0, 1.45, -0.25);
    } else if (c.type === 'ambulance') {
      add(slab(W - 0.04, L - 0.5, 0.44, 0.12, 0.05), mat, 0, 0.38, -0.2);
      add(slab(W + 0.01, L - 0.2, 0.08, 0.1, 0.02), M.red, 0, 0.32, 0);
      add(slab(W - 0.14, 0.12, 0.24, 0.04, 0.02), M.glass, 0, 0.48, front - 0.49);
      add(slab(0.13, 0.44, 0.05, 0.03, 0.015), M.red, 0, 0.81, -0.32);
      add(slab(0.44, 0.13, 0.05, 0.03, 0.015), M.red, 0, 0.81, -0.32);
    } else if (c.type === 'pickup') {
      cab(front - 1.06, front - 0.46);
      add(slab(W - 0.18, 0.62, 0.05, 0.05, 0.02), M.black, 0, 0.415, back + 0.42);
      for (const [x, z] of [[-0.14, 0.3], [0.14, 0.36], [0, 0.56]]) add(ball(0.15), [M.yellow, M.red, M.white][z > 0.5 ? 2 : x > 0 ? 1 : 0], x, 0.52, back + z);
    } else {
      const top = cab(back + 0.24, front - 0.48);
      if (c.type === 'taxi') {
        add(slab(0.4, 0.18, 0.15, 0.05, 0.02), M.white, 0, top - 0.02, -0.12);
        for (let i = 0; i < 6; i++) add(slab(W + 0.02, 0.13, 0.09, 0.02, 0.01), i % 2 ? M.black : M.white, 0, 0.25, -0.39 + i * 0.15);
      }
      if (c.type === 'police') add(slab(W - 0.13, 0.3, 0.05, 0.05, 0.02), M.white, 0, top, -0.12);
      if (c.type === 'hero') {
        // the boys' car: two white racing stripes and a gold star on the roof
        for (const s of [-1, 1]) {
          add(slab(0.09, 0.44, 0.03, 0.03, 0.01), M.white, s * 0.1, 0.42, front - 0.26);
          add(slab(0.09, 0.9, 0.03, 0.03, 0.01), M.white, s * 0.1, top - 0.01, -0.12);
        }
        const st = new T.Shape();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 0.11 : 0.24, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
          st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        const geo = keep('star', () => new T.ExtrudeGeometry(st, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2));
        add(geo, M.yellow, 0, top + 0.02, -0.12);
      }
    }
    if (c.type === 'police' || c.type === 'ambulance') {
      const y = c.type === 'police' ? 0.86 : 0.88, z = c.type === 'police' ? -0.12 : 0.18;
      [['#ff2b2b', -1], ['#2b7bff', 1]].forEach(([col, s]) => {
        const m = std(col, { roughness: 0.3 });
        m.emissive = new T.Color(col);
        add(ball(0.09), m, s * 0.14, y, z);
        lights.push(m);
      });
    }
    // googly eyes looking up from the bonnet
    for (const s of [-1, 1]) {
      const e = add(ball(0.13), M.white, s * 0.16, eyeY, eyeZ);
      add(ball(0.066), M.black, s * -0.015, 0.075, 0.055, e);
      add(ball(0.05), M.cheek, s * 0.31, 0.4, eyeZ + 0.05);
    }
    return { group, mat, wheels, lights };
  }

  HH.cast = cast;
  HH.buildCar = buildCar;
  HH.slab = slab;
  HH.carNames = [HERO, ...SHORT, ...LONG];
})();
