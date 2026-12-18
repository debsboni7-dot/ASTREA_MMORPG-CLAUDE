import sys; sys.path.insert(0, "/home/claude/blender_work")
from astrea_lib import *

def build_bridge():
    reset()
    b = Builder()
    L, Wd = 9.0, 2.8            # longueur, largeur du tablier
    R, zc = 2.2, 1.0            # rayon et centre de l'arche
    deck = zc + R + 0.5         # hauteur du dessus du tablier
    pts = [(-L / 2, 0.0), (-R, 0.0), (-R, zc)]
    n = 14
    for i in range(n + 1):
        a = math.pi - math.pi * i / n
        pts.append((R * math.cos(a), zc + R * math.sin(a)))
    pts += [(R, zc), (R, 0.0), (L / 2, 0.0), (L / 2, deck), (-L / 2, deck)]
    b.polygon_prism(pts, 'xz', -Wd / 2, Wd, "stone_wall")
    cob = b._mi("cobble")
    for f in b.bm.faces:
        if f.normal.z > 0.9: f.material_index = cob          # dessus du tablier en pavés
    # Parapets et piliers d'extrémité
    for sy in (-1, 1):
        b.box((0, sy * (Wd / 2 - 0.17), deck + 0.36), (L - 1.0, 0.34, 0.72), "stone_wall")
        for sx in (-1, 1):
            b.box((sx * (L / 2 - 0.25), sy * (Wd / 2 - 0.2), deck + 0.55), (0.5, 0.4, 1.1), "stone_wall")
    Rl = 9.0                                   # longueur de chaque rampe d'accès
    for sx in (-1, 1):
        pr = [(sx * L / 2, 0.0), (sx * (L / 2 + Rl), 0.0), (sx * L / 2, deck)]
        b.polygon_prism(pr, 'xz', -Wd / 2, Wd, "stone_wall")
        phi = math.atan2(deck, Rl)
        mid = ((L / 2 + Rl / 2) * sx, deck / 2)
        n = (math.sin(phi) * sx, math.cos(phi))
        for sy in (-1, 1):
            c = (mid[0] + n[0] * 0.36, sy * (Wd / 2 - 0.17), mid[1] + n[1] * 0.36)
            b.box(c, (math.hypot(Rl, deck), 0.34, 0.72), "stone_wall", rot=(0, sx * phi, 0))
    for f in b.bm.faces:
        if f.normal.z > 0.4: f.material_index = cob          # dessus du tablier et des rampes en pavés
    bridge = b.finish("Bridge_Stone_01")
    import json
    hw = Wd / 2 - 0.4
    cols = [[R, -1.4, L / 2, 1.4, 0.0, 3.0], [-L / 2, -1.4, -R, 1.4, 0.0, 3.0],
            [-L / 2, 1.06, L / 2, 1.4, deck, deck + 0.8], [-L / 2, -1.4, L / 2, -1.06, deck, deck + 0.8]]
    for sx in (-1, 1):
        for k in range(6):
            xa = L / 2 + k * Rl / 6; xb = xa + Rl / 6; top = deck * (1 - k / 6)
            x0, x1 = (xa, xb) if sx == 1 else (-xb, -xa)
            cols += [[x0, 1.0, x1, 1.4, 0.0, top], [x0, -1.4, x1, -1.0, 0.0, top]]
    bridge["layout_json"] = json.dumps({"walk": {"profile": [[-(L / 2 + Rl), 0.0], [-L / 2, deck], [L / 2, deck], [L / 2 + Rl, 0.0]], "half_width": hw},
                                        "colliders_y": cols, "pad": [-(L / 2 + Rl) - 1.0, -2.6, (L / 2 + Rl) + 1.0, 2.6]})
    return [bridge], deck

if __name__ == "__main__":
    objs, deck = build_bridge()
    p = export_glb("bridge_stone_01", objs)
    print("EXPORT", p, "TRIS", tri_count(objs), "DECK_Z", deck)
    preview("bridge_stone_01", target=(0, 0, 1.6), cam=(26.0, -22.0, 12.0), res=(900, 520), samples=28)
