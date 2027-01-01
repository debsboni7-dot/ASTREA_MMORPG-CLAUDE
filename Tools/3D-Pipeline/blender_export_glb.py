#!/usr/bin/env python3
"""Export mesh objects from the current Blender scene to a glTF 2.0 binary."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import bpy


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, help="Destination .glb path")
    parser.add_argument("--selected-only", action="store_true", help="Export only selected mesh objects")
    parser.add_argument("--apply-modifiers", action="store_true", help="Apply modifiers in exported geometry")
    return parser.parse_args(argv)


def main() -> int:
    args = parse_args()
    output = Path(args.output).expanduser().resolve()
    if output.suffix.lower() != ".glb":
        print("ERROR: output filename must end in .glb", file=sys.stderr)
        return 2
    output.parent.mkdir(parents=True, exist_ok=True)

    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if args.selected_only:
        meshes = [obj for obj in meshes if obj.select_get()]
    if not meshes:
        print("ERROR: no mesh objects available for export", file=sys.stderr)
        return 3

    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]

    result = bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format="GLB",
        use_selection=True,
        export_apply=args.apply_modifiers,
        export_animations=True,
        export_skins=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    if "FINISHED" not in result or not output.is_file():
        print("ERROR: Blender did not produce the requested GLB", file=sys.stderr)
        return 4

    data = output.read_bytes()
    if len(data) < 12 or data[:4] != b"glTF":
        print("ERROR: output is not a valid GLB container", file=sys.stderr)
        return 5
    print(f"Exported {len(meshes)} mesh object(s) to {output} ({len(data)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
