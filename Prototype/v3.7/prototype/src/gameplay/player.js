// Personnage joueur : déplacement, collisions, animations et chargement d'un modèle GLB.
// Le cylindre ci-dessous est un MODÈLE TEMPORAIRE de repli, utilisé si le GLB est indisponible.
window.ASTREA = window.ASTREA || {};

ASTREA.Player = function (scene, world) {
  this.world = world;
  this.root = new THREE.Group();
  this.speedWalk = 5;
  this.speedRun = 9;
  this.radius = 0.35;
  this.facing = 0;
  this.position = this.root.position;
  this.position.set(0, 0, 0);
  this._cam = null;
  this._grounded = false;
  this.mixer = null;
  this.actions = {};
  this.anim = null;
  this.modelReady = false;   // vrai quand le modèle et ses animations sont chargés, ou définitivement indisponibles
  this.networkAuthority = false;
  this.authoritativeMoving = false;
  this.placeholder = this._makePlaceholder();
  this.root.add(this.placeholder);
  scene.add(this.root);
};

// r128 ne fournit pas CapsuleGeometry : on utilise un cylindre temporaire.
ASTREA.Player.prototype._makePlaceholder = function () {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 1.4, 12),
    new THREE.MeshLambertMaterial({ color: 0x7a5cff })
  );
  body.position.y = 1.0;
  g.add(body);
  return g;
};

ASTREA.Player.prototype.loadModel = function (url, anims) {
  // url : personnage riggé (squelette + texture). anims : { Idle: url, Walk: url }, un clip par fichier.
  // Les os portent les mêmes noms dans tous les fichiers : chaque clip s'applique au personnage.
  const self = this;
  if (typeof THREE.GLTFLoader === 'undefined') { self.modelReady = true; return; } // loader non chargé : on garde le placeholder
  const loader = new THREE.GLTFLoader();
  loader.load(url, function (gltf) {
    if (self.avatarModel) self.root.remove(self.avatarModel);
    self.root.remove(self.placeholder);
    self.avatarModel = gltf.scene;
    self.placeholder = gltf.scene;
    self.root.add(gltf.scene);
    gltf.scene.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    self.mixer = new THREE.AnimationMixer(gltf.scene);
    self.actions = {};
    self.anim = null;
    const names = Object.keys(anims || {});
    if (!names.length) { self.modelReady = true; return; }
    let left = names.length;
    const done = function () {
      if (--left !== 0) return;
      if (self.actions.Idle) self.setAnim('Idle', 1);
      self.modelReady = true;
    };
    names.forEach(function (name) {
      loader.load(anims[name], function (a) {
        const clip = a.animations[0];
        if (clip) self.actions[name] = self.mixer.clipAction(clip, gltf.scene);
        done();
      }, undefined, function () { done(); });  // animation absente : le personnage reste utilisable
    });
  }, undefined, function () {
    // Fichier absent ou invalide : le placeholder reste, sans erreur bloquante.
    self.modelReady = true;
  });
};


ASTREA.Player.prototype.loadCharacterProfile = function (profile, manifest) {
  if (!profile || !manifest || !ASTREA.CharacterAppearanceCatalog) return false;
  let appearance;
  try {
    appearance = ASTREA.CharacterAppearanceCatalog.createResolver(manifest)({ character: profile });
  } catch (error) {
    console.error('[ASTREA player] Catalogue du personnage invalide', error);
    return false;
  }
  if (!appearance || typeof THREE.GLTFLoader !== 'function') return false;
  const self = this;
  self.modelReady = false;
  const loader = new THREE.GLTFLoader();
  loader.load(appearance.modelUrl, function (gltf) {
    if (self.mixer) self.mixer.stopAllAction();
    if (self.avatarModel) self.root.remove(self.avatarModel);
    if (self.placeholder) self.root.remove(self.placeholder);
    self.avatarModel = gltf.scene;
    self.placeholder = gltf.scene;
    self.root.add(gltf.scene);
    gltf.scene.traverse(function (node) {
      if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
    });
    (appearance.equipment || []).forEach(function (item) {
      loader.load(item.modelUrl, function (asset) {
        const bone = gltf.scene.getObjectByName(item.boneName);
        if (!bone || !bone.isBone) {
          console.warn('[ASTREA player] Os d’équipement introuvable :', item.boneName);
          return;
        }
        asset.scene.position.fromArray(item.position);
        asset.scene.rotation.set(item.rotation[0], item.rotation[1], item.rotation[2]);
        asset.scene.scale.fromArray(item.scale);
        asset.scene.traverse(function (node) {
          if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
        });
        bone.add(asset.scene);
      }, undefined, function (error) {
        console.warn('[ASTREA player] Équipement indisponible :', item.slot, error);
      });
    });
    self.mixer = new THREE.AnimationMixer(gltf.scene);
    self.actions = {};
    self.anim = null;
    const names = Object.keys(appearance.animations || {});
    if (!names.length) { self.modelReady = true; return; }
    let left = names.length;
    names.forEach(function (name) {
      loader.load(appearance.animations[name], function (asset) {
        if (asset.animations && asset.animations[0]) {
          self.actions[name] = self.mixer.clipAction(asset.animations[0], gltf.scene);
        }
        if (--left === 0) {
          if (self.actions.Idle) self.setAnim('Idle', 1);
          self.modelReady = true;
        }
      }, undefined, function () {
        if (--left === 0) {
          if (self.actions.Idle) self.setAnim('Idle', 1);
          self.modelReady = true;
        }
      });
    });
  }, undefined, function (error) {
    console.error('[ASTREA player] Modèle de personnage indisponible', error);
    self.modelReady = true;
  });
  return true;
};

