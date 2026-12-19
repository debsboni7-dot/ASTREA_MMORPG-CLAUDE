// Décor : chargement des modèles GLB, placement, collisions simples et surfaces praticables.
// Les données de collision viennent des modèles eux-mêmes (propriété `layout_json` exportée par Blender).
window.ASTREA = window.ASTREA || {};

ASTREA.Props = (function () {
  const NAMES = ['house_medieval_01', 'bridge_stone_01', 'rock_small_01', 'rock_medium_01', 'rock_large_01', 'door_wood_01', 'chest_wood_01'];
  const STEP_UP = 0.65;                 // hauteur maximale franchissable d'un pas
  const models = {};
  const boxes = [];                     // { x0, z0, x1, z1, y0, y1, enabled }
  const circles = [];                   // Obstacles roche (modèles GLB)
  const sceneryCircles = [];            // Obstacles de végétation et décor généré
  const surfaces = [];                  // { x0, z0, x1, z1, y }
  const bridges = [];                   // { x, z, yaw, y, profile, half }
  const api = { ready: false };

  function loadOne(name) {
    return new Promise(function (res, rej) {
      new THREE.GLTFLoader().load('assets/models/' + name + '.glb', res, undefined, function (e) { rej(new Error(name + ': ' + (e && e.message || e))); });
    });
  }
  function layoutOf(gltf) {
    let out = null;
    gltf.scene.traverse(function (o) { if (o.userData && typeof o.userData.layout_json === 'string') out = JSON.parse(o.userData.layout_json); });
    return out;
  }
  function radiusOf(gltf) {
    let r = 1;
    gltf.scene.traverse(function (o) { if (o.userData && typeof o.userData.collider_radius === 'number') r = o.userData.collider_radius; });
    return r;
  }
  // Rotation d'un multiple de 90° autour de l'axe Y (même convention que three.js : rotation.y = yaw)
  function rot(yaw) {
    const c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw));
    return function (x, z) { return [x * c + z * s, -x * s + z * c]; };
  }
  function worldRect(inst, r) {
    const f = rot(inst.yaw), a = f(r[0], r[1]), b = f(r[2], r[3]);
    return [inst.x + Math.min(a[0], b[0]), inst.z + Math.min(a[1], b[1]), inst.x + Math.max(a[0], b[0]), inst.z + Math.max(a[1], b[1])];
  }

  api.preload = function () {
    return Promise.all(NAMES.map(function (n) { return loadOne(n).then(function (g) { models[n] = g; }); })).then(function () { return api; });
  };

  // Plateformes planes sous les bâtiments, à fournir à World.setPads avant World.create
  api.pads = function () {
    const L = ASTREA.Layout, list = [];
    L.houses.concat(L.bridges).forEach(function (inst) {
      const r = worldRect(inst, layoutOf(models[inst.model]).pad);
      inst._padH = ASTREA.World.baseHeightAt((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
      list.push({ x0: r[0], z0: r[1], x1: r[2], z1: r[3], h: inst._padH, blend: 8 });
    });
    return list;
  };

  function place(scene, name, x, y, z, yaw) {
    const root = models[name].scene.clone(true);
    root.position.set(x, y, z); root.rotation.y = yaw;
    scene.add(root);
    return root;
  }

  function interactive(scene, name, x, y, z, yaw, extra) {
    const g = models[name], root = place(scene, name, x, y, z, yaw);
    let info = {};
    root.traverse(function (o) { if (o.userData && o.userData.interactive) info = o.userData; });
    const item = Object.assign({ kind: info.interactive, root: root, mixer: new THREE.AnimationMixer(root), clips: g.animations,
                                 openClip: info.open_clip, closeClip: info.close_clip, open: false, x: x, z: z, y: y }, extra || {});
    if (ASTREA.Interaction) ASTREA.Interaction.register(item);
    return item;
  }

  api.build = function (scene) {
    const L = ASTREA.Layout, H = ASTREA.World;
    L.houses.forEach(function (inst) {
      const g = models[inst.model], lay = layoutOf(g), f = rot(inst.yaw);
      const y = (inst._padH !== undefined ? inst._padH : H.baseHeightAt(inst.x, inst.z)) - 0.1;
      place(scene, inst.model, inst.x, y, inst.z, inst.yaw);
      lay.colliders.forEach(function (c) { const r = worldRect(inst, c); boxes.push({ x0: r[0], z0: r[1], x1: r[2], z1: r[3], y0: -1e9, y1: 1e9, enabled: true }); });
      lay.surfaces.forEach(function (s) { const r = worldRect(inst, s.slice(0, 4)); surfaces.push({ x0: r[0], z0: r[1], x1: r[2], z1: r[3], y: y + s[4] }); });
      // porte (interactive) : le cadre se loge dans l'ouverture de la façade
      const d = lay.door, dp = f(d[0], d[2]);
      const gap = worldRect(inst, [-0.62, 2.2, 0.62, 2.5]);
      const dcol = { x0: gap[0], z0: gap[1], x1: gap[2], z1: gap[3], y0: -1e9, y1: 1e9, enabled: true };
      boxes.push(dcol);
      interactive(scene, 'door_wood_01', inst.x + dp[0], y + d[1], inst.z + dp[1], inst.yaw,
                  { label: 'la porte', collider: dcol, zone: worldRect(inst, [-0.9, 1.6, 0.9, 3.0]), radius: 2.4 });
      // coffre (interactif), posé contre le mur du fond
      const c = lay.chest, cp = f(c[0], c[2]), cr = worldRect({ x: inst.x + cp[0], z: inst.z + cp[1], yaw: inst.yaw }, [-0.5, -0.3, 0.5, 0.3]);
      boxes.push({ x0: cr[0], z0: cr[1], x1: cr[2], z1: cr[3], y0: -1e9, y1: 1e9, enabled: true });
      interactive(scene, 'chest_wood_01', inst.x + cp[0], y + c[1], inst.z + cp[1], inst.yaw, { label: 'le coffre', radius: 1.9 });
    });
    L.bridges.forEach(function (inst) {
      const lay = layoutOf(models[inst.model]);
      const y = inst._padH !== undefined ? inst._padH : H.baseHeightAt(inst.x, inst.z);
      place(scene, inst.model, inst.x, y, inst.z, inst.yaw);
      lay.colliders_y.forEach(function (c) { const r = worldRect(inst, c.slice(0, 4)); boxes.push({ x0: r[0], z0: r[1], x1: r[2], z1: r[3], y0: y + c[4], y1: y + c[5], enabled: true }); });
      bridges.push({ x: inst.x, z: inst.z, yaw: inst.yaw, y: y, profile: lay.walk.profile, half: lay.walk.half_width });
    });
    L.rocks.forEach(function (inst) {
      const g = models[inst.model], r = radiusOf(g);
      let lo = Infinity;
      [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].forEach(function (o) { lo = Math.min(lo, H.heightAt(inst.x + o[0], inst.z + o[1])); });
      place(scene, inst.model, inst.x, lo - 0.08, inst.z, inst.yaw);
      circles.push({ x: inst.x, z: inst.z, r: r });
    });
    api.ready = true;
  };

  // Repousse un cercle (x, z, rayon) hors des obstacles actifs à la hauteur y
  api.resolve = function (x, z, y, rad) {
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (!b.enabled || y < b.y0 - 0.6 || y > b.y1) continue;
        const px = Math.max(b.x0, Math.min(b.x1, x)), pz = Math.max(b.z0, Math.min(b.z1, z));
        let dx = x - px, dz = z - pz; const d2 = dx * dx + dz * dz;
        if (d2 >= rad * rad) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); x = px + dx / d * rad; z = pz + dz / d * rad; }
        else {                                     // centre à l'intérieur du rectangle : sortie par le bord le plus proche
          const l = x - b.x0, r = b.x1 - x, t = z - b.z0, bt = b.z1 - z, m = Math.min(l, r, t, bt);
          if (m === l) x = b.x0 - rad; else if (m === r) x = b.x1 + rad; else if (m === t) z = b.z0 - rad; else z = b.z1 + rad;
        }
      }
      for (let i = 0; i < circles.length + sceneryCircles.length; i++) {
        const c = i < circles.length ? circles[i] : sceneryCircles[i - circles.length];
        const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + rad;
        if (d < m && d > 1e-6) { x = c.x + dx / d * m; z = c.z + dz / d * m; }
      }
    }
    return [x, z];
  };

  // Hauteur du sol sous (x, z) pour un personnage dont les pieds sont à la hauteur y
  api.groundAt = function (x, z, y) {
    let best = ASTREA.World.heightAt(x, z);
    for (let i = 0; i < surfaces.length; i++) {
      const s = surfaces[i];
      if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y <= y + STEP_UP && s.y > best) best = s.y;
    }
    for (let i = 0; i < bridges.length; i++) {
      const b = bridges[i], c = Math.round(Math.cos(b.yaw)), s = Math.round(Math.sin(b.yaw));
      const dx = x - b.x, dz = z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lz) > b.half) continue;
      const p = b.profile;
      for (let k = 0; k < p.length - 1; k++) {
        if (lx >= p[k][0] && lx <= p[k + 1][0]) {
          const t = (lx - p[k][0]) / (p[k + 1][0] - p[k][0]), h = b.y + p[k][1] + t * (p[k + 1][1] - p[k][1]);
          if (h <= y + STEP_UP && h > best) best = h;
          break;
        }
      }
    }
    return best;
  };

  // Obstacles ajoutés par le décor généré en code (scenery.js)
  api.addBox = function (x0, z0, x1, z1) { boxes.push({ x0: x0, z0: z0, x1: x1, z1: z1, y0: -1e9, y1: 1e9, enabled: true }); };
  api.addCircle = function (x, z, r) { sceneryCircles.push({ x: x, z: z, r: r }); };

  api.stats = function () { return { boxes: boxes.length, circles: circles.length, sceneryCircles: sceneryCircles.length, totalCircles: circles.length + sceneryCircles.length, surfaces: surfaces.length, bridges: bridges.length }; };
  return api;
})();
