#!/usr/bin/env python3
"""Preflight an existing Unreal Engine installation without downloading it."""
from __future__ import annotations

import os
import platform
import sys
from pathlib import Path


def main() -> int:
    root_value = os.environ.get("UE_ROOT")
    if not root_value:
        print("UE_ROOT is not set; Unreal Engine is not installed/configured on this runner.")
        print("Set UE_ROOT to an authorized local Unreal Engine installation to validate it.")
        return 0

    root = Path(root_value).expanduser().resolve()
    if not root.is_dir():
        print(f"ERROR: UE_ROOT does not exist: {root}", file=sys.stderr)
        return 2

    candidates = (
        root / "Engine" / "Binaries" / "Win64" / "UnrealEditor.exe",
        root / "Engine" / "Binaries" / "Linux" / "UnrealEditor",
        root / "Engine" / "Binaries" / "Mac" / "UnrealEditor.app",
    )
    editor = next((candidate for candidate in candidates if candidate.exists()), None)
    if editor is None:
        print(f"ERROR: no UnrealEditor binary found under {root}", file=sys.stderr)
        return 3

    print(f"Unreal Engine editor binary found: {editor}")
    print(f"Host platform: {platform.platform()}")
    print("Preflight passed. This does not compile or launch a game project.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