ASTREA.Player.prototype.setAnim = function (name, timeScale) {
  const next = this.actions[name];
  if (!next) return;
  if (this.anim !== name) {
    const prev = this.actions[this.anim];
    next.reset(); next.setEffectiveWeight(1); next.play();
    if (prev) next.crossFadeFrom(prev, 0.2, false);
    this.anim = name;
  }
  next.setEffectiveTimeScale(timeScale);
};

ASTREA.Player.prototype.attachCamera = function (cam) { this._cam = cam; };

// En multijoueur, le client transmet une intention et n'invente jamais sa position.
ASTREA.Player.prototype.setNetworkAuthority = function (enabled) {
  this.networkAuthority = enabled === true;
};

ASTREA.Player.prototype.applyAuthoritativeState = function (state) {
  if (!state || !Number.isFinite(state.x) || !Number.isFinite(state.z)) return false;
  this.position.x = state.x;
  this.position.z = state.z;
  this.authoritativeMoving = state.moving === true;
  this.root.rotation.y = this.facing;
  return true;
};

ASTREA.Player.prototype.update = function (dt, input) {
  const yaw = this._cam ? this._cam.yaw : 0;
  const mx = input.moveX, mz = input.moveZ;
  const props = (ASTREA.Props && ASTREA.Props.ready) ? ASTREA.Props : null;
  const inputMoving = !!(mx || mz);
  const moving = this.networkAuthority ? this.authoritativeMoving : inputMoving;
  let speed = input.run ? this.speedRun : this.speedWalk;
  if (inputMoving) {
    // Direction relative à la caméra.
    const wx = mx * Math.cos(yaw) + mz * Math.sin(yaw);
    const wz = -mx * Math.sin(yaw) + mz * Math.cos(yaw);
    if (!this.networkAuthority) {
      let nx = this.position.x + wx * speed * dt, nz = this.position.z + wz * speed * dt;
      if (props) { const r = props.resolve(nx, nz, this.position.y, this.radius); nx = r[0]; nz = r[1]; }
      this.position.x = nx; this.position.z = nz;
    }
    this.facing = Math.atan2(wx, wz);
  }
  const fp = !!(this._cam && this._cam.firstPerson);
  if (fp) this.facing = yaw + Math.PI;            // le personnage regarde là où la caméra regarde
  if (this.placeholder) this.placeholder.visible = !fp;   // le corps est masqué aux yeux du personnage
  this.root.rotation.y = this.facing;
  if (!this.networkAuthority) {
    const half = this.world.size / 2 - 2;
    this.position.x = Math.max(-half, Math.min(half, this.position.x));
    this.position.z = Math.max(-half, Math.min(half, this.position.z));
  }
  const target = props ? props.groundAt(this.position.x, this.position.z, this.position.y)
                       : this.world.heightAt(this.position.x, this.position.z);
  if (!this._grounded) { this.position.y = target; this._grounded = true; }
  else this.position.y += (target - this.position.y) * Math.min(1, dt * 20);
  if (this.mixer) {
    this.setAnim(moving ? 'Walk' : 'Idle', moving ? speed / this.speedWalk : 1);
    this.mixer.update(dt);
  }
};
