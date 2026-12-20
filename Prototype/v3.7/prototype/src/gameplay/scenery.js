// Décor généré en code : ciel, nuages, rivière, arbres, chaumières, moulin, château, ruines, herbe et fleurs.
// Les formes sont fusionnées par modèle (peu d'appels de rendu) et colorées par sommet, dans l'esprit des vues de référence.
window.ASTREA = window.ASTREA || {};

ASTREA.Scenery = (function () {
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function M(x, y, z, rx, ry, rz, sx, sy, sz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
    return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz));
  }
  const col = function (h) { return h.isColor ? h : new THREE.Color(h).convertSRGBToLinear(); };
  function rng(seed) {
    let s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  let MAT = null;
  const mat = function () { return MAT || (MAT = new THREE.MeshLambertMaterial({ vertexColors: true })); };
  const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

  // Fusionne des formes colorées en une seule géométrie.
  function Builder() { this.p = []; this.n = []; this.c = []; }
  Builder.prototype.add = function (geo, color, m) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    const pa = g.attributes.position.array, na = g.attributes.normal.array, c = col(color);
    for (let i = 0; i < pa.length; i++) { this.p.push(pa[i]); this.n.push(na[i]); }
    for (let i = 0; i < pa.length / 3; i++) this.c.push(c.r, c.g, c.b);
    g.dispose();
    return this;
  };
  Builder.prototype.box = function (x, y, z, w, h, d, color, ry) { return this.add(UNIT_BOX, color, M(x, y, z, 0, ry || 0, 0, w, h, d)); };
  Builder.prototype.cyl = function (x, y, z, rt, rb, h, seg, color) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, M(x, y, z)); };
  Builder.prototype.cone = function (x, y, z, r, h, seg, color) { return this.add(new THREE.ConeGeometry(r, h, seg), color, M(x, y, z)); };
  Builder.prototype.ico = function (x, y, z, r, color, detail, sx, sy, sz, ry) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, M(x, y, z, 0, ry || 0, 0, sx, sy, sz)); };
  Builder.prototype.geometry = function () {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  };
  Builder.prototype.mesh = function (m) { return new THREE.Mesh(this.geometry(), m || mat()); };

  let H = null, scene = null, sun = null, sky = null, clouds = null, waterTex = null, blades = null, windmillPos = null, rendererRef = null, shadowQuality = 'high', shadowAnchor = null, shadowDirty = true;
  const colliders = { boxes: 0, circles: 0 };
  function colBox(x, z, hw, hd) { const P = ASTREA.Props; if (P && P.addBox) { P.addBox(x - hw, z - hd, x + hw, z + hd); colliders.boxes++; } }
  function colCirc(x, z, r) { const P = ASTREA.Props; if (P && P.addCircle) { P.addCircle(x, z, r); colliders.circles++; } }

  // ---------- Plateformes planes (avant la création du terrain) ----------
  function pads() {
    const L = ASTREA.Layout, W = ASTREA.World, list = [];
    function pad(cx, cz, hx, hz, blend) { list.push({ x0: cx - hx, z0: cz - hz, x1: cx + hx, z1: cz + hz, h: W.baseHeightAt(cx, cz), blend: blend }); }
    pad(L.hamlet.x, L.hamlet.z, 24, 22, 16);
    pad(L.castle.x, L.castle.z, 32, 28, 30);
    pad(L.windmill.x, L.windmill.z, 5, 5, 8);
    pad(L.ruins.x, L.ruins.z, 5, 5, 8);
    return list;
  }

  // ---------- Zones à garder libres (arbres, herbe) ----------
  function clear(x, z, m) {
    const L = ASTREA.Layout, W = ASTREA.World;
    m = m || 0;
    if (Math.hypot(x, z) < 10 + m) return false;
    if (W.riverDist(x, z) < 8 + m) return false;
    if (W.pathDist(x, z) < 3.2 + m) return false;
    if (Math.abs(x - L.hamlet.x) < 27 + m && Math.abs(z - L.hamlet.z) < 25 + m) return false;
    if (Math.abs(x - L.castle.x) < 40 + m && Math.abs(z - L.castle.z) < 36 + m) return false;
    if (Math.hypot(x - L.windmill.x, z - L.windmill.z) < 9 + m) return false;
    if (Math.hypot(x - L.ruins.x, z - L.ruins.z) < 9 + m) return false;
    for (let i = 0; i < L.houses.length; i++) if (Math.hypot(x - L.houses[i].x, z - L.houses[i].z) < 12 + m) return false;
    for (let i = 0; i < L.rocks.length; i++) if (Math.hypot(x - L.rocks[i].x, z - L.rocks[i].z) < 3.5 + m) return false;
    if (Math.abs(x - L.bridges[0].x) < 10 + m && Math.abs(z - L.bridges[0].z) < 17 + m) return false;
    return true;
  }

  // ---------- Ciel, nuages, collines lointaines ----------
  function addSky() {
    const g = new THREE.SphereGeometry(440, 24, 16), pa = g.attributes.position, cs = [];
    const top = col('#4c9be3'), mid = col('#8ec9f2'), hor = col('#d2e7ef'), c = new THREE.Color();
    for (let i = 0; i < pa.count; i++) {
      const t = Math.max(0, pa.getY(i) / 440);
      if (t < 0.25) c.copy(hor).lerp(mid, t / 0.25); else c.copy(mid).lerp(top, Math.min(1, (t - 0.25) / 0.6));
      cs.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.noShadow = true;
    scene.add(sky);

    const r = rng(7), b = new Builder();
    for (let i = 0; i < 10; i++) {
      const a = r() * Math.PI * 2, d = 160 + r() * 200, cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = 110 + r() * 60, s = 0.8 + r();
      for (let k = 0; k < 5; k++) b.ico(cx + (k - 2) * 14 * s, cy + (r() - 0.5) * 5, cz + (r() - 0.5) * 12, (13 + r() * 9) * s, k % 2 ? '#ffffff' : '#eef5fb', 1, 1, 0.5, 0.8);
    }
    clouds = b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    clouds.frustumCulled = false; clouds.userData.noShadow = true;
    scene.add(clouds);

    const far = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: col('#6aa84a') }));
    far.position.y = -0.2; far.userData.noShadow = true; scene.add(far);
    const hb = new Builder(), hr = rng(21);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + hr() * 0.3, d = 290 + hr() * 60, rad = 60 + hr() * 50;
      hb.ico(Math.cos(a) * d, 0, Math.sin(a) * d, rad, hr() > 0.5 ? '#7fbf86' : '#6fae7c', 1, 1.5, 0.5 + hr() * 0.25, 1);
    }
    const hills = hb.mesh(); hills.userData.noShadow = true; scene.add(hills);
  }

  // ---------- Rivière ----------
  function addWater() {
    const W = ASTREA.World, nseg = 110, x0 = -160, x1 = 160, hw = 4.7, y = W.WATER_Y;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= nseg; i++) {
      const x = x0 + (x1 - x0) * i / nseg, zc = W.riverZ(x);
      pos.push(x, y, zc - hw, x, y, zc + hw);
      uv.push(x / 9, 0, x / 9, 1);
      if (i < nseg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const cx = cv.getContext('2d'), r = rng(5);
    cx.fillStyle = '#b9e6ee'; cx.fillRect(0, 0, 128, 128);
    cx.strokeStyle = 'rgba(255,255,255,.75)'; cx.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const x = r() * 128, yy = r() * 128, l = 10 + r() * 22; cx.beginPath(); cx.moveTo(x, yy); cx.quadraticCurveTo(x + l / 2, yy + (r() - 0.5) * 8, x + l, yy); cx.stroke(); cx.beginPath(); cx.moveTo(x - 128, yy); cx.quadraticCurveTo(x - 128 + l / 2, yy, x - 128 + l, yy); cx.stroke(); }
    waterTex = new THREE.CanvasTexture(cv);
    waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: col('#34b2c8'), map: waterTex, transparent: true, opacity: 0.86, shininess: 90, specular: new THREE.Color(0x335566) }));
    m.userData.noShadow = true; m.renderOrder = 1;
    scene.add(m);
  }

  // ---------- Arbres ----------
  function treeGeo(kind) {
    const r = rng(100 + kind * 17), b = new Builder();
    if (kind === 3) {                       // conifère
      b.cyl(0, 1.0, 0, 0.2, 0.32, 2.0, 6, '#5d4128');
      const cs = ['#2f6f3e', '#3a7f45', '#2a6438', '#357a42'];
      for (let i = 0; i < 4; i++) b.cone(0, 2.5 + i * 1.5, 0, 2.0 - i * 0.42, 2.7, 7, cs[i]);
      return b.geometry();
    }
    const th = 2.4 + kind * 0.5, greens = ['#4aa33f', '#3d9140', '#5bb54a', '#2f8138'];
    b.cyl(0, th / 2, 0, 0.2, 0.42, th, 6, '#6b4a2c');
    for (let i = 0; i < 4 + kind; i++) {
      const a = r() * Math.PI * 2, rr = i === 0 ? 0 : 0.8 + r() * 1.2, rad = 1.3 + r() * 0.9;
      b.ico(Math.cos(a) * rr, th + 0.8 + r() * 1.5, Math.sin(a) * rr, rad, greens[(r() * 4) | 0], 1, 1, 0.85, 1, r() * 3);
    }
    return b.geometry();
  }
  function addTrees() {
    const W = ASTREA.World, r = rng(99), spots = [[], [], [], []];
    let tries = 0, n = 0;
    while (n < 100 && tries++ < 2500) {
      let x, z;
      if (r() < 0.35) { x = (r() - 0.5) * 300; z = W.riverZ(x) + (r() < 0.5 ? -1 : 1) * (11 + r() * 12); }   // arbres au bord de la rivière
      else { x = (r() - 0.5) * 380; z = (r() - 0.5) * 380; }
      if (!clear(x, z, 1.5)) continue;
      let ok = true;
      for (let k = 0; k < spots.length && ok; k++) for (let j = 0; j < spots[k].length; j++) if (Math.hypot(spots[k][j][0] - x, spots[k][j][1] - z) < 5) { ok = false; break; }
      if (!ok) continue;
      spots[r() < 0.18 ? 3 : (r() * 3) | 0].push([x, z, 0.9 + r() * 0.7, r() * 6.28]); n++;
    }
    const m = new THREE.Matrix4(), dummy = new THREE.Object3D();
    spots.forEach(function (list, kind) {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(treeGeo(kind), mat(), list.length);
      list.forEach(function (t, i) {
        dummy.position.set(t[0], W.heightAt(t[0], t[1]) - 0.1, t[1]); dummy.rotation.set(0, t[3], 0); dummy.scale.setScalar(t[2]); dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix); colCirc(t[0], t[1], 0.45 * t[2]);
      });
      im.frustumCulled = false; scene.add(im);
    });
  }

  // ---------- Chaumière ----------
  function cottageMesh() {
    const b = new Builder(), Wd = 7, D = 5.4, wh = 2.7, rise = 2.4, hz = D / 2 + 0.55;
    const a = Math.atan2(rise, hz), L = Math.hypot(hz, rise) + 0.2;
    b.box(0, 0.25, 0, Wd + 0.3, 0.5, D + 0.3, '#9a958a');
    b.box(0, 0.5 + (wh - 0.5) / 2, 0, Wd, wh - 0.5, D, '#f6eedb');
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { b.box(c[0] * Wd / 2, wh / 2 + 0.25, c[1] * D / 2, 0.3, wh - 0.1, 0.3, '#6b4a2c'); });
    b.box(0, wh - 0.15, D / 2 + 0.02, Wd, 0.28, 0.12, '#6b4a2c'); b.box(0, wh - 0.15, -D / 2 - 0.02, Wd, 0.28, 0.12, '#6b4a2c');
    b.box(0, 1.5, D / 2 + 0.03, Wd, 0.18, 0.1, '#6b4a2c');
    // toit de chaume : deux pans inclinés + faîtage
    b.add(UNIT_BOX, '#cfa84e', M(0, wh + rise / 2 + 0.1, hz / 2 - 0.05, a, 0, 0, Wd + 1.2, 0.5, L));
    b.add(UNIT_BOX, '#c29a42', M(0, wh + rise / 2 + 0.1, -hz / 2 + 0.05, -a, 0, 0, Wd + 1.2, 0.5, L));
    b.box(0, wh + rise + 0.18, 0, Wd + 1.3, 0.35, 0.6, '#a07d33');
    // pignons de crépi : prisme triangulaire (base = largeur de la maison, sommet = faîtage)
    const gg = new THREE.CylinderGeometry(1, 1, 1, 3); gg.rotateX(-Math.PI / 2); gg.rotateY(Math.PI / 2);
    const gsz = (D / 2) / 0.866, gsy = rise / 1.5;
    [-1, 1].forEach(function (sg) { b.add(gg, '#efe7d4', M(sg * (Wd / 2 - 0.1), wh + 0.5 * gsy, 0, 0, 0, 0, 0.25, gsy, gsz)); });
    // cheminée, porte, fenêtres
    b.box(Wd * 0.28, wh + rise + 0.3, -0.6, 0.9, 2.1, 0.9, '#b9b2a3');
    b.box(0, 1.05, D / 2 + 0.06, 1.15, 2.0, 0.14, '#7b4a2a'); b.box(0, 1.05, D / 2 + 0.03, 1.4, 2.2, 0.1, '#6b4a2c');
    [-2.3, 2.3].forEach(function (x) { b.box(x, 1.7, D / 2 + 0.05, 0.95, 0.85, 0.12, '#5d7e96'); b.box(x, 1.7, D / 2 + 0.03, 1.15, 1.05, 0.1, '#6b4a2c'); });
    [-1.2, 1.4].forEach(function (z) { b.box(Wd / 2 + 0.05, 1.7, z, 0.12, 0.85, 0.95, '#5d7e96'); b.box(-Wd / 2 - 0.05, 1.7, z, 0.12, 0.85, 0.95, '#5d7e96'); });
    return b.mesh();
  }
  function addHamlet() {
    const L = ASTREA.Layout.hamlet, W = ASTREA.World, r = rng(31);
    const proto = cottageMesh();
    L.cottages.forEach(function (c) {
      const x = L.x + c[0], z = L.z + c[1], m = proto.clone();
      m.position.set(x, W.heightAt(x, z) - 0.05, z); m.rotation.y = c[2];
      scene.add(m);
      const odd = Math.abs(Math.sin(c[2])) > 0.5;
      colBox(x, z, (odd ? 2.9 : 3.65), (odd ? 3.65 : 2.9));
    });
    L.plots.forEach(function (p) {
      const x = L.x + p[0], z = L.z + p[1], b = new Builder(), w = 8, d = 5;
      b.box(0, 0.2, 0, w, 0.4, d, '#6b4a2c');
      const veg = ['#4fa33f', '#3f8f3a', '#e0792b', '#7a4f9a', '#3e8fa8', '#8fcf4e'];
      for (let i = 0; i < 22; i++) b.ico((r() - 0.5) * (w - 1), 0.55, (r() - 0.5) * (d - 1), 0.3 + r() * 0.2, veg[(r() * veg.length) | 0], 0, 1, 0.8, 1);
      for (let i = -4; i <= 4; i++) { b.box(i * (w / 8), 0.5, d / 2, 0.12, 1.0, 0.12, '#7a5a38'); b.box(i * (w / 8), 0.5, -d / 2, 0.12, 1.0, 0.12, '#7a5a38'); }
      for (let i = -2; i <= 2; i++) { b.box(w / 2, 0.5, i * (d / 4), 0.12, 1.0, 0.12, '#7a5a38'); b.box(-w / 2, 0.5, i * (d / 4), 0.12, 1.0, 0.12, '#7a5a38'); }
      b.box(0, 0.85, d / 2, w, 0.1, 0.08, '#7a5a38'); b.box(0, 0.85, -d / 2, w, 0.1, 0.08, '#7a5a38'); b.box(w / 2, 0.85, 0, 0.08, 0.1, d, '#7a5a38'); b.box(-w / 2, 0.85, 0, 0.08, 0.1, d, '#7a5a38');
      const m = b.mesh(); m.position.set(x, W.heightAt(x, z) - 0.2, z); m.rotation.y = p[2]; scene.add(m);
    });
  }

  // ---------- Moulin à vent ----------
  function addWindmill() {
    const c = ASTREA.Layout.windmill, W = ASTREA.World, b = new Builder(), y = Math.min(W.heightAt(c.x, c.z), W.heightAt(c.x + 4, c.z), W.heightAt(c.x - 4, c.z), W.heightAt(c.x, c.z + 4), W.heightAt(c.x, c.z - 4));
    b.cyl(0, 0.35, 0, 4.1, 4.3, 0.7, 18, '#6b4a2c');
    b.cyl(0, 4.7, 0, 1.9, 3.0, 8.6, 16, '#ebe4d2');
    b.cyl(0, 2.0, 0, 3.12, 3.18, 0.35, 16, '#c9c0ac'); b.cyl(0, 5.2, 0, 2.55, 2.6, 0.3, 16, '#c9c0ac');
    b.cyl(0, 9.2, 0, 2.5, 2.2, 0.5, 16, '#8a5a34');
    b.cone(0, 10.9, 0, 2.7, 3.0, 16, '#b6402c'); b.ico(0, 12.5, 0, 0.35, '#e0b447', 0);
    b.box(0, 1.1, 3.0, 1.3, 2.2, 0.35, '#7b4a2a'); b.box(0, 2.35, 3.0, 1.7, 0.2, 0.4, '#d9d2bf');
    [[1.5, 5.6, 2.2, 0.4], [2.2, 7.4, 1.4, 1.0], [-1.6, 6.4, 2.0, -0.5]].forEach(function (w) { b.box(w[0] * 0.9, w[1], w[2] + 0.4, 0.55, 0.9, 0.2, '#7b4a2a', w[3]); });
    const mesh = b.mesh();
    const grp = new THREE.Group(); grp.position.set(c.x, y - 0.05, c.z); grp.rotation.y = c.yaw; grp.add(mesh);
    // ailes : pivot à l'avant du toit
    blades = new THREE.Group(); blades.position.set(0, 8.4, 2.5);
    blades.add(makeBlades());
    grp.add(blades);
    scene.add(grp);
    windmillPos = { x: c.x, z: c.z };
    colCirc(c.x, c.z, 3.7);
  }
  function makeBlades() {
    // Ailes construites avec leurs propres couleurs (on n'écrase pas la couleur par sommet).
    const P = [], N = [], C = [];
    function addBox(x, y, z, w, h, d, color, rotZ) {
      const g = UNIT_BOX.clone().toNonIndexed(); g.applyMatrix4(M(x, y, z, 0, 0, 0, w, h, d)); g.applyMatrix4(M(0, 0, 0, 0, 0, rotZ));
      const pa = g.attributes.position.array, na = g.attributes.normal.array, cc = col(color);
      for (let i = 0; i < pa.length; i++) { P.push(pa[i]); N.push(na[i]); }
      for (let i = 0; i < pa.length / 3; i++) C.push(cc.r, cc.g, cc.b);
    }
    addBox(0, 0, 0, 0.8, 0.8, 0.9, '#6b4a2c', 0);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      addBox(0, 4.2, 0, 0.24, 7.6, 0.24, '#7a5a38', a);
      addBox(-0.55, 5.1, 0.05, 0.1, 5.4, 0.1, '#7a5a38', a); addBox(0.55, 5.1, 0.05, 0.1, 5.4, 0.1, '#7a5a38', a);
      for (let i = 0; i < 6; i++) addBox(0, 1.6 + i * 0.95, 0.05, 1.3, 0.1, 0.08, '#e6dcc2', a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return new THREE.Mesh(g, mat());
  }

  // ---------- Château ----------
  function addCastle() {
    const c = ASTREA.Layout.castle, W = ASTREA.World, b = new Builder();
    const WH = '#ecebe6', W2 = '#dcdad2', G = '#e0b447', BL = '#4d63a6', RF = '#f3f3ef';
    const hx = 26, hz = 22, wh = 7, th = 2.2, y = W.heightAt(c.x, c.z);
    // remparts : nord, est, ouest, et sud percé d'une porte de 6 m
    b.box(0, wh / 2, -hz, hx * 2 + th, wh, th, W2); b.box(-hx, wh / 2, 0, th, wh, hz * 2, W2); b.box(hx, wh / 2, 0, th, wh, hz * 2, W2);
    const sw = hx + th / 2 - 3, sc = 3 + sw / 2;
    b.box(-sc, wh / 2, hz, sw, wh, th, W2); b.box(sc, wh / 2, hz, sw, wh, th, W2);
    b.box(0, wh - 1, -hz - th / 2 - 0.03, hx * 2 + th, 0.3, 0.08, G); b.box(-sc, wh - 1, hz + th / 2 + 0.03, sw, 0.3, 0.08, G); b.box(sc, wh - 1, hz + th / 2 + 0.03, sw, 0.3, 0.08, G);
    b.box(-hx - th / 2 - 0.03, wh - 1, 0, 0.08, 0.3, hz * 2, G); b.box(hx + th / 2 + 0.03, wh - 1, 0, 0.08, 0.3, hz * 2, G);
    for (let x = -hx; x <= hx; x += 2.2) { b.box(x, wh + 0.6, -hz, 1.1, 1.2, th + 0.1, W2); if (Math.abs(x) > 3.6) b.box(x, wh + 0.6, hz, 1.1, 1.2, th + 0.1, W2); }
    for (let z = -hz; z <= hz; z += 2.2) { b.box(-hx, wh + 0.6, z, th + 0.1, 1.2, 1.1, W2); b.box(hx, wh + 0.6, z, th + 0.1, 1.2, 1.1, W2); }
    function tower(x, z, r, h) {
      b.cyl(x, h / 2, z, r, r + 0.25, h, 10, WH); b.cyl(x, h * 0.62, z, r + 0.08, r + 0.08, 0.4, 10, G);
      b.cyl(x, h + 0.5, z, r + 0.5, r + 0.5, 1.0, 10, W2);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.box(x + Math.cos(a) * (r + 0.45), h + 1.5, z + Math.sin(a) * (r + 0.45), 1.0, 1.1, 1.4, W2, -a); }
      b.box(x, h * 0.45, z + r - 0.05, 0.6, 1.3, 0.2, BL);
    }
    [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]].forEach(function (p) { tower(p[0], p[1], 3.5, 11); colCirc(c.x + p[0], c.z + p[1], 3.6); });
    tower(0, -hz, 2.9, 9); tower(-hx, 0, 2.9, 9); tower(hx, 0, 2.9, 9);
    tower(-5.6, hz, 3.0, 12); tower(5.6, hz, 3.0, 12); colCirc(c.x - 5.6, c.z + hz, 3.1); colCirc(c.x + 5.6, c.z + hz, 3.1);
    b.box(0, 8.9, hz, 8.4, 3.2, th + 0.5, WH); b.box(0, 7.2, hz + th / 2 + 0.3, 7.2, 0.35, 0.2, G);
    b.add(new THREE.TorusGeometry(3.1, 0.28, 6, 14, Math.PI), G, M(0, 5.6, hz + th / 2 + 0.3));
    b.box(0, 0.08, 14, 5, 0.16, 20, '#d8d4c8');                     // allée dallée jusqu'au donjon
    // donjon : étages, tour fine et flèche
    const kz = -4;
    b.box(0, 6, kz, 18, 12, 16, WH); b.box(0, 12, kz, 18.5, 0.5, 16.5, G);
    b.box(0, 17, kz, 12, 10, 12, WH); b.box(0, 22, kz, 12.5, 0.5, 12.5, G);
    b.box(0, 30, kz, 6, 16, 6, WH); b.box(0, 38, kz, 6.4, 0.5, 6.4, G);
    b.box(0, 44, kz, 3, 12, 3, WH); b.cone(0, 54, kz, 2.6, 8, 8, RF); b.ico(0, 58.4, kz, 0.55, G, 0);
    [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]].forEach(function (o) { b.cyl(o[0], 9.5, kz + o[1] + (o[1] > 0 ? 0 : 0), 1.3, 1.4, 19, 8, WH); b.cone(o[0], 21.8, kz + o[1], 1.8, 5, 8, RF); });
    b.box(0, 3.2, kz + 8.05, 4.6, 6.4, 0.2, G); b.box(0, 3.0, kz + 8.12, 3.6, 6.0, 0.2, '#8a5a2b');
    [-5.5, 5.5].forEach(function (x) { b.box(x, 7, kz + 8.04, 1.6, 5, 0.15, G); b.box(x, 7, kz + 8.1, 1.2, 4.5, 0.15, BL); });
    [-3, 3].forEach(function (x) { b.box(x, 17, kz + 6.04, 1.5, 5.5, 0.15, G); b.box(x, 17, kz + 6.1, 1.1, 5, 0.15, BL); });
    b.box(0, 30, kz + 3.04, 1.8, 7, 0.15, G); b.box(0, 30, kz + 3.1, 1.3, 6.4, 0.15, BL);
    const m = b.mesh(); m.position.set(c.x, y - 0.05, c.z); scene.add(m);
    colBox(c.x, c.z - hz, hx + th / 2, th / 2); colBox(c.x - hx, c.z, th / 2, hz); colBox(c.x + hx, c.z, th / 2, hz);
    colBox(c.x - sc, c.z + hz, sw / 2, th / 2); colBox(c.x + sc, c.z + hz, sw / 2, th / 2);
    colBox(c.x, c.z + kz, 9, 8);
  }

  // ---------- Ruines ----------
  function addRuins() {
    const c = ASTREA.Layout.ruins, W = ASTREA.World, b = new Builder(), S = '#d8d4c8', S2 = '#c4bfb2';
    b.box(-2.1, 2.2, 0, 1.2, 4.4, 1.2, S); b.box(2.1, 2.2, 0, 1.2, 4.4, 1.2, S);
    b.add(new THREE.TorusGeometry(2.1, 0.55, 6, 12, Math.PI), S, M(0, 4.4, 0));
    b.box(0, 6.9, 0, 1.0, 0.8, 1.0, S2);
    b.box(5.2, 0.9, 0.3, 4.4, 1.8, 0.9, S2); b.box(7.6, 0.5, 0.5, 1.4, 1.0, 0.9, S2, 0.3);
    b.box(-4.6, 0.35, 1.2, 1.2, 0.7, 1.0, S2, 0.5); b.box(-3.4, 0.25, -1.4, 1.0, 0.5, 0.9, S, 1.1);
    b.box(0, 0.12, 3, 6, 0.24, 2.4, S2); b.box(0, 0.36, 4.4, 5, 0.24, 1.6, S2);
    const x = c.x, z = c.z, m = b.mesh(); m.position.set(x, W.heightAt(x, z) - 0.05, z); m.rotation.y = c.yaw; scene.add(m);
    const ca = Math.cos(c.yaw), sa = Math.sin(c.yaw);
    [-2.1, 2.1].forEach(function (o) { colCirc(x + o * ca, z - o * sa, 0.9); });
  }

  // ---------- Herbe et fleurs ----------
  function addGrass() {
    const W = ASTREA.World, r = rng(77);
    const gb = new Builder(), gc = ['#79bd3f', '#5fa834', '#8ccf4a'];
    for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = r() * 0.3, h = 0.4 + r() * 0.5; gb.add(new THREE.ConeGeometry(0.07, h, 3, 1, true), gc[i % 3], M(Math.cos(a) * d, h / 2, Math.sin(a) * d, (r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5)); }
    const fb = new Builder();
    fb.cyl(0, 0.2, 0, 0.03, 0.03, 0.4, 4, '#4f9a3a');
    for (let i = 0; i < 3; i++) { const a = i * 2.1; fb.ico(Math.cos(a) * 0.1, 0.45, Math.sin(a) * 0.1, 0.11, '#ffffff', 0); }
    fb.ico(0, 0.46, 0, 0.07, '#f2c94c', 0);
    function scatter(geo, count, seed, margin) {
      const rr = rng(seed), pts = []; let t = 0;
      while (pts.length < count && t++ < count * 6) {
        const x = (rr() - 0.5) * 370, z = (rr() - 0.5) * 370;
        if (W.riverDist(x, z) < 5.5 || W.pathDist(x, z) < 2.4 || W.dirtAmount(x, z) > 0.2) continue;
        if (!clear(x, z, -6 + margin) && W.riverDist(x, z) > 5.5 && Math.hypot(x, z) < 10) continue;
        pts.push([x, z, 0.8 + rr() * 0.6, rr() * 6.28]);
      }
      const im = new THREE.InstancedMesh(geo, mat(), pts.length), d = new THREE.Object3D();
      pts.forEach(function (p, i) { d.position.set(p[0], W.heightAt(p[0], p[1]) - 0.03, p[1]); d.rotation.set(0, p[3], 0); d.scale.setScalar(p[2]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.frustumCulled = false; im.userData.noShadow = true; scene.add(im);
    }
    scatter(gb.geometry(), 2400, 5, 0); scatter(fb.geometry(), 280, 6, 0);
  }

  function build(sc, world, renderer, quality) {
    scene = sc; H = ASTREA.World; sun = world.sun; rendererRef = renderer || null; shadowQuality = quality || 'high';
    if (rendererRef) { rendererRef.shadowMap.enabled = true; rendererRef.shadowMap.autoUpdate = false; rendererRef.shadowMap.type = shadowQuality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; }
    if (sun && sun.shadow) { const mapSize = shadowQuality === 'low' ? 512 : shadowQuality === 'medium' ? 768 : 1024; sun.shadow.mapSize.set(mapSize, mapSize); }
    addSky(); addWater(); addHamlet(); addWindmill(); addCastle(); addRuins(); addTrees(); addGrass();
    scene.traverse(function (o) {
      if (o.isMesh && !o.userData.noShadow) { o.castShadow = !o.userData.noCast; o.receiveShadow = !o.userData.noCast; }
    });
    shadowDirty = true;
  }

  // Chaque image : le soleil suit le joueur (ombres nettes autour de lui), l'eau coule, les ailes tournent, le ciel suit la caméra.
  function update(dt, camera, player) {
    if (!scene) return;
    if (sun && player) {
      const px = Math.round(player.position.x * 2) / 2, pz = Math.round(player.position.z * 2) / 2;
      if (!shadowAnchor || px !== shadowAnchor.x || pz !== shadowAnchor.z) {
        shadowAnchor = { x: px, z: pz };
        sun.target.position.set(px, player.position.y, pz);
        sun.position.set(px - 60, player.position.y + 100, pz + 55);
        sun.target.updateMatrixWorld();
        shadowDirty = true;
      }
    }
    if (sky) sky.position.copy(camera.position);
    if (clouds) clouds.rotation.y += dt * 0.004;
    if (waterTex) waterTex.offset.x -= dt * 0.04;
    if (blades) blades.rotation.z += dt * 0.5;
  }
  function setShadows(on, quality) {
    if (quality && ['low', 'medium', 'high'].includes(quality)) shadowQuality = quality;
    const enabled = !!on;
    if (sun) sun.castShadow = enabled;
    if (sun && sun.shadow) {
      const mapSize = shadowQuality === 'low' ? 512 : shadowQuality === 'medium' ? 768 : 1024;
      sun.shadow.mapSize.set(mapSize, mapSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    if (rendererRef) {
      rendererRef.shadowMap.enabled = enabled;
      rendererRef.shadowMap.type = shadowQuality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    }
    shadowDirty = enabled;
  }
  function shadowUpdateInterval() { return shadowQuality === 'high' ? 2 : shadowQuality === 'medium' ? 3 : 4; }
  function consumeShadowDirty() { const dirty = shadowDirty; shadowDirty = false; return dirty; }

  return { pads: pads, build: build, update: update, setShadows: setShadows, shadowUpdateInterval: shadowUpdateInterval, consumeShadowDirty: consumeShadowDirty, clear: clear, colliders: colliders };
})();
