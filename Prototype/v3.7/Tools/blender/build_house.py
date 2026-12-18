import sys; sys.path.insert(0, "/home/claude/blender_work")
from astrea_lib import *

def wall(b, axis, fixed, thick, u0, u1, z0, z1, openings, tex):
    """Mur plein avec ouvertures réelles. axis='x' : mur le long de x (fixed = y) ; 'y' : le long de y (fixed = x)."""
    def put(ua, ub, za, zb):
        if ub - ua < 1e-4 or zb - za < 1e-4: return
        c_u, c_z = (ua + ub) / 2, (za + zb) / 2
        if axis == 'x': b.box((c_u, fixed, c_z), (ub - ua, thick, zb - za), tex)
        else:           b.box((fixed, c_u, c_z), (thick, ub - ua, zb - za), tex)
    cuts = sorted({u0, u1, *[o[0] for o in openings], *[o[1] for o in openings]})
    for a, c in zip(cuts[:-1], cuts[1:]):
        mid = (a + c) / 2
        hole = next((o for o in openings if o[0] <= mid <= o[1]), None)
        if hole is None: put(a, c, z0, z1)
        else:
            put(a, c, z0, hole[2]); put(a, c, hole[3], z1)

def build_house():
    reset()
    b = Builder()
    W, D, T = 6.0, 5.0, 0.3
    z0, z1 = 0.8, 3.6
    # Fondations en pierre, plancher, marches
    b.box((0, 0, 0.4), (6.2, 5.2, 0.8), "stone_wall")
    b.box((0, 0, 0.82), (5.4, 4.4, 0.04), "wood_planks")
    b.box((0, -2.83, 0.3), (1.6, 0.45, 0.6), "stone_wall")      # marche A (dessus 0,6 m)
    b.box((0, -3.28, 0.2), (1.8, 0.45, 0.4), "stone_wall")      # marche B (0,4 m)
    b.box((0, -3.73, 0.1), (2.0, 0.45, 0.2), "stone_wall")      # marche C (0,2 m)
    # Murs avec ouvertures (porte 1,24 m pour le cadre de porte interactif, fenêtres)
    door = (-0.62, 0.62, z0, 2.94)
    win_f = [(-2.2, -1.2, 1.7, 2.6), (1.2, 2.2, 1.7, 2.6)]
    wall(b, 'x', -(D / 2 - T / 2), T, -W / 2, W / 2, z0, z1, [door] + win_f, "plaster")
    wall(b, 'x', (D / 2 - T / 2), T, -W / 2, W / 2, z0, z1, [(-0.5, 0.5, 1.7, 2.6)], "plaster")
    for sx in (-1, 1):
        wall(b, 'y', sx * (W / 2 - T / 2), T, -(D / 2 - T), (D / 2 - T), z0, z1, [(-0.5, 0.5, 1.7, 2.6)], "plaster")
    b.box((0, 0, 3.65), (5.5, 4.5, 0.1), "plaster")                          # plafond
    # Colombages (poutres sombres)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box((sx * 2.92, sy * 2.42, 2.2), (0.22, 0.22, 2.9), "timber_dark", uvrot=True)
    for sy in (-1, 1):
        b.box((0, sy * 2.55, 3.55), (6.2, 0.2, 0.2), "timber_dark")
        b.box((0, sy * 2.55, 0.9), (6.0, 0.2, 0.16), "timber_dark")
    b.box((0, -2.55, 3.05), (6.0, 0.2, 0.12), "timber_dark")
    for x in (-2.45, 2.45):
        b.box((x, -2.55, 2.2), (0.16, 0.2, 2.6), "timber_dark", uvrot=True)
    for sx in (-1, 1):
        b.box((sx * 3.05, 0, 3.55), (0.2, 5.2, 0.2), "timber_dark", rot=(0, 0, 0))
        b.box((sx * 3.05, 0, 0.9), (0.2, 5.0, 0.16), "timber_dark")
    # Encadrements de fenêtres et volets
    def window_frame(axis, fixed, o):
        u0, u1, za, zb = o
        cu, cz = (u0 + u1) / 2, (za + zb) / 2
        t = 0.08; depth = T + 0.06
        if axis == 'x':
            b.box((u0 - t / 2, fixed, cz), (t, depth, zb - za + 2 * t), "timber_dark", uvrot=True)
            b.box((u1 + t / 2, fixed, cz), (t, depth, zb - za + 2 * t), "timber_dark", uvrot=True)
            b.box((cu, fixed, za - t / 2), (u1 - u0, depth, t), "timber_dark")
            b.box((cu, fixed, zb + t / 2), (u1 - u0, depth, t), "timber_dark")
            b.box((cu, fixed, cz), (0.04, 0.06, zb - za), "timber_dark", uvrot=True)   # meneau
        else:
            b.box((fixed, u0 - t / 2, cz), (depth, t, zb - za + 2 * t), "timber_dark", uvrot=True)
            b.box((fixed, u1 + t / 2, cz), (depth, t, zb - za + 2 * t), "timber_dark", uvrot=True)
            b.box((fixed, cu, za - t / 2), (depth, u1 - u0, t), "timber_dark")
            b.box((fixed, cu, zb + t / 2), (depth, u1 - u0, t), "timber_dark")
    for o in win_f: window_frame('x', -(D / 2 - T / 2), o)
    window_frame('x', (D / 2 - T / 2), (-0.5, 0.5, 1.7, 2.6))
    for sx in (-1, 1): window_frame('y', sx * (W / 2 - T / 2), (-0.5, 0.5, 1.7, 2.6))
    for o in win_f:                                                         # volets ouverts contre le mur
        for side in (-1, 1):
            x = o[0] - 0.28 if side < 0 else o[1] + 0.28
            b.box((x, -2.55, 2.15), (0.42, 0.04, 0.95), "wood_planks")
    # Pignons sur les côtés (le faîtage court le long de x)
    b.polygon_prism([(-2.5, 3.6), (2.5, 3.6), (0.0, 5.6)], 'yz', -3.0, 0.3, "plaster")
    b.polygon_prism([(-2.5, 3.6), (2.5, 3.6), (0.0, 5.6)], 'yz', 2.7, 0.3, "plaster")
    for sx in (-1, 1):
        b.box((sx * 3.07, 0, 4.5), (0.14, 0.18, 2.0), "timber_dark", uvrot=True)
    # Toit en tuiles (deux pans) et faîtage
    th = math.atan2(2.0, 2.5)
    L = math.hypot(2.5, 2.0) + 0.55
    for s in (-1, 1):
        dy, dz = s * 2.5 / math.hypot(2.5, 2.0), -2.0 / math.hypot(2.5, 2.0)
        c = (0.0, dy * L / 2, 5.6 + dz * L / 2)
        b.box(c, (7.0, L, 0.14), "roof_tiles", rot=(-s * th, 0, 0))
    b.box((0, 0, 5.68), (7.0, 0.3, 0.16), "timber_dark")
    # Cheminée
    b.box((2.0, 0.9, 4.9), (0.9, 0.9, 3.2), "stone_wall")
    b.box((2.0, 0.9, 6.55), (1.1, 1.1, 0.15), "stone_wall")
    house = b.finish("House_Medieval_01")
    import json
    # Données de jeu en coordonnées glTF (x, z) : colliders, surfaces praticables (x0,z0,x1,z1,hauteur), emplacements
    house["layout_json"] = json.dumps({
        "colliders": [[-3.1, 2.2, -0.62, 2.6], [0.62, 2.2, 3.1, 2.6], [-3.1, -2.6, 3.1, -2.2], [-3.1, -2.6, -2.7, 2.6], [2.7, -2.6, 3.1, 2.6]],
        "surfaces": [[-2.7, -2.2, 2.7, 2.2, 0.84], [-0.62, 2.2, 0.62, 2.6, 0.8], [-0.8, 2.605, 0.8, 3.055, 0.6],
                     [-0.9, 3.055, 0.9, 3.505, 0.4], [-1.0, 3.505, 1.0, 3.955, 0.2]],
        "pad": [-4.5, -3.6, 4.5, 5.3], "door": [0.0, 0.8, 2.35], "chest": [-1.6, 0.84, -1.75]})
    return [house]

if __name__ == "__main__":
    objs = build_house()
    p = export_glb("house_medieval_01", objs)
    print("EXPORT", p, "TRIS", tri_count(objs))
    preview("house_medieval_01", target=(0, 0, 2.6), cam=(9.0, -11.0, 6.0), res=(860, 640), samples=28)
    # second angle (côté arrière)
    bpy.context.scene.camera.location = (-9.5, 9.0, 5.5)
    bpy.context.scene.camera.rotation_euler = (Vector((0, 0, 2.6)) - Vector((-9.5, 9.0, 5.5))).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.render.filepath = PREV + "house_medieval_01_back.png"
    bpy.ops.render.render(write_still=True)
