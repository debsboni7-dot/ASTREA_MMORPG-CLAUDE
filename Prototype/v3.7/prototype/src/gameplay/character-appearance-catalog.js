// Catalogue client des assets de personnages. Les profils réseau ne transportent
// que des clés ; seules les entrées de ce manifeste peuvent devenir des URL GLB.
window.ASTREA = window.ASTREA || {};

window.ASTREA_CHARACTER_APPEARANCE_MANIFEST = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST || {
  appearances: {
    human_male: {
      modelUrl: 'assets/models/meshy-aa867a04.glb',
      animations: {
        Idle: 'assets/models/meshy-3022aeb6.glb',
        Walk: 'assets/models/meshy-aa867a04-walking.glb'
      }
    },
    human_female: {
      modelUrl: 'assets/models/femme_meshy.glb',
      animations: {
        Idle: 'assets/models/femme_idle.glb',
        Walk: 'assets/models/femme_walk.glb'
      }
    }
  },
  equipment: {}
};

ASTREA.CharacterAppearanceCatalog = (function () {
  function safeAssetPath(value) {
    return typeof value === 'string' &&
      /^assets\/[A-Za-z0-9_./-]+\.glb$/.test(value) &&
      !value.split('/').some(function (part) { return part === '.' || part === '..'; });
  }

  function vector(value, fallback) {
    if (value === undefined) return fallback.slice();
    if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) {
      throw new TypeError('Asset transform must be a finite three-number array');
    }
    return value.slice();
  }

  function createResolver(manifest) {
    if (!manifest || typeof manifest !== 'object' ||
        !manifest.appearances || typeof manifest.appearances !== 'object' ||
        !manifest.equipment || typeof manifest.equipment !== 'object') {
      throw new TypeError('A character appearance manifest is required');
    }
    return function resolveAppearance(player) {
      const profile = player && player.character;
      if (!profile || typeof profile.appearanceKey !== 'string') return null;
      const base = manifest.appearances[profile.appearanceKey];
      if (!base || !safeAssetPath(base.modelUrl)) return null;
      const animations = {};
      Object.keys(base.animations || {}).forEach(function (name) {
        const path = base.animations[name];
        if ((name === 'Idle' || name === 'Walk') && safeAssetPath(path)) animations[name] = path;
      });
      const attachments = [];
      const equipment = profile.equipment || {};
      Object.keys(equipment).forEach(function (slot) {
        const key = equipment[slot];
        if (!key) return;
        const item = manifest.equipment[key];
        if (!item || !safeAssetPath(item.modelUrl) || typeof item.boneName !== 'string' || !item.boneName) return;
        attachments.push({
          slot: slot,
          modelUrl: item.modelUrl,
          boneName: item.boneName,
          position: vector(item.position, [0, 0, 0]),
          rotation: vector(item.rotation, [0, 0, 0]),
          scale: vector(item.scale, [1, 1, 1])
        });
      });
      return { modelUrl: base.modelUrl, animations: animations, equipment: attachments };
    };
  }

  return Object.freeze({ createResolver: createResolver });
})();