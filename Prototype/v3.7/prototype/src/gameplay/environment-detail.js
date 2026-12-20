// Détails environnementaux instanciés : lisières de forêt, buissons, affleurements et roseaux.
// Géométries partagées + InstancedMesh : beaucoup de détails, très peu d'appels de rendu.
window.ASTREA = window.ASTREA || {};

ASTREA.EnvironmentDetail = (function () {
  let built = false;
  const stats = { trees: 0, shrubs: 0, rockClusters: 0, reeds: 0, grassTufts: 0 };

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function color(value) {
    return new THREE.Color(value).convertSRGBToLinear();
  }

  // Assemble plusieurs volumes colorés en une géométrie unique.
  function merged(parts) {
    const positions = [], colors = [];
    parts.forEach(function (part) {
      const g = part.geometry.clone();
      g.applyMatrix4(part.matrix);
      const p = g.attributes.position.array;
      const c = color(part.color);
      for (let i = 0; i < p.length; i++) positions.push(p[i]);
      for (let i = 0; i < p.length / 3; i++) colors.push(c.r, c.g, c.b);
      g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    out.computeVertexNormals();
    out.computeBoundingSphere();
    return out;
  }

  function part(geometry, x, y, z, sx, sy, sz, colorValue, ry) {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)),
      new THREE.Vector3(sx, sy, sz)
    );
    return { geometry: geometry, matrix: matrix, color: colorValue };
  }

  function treeGeometry(conifer) {
    const cylinder = new THREE.CylinderGeometry(0.22, 0.38, 4.8, 7);
    const parts = [part(cylinder, 0, 2.4, 0, 1, 1, 1, '#765034')];
    if (conifer) {
      const cone = new THREE.ConeGeometry(2.25, 4.2, 7);
      for (let i = 0; i < 3; i++) {
        parts.push(part(cone, 0, 4.0 + i * 1.65, 0, 1 - i * 0.2, 1, 1 - i * 0.2,
          ['#2d7041', '#397f47', '#2b6339'][i]));
      }
    } else {
      const crown = new THREE.IcosahedronGeometry(1.8, 1);
      [[0,5.3,0,1.0],[-1.0,5.0,0.2,0.78],[1.0,5.15,-0.25,0.82],[0.1,6.1,0.15,0.72]].forEach(function (v, i) {
        parts.push(part(crown, v[0], v[1], v[2], v[3], v[3] * 0.9, v[3], ['#4b9b42','#5aa94a','#3e8c3d','#70b94e'][i], i * 0.7));
      });
    }
    cylinder.dispose();
    return merged(parts);
  }

  function shrubGeometry() {
    const sphere = new THREE.IcosahedronGeometry(0.8, 1);
    const parts = [
      part(sphere, 0, 0.65, 0, 1.0, 0.9, 1.0, '#397f3d'),
      part(sphere, -0.55, 0.55, 0.15, 0.72, 0.72, 0.72, '#4b9943'),
      part(sphere, 0.52, 0.58, -0.12, 0.78, 0.7, 0.78, '#5aa548')
    ];
    sphere.dispose();
    return merged(parts);
  }

  function rockGeometry() {
    const rock = new THREE.IcosahedronGeometry(1, 1);
    const parts = [
      part(rock, 0, 0.55, 0, 1.0, 0.72, 0.9, '#898f8b', 0.3),
      part(rock, 0.72, 0.35, 0.15, 0.58, 0.5, 0.62, '#a1a39a', 1.1),
      part(rock, -0.62, 0.3, -0.12, 0.62, 0.42, 0.58, '#737c7a', 2.0)
    ];
    rock.dispose();
    return merged(parts);
  }

  function reedGeometry() {
    const stem = new THREE.CylinderGeometry(0.035, 0.055, 1.3, 4);
    const leaf = new THREE.ConeGeometry(0.11, 0.9, 4);
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256;
      const x = Math.cos(a) * 0.22, z = Math.sin(a) * 0.22;
      parts.push(part(stem, x, 0.65 + (i % 2) * 0.12, z, 1, 1, 1, '#558c43', a));
      parts.push(part(leaf, x + Math.cos(a) * 0.16, 1.35, z + Math.sin(a) * 0.16, 1, 1, 1, '#82a94b', a));
    }
    stem.dispose(); leaf.dispose();
    return merged(parts);
  }

  function grassGeometry() {
    const blade = new THREE.ConeGeometry(0.09, 0.65, 3, 1, true);
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399;
      const radius = (i % 3) * 0.09;
      parts.push(part(blade, Math.cos(a) * radius, 0.28, Math.sin(a) * radius,
        0.7 + (i % 2) * 0.3, 0.8 + (i % 3) * 0.2, 0.7 + (i % 2) * 0.3,
        i % 2 ? '#75b943' : '#93c94f', a));
    }
    blade.dispose();
    return merged(parts);
  }

  function scatter(scene, world, geometry, count, seed, options) {
    const random = rng(seed), points = [], dummy = new THREE.Object3D();
    const centers = options.centers || [[0, 0]];
    let attempts = 0;
    while (points.length < count && attempts++ < count * 24) {
      const center = centers[(random() * centers.length) | 0];
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * (options.radius || 34);
      const x = center[0] + Math.cos(angle) * radius;
      const z = center[1] + Math.sin(angle) * radius;
      if (Math.abs(x) > 178 || Math.abs(z) > 178) continue;
      if (options.river && world.riverDist(x, z) > 15) continue;
      if (options.notRiver && world.riverDist(x, z) < options.notRiver) continue;
      if (options.clear && !ASTREA.Scenery.clear(x, z, options.clear)) continue;
      let separated = true;
      const minDistance = options.spacing || 0;
      if (minDistance) {
        for (let i = 0; i < points.length; i++) {
          if (Math.hypot(points[i][0] - x, points[i][1] - z) < minDistance) { separated = false; break; }
        }
      }
      if (!separated) continue;
      points.push([x, z, options.scaleMin + random() * (options.scaleMax - options.scaleMin), random() * Math.PI * 2]);
    }
    if (!points.length) return 0;
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }), points.length);
    points.forEach(function (p, i) {
      dummy.position.set(p[0], world.heightAt(p[0], p[1]) - (options.groundOffset || 0), p[1]);
      dummy.rotation.set(0, p[3], 0);
      dummy.scale.setScalar(p[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = !!options.castShadow;
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return points.length;
  }

  function build(scene, world) {
    if (built) return stats;
    built = true;
    const treeCenters = [[-132,-112],[126,-122],[-132,118],[128,126],[-112,8],[104,28]];
    const shrubCenters = [[-105,-86],[104,-98],[-112,92],[104,102],[-88,8],[82,20]];
    const trees = [treeGeometry(false), treeGeometry(true)];
    stats.trees += scatter(scene, world, trees[0], 72, 401, {
      centers: treeCenters, radius: 31, spacing: 8.2, scaleMin: 0.82, scaleMax: 1.28, clear: 2.5, notRiver: 9, castShadow: true
    });
    stats.trees += scatter(scene, world, trees[1], 38, 402, {
      centers: treeCenters, radius: 29, spacing: 8.2, scaleMin: 0.9, scaleMax: 1.3, clear: 2.5, notRiver: 9, castShadow: true
    });
    const shrub = shrubGeometry();
    stats.shrubs = scatter(scene, world, shrub, 125, 403, {
      centers: shrubCenters, radius: 27, scaleMin: 0.65, scaleMax: 1.25, clear: 0.5, notRiver: 6
    });
    const rocks = rockGeometry();
    stats.rockClusters = scatter(scene, world, rocks, 48, 404, {
      centers: [[-145,-45],[145,-40],[-145,48],[142,62],[76,142]], radius: 23,
      scaleMin: 0.7, scaleMax: 1.5, clear: 1.5, notRiver: 10
    });
    const reeds = reedGeometry();
    stats.reeds = scatter(scene, world, reeds, 52, 405, {
      centers: [[-105, world.riverZ(-105)],[0, world.riverZ(0)],[100, world.riverZ(100)]],
      radius: 17, scaleMin: 0.7, scaleMax: 1.3, river: true
    });
    const grass = grassGeometry();
    stats.grassTufts = scatter(scene, world, grass, 620, 406, {
      centers: [[-105,-86],[104,-98],[-112,92],[104,102],[-88,8],[82,20],[0,0]],
      radius: 31, scaleMin: 0.7, scaleMax: 1.25, clear: 0.2, notRiver: 6
    });
    trees.concat([shrub, rocks, reeds, grass]).forEach(function (g) { g.dispose(); });
    return stats;
  }

  return { build: build, stats: stats };
})();
