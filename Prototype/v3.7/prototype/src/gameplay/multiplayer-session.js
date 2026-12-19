// Pont entre les commandes du prototype Three.js et le runtime multijoueur autoritaire.
// Aucun endpoint de démonstration ni aucune identité ne sont créés dans le navigateur.
// Un hôte authentifié doit injecter ASTREA_MULTIPLAYER_CONFIG avant le chargement du jeu.
const runtimeClientFactory = import("../../../../../Runtime/src/multiplayer/http-world-client.js")
  .then(function (module) { return module.createHttpWorldClient; });
const serverRouterFactory = import("../../../../../Runtime/src/multiplayer/browser-server-router.js")
  .then(function (module) { return module.createAstreaServerRouter; });

window.ASTREA = window.ASTREA || {};

ASTREA.MultiplayerSession = (function () {
  let client = null;
  let router = null;
  let view = null;
  let player = null;
  let localPlayerId = null;
  let sendAccumulator = 0;
  let syncAccumulator = 0;
  let heartbeatAccumulator = 0;
  let requestInFlight = false;
  let requestPromise = null;
  let disconnecting = false;
  let connecting = false;
  let lastCommand = null;
  let lastState = null;
  let disposed = false;

  function configuration() {
    const value = window.ASTREA_MULTIPLAYER_CONFIG;
    if (!value || value.enabled !== true) return null;
    if (typeof value.baseUrl !== "string" || typeof value.sessionToken !== "string" ||
        typeof value.localPlayerId !== "string") {
      throw new TypeError("Multiplayer host configuration is incomplete");
    }
    const url = new URL(value.baseUrl);
    const localDevelopmentHost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(localDevelopmentHost && url.protocol === "http:")) {
      throw new TypeError("Multiplayer server must use HTTPS outside local development");
    }
    if (!value.sessionToken || !value.localPlayerId) {
      throw new TypeError("A short-lived authenticated session and player identity are required");
    }
    return value;
  }

  function isConfigured() {
    return !!(window.ASTREA_MULTIPLAYER_CONFIG && window.ASTREA_MULTIPLAYER_CONFIG.enabled === true);
  }

  function applyLocalState(state) {
    if (!state || !player || !localPlayerId || state.id !== localPlayerId) return;
    lastState = state;
    if (typeof player.applyAuthoritativeState === "function") {
      player.applyAuthoritativeState(state);
    }
    const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
    if (state.character && manifest && player._networkCharacterId !== state.character.characterId) {
      if (player.loadCharacterProfile(state.character, manifest)) {
        player._networkCharacterId = state.character.characterId;
      }
    }
  }

  async function connect(options) {
    if (disposed) throw new Error("Multiplayer session has been disposed");
    if (client) throw new Error("Multiplayer session is already connected");
    const config = configuration();
    if (!config) return false;
    if (!options || !options.player || !options.multiplayerView ||
        typeof options.selectedCharacterId !== "string" || !options.selectedCharacterId) {
      throw new TypeError("A selected server-owned character and game view are required");
    }
    player = options.player;
    view = options.multiplayerView;
    localPlayerId = config.localPlayerId;
    disconnecting = false;
    connecting = true;
    try {
      const createHttpWorldClient = await runtimeClientFactory;
      const createAstreaServerRouter = await serverRouterFactory;
      if (config.serverRouting === true) {
        router = createAstreaServerRouter({
          bootstrapEndpoint: config.baseUrl,
          getAccessToken: function () { return config.sessionToken; },
          connectToServer: function (target) {
            client = createHttpWorldClient({
              baseUrl: target.endpoint,
              sessionToken: target.accessToken
            });
            return client;
          }
        });
        await router.reconnectToOrigin();
      } else {
        // Déploiement mono-serveur / environnement local : connexion directe.
        // Le routage multi-serveurs n'est activé que si l'hôte l'annonce explicitement.
        client = createHttpWorldClient({ baseUrl: config.baseUrl, sessionToken: config.sessionToken });
      }
      player.setNetworkAuthority(true);
      const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
      const resolveAppearance = manifest && ASTREA.CharacterAppearanceCatalog
        ? ASTREA.CharacterAppearanceCatalog.createResolver(manifest)
        : function () { return null; };
      await view.connect({
        client: client,
        localPlayerId: localPlayerId,
        resolveAppearance: resolveAppearance,
        onLocalPlayerState: applyLocalState,
        externalSync: true
      });
      const beforeSelection = client.getState().players.find(item => item.id === localPlayerId);
      if (!beforeSelection) throw new Error("Authenticated player identity does not match the server session");
      await client.selectCharacter(options.selectedCharacterId);
      await view.sync();
      const selected = client.getState().players.find(item => item.id === localPlayerId);
      if (!selected || !selected.character || selected.character.characterId !== options.selectedCharacterId) {
        throw new Error("Server did not confirm the selected character");
      }
      applyLocalState(selected);
      sendAccumulator = 0;
      syncAccumulator = 0;
      heartbeatAccumulator = 0;
      lastCommand = null;
      connecting = false;
      return true;
    } catch (error) {
      try { await view.disconnect({ leave: true }); } catch (_) {}
      client = null;
      router = null;
      view = null;
      player.setNetworkAuthority(false);
      player = null;
      localPlayerId = null;
      connecting = false;
      throw error;
    }
  }


  async function reconnectViewAfterRouting() {
    if (!view || !client || !player || !localPlayerId) throw new Error("ASTREA multiplayer view is not ready");
    const manifest = window.ASTREA_CHARACTER_APPEARANCE_MANIFEST;
    const resolveAppearance = manifest && ASTREA.CharacterAppearanceCatalog
      ? ASTREA.CharacterAppearanceCatalog.createResolver(manifest)
      : function () { return null; };
    await view.connect({
      client: client,
      localPlayerId: localPlayerId,
      resolveAppearance: resolveAppearance,
      onLocalPlayerState: applyLocalState,
      externalSync: true
    });
    const selectedId = window.ASTREA_ACTIVE_CHARACTER_PROFILE && window.ASTREA_ACTIVE_CHARACTER_PROFILE.characterId;
    if (selectedId) await client.selectCharacter(selectedId);
    await view.sync();
    const own = client.getState().players.find(function (item) { return item.id === localPlayerId; });
    if (own) applyLocalState(own);
    return true;
  }

  async function visitServer(targetServerId) {
    if (!client || !router || !view || disconnecting || connecting) throw new Error("ASTREA server routing is not enabled or the multiplayer session is not ready");
    if (typeof targetServerId !== "string" || !targetServerId) throw new TypeError("A target serverId is required");
    connecting = true;
    try {
      await view.disconnect({ leave: true });
      client = null;
      await router.requestVisit(targetServerId);
      await reconnectViewAfterRouting();
      return true;
    } catch (error) {
      try {
        if (view && !view.connected) {
          try { await router.returnToOrigin(); }
          catch (_) { await router.reconnectToOrigin(); }
          await reconnectViewAfterRouting();
        }
      } catch (recoveryError) {
        console.warn("[ASTREA multiplayer] Retour de sécurité vers le serveur d'origine impossible", recoveryError);
      }
      throw error;
    } finally { connecting = false; }
  }

  async function returnToOrigin() {
    if (!client || !router || !view || disconnecting || connecting) throw new Error("ASTREA multiplayer session is not ready");
    connecting = true;
    try {
      await view.disconnect({ leave: true });
      client = null;
      await router.returnToOrigin();
      await reconnectViewAfterRouting();
      return true;
    } finally { connecting = false; }
  }

  function movementCommand(input, yaw) {
    const mx = input && Number.isFinite(input.moveX) ? input.moveX : 0;
    const mz = input && Number.isFinite(input.moveZ) ? input.moveZ : 0;
    const angle = Number.isFinite(yaw) ? yaw : 0;
    let x = mx * Math.cos(angle) + mz * Math.sin(angle);
    let z = -mx * Math.sin(angle) + mz * Math.cos(angle);
    const length = Math.hypot(x, z);
    if (length > 1) { x /= length; z /= length; }
    return { direction: { x: x, z: z }, sprint: !!(input && input.run) };
  }

  function update(dt, input, yaw) {
    if (!client || !view || disposed || disconnecting || connecting) return;
    const elapsed = Math.max(0, Math.min(Number(dt) || 0, 0.1));
    sendAccumulator += elapsed;
    syncAccumulator += elapsed;
    heartbeatAccumulator += elapsed;
    if (requestInFlight) return;

    const command = movementCommand(input, yaw);
    const signature = JSON.stringify(command);
    const moving = command.direction.x !== 0 || command.direction.z !== 0;
    const shouldSend = sendAccumulator >= 0.1 &&
      (signature !== lastCommand || (moving && heartbeatAccumulator >= 0.25));
    const shouldSync = syncAccumulator >= 0.1;
    if (!shouldSend && !shouldSync) return;

    requestInFlight = true;
    if (shouldSend) {
      sendAccumulator = 0;
      heartbeatAccumulator = 0;
      lastCommand = signature;
    }
    if (shouldSync) syncAccumulator = 0;

    const operation = shouldSend
      ? client.move(command.direction, { sprint: command.sprint })
      : Promise.resolve();
    requestPromise = operation.then(function () {
      return view.sync();
    }).then(function () {
      const own = client.getState().players.find(item => item.id === localPlayerId);
      if (own) applyLocalState(own);
    }).catch(function (error) {
      if (shouldSend) lastCommand = null;
      console.warn("[ASTREA multiplayer] Synchronisation autoritaire échouée", error);
    }).finally(function () {
      requestInFlight = false;
      requestPromise = null;
    });
  }

  async function disconnect() {
    if (disconnecting) return;
    disconnecting = true;
    if (requestPromise) await requestPromise;
    const activeView = view;
    const activePlayer = player;
    client = null;
    router = null;
    view = null;
    player = null;
    localPlayerId = null;
    connecting = false;
    lastState = null;
    lastCommand = null;
    heartbeatAccumulator = 0;
    requestInFlight = false;
    requestPromise = null;
    if (activePlayer && typeof activePlayer.setNetworkAuthority === "function") {
      activePlayer.setNetworkAuthority(false);
    }
    if (activeView) await activeView.disconnect({ leave: true });
    disconnecting = false;
  }

  window.addEventListener("pagehide", function () {
    if (client) disconnect().catch(function (error) {
      console.warn("[ASTREA multiplayer] Déconnexion à la fermeture incomplète", error);
    });
  });

  return Object.freeze({
    isConfigured: isConfigured,
    ready: runtimeClientFactory,
    connect: connect,
    update: update,
    disconnect: disconnect,
    visitServer: visitServer,
    returnToOrigin: returnToOrigin,
    get connected() { return !!client; },
    get state() { return lastState; }
  });
})();
