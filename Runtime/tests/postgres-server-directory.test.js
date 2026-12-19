import test from "node:test";
import assert from "node:assert/strict";
import { PostgresServerDirectory } from "../src/server/postgres-server-directory.js";

function createPool({ activeLease = true, maxPlayers = 2, currentPlayers = 1 } = {}) {
  const reservations = [];
  const calls = [];
  const server = { server_id: "shard-a", max_players: maxPlayers, current_players: currentPlayers, status: "ready" };
  const pool = {
    calls, reservations,
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql.includes("SELECT 1 AS astrea_server_directory_ready")) return { rows: [{ ready: 1 }] };
      if (sql.includes("INSERT INTO astrea_server_directory")) return { rows: activeLease ? [{ server_id: values[0] }] : [] };
      if (sql.includes("UPDATE astrea_server_directory d")) return { rows: activeLease && values[2] <= maxPlayers ? [{ server_id: values[0] }] : [] };
      if (sql.includes("UPDATE astrea_server_capacity_reservations r")) {
        return { rows: values.length === 4 && values[3] === 15_000 && sql.includes("($4 * interval '1 millisecond')")
          ? [{ reservation_id: values[0] }] : [] };
      }
      if (sql.includes("DELETE FROM astrea_server_directory")) return { rows: [{ server_id: values[0] }] };
      if (sql.includes("UPDATE astrea_server_directory SET status")) return { rows: [{ server_id: values[0] }] };
      if (sql.includes("SELECT d.server_id, d.world_id, d.public_endpoint")) {
        const row = {
          server_id: "shard-a", world_id: "world-1", public_endpoint: "https://game.example.test",
          max_players: maxPlayers, current_players: currentPlayers, reserved_players: 0,
          status: "ready", fencing_token: "8", heartbeat_at: new Date().toISOString()
        };
        if (sql.includes("LIMIT 1")) return { rows: values[0] === "shard-a" ? [row] : [] };
        return { rows: [row] };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK" || sql.startsWith("DELETE FROM astrea_server_capacity_reservations WHERE expires_at")) return { rows: [] };
          if (sql.includes("SELECT d.server_id, d.max_players")) return { rows: activeLease ? [server] : [] };
          if (sql.includes("SELECT count(*)::int AS reserved")) return { rows: [{ reserved: reservations.filter(x => x.serverId === values[0]).length }] };
          if (sql.includes("INSERT INTO astrea_server_capacity_reservations")) {
            if (reservations.some(x => x.playerId === values[1]) || reservations.some(x => x.id === values[0])) return { rows: [] };
            reservations.push({ id: values[0], playerId: values[1], serverId: values[2] });
            return { rows: [{ reservation_id: values[0], expires_at: new Date().toISOString() }] };
          }
          throw new Error("Unexpected SQL: " + sql);
        },
        release() {}
      };
    }
  };
  return pool;
}

test("directory validates configuration and initializes", async () => {
  const pool = createPool();
  const directory = new PostgresServerDirectory({ pool });
  assert.equal(await directory.initialize(), true);
  assert.equal(directory.initialized, true);
  assert.throws(() => new PostgresServerDirectory({ pool, reservationTtlMs: 10 }), /reservationTtlMs/);
});

test("registration requires a valid lease-backed fencing token and endpoint", async () => {
  const pool = createPool();
  const directory = new PostgresServerDirectory({ pool });
  assert.equal(await directory.register({
    serverId: "shard-a", worldId: "world-1", endpoint: "https://game.example.test",
    maxPlayers: 20, currentPlayers: 3, fencingToken: "8"
  }), true);
  await assert.rejects(directory.register({
    serverId: "shard-a", worldId: "world-1", endpoint: "file:///tmp/game",
    maxPlayers: 20, fencingToken: "8"
  }), /HTTP\(S\)/);
  const stale = new PostgresServerDirectory({ pool: createPool({ activeLease: false }) });
  await assert.rejects(stale.register({
    serverId: "shard-a", worldId: "world-1", endpoint: "https://game.example.test",
    maxPlayers: 20, fencingToken: "8"
  }), /server_lease_not_active/);
});

test("server discovery returns only capacity-bearing rows and computes free slots", async () => {
  const directory = new PostgresServerDirectory({ pool: createPool() });
  const [server] = await directory.listAvailable({ worldId: "world-1", excludeServerId: "shard-b" });
  assert.equal(server.serverId, "shard-a");
  assert.equal(server.availableSlots, 1);
  assert.equal(server.endpoint, "https://game.example.test");
});


test("server endpoint lookup rejects unavailable entries and returns a live server", async () => {
  const pool = createPool();
  const directory = new PostgresServerDirectory({ pool });
  const server = await directory.getServer({ serverId: "shard-a" });
  assert.equal(server.serverId, "shard-a");
  assert.equal(server.endpoint, "https://game.example.test");
  assert.equal(await directory.getServer({ serverId: "missing" }), null);
  await assert.rejects(directory.getServer({ serverId: "../invalid" }), /serverId/);
});

test("capacity reservation is lease-aware, short-lived, and unique per player", async () => {
  const pool = createPool({ maxPlayers: 2, currentPlayers: 1 });
  const directory = new PostgresServerDirectory({ pool, reservationTtlMs: 10_000 });
  const reservation = await directory.reserveCapacity({
    reservationId: "reservation-1", playerId: "player-1", serverId: "shard-a"
  });
  assert.equal(reservation.reservationId, "reservation-1");
  assert.equal(reservation.serverId, "shard-a");
  assert.equal(await directory.reserveCapacity({
    reservationId: "reservation-2", playerId: "player-1", serverId: "shard-a"
  }), null);
  assert.equal(pool.reservations.length, 1);
  assert.equal(await directory.reserveCapacity({
    reservationId: "reservation-3", playerId: "player-2", serverId: "shard-a"
  }), null);
});

test("unavailable or expired-lease servers cannot receive capacity reservations", async () => {
  const directory = new PostgresServerDirectory({ pool: createPool({ activeLease: false }) });
  assert.equal(await directory.reserveCapacity({
    reservationId: "reservation-1", playerId: "player-1", serverId: "shard-a"
  }), null);
});


test("consumeReservation uses the configured heartbeat timeout, not the server ID", async () => {
  const pool = createPool();
  const directory = new PostgresServerDirectory({ pool, heartbeatMaxAgeMs: 15_000 });
  assert.equal(await directory.consumeReservation({
    reservationId: "reservation-1", playerId: "player-1", serverId: "shard-a"
  }), true);
  const call = pool.calls.at(-1);
  assert.deepEqual(call.values, ["reservation-1", "player-1", "shard-a", 15_000]);
  assert.match(call.sql, /heartbeat_at > clock_timestamp\(\) - \(\$4 \* interval '1 millisecond'\)/);
});
