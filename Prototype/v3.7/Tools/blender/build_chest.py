import sys; sys.path.insert(0, "/home/claude/blender_work")
from astrea_lib import *

def arc_profile(r, n, rad_off=0.0):
    pts = []
    for i in range(n + 1):
        a = math.pi - math.pi * i / n
        pts.append((( r + rad_off) * math.cos(a), (r + rad_off) * math.sin(a)))
    return pts

def build_chest():
    reset()
    # Corps : planches de bois cerclées de fer
    bd = Builder()
    bd.box((0, 0, 0.025), (1.0, 0.6, 0.05), "wood_planks")                 # fond
    bd.box((0, -0.275, 0.25), (1.0, 0.05, 0.4), "wood_planks")             # paroi avant
    bd.box((0, 0.275, 0.25), (1.0, 0.05, 0.4), "wood_planks")              # paroi arrière
    bd.box((-0.475, 0, 0.25), (0.05, 0.5, 0.4), "wood_planks")             # paroi gauche
    bd.box((0.475, 0, 0.25), (0.05, 0.5, 0.4), "wood_planks")              # paroi droite
    for x in (-0.3, 0.3):                                                  # cerclages en fer (avant et arrière)
        bd.box((x, -0.31, 0.225), (0.1, 0.02, 0.46), "iron")
        bd.box((x, 0.31, 0.225), (0.1, 0.02, 0.46), "iron")
    bd.box((0, -0.305, 0.34), (0.14, 0.03, 0.18), "iron")           # plaque de serrure
    for x, y in ((-0.5, -0.3), (0.5, -0.3), (-0.5, 0.3), (0.5, 0.3)):  # pieds
        bd.box((x * 0.94, y * 0.9, 0.03), (0.08, 0.08, 0.06), "iron")
    body = bd.finish("Chest_Body")
    # Couvercle : demi-cylindre, charnière à l'arrière (y = +0.3, z = 0.45)
    lb = Builder()
    zc = 0.45
    prof = [(y, zc + z) for (y, z) in arc_profile(0.3, 10)]
    lb.polygon_prism(prof, 'yz', -0.5, 1.0, "wood_planks")
    for x in (-0.3, 0.3):
        band = [(y, zc + z) for (y, z) in arc_profile(0.3, 10, 0.014)]
        lb.polygon_prism(band, 'yz', x - 0.05, 0.1, "iron")
    lb.box((0, -0.31, 0.56), (0.08, 0.03, 0.14), "iron")           # loquet
    lid = lb.finish("Chest_Lid")
    set_origin(lid, (0.0, 0.3, 0.45))
    root = bpy.data.objects.new("Chest", None); bpy.context.scene.collection.objects.link(root)
    root["interactive"] = "chest"; root["open_clip"] = "Open"; root["close_clip"] = "Close"
    root["animated_node"] = "Chest_Lid"; root["open_angle_deg"] = 110
    body.parent = root; lid.parent = root
    lid.rotation_mode = 'XYZ'
    ad = lid.animation_data_create()
    def clip(name, a0, a1):
        lid.rotation_euler = (a0, 0, 0); lid.keyframe_insert("rotation_euler", frame=0)
        lid.rotation_euler = (a1, 0, 0); lid.keyframe_insert("rotation_euler", frame=24)
        act = lid.animation_data.action; act.name = name; lid.animation_data.action = None
        tr = ad.nla_tracks.new(); tr.name = name
        st = tr.strips.new(name, 1 if name == 'Open' else 100, act); st.extrapolation = 'NOTHING'
    clip("Open", 0.0, -math.radians(110))
    clip("Close", -math.radians(110), 0.0)
    lid.rotation_euler = (0, 0, 0)
    return [root, body, lid]

if __name__ == "__main__":
    objs = build_chest()
    bpy.context.scene.frame_start = 1; bpy.context.scene.frame_end = 123
    bpy.context.scene.frame_set(1)
    p = export_glb("chest_wood_01", objs)
    print("EXPORT", p, "TRIS", tri_count(objs))
    sc = bpy.context.scene
    lid = bpy.data.objects["Chest_Lid"]
    for tr in lid.animation_data.nla_tracks: tr.mute = (tr.name == "Close")
    sc.frame_set(1)
    preview("chest_wood_01_closed", target=(0, 0, 0.4), cam=(1.9, -2.2, 1.3), res=(540, 540), samples=24)
    sc.frame_set(24)
    sc.render.filepath = PREV + "chest_wood_01_open.png"
    bpy.ops.render.render(write_still=True)
