-- ASTREA PostgreSQL character ownership and selection schema.
-- Apply through the deployment migration runner before enabling the repository.

CREATE TABLE IF NOT EXISTS astrea_character_profiles (
  owner_player_id text NOT NULL CHECK (length(owner_player_id) BETWEEN 1 AND 96),
  character_id text NOT NULL CHECK (length(character_id) BETWEEN 1 AND 96),
  profile jsonb NOT NULL CHECK (jsonb_typeof(profile) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT astrea_character_profiles_pk PRIMARY KEY (character_id),
  CONSTRAINT astrea_character_profiles_owner_character_unique UNIQUE (owner_player_id, character_id),
  CONSTRAINT astrea_character_profiles_profile_id_matches CHECK (profile->>'characterId' = character_id)
);

CREATE INDEX IF NOT EXISTS astrea_character_profiles_owner_idx
  ON astrea_character_profiles (owner_player_id, created_at, character_id);

CREATE TABLE IF NOT EXISTS astrea_player_character_selection (
  player_id text PRIMARY KEY CHECK (length(player_id) BETWEEN 1 AND 96),
  character_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT astrea_player_character_selection_owned_character_fk
    FOREIGN KEY (player_id, character_id)
    REFERENCES astrea_character_profiles (owner_player_id, character_id)
    ON DELETE CASCADE
);
