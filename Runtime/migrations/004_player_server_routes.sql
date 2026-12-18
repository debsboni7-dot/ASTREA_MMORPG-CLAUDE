-- Permanent player home-server assignment and temporary visit routing.
-- The origin server is immutable after first assignment.
CREATE TABLE IF NOT EXISTS astrea_player_server_routes (
  player_id text PRIMARY KEY CHECK (length(player_id) BETWEEN 1 AND 96),
  origin_server_id text NOT NULL CHECK (length(origin_server_id) BETWEEN 1 AND 96),
  current_server_id text NOT NULL CHECK (length(current_server_id) BETWEEN 1 AND 96),
  transfer_status text NOT NULL DEFAULT 'home'
    CHECK (transfer_status IN ('home', 'pending', 'visiting')),
  transfer_return_server_id text,
  transfer_target_server_id text,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT astrea_player_server_route_state CHECK (
    (transfer_status = 'home'
      AND current_server_id = origin_server_id
      AND transfer_return_server_id IS NULL
      AND transfer_target_server_id IS NULL)
    OR
    (transfer_status = 'pending'
      AND current_server_id = origin_server_id
      AND transfer_return_server_id = origin_server_id
      AND transfer_target_server_id IS NOT NULL
      AND transfer_target_server_id <> origin_server_id)
    OR
    (transfer_status = 'visiting'
      AND current_server_id = transfer_target_server_id
      AND transfer_return_server_id = origin_server_id
      AND transfer_target_server_id IS NOT NULL
      AND transfer_target_server_id <> origin_server_id)
  )
);

CREATE INDEX IF NOT EXISTS astrea_player_server_routes_current_idx
  ON astrea_player_server_routes (current_server_id);
