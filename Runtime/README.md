# ASTREA Runtime

This folder is the clean, modular runtime track. The existing Three.js r128 prototype remains preserved under `Prototype/v3.7/` while responsibilities are extracted and rebuilt incrementally.

## Current implementation

- **AUC — ASTREA Universal Core:** initial data-only component registry, composable game objects, stable object IDs and serialization.
- No rendering dependency inside AUC.
- No network, database, or server authority is implemented here yet.
- Component payloads are JSON-compatible data only. Arbitrary player-supplied code is never executed.

## Verification

The initial AUC implementation currently has 5/5 Node unit tests passing in the cloud sandbox. The `.github/workflows/runtime-tests.yml` workflow runs these tests on future Runtime changes.

## Run tests

From this folder:

```bash
npm test
```

## Next modules

AUP (Rapier.js adapter and ASTREA-specific physical systems), then AUBE, AUCO and AUE. The first public gameplay slice must connect two clients to an authoritative server; local runtime tests are development-only.
