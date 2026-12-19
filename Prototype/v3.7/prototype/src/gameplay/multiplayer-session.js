// Pont entre les commandes du prototype Three.js et le runtime multijoueur autoritaire.
// Aucun endpoint de démonstration ni aucune identité ne sont créés dans le navigateur.
// Un hôte authentifié doit injecter ASTREA_MULTIPLAYER_CONFIG avant le chargement du jeu.
const runtimeClientFactory = Promise.all([
  import("../../../../../Runtime/src/multiplayer/http-world-client.js"),
  import("../../../../../Runtime/src/multiplayer/websocket-world-client.js")
]).then(function (modules) {
  return function createWorldClient(config) {
    if (config.transport === "websocket") {
      return modules[1].createWebSocketWorldClient({ url: config.realtimeUrl, sessionToken: config.sessionToken });
    }
    return modules[0].createHttpWorldClient({ baseUrl: config.baseUrl, sessionToken: config.sessionToken });
  };
});

window.ASTREA = window.ASTREA || {};

ASTREA.MultiplayerSession = (function () {
  let client = null;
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
    if (value.transport !== undefined && !["http", "websocket"].includes(value.transport)) {
      throw new TypeError("Multiplayer transport must be http or websocket");
    }
    if (value.transport === "websocket") {
      if (typeof value.realtimeUrl !== "string") throw new TypeError("A realtimeUrl is required for WebSocket transport");
      const realtime = new URL(value.realtimeUrl);
      const localRealtimeHost = realtime.hostname === "localhost" || realtime.hostname === "127.0.0.1";
      if (realtime.protocol !== "wss:" && !(localRealtimeHost && realtime.protocol === "ws:")) {
        throw new TypeError("Realtime server must use WSS outside local development");
      }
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
      const createWorldClient = await runtimeClientFactory;
      client = createWorldClient(config);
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
      if (client && typeof client.close === "function") client.close();
      client = null;
      view = null;
      player.setNetworkAuthority(false);
      player = null;
      localPlayerId = null;
      connecting = false;
      throw error;
    }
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
    const activeClient = client;
    client = null;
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
    if (activeClient && typeof activeClient.close === "function") activeClient.close();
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
    get connected() { return !!client; },
    get state() { return lastState; }
  });
})();
