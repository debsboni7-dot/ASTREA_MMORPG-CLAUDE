/**
 * Browser-compatible HTTP client for the development multiplayer transport.
 * It owns only a replicated view; authoritative positions come from server deltas.
 */
export function createHttpWorldClient({
  baseUrl,
  sessionToken,
  fetchImpl = globalThis.fetch
} = {}) {
  if (typeof baseUrl !== "string" || !/^https?:\/\//.test(baseUrl)) {
    throw new TypeError("An absolute HTTP(S) baseUrl is required");
  }
  if (typeof sessionToken !== "string" || sessionToken.length < 1 || sessionToken.length > 96) {
    throw new TypeError("A valid session token is required");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function");

  const root = baseUrl.replace(/\/$/, "");
  let world = null;
  let revision = 0;
  let serverTick = 0;
  let connected = false;
  const players = new Map();

  const state = () => Object.freeze({
    worldId: world,
    revision,
    serverTick,
    connected,
    players: Object.freeze([...players.values()].map(player => Object.freeze({ ...player })))
  });

  async function request(path, { method = "GET", body } = {}) {
    const response = await fetchImpl(`${root}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${sessionToken}`,
        ...(body === undefined ? {} : { "content-type": "application/json" })
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    let payload;
    try { payload = await response.json(); }
    catch { throw new Error(`World server returned invalid JSON (HTTP ${response.status})`); }
    if (!response.ok) throw new Error(payload?.error ?? `World request failed (HTTP ${response.status})`);
    return payload;
  }

  function applySnapshot(snapshot) {
    if (!snapshot || snapshot.type !== "world.snapshot" || !snapshot.state || !Array.isArray(snapshot.state.players)) {
      throw new TypeError("Invalid world snapshot");
    }
    world = snapshot.worldId;
    revision = snapshot.revision;
    serverTick = snapshot.serverTick;
    players.clear();
    for (const player of snapshot.state.players) players.set(player.id, { ...(players.get(player.id) ?? {}), ...player });
    connected = true;
    return state();
  }

  function applyDelta(delta) {
    if (!delta || delta.type !== "world.delta" || delta.worldId !== world ||
        delta.baseRevision !== revision || delta.revision <= revision || !Array.isArray(delta.events)) {
      throw new RangeError("World delta is out of sequence or belongs to another world");
    }
    for (const event of delta.events) {
      if (event.type === "player.joined" || event.type === "player.moved" || event.type === "player.character-updated") {
        const player = event.player;
        if (!player || typeof player.id !== "string") throw new TypeError("Invalid player replication event");
        players.set(player.id, { ...(players.get(player.id) ?? {}), ...player });
      } else if (event.type === "player.left") {
        players.delete(event.playerId);
      } else if (event.type === "player.movement-intent") {
        const player = players.get(event.playerId);
        if (player) {
          const direction = event.direction || { x: 0, z: 0 };
          players.set(event.playerId, {
            ...player,
            moving: Number.isFinite(direction.x) && Number.isFinite(direction.z) &&
              Math.hypot(direction.x, direction.z) > 0
          });
        }
      } else if (event.type === "player.movement-blocked") {
        const player = players.get(event.playerId);
        if (player) players.set(event.playerId, { ...player, moving: false });
      }
    }
    revision = delta.revision;
    serverTick = delta.serverTick;
    return state();
  }

  async function sync() {
    if (!connected) throw new Error("Client is not connected to a world");
    const plan = await request(`/world/resume?revision=${revision}`);
    if (plan.type === "snapshot-required") return applySnapshot(plan.snapshot);
    if (plan.type === "up-to-date") return state();
    if (plan.type !== "deltas" || !Array.isArray(plan.deltas)) {
      throw new TypeError("Invalid world resume response");
    }
    for (const delta of plan.deltas) applyDelta(delta);
    return state();
  }

  async function applyDeltaOrSync(delta) {
    try { return applyDelta(delta); }
    catch (error) {
      if (!(error instanceof RangeError)) throw error;
      // Another player may have joined or moved while this request was in flight.
      // Catch up from the server's revision history instead of dropping a valid command.
      return sync();
    }
  }

  return Object.freeze({
    async connect() {
      const snapshot = await request("/world/join", { method: "POST", body: {} });
      return applySnapshot(snapshot);
    },
    async move(direction, { sprint = false } = {}) {
      if (!connected) throw new Error("Client is not connected to a world");
      const delta = await request("/world/move", { method: "POST", body: { direction, sprint } });
      await applyDeltaOrSync(delta);
      return state();
    },
    async selectCharacter(characterId) {
      if (!connected) throw new Error("Client is not connected to a world");
      if (typeof characterId !== "string" || characterId.length < 1 || characterId.length > 96) {
        throw new TypeError("A valid characterId is required");
      }
      const delta = await request("/world/character/select", { method: "POST", body: { characterId } });
      await applyDeltaOrSync(delta);
      return state();
    },
    sync: sync,
    async leave() {
      if (!connected) return state();
      await request("/world/leave", { method: "POST", body: {} });
      connected = false;
      players.clear();
      return state();
    },
    getState: state
  });
}
