// Vue répliquée des autres joueurs. Aucun avatar factice : un joueur n'est affiché
// que si le profil fourni par l'authentification contient un modèle GLB réel.
window.ASTREA = window.ASTREA || {};

ASTREA.MultiplayerView = function (scene, options) {
  options = options || {};
  if (!scene || typeof scene.add !== 'function') throw new TypeError('A THREE.Scene is required');
  const THREERef = options.THREE || window.THREE;
  const loaderFactory = options.loaderFactory || function () { return new THREERef.GLTFLoader(); };
  const remote = new Map();
  let client = null, localPlayerId = null, resolveAppearance = null, onLocalPlayerState = null;
  let pollAccumulator = 0, syncing = false, disposed = false, externalSync = false;
  const pollInterval = Number.isFinite(options.pollInterval) ? Math.max(0.05, options.pollInterval) : 0.1;
  const warned = new Set();

  function validAppearance(value) {
    return value && typeof value.modelUrl === 'string' && value.modelUrl.length > 0 &&
      (!value.animations || typeof value.animations === 'object') &&
      (!value.equipment || Array.isArray(value.equipment));
  }

  function disposeObject(root) {
    if (!root) return;
    root.traverse(function (node) {
      if (node.geometry && node.geometry.dispose) node.geometry.dispose();
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(function (material) {
        if (!material) return;
        Object.keys(material).forEach(function (key) {
          const value = material[key];
          if (value && value.isTexture && value.dispose) value.dispose();
        });
        if (material.dispose) material.dispose();
      });
    });
  }

  function removePlayer(id) {
    const entry = remote.get(id);
    if (!entry) return;
    scene.remove(entry.root);
    if (entry.mixer) entry.mixer.stopAllAction();
    disposeObject(entry.root);
    remote.delete(id);
  }

  function loadRemote(player, appearance) {
    if (!validAppearance(appearance) || typeof THREERef.GLTFLoader !== 'function') {
      if (!warned.has(player.id)) {
        warned.add(player.id);
        console.warn('[ASTREA multiplayer] Apparence GLB indisponible pour', player.id);
      }
      return;
    }
    const root = new THREERef.Group();
    root.name = 'remote-player:' + player.id;
    const entry = {
      root: root, mixer: null, actions: {}, animation: null,
      x: player.x, z: player.z, targetX: player.x, targetZ: player.z,
      facing: 0, moving: !!player.moving, loading: true, profileSignature: JSON.stringify(player.character || null)
    };
    remote.set(player.id, entry);
    scene.add(root);

    const loader = loaderFactory();
    loader.load(appearance.modelUrl, function (gltf) {
      if (disposed || remote.get(player.id) !== entry) {
        disposeObject(gltf.scene);
        return;
      }
      entry.root.add(gltf.scene);
      gltf.scene.traverse(function (node) {
        if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
      });
      entry.mixer = new THREERef.AnimationMixer(gltf.scene);
      (appearance.equipment || []).forEach(function (attachment) {
        if (!attachment || typeof attachment.modelUrl !== 'string' || typeof attachment.boneName !== 'string') return;
        loader.load(attachment.modelUrl, function (asset) {
          if (disposed || remote.get(player.id) !== entry) {
            disposeObject(asset.scene);
            return;
          }
          const bone = gltf.scene.getObjectByName(attachment.boneName);
          if (!bone || !bone.isBone) {
            console.warn('[ASTREA multiplayer] Os d’équipement introuvable :', attachment.boneName);
            disposeObject(asset.scene);
            return;
          }
          if (Array.isArray(attachment.position)) asset.scene.position.fromArray(attachment.position);
          if (Array.isArray(attachment.rotation)) asset.scene.rotation.set(attachment.rotation[0], attachment.rotation[1], attachment.rotation[2]);
          if (Array.isArray(attachment.scale)) asset.scene.scale.fromArray(attachment.scale);
          asset.scene.traverse(function (node) {
            if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
          });
          bone.add(asset.scene);
        }, undefined, function (error) {
          console.warn('[ASTREA multiplayer] Équipement indisponible :', attachment.slot, error);
        });
      });
      const animations = appearance.animations || {};
      const names = Object.keys(animations);
      if (!names.length) { entry.loading = false; return; }
      let remaining = names.length;
      function complete() {
        remaining -= 1;
        if (remaining > 0) return;
        entry.loading = false;
        playAnimation(entry, 'Idle', 1);
      }
      names.forEach(function (name) {
        loader.load(animations[name], function (asset) {
          if (asset.animations && asset.animations[0]) {
            entry.actions[name] = entry.mixer.clipAction(asset.animations[0], gltf.scene);
          }
          complete();
        }, undefined, complete);
      });
    }, undefined, function (error) {
      console.error('[ASTREA multiplayer] Chargement GLB impossible pour', player.id, error);
      removePlayer(player.id);
    });
  }

  function playAnimation(entry, name, speed) {
    const next = entry.actions[name];
    if (!next) return;
    if (entry.animation !== name) {
      const previous = entry.actions[entry.animation];
      next.reset();
      next.setEffectiveWeight(1);
      next.play();
      if (previous) next.crossFadeFrom(previous, 0.18, false);
      entry.animation = name;
    }
    next.setEffectiveTimeScale(speed || 1);
  }

  function applyState(state) {
    if (!state || !Array.isArray(state.players)) return;
    const present = new Set();
    state.players.forEach(function (player) {
      if (!player || typeof player.id !== 'string') return;
      if (player.id === localPlayerId) {
        if (onLocalPlayerState) {
          try { onLocalPlayerState(player); }
          catch (error) { console.error('[ASTREA multiplayer] Application de l’état local impossible', error); }
        }
        return;
      }
      present.add(player.id);
      let entry = remote.get(player.id);
      const profileSignature = JSON.stringify(player.character || null);
      if (entry && entry.profileSignature !== profileSignature) {
        removePlayer(player.id);
        entry = null;
      }
      if (!entry) {
        let appearance = null;
        try { appearance = resolveAppearance ? resolveAppearance(player) : null; }
        catch (error) { console.error('[ASTREA multiplayer] Résolution du personnage impossible', error); }
        if (validAppearance(appearance)) loadRemote(player, appearance);
        return;
      }
      const dx = player.x - entry.targetX, dz = player.z - entry.targetZ;
      if (Math.hypot(dx, dz) > 0.0001) entry.facing = Math.atan2(dx, dz);
      entry.targetX = player.x;
      entry.targetZ = player.z;
      entry.moving = !!player.moving;
    });
    Array.from(remote.keys()).forEach(function (id) {
      if (!present.has(id)) removePlayer(id);
    });
  }

  async function connect(config) {
    if (disposed) throw new Error('Multiplayer view has been disposed');
    if (!config || !config.client || typeof config.client.connect !== 'function' ||
        typeof config.client.sync !== 'function' || typeof config.client.getState !== 'function' ||
        typeof config.localPlayerId !== 'string' || typeof config.resolveAppearance !== 'function' ||
        (config.onLocalPlayerState !== undefined && typeof config.onLocalPlayerState !== 'function') ||
        (config.externalSync !== undefined && typeof config.externalSync !== 'boolean')) {
      throw new TypeError('client, localPlayerId and resolveAppearance are required');
    }
    if (client) throw new Error('A multiplayer client is already attached');
    client = config.client;
    localPlayerId = config.localPlayerId;
    resolveAppearance = config.resolveAppearance;
    onLocalPlayerState = config.onLocalPlayerState || null;
    externalSync = config.externalSync === true;
    try {
      const state = await client.connect();
      applyState(state || client.getState());
      return client.getState();
    } catch (error) {
      client = null;
      localPlayerId = null;
      resolveAppearance = null;
      onLocalPlayerState = null;
      externalSync = false;
      throw error;
    }
  }

  async function sync() {
    if (!client || syncing || disposed) return;
    syncing = true;
    try { applyState(await client.sync()); }
    catch (error) { console.warn('[ASTREA multiplayer] Synchronisation distante échouée', error); }
    finally { syncing = false; }
  }

  function update(dt) {
    if (disposed) return;
    if (client && !externalSync) {
      pollAccumulator += Math.max(0, Math.min(dt || 0, 0.1));
      if (pollAccumulator >= pollInterval) {
        pollAccumulator = 0;
        sync();
      }
    }
    remote.forEach(function (entry) {
      const blend = Math.min(1, Math.max(0, dt || 0) * 12);
      entry.root.position.x += (entry.targetX - entry.root.position.x) * blend;
      entry.root.position.z += (entry.targetZ - entry.root.position.z) * blend;
      entry.root.rotation.y = entry.facing;
      if (entry.mixer) {
        playAnimation(entry, entry.moving ? 'Walk' : 'Idle', 1);
        entry.mixer.update(Math.max(0, Math.min(dt || 0, 0.1)));
      }
    });
  }

  async function disconnect({ leave = true } = {}) {
    const active = client;
    client = null;
    localPlayerId = null;
    resolveAppearance = null;
    onLocalPlayerState = null;
    externalSync = false;
    remote.forEach(function (_, id) { removePlayer(id); });
    if (leave && active && typeof active.leave === 'function') await active.leave();
  }

  function dispose() {
    disposed = true;
    return disconnect({ leave: true });
  }

  return Object.freeze({
    connect: connect,
    sync: sync,
    update: update,
    disconnect: disconnect,
    dispose: dispose,
    get connected() { return !!client; },
    get remotePlayerCount() { return remote.size; }
  });
};
