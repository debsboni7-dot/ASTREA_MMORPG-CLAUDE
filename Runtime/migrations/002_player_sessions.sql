-- Shared ASTREA bearer sessions. Never store raw bearer tokens.
CREATE TABLE IF NOT EXISTS astrea_player_sessions (
  session_token_hash char(64) PRIMARY KEY CHECK (session_token_hash ~ '^[a-f0-9]{64}$'),
  player_id text NOT NULL CHECK (length(player_id) BETWEEN 1 AND 96),
  created_at_ms bigint NOT NULL CHECK (created_at_ms >= 0),
  expires_at_ms bigint NOT NULL CHECK (expires_at_ms > created_at_ms)
);

CREATE INDEX IF NOT EXISTS astrea_player_sessions_expiry_idx
  ON astrea_player_sessions (expires_at_ms);
