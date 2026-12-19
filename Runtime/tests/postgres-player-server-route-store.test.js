import test from "node:test";
import assert from "node:assert/strict";
import { PostgresPlayerServerRouteStore } from "../src/server/postgres-player-server-route-store.js";

function createPool() {
  const routes = new Map();
  const pool = {
    routes,
    async query(sql, values = []) {
      if (sql.includes("SELECT 1 AS astrea_player_routes_ready")) return { rows: [{ ready: 1 }], rowCount: 1 };
      return execute(sql, values);
    },
    async connect() {
      let snapshot;
      return {
        async query(sql, values = []) {
          const query = sql.trim();
          if (query === "BEGIN") { snapshot = new Map([...routes].map(([key, value]) => [key, { ...value }])); return { rows: [] }; }
          if (query === "COMMIT") { snapshot = undefined; return { rows: [] }; }
          if (query === "ROLLBACK") {
            routes.clear();
            for (const [key, value] of snapshot ?? []) routes.set(key, value);
            return { rows: [] };
          }
          return execute(query, values);
        },
        release() {}
      };
    }
  };

  function execute(sql, values) {
    const query = sql.trim();
    if (query.startsWith("INSERT INTO astrea_player_server_routes")) {
      const [playerId, serverId] = values;
      if (!routes.has(playerId)) routes.set(playerId, {
        player_id: playerId, origin_server_id: serverId, current_server_id: serverId,
        transfer_status: "home", transfer_return_server_id: null, transfer_target_server_id: null
      });
      return { rows: [], rowCount: 1 };
    }
    if (query.startsWith("SELECT player_id, origin_server_id") && query.includes("FOR UPDATE")) {
      const row = routes.get(values[0]);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }
    if (query.startsWith("SELECT player_id, origin_server_id")) {
      const row = routes.get(values[0]);
      return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
    }
    if (query.startsWith("UPDATE astrea_player_server_routes") && query.includes("SET transfer_status = 'pending'")) {
      const [playerId, target] = values, row = routes.get(playerId);
      if (!row || row.transfer_status !== "home" || row.origin_server_id === target) return { rows: [], rowCount: 0 };
      row.transfer_status = "pending";
      row.transfer_return_server_id = row.origin_server_id;
      row.transfer_target_server_id = target;
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (query.startsWith("UPDATE astrea_player_server_routes") && query.includes("SET transfer_status = 'visiting'")) {
      const [playerId, target] = values, row = routes.get(playerId);
      if (!row || row.transfer_status !== "pending" || row.transfer_target_server_id !== target) return { rows: [], rowCount: 0 };
      row.transfer_status = "visiting";
      row.current_server_id = target;
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (query.startsWith("UPDATE astrea_player_server_routes") && query.includes("SET current_server_id = origin_server_id")) {
      const row = routes.get(values[0]);
      if (!row || !["pending", "visiting"].includes(row.transfer_status)) return { rows: [], rowCount: 0 };
      row.current_server_id = row.origin_server_id;
      row.transfer_status = "home";
      row.transfer_return_server_id = null;
      row.transfer_target_server_id = null;
      return { rows: [{ ...row }], rowCount: 1 };
    }
    throw new Error("Unexpected SQL: " + query);
  }
  return pool;
}

test("origin server is assigned once and never changes with later candidate servers", async () => {
  const store = new PostgresPlayerServerRouteStore({ pool: createPool() });
  await store.initialize();
  const first = await store.getOrAssignOrigin({ playerId: "player-1", candidateServerId: "server-a" });
  const later = await store.getOrAssignOrigin({ playerId: "player-1", candidateServerId: "server-b" });
  assert.equal(first.originServerId, "server-a");
  assert.equal(later.originServerId, "server-a");
  assert.equal(later.currentServerId, "server-a");
  assert.equal(later.transferStatus, "home");
});

test("temporary transfer is pending until accepted, then returns to immutable origin", async () => {
  const store = new PostgresPlayerServerRouteStore({ pool: createPool() });
  await store.getOrAssignOrigin({ playerId: "player-2", candidateServerId: "server-home" });

  const pending = await store.beginTemporaryTransfer({ playerId: "player-2", targetServerId: "server-friend" });
  assert.equal(pending.transferStatus, "pending");
  assert.equal(pending.currentServerId, "server-home");
  assert.equal(pending.originServerId, "server-home");

  assert.equal(await store.beginTemporaryTransfer({ playerId: "player-2", targetServerId: "server-third" }), null);
  assert.equal(await store.completeTemporaryTransfer({ playerId: "player-2", targetServerId: "server-third" }), null);

  const visiting = await store.completeTemporaryTransfer({ playerId: "player-2", targetServerId: "server-friend" });
  assert.equal(visiting.currentServerId, "server-friend");
  assert.equal(visiting.originServerId, "server-home");
  assert.equal(visiting.transferStatus, "visiting");

  const home = await store.returnToOrigin({ playerId: "player-2" });
  assert.equal(home.currentServerId, "server-home");
  assert.equal(home.originServerId, "server-home");
  assert.equal(home.transferStatus, "home");
  assert.equal(home.transferTargetServerId, null);
});

test("reconnecting after an interrupted temporary visit always resolves to origin", async () => {
  const pool = createPool();
  const store = new PostgresPlayerServerRouteStore({ pool });
  await store.getOrAssignOrigin({ playerId: "player-3", candidateServerId: "origin" });
  await store.beginTemporaryTransfer({ playerId: "player-3", targetServerId: "friend" });
  await store.completeTemporaryTransfer({ playerId: "player-3", targetServerId: "friend" });

  const reconnect = await store.resolveLogin({ playerId: "player-3", candidateServerId: "fallback" });
  assert.equal(reconnect.originServerId, "origin");
  assert.equal(reconnect.currentServerId, "origin");
  assert.equal(reconnect.transferStatus, "home");

  await store.beginTemporaryTransfer({ playerId: "player-3", targetServerId: "friend" });
  const interruptedBeforeArrival = await store.resolveLogin({ playerId: "player-3", candidateServerId: "fallback" });
  assert.equal(interruptedBeforeArrival.currentServerId, "origin");
  assert.equal(interruptedBeforeArrival.transferStatus, "home");
});

test("route store rejects malformed IDs and self-transfers", async () => {
  const store = new PostgresPlayerServerRouteStore({ pool: createPool() });
  await assert.rejects(store.getOrAssignOrigin({ playerId: "", candidateServerId: "server-a" }), /playerId/);
  await assert.rejects(store.getOrAssignOrigin({ playerId: "p", candidateServerId: "" }), /candidateServerId/);
  await store.getOrAssignOrigin({ playerId: "p", candidateServerId: "server-a" });
  assert.equal(await store.beginTemporaryTransfer({ playerId: "p", targetServerId: "server-a" }), null);
});
