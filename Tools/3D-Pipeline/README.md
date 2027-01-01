# DEBS Dev 3D Toolchain (Blender + Unreal Engine)

This shared tooling area documents and validates the 3D pipeline for DEBS Dev projects, including WITW and ASTREA asset production.

## Important project boundaries
- ASTREA remains a browser game using Three.js r128. Unreal Engine is not an ASTREA runtime replacement.
- Blender is an optional authoring tool for source assets. ASTREA's browser runtime consumes exported web formats such as glTF/GLB after validation.
- Unreal Engine is intended for projects that explicitly choose it (currently WITW), not as a required dependency for every project.
- This repository does not contain either application's binaries, licensed content, or a built Unreal Engine distribution.

## What is automated here
- GitHub Actions installs the Ubuntu Blender package in a disposable CI runner and checks that Blender can start in background mode.
- A Python preflight script checks a locally supplied Unreal Engine root when `UE_ROOT` is set. It never downloads Unreal Engine or bypasses Epic's account, source-access, or license requirements.
- CI validates the preflight script syntax. A real Unreal build requires an authorized runner with a matching engine installation and project files.

## Local setup
1. Install Blender from the official download page: https://www.blender.org/download/
2. Obtain Unreal Engine through Epic's official distribution / GitHub access process: https://www.unrealengine.com/ and https://github.com/UnrealEngine
3. Set `UE_ROOT` to the installed engine directory, then run:
   `python3 Tools/3D-Pipeline/check_unreal.py`
4. Export the current Blender scene to a binary glTF file with:\n   `blender --background scene.blend --python Tools/3D-Pipeline/blender_export_glb.py -- --output Builds/asset.glb`\n   Add `--selected-only` to restrict export to selected mesh objects, or `--apply-modifiers` to apply modifiers.\n5. Use Blender in background mode for repeatable asset conversion and validation. Keep source .blend files separate from exported runtime assets.

## License and access
Unreal Engine is subject to Epic's Unreal Engine EULA and repository access rules. Blender is GPL-licensed software. Review the licenses of individual assets and add-ons before redistribution.
