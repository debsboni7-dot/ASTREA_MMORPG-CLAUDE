// Aperçu 3D de sélection : même manifeste GLB et mêmes pièces d'équipement que le rendu réseau.
window.ASTREA = window.ASTREA || {};
ASTREA.CharacterPreview = function (canvas, options) {
  options = options || {};
  if (!canvas || !window.THREE || typeof THREE.GLTFLoader !== 'function') {
    throw new Error('Canvas Three.js et GLTFLoader requis pour l’aperçu du personnage');
  }
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 1.45, 4.8);
  camera.lookAt(0, 1.05, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554477, 1.8));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 4, 3);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9c8cff, 1.1);
  fill.position.set(-3, 2, -2);
  scene.add(fill);
  const root = new THREE.Group();
  scene.add(root);
  let mixer = null, activeToken = 0, disposed = false, lastTime = 0, lastWidth = 0, lastHeight = 0, modelReady = false, idleReady = false;

  function disposeObject(object) {
    if (!object) return;
    object.traverse(function (node) {
      if (node.geometry && node.geometry.dispose) node.geometry.dispose();
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(function (mat) {
        if (!mat) return;
        Object.keys(mat).forEach(function (keyName) {
          const value = mat[keyName];
          if (value && value.isTexture && value.dispose) value.dispose();
        });
        if (mat.dispose) mat.dispose();
      });
    });
  }
  function clear() {
    if (mixer) mixer.stopAllAction();
    mixer = null;
    modelReady = false;
    idleReady = false;
    while (root.children.length) {
      const child = root.children[0];
      root.remove(child);
      disposeObject(child);
    }
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth || canvas.width || 1);
    const height = Math.max(1, canvas.clientHeight || canvas.height || 1);
    if (width === lastWidth && height === lastHeight) return;
    lastWidth = width;
    lastHeight = height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  function setModel(modelUrl, idleUrl) {
    const token = ++activeToken;
    clear();
    const loader = new THREE.GLTFLoader();
    loader.load(modelUrl, function (gltf) {
      if (disposed || token !== activeToken) { disposeObject(gltf.scene); return; }
      const model = gltf.scene;
      root.add(model);
      modelReady = true;
      model.traverse(function (node) { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      if (size.y > 0) {
        model.position.sub(center);
        model.position.y += size.y * 0.5;
        model.scale.setScalar(2.45 / size.y);
      }
      if (idleUrl) loader.load(idleUrl, function (asset) {
        if (disposed || token !== activeToken) return;
        if (asset.animations && asset.animations[0]) {
          mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(asset.animations[0]).play();
          idleReady = true;
        }
      }, undefined, function (error) { console.warn('[ASTREA preview] Animation idle indisponible', error); });
      else idleReady = true;
    }, undefined, function (error) { console.error('[ASTREA preview] Modèle féminin indisponible', error); });
    return true;
  }

  function setCharacter(profile, manifest) {
    const token = ++activeToken;
    clear();
    if (!profile || !profile.appearanceKey || !manifest) return false;
    let appearance;
    try {
      const resolver = ASTREA.CharacterAppearanceCatalog.createResolver(manifest);
      appearance = resolver({ character: profile });
    } catch (error) {
      console.warn('[ASTREA preview] Catalogue invalide', error);
      return false;
    }
    if (!appearance) return false;
    const loader = new THREE.GLTFLoader();
    loader.load(appearance.modelUrl, function (gltf) {
      if (disposed || token !== activeToken) { disposeObject(gltf.scene); return; }
      const model = gltf.scene;
      root.add(model);
      modelReady = true;
      model.traverse(function (node) {
        if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
      });
      (appearance.equipment || []).forEach(function (item) {
        loader.load(item.modelUrl, function (asset) {
          if (disposed || token !== activeToken) { disposeObject(asset.scene); return; }
          const bone = model.getObjectByName(item.boneName);
          if (!bone || !bone.isBone) { disposeObject(asset.scene); return; }
          asset.scene.position.fromArray(item.position);
          asset.scene.rotation.set(item.rotation[0], item.rotation[1], item.rotation[2]);
          asset.scene.scale.fromArray(item.scale);
          asset.scene.traverse(function (node) {
            if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
          });
          bone.add(asset.scene);
        }, undefined, function (error) {
          console.warn('[ASTREA preview] Pièce d’équipement indisponible', item.slot, error);
        });
      });
      const idle = appearance.animations && appearance.animations.Idle;
      if (idle) loader.load(idle, function (animationAsset) {
        if (disposed || token !== activeToken) return;
        if (animationAsset.animations && animationAsset.animations[0]) {
          mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(animationAsset.animations[0]).play();
          idleReady = true;
        }
      }, undefined, function (error) { console.warn('[ASTREA preview] Animation Idle indisponible', error); });
      else idleReady = true;
    }, undefined, function (error) {
      console.warn('[ASTREA preview] Modèle 3D indisponible', error);
    });
    return true;
  }
  function render(now) {
    if (disposed) return;
    resize();
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0;
    lastTime = now;
    root.rotation.y += dt * 0.22;
    if (mixer) mixer.update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  return Object.freeze({
    setCharacter: setCharacter,
    setModel: setModel,
    clear: clear,
    get modelReady() { return modelReady; },
    get idleReady() { return idleReady; },
    dispose: function () { disposed = true; activeToken++; clear(); renderer.dispose(); }
  });
};
