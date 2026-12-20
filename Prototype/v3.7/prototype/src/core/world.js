// Monde : terrain procédural, rivière, ciel et éclairage. Aucune donnée de jeu ici (voir layout.js).
// Ambiance visée : lumière douce de jour, herbe vive, rivière turquoise, brume bleutée au loin (vues de référence).
window.ASTREA = window.ASTREA || {};

ASTREA.World = (function () {
  // Rivière : suit une courbe z = riverZ(x) ; passe sous le pont de pierre (x = -4, z = 46).
  const RIVER = { x0: -4, z0: 46, halfCh: 5.2, depth: 1.6, valley: 34 };
  function baseHeightAt(x, z) {
    return Math.sin(x * 0.02) * 6 + Math.cos(z * 0.03) * 5 +
           Math.sin((x + z) * 0.07) * 2 + Math.cos(x * 0.15) * 0.5;
  }
  const VALLEY_H = baseHeightAt(RIVER.x0, RIVER.z0);   // niveau de la vallée : celui sous le pont
  const WATER_Y = VALLEY_H - 0.5;
  function riverZ(x) { const u = x - RIVER.x0; return RIVER.z0 + 9 * (1 - Math.cos(u * 0.04)) + 3 * (1 - Math.cos(u * 0.13)); }
  function riverDist(x, z) { return Math.abs(z - riverZ(x)); }
  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

  // Plateformes planes sous les bâtiments : { x0, z0, x1, z1, h, blend }. À définir avant create().
  const pads = [];
  function setPads(list) { pads.length = 0; list.forEach(function (p) { pads.push(p); }); }

  function heightAt(x, z) {
    let h = baseHeightAt(x, z);
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      const dx = Math.max(p.x0 - x, 0, x - p.x1), dz = Math.max(p.z0 - z, 0, z - p.z1);
      const d = Math.hypot(dx, dz);
      if (d < p.blend) { const w = smooth(1 - d / p.blend); h = h * (1 - w) + p.h * w; }
    }
    const rd = riverDist(x, z);
    const wv = smooth(1 - rd / RIVER.valley);                    // vallée plate le long de la rivière
    if (wv > 0) h = h * (1 - wv) + VALLEY_H * wv;
    if (rd < RIVER.halfCh) h -= RIVER.depth * smooth(1 - rd / RIVER.halfCh);   // lit de la rivière
    const m = Math.max(Math.abs(x), Math.abs(z));                // le relief retombe à zéro au bord du monde
    return h * (1 - smooth((m - 165) / 35));
  }

  function segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(ax + t * dx - px, az + t * dz - pz);
  }
  function pathDist(x, z) {
    const P = (ASTREA.Layout && ASTREA.Layout.paths) || [];
    let d = 1e9;
    for (let i = 0; i < P.length; i++) for (let k = 0; k < P[i].length - 1; k++) d = Math.min(d, segDist(x, z, P[i][k][0], P[i][k][1], P[i][k + 1][0], P[i][k + 1][1]));
    return d;
  }
  function dirtAmount(x, z) {
    let a = 1 - smooth((pathDist(x, z) - 1.6) / 1.7);
    const D = (ASTREA.Layout && ASTREA.Layout.dirt) || [];
    for (let i = 0; i < D.length; i++) a = Math.max(a, 1 - smooth((Math.hypot(x - D[i].x, z - D[i].z) - D[i].r) / 3));
    return a;
  }

  // Couleurs du terrain (sRGB 0..1) : herbe vive, terre des berges et des chemins, sable du lit.
  const GRASS_A = [0.43, 0.72, 0.26], GRASS_B = [0.30, 0.60, 0.22], HILL = [0.52, 0.66, 0.34], DIRT = [0.82, 0.69, 0.43], BANK = [0.70, 0.54, 0.32], SAND = [0.78, 0.70, 0.48];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function colorAt(x, z, h) {
    const n = Math.sin(x * 0.07) * Math.sin(z * 0.06) + 0.5 * Math.sin(x * 0.23 + z * 0.17) + 0.3 * Math.sin(z * 0.41 - x * 0.11);
    let c = mix(GRASS_B, GRASS_A, smooth(0.5 + n * 0.45));
    c = mix(c, HILL, smooth((h - VALLEY_H - 6) / 8) * 0.6);
    const rd = riverDist(x, z);
    c = mix(c, BANK, 1 - smooth((rd - RIVER.halfCh * 0.8) / 2.6));
    c = mix(c, SAND, smooth((WATER_Y + 0.45 - h) / 0.7) * 0.9);
    c = mix(c, DIRT, dirtAmount(x, z));
    return c;
  }
  const lin = function (v) { return Math.pow(v, 2.2); };

  function create(scene, quality) {
    const FOG = new THREE.Color('#cfe5ee').convertSRGBToLinear();
    scene.background = null;
    scene.fog = new THREE.Fog(FOG, 90, 340);

    scene.add(new THREE.HemisphereLight(new THREE.Color('#d9edff').convertSRGBToLinear(), new THREE.Color('#789b57').convertSRGBToLinear(), 1.15));
    const sun = new THREE.DirectionalLight(new THREE.Color('#fffaf0').convertSRGBToLinear(), 1.25);
    sun.position.set(-60, 100, 55);
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality === 'low' ? 512 : quality === 'medium' ? 768 : 1024, quality === 'low' ? 512 : quality === 'medium' ? 768 : 1024);
    const sc = sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 10; sc.far = 260;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
    scene.add(sun); scene.add(sun.target);

    const size = 400, seg = quality === 'low' ? 120 : quality === 'medium' ? 160 : 200;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h);
      const c = colorAt(x, z, h);
      colors.push(lin(c[0]), lin(c[1]), lin(c[2]));
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.userData.noCast = true;
    scene.add(mesh);
    return { heightAt: heightAt, size: size, sun: sun, terrain: mesh, fogColor: FOG, quality: quality || 'high' };
  }

  return { create: create, heightAt: heightAt, baseHeightAt: baseHeightAt, setPads: setPads,
           riverZ: riverZ, riverDist: riverDist, pathDist: pathDist, dirtAmount: dirtAmount,
           RIVER: RIVER, WATER_Y: WATER_Y, VALLEY_H: VALLEY_H };
})();
