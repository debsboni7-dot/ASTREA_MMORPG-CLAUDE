-- Central server directory and short-lived capacity reservations.
-- A directory row is usable only while its matching shard lease is valid.
CREATE TABLE IF NOT EXISTS astrea_server_directory (
  server_id text PRIMARY KEY CHECK (length(server_id) BETWEEN 1 AND 96),
  world_id text NOT NULL CHECK (length(world_id) BETWEEN 1 AND 96),
  public_endpoint text NOT NULL CHECK (length(public_endpoint) BETWEEN 8 AND 512),
  max_players integer NOT NULL CHECK (max_players BETWEEN 1 AND 1000000),
  current_players integer NOT NULL DEFAULT 0 CHECK (current_players BETWEEN 0 AND max_players),
  fencing_token bigint NOT NULL CHECK (fencing_token > 0),
  status text NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'draining')),
  heartbeat_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS astrea_server_directory_world_status_idx
  ON astrea_server_directory (world_id, status, heartbeat_at);

CREATE TABLE IF NOT EXISTS astrea_server_capacity_reservations (
  reservation_id text PRIMARY KEY CHECK (length(reservation_id) BETWEEN 1 AND 128),
  player_id text NOT NULL CHECK (length(player_id) BETWEEN 1 AND 96),
  server_id text NOT NULL REFERENCES astrea_server_directory(server_id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE UNIQUE INDEX IF NOT EXISTS astrea_server_capacity_one_live_player_idx
  ON astrea_server_capacity_reservations (player_id)
  WHERE consumed_at IS NULL;

CREATE INDEX IF NOT EXISTS astrea_server_capacity_server_expiry_idx
  ON astrea_server_capacity_reservations (server_id, expires_at)
  WHERE consumed_at IS NULL;
