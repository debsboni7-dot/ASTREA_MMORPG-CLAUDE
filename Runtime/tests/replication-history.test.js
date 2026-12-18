import test from "node:test";
import assert from "node:assert/strict";
import { ReplicationHistory } from "../src/multiplayer/replication-history.js";
import { createWorldDelta } from "../src/multiplayer/replication-protocol.js";

const delta = (baseRevision, revision, marker = revision, worldId = "astrea-starter") =>
  createWorldDelta({
    worldId, baseRevision, revision, serverTick: revision * 10,
    events: [{ type: "world.changed", marker }]
  });

test("history appends only contiguous deltas for its world", () => {
  const history = new ReplicationHistory({ worldId: "astrea-starter" });
  assert.equal(history.append(delta(0, 1)), 1);
  assert.equal(history.append(delta(1, 2)), 2);
  assert.equal(history.revision, 2);
  assert.equal(history.size, 2);
  assert.throws(() => history.append(delta(0, 3)), /baseRevision/);
  assert.throws(() => history.append(delta(2, 3, 3, "other-world")), /different world/);
});

test("history rejects snapshots and invalid retention capacities", () => {
  assert.throws(() => new ReplicationHistory({ worldId: "w", capacity: 0 }), /capacity/);
  const history = new ReplicationHistory({ worldId: "w" });
  assert.throws(() => history.append({
    protocolVersion: 1, type: "world.snapshot", worldId: "w",
    revision: 0, serverTick: 0, state: {}
  }), /Only world.delta/);
});

test("resume returns all retained deltas in revision order", () => {
  const history = new ReplicationHistory({ worldId: "astrea-starter" });
  history.append(delta(0, 1));
  history.append(delta(1, 2));
  history.append(delta(2, 3));
  const plan = history.planResume(1);
  assert.equal(plan.type, "deltas");
  assert.equal(plan.fromRevision, 1);
  assert.equal(plan.currentRevision, 3);
  assert.deepEqual(plan.deltas.map(item => item.revision), [2, 3]);
});

test("resume reports up-to-date and rejects clients ahead of the server", () => {
  const history = new ReplicationHistory({ worldId: "w" });
  assert.equal(history.planResume(0).type, "up-to-date");
  assert.equal(history.planResume(1).reason, "client-ahead");
});

test("resume requests a snapshot when the required history has expired", () => {
  const history = new ReplicationHistory({ worldId: "w", capacity: 2 });
  history.append(delta(0, 1, 1, "w"));
  history.append(delta(1, 2, 2, "w"));
  history.append(delta(2, 3, 3, "w"));
  const plan = history.planResume(0);
  assert.equal(plan.type, "snapshot-required");
  assert.equal(plan.reason, "history-expired");
  assert.equal(plan.currentRevision, 3);
});

test("resume validates the requested revision", () => {
  const history = new ReplicationHistory({ worldId: "w" });
  assert.throws(() => history.planResume(-1), /non-negative safe integer/);
  assert.throws(() => history.planResume(1.5), /non-negative safe integer/);
});
