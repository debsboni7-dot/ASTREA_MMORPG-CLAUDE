const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

function validateId(value, label) {
  if (typeof value !== "string" || !idPattern.test(value)) {
    throw new TypeError(`A valid ${label} is required`);
  }
}

/**
 * Owns one shard lease and fails closed when renewal is lost or the local
 * lease deadline passes. Transports call assertWritable before world access.
 */
export class WorldShardLeaseGuard {
  #registry;
  #shardId;
  #worldId;
  #instanceId;
  #leaseMs;
  #renewEveryMs;
  #now;
  #schedule;
  #cancel;
  #onLeaseLost;
  #lease = null;
  #leaseDeadline = null;
  #lost = false;
  #timer = null;
  #renewing = false;

  constructor({
    registry,
    shardId,
    worldId,
    instanceId,
    leaseMs = 30_000,
    renewEveryMs = Math.floor(leaseMs / 3),
    now = () => performance.now(),
    schedule = setInterval,
    cancel = clearInterval,
    onLeaseLost = () => {}
  } = {}) {
    if (!registry || !["acquire", "renew", "release"].every(key => typeof registry[key] === "function")) {
      throw new TypeError("A PostgreSQL world-shard registry is required");
    }
    validateId(shardId, "shardId");
    validateId(worldId, "worldId");
    validateId(instanceId, "instanceId");
    if (!Number.isSafeInteger(leaseMs) || leaseMs < 1_000 || leaseMs > 5 * 60 * 1000) {
      throw new RangeError("leaseMs must be between 1 second and 5 minutes");
    }
    if (!Number.isSafeInteger(renewEveryMs) || renewEveryMs < 250 || renewEveryMs >= leaseMs) {
      throw new RangeError("renewEveryMs must be at least 250 ms and shorter than the lease");
    }
    if (typeof now !== "function" || typeof schedule !== "function" ||
        typeof cancel !== "function" || typeof onLeaseLost !== "function") {
      throw new TypeError("Lease clock, scheduler and loss callback must be functions");
    }
    this.#registry = registry;
    this.#shardId = shardId;
    this.#worldId = worldId;
    this.#instanceId = instanceId;
    this.#leaseMs = leaseMs;
    this.#renewEveryMs = renewEveryMs;
    this.#now = now;
    this.#schedule = schedule;
    this.#cancel = cancel;
    this.#onLeaseLost = onLeaseLost;
  }

  #nowMs() {
    const value = this.#now();
    if (!Number.isFinite(value) || value < 0) throw new RangeError("Lease clock must return a non-negative finite number");
    return value;
  }

  async acquire() {
    if (this.#lease && !this.#lost) throw new Error("World shard lease is already held");
    const startedAt = this.#nowMs();
    const lease = await this.#registry.acquire({
      shardId: this.#shardId,
      worldId: this.#worldId,
      instanceId: this.#instanceId,
      leaseMs: this.#leaseMs
    });
    if (!lease) throw new Error("World shard is already owned by another instance");
    const deadline = startedAt + this.#leaseMs;
    if (this.#nowMs() >= deadline) {
      await this.#registry.release(lease);
      throw new Error("World shard lease expired before acquisition completed");
    }
    this.#lease = lease;
    this.#leaseDeadline = deadline;
    this.#lost = false;
    return lease;
  }

  assertWritable() {
    const now = this.#nowMs();
    if (!this.#lease || this.#lost || this.#leaseDeadline === null || now >= this.#leaseDeadline) {
      const error = new Error("world_shard_lease_lost");
      error.code = "world_shard_lease_lost";
      error.statusCode = 503;
      this.#markLost(error);
      throw error;
    }
    return this.#lease;
  }

  async renew() {
    if (!this.#lease || this.#lost || this.#renewing) return false;
    this.#renewing = true;
    const startedAt = this.#nowMs();
    if (this.#leaseDeadline === null || startedAt >= this.#leaseDeadline) {
      this.#markLost();
      this.#renewing = false;
      return false;
    }
    try {
      const renewed = await this.#registry.renew({ ...this.#lease, leaseMs: this.#leaseMs });
      if (!renewed) {
        this.#markLost();
        return false;
      }
      const deadline = startedAt + this.#leaseMs;
      if (this.#nowMs() >= deadline) {
        this.#markLost();
        return false;
      }
      this.#lease = renewed;
      this.#leaseDeadline = deadline;
      return true;
    } catch (error) {
      this.#markLost(error);
      throw error;
    } finally {
      this.#renewing = false;
    }
  }

  #markLost(error) {
    if (this.#lost) return;
    this.#lost = true;
    this.stopRenewal();
    try { this.#onLeaseLost(error ?? new Error("World shard lease renewal was rejected")); }
    catch { /* loss observers must not restore write authority */ }
  }

  startRenewal() {
    if (!this.#lease || this.#lost) throw new Error("Acquire the world shard lease before renewal");
    if (this.#timer !== null) return false;
    this.#timer = this.#schedule(() => this.renew().catch(() => {}), this.#renewEveryMs);
    this.#timer?.unref?.();
    return true;
  }

  stopRenewal() {
    if (this.#timer === null) return false;
    this.#cancel(this.#timer);
    this.#timer = null;
    return true;
  }

  async release() {
    this.stopRenewal();
    if (!this.#lease) return false;
    const lease = this.#lease;
    this.#lease = null;
    this.#leaseDeadline = null;
    this.#lost = true;
    return this.#registry.release(lease);
  }

  get lease() { return this.#lease; }
  get lost() { return this.#lost; }
  get active() {
    const now = this.#nowMs();
    return !!this.#lease && !this.#lost && this.#leaseDeadline !== null && now < this.#leaseDeadline;
  }
}
