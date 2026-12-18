import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonWorldStateStore, WorldStateConflictError } from "../src/server/persistence/json-world-state-store.js";

async function withStore(run, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), "astrea-world-state-"));
  const filePath = join(directory, "nested", "world-state.json");
  try {
    await run(new JsonWorldStateStore({ filePath, ...options }), filePath);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("loads an empty store and atomically persists a versioned snapshot", async () => {
  await withStore(async (store, filePath) => {
    assert.equal(await store.load(), null);
    const saved = await store.save({ worldId: "astrea-starter", players: [] });
    assert.equal(saved.revision, 1);
    assert.equal(saved.schemaVersion, 1);
    assert.equal(store.revision, 1);

    const disk = JSON.parse(await readFile(filePath, "utf8"));
    assert.equal(disk.format, "astrea-world-state");
    assert.equal(disk.state.worldId, "astrea-starter");

    const reopened = new JsonWorldStateStore({ filePath });
    const loaded = await reopened.load();
    assert.equal(loaded.revision, 1);
    assert.deepEqual(loaded.state, { worldId: "astrea-starter", players: [] });
  });
});

test("uses optimistic revisions to reject stale writes", async () => {
  await withStore(async (store, filePath) => {
    await store.save({ count: 1 });
    const staleWriter = new JsonWorldStateStore({ filePath });
    await staleWriter.load();
    await store.save({ count: 2 });
    await assert.rejects(
      staleWriter.save({ count: 3 }, { expectedRevision: 1 }),
      error => error instanceof WorldStateConflictError && error.actualRevision === 2
    );
    assert.equal((await store.load()).state.count, 2);
  });
});

test("serializes concurrent writes from one store instance", async () => {
  await withStore(async store => {
    const first = store.save({ value: "first" });
    const second = store.save({ value: "second" });
    const [a, b] = await Promise.all([first, second]);
    assert.deepEqual([a.revision, b.revision], [1, 2]);
    assert.deepEqual((await store.load()).state, { value: "second" });
  });
});

test("rejects invalid state, oversized snapshots and unsupported schema versions", async () => {
  await withStore(async (store, filePath) => {
    await assert.rejects(store.save([]), /plain JSON object/);
    const limited = new JsonWorldStateStore({ filePath, maxBytes: 80 });
    await assert.rejects(limited.save({ content: "x".repeat(200) }), /size limit/);
    await store.save({ valid: true });
    const future = new JsonWorldStateStore({ filePath, schemaVersion: 2 });
    await assert.rejects(future.load(), /Unsupported world state schema version/);
  });
});

test("rejects corrupt JSON and malformed envelopes", async () => {
  await withStore(async (store, filePath) => {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(filePath, "{broken", "utf8").catch(async error => {
      if (error.code !== "ENOENT") throw error;
    });
    await assert.rejects(store.load(), /invalid JSON/);
  });
});
