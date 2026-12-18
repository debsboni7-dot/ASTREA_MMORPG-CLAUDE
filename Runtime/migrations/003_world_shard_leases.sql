-- Single-writer lease and fencing-token registry for ASTREA world shards.
CREATE TABLE IF NOT EXISTS astrea_world_shard_leases (
  shard_id text PRIMARY KEY CHECK (length(shard_id) BETWEEN 1 AND 96),
  world_id text NOT NULL CHECK (length(world_id) BETWEEN 1 AND 96),
  owner_instance_id text,
  lease_expires_at_ms bigint NOT NULL DEFAULT 0 CHECK (lease_expires_at_ms >= 0),
  fencing_token bigint NOT NULL DEFAULT 0 CHECK (fencing_token >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT astrea_world_shard_owner_required CHECK (
    (owner_instance_id IS NULL AND lease_expires_at_ms = 0) OR
    (owner_instance_id IS NOT NULL AND lease_expires_at_ms > 0)
  )
);

CREATE INDEX IF NOT EXISTS astrea_world_shard_lease_expiry_idx
  ON astrea_world_shard_leases (lease_expires_at_ms)
  WHERE owner_instance_id IS NOT NULL;
