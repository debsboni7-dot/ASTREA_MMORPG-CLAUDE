import sys; sys.path.insert(0, "/home/claude/blender_work")
from astrea_lib import *

def build_door():
    reset()
    # --- Cadre (fixe) : ouverture utile 1,0 x 2,0 m ---
    fr = Builder()
    fr.box((-0.56, 0.0, 1.025), (0.12, 0.26, 1.99), "timber_dark", uvrot=True)
    fr.box((0.56, 0.0, 1.025), (0.12, 0.26, 1.99), "timber_dark", uvrot=True)
    fr.box((0.0, 0.0, 2.08), (1.24, 0.26, 0.12), "timber_dark")
    fr.box((0.0, 0.0, 0.03), (1.0, 0.26, 0.06), "stone_wall")           # seuil
    frame = fr.finish("Door_Frame")
    # --- Battant (animé) : charnière sur le bord gauche (x = -0.5) ---
    lf = Builder()
    lf.box((0.0, 0.0, 1.0), (1.0, 0.07, 1.96), "wood_planks")
    for z in (0.45, 1.5):                                                # ferrures
        lf.box((0.0, -0.045, z), (0.98, 0.02, 0.1), "iron")
    for z in (0.45, 1.5):                                                # gonds
        lf.box((-0.46, -0.05, z), (0.1, 0.03, 0.14), "iron")
    lf.box((0.38, -0.05, 1.0), (0.05, 0.03, 0.2), "iron")               # poignée
    leaf = lf.finish("Door_Leaf")
    leaf.location = (0, 0, 0)
    set_origin(leaf, (-0.5, 0.0, 0.0))
    root = bpy.data.objects.new("Door", None); bpy.context.scene.collection.objects.link(root)
    root["interactive"] = "door"; root["open_clip"] = "Open"; root["close_clip"] = "Close"
    root["animated_node"] = "Door_Leaf"; root["open_angle_deg"] = 100
    frame.parent = root; leaf.parent = root
    # --- Animations Open / Close (0,8 s à 30 images/s) ---
    leaf.rotation_mode = 'XYZ'
    ad = leaf.animation_data_create()
    def clip(name, a0, a1):
        leaf.rotation_euler = (0, 0, a0); leaf.keyframe_insert("rotation_euler", frame=0)
        leaf.rotation_euler = (0, 0, a1); leaf.keyframe_insert("rotation_euler", frame=24)
        act = leaf.animation_data.action; act.name = name; leaf.animation_data.action = None
        tr = ad.nla_tracks.new(); tr.name = name
        st = tr.strips.new(name, 1 if name == 'Open' else 100, act); st.extrapolation = 'NOTHING'
    clip("Open", 0.0, math.radians(100))
    clip("Close", math.radians(100), 0.0)
    leaf.rotation_euler = (0, 0, 0)
    return [root, frame, leaf]

if __name__ == "__main__":
    objs = build_door()
    bpy.context.scene.frame_start = 1; bpy.context.scene.frame_end = 123
    bpy.context.scene.frame_set(1)
    p = export_glb("door_wood_01", objs)
    print("EXPORT", p, "TRIS", tri_count(objs))
    sc = bpy.context.scene
    leaf = bpy.data.objects["Door_Leaf"]
    for tr in leaf.animation_data.nla_tracks:
        tr.mute = (tr.name == "Close")
    sc.frame_set(1)
    preview("door_wood_01_closed", target=(0, 0, 1.0), cam=(2.8, -3.2, 1.6), res=(540, 720), samples=24)
    sc.frame_set(24)
    sc.render.filepath = PREV + "door_wood_01_open.png"
    bpy.ops.render.render(write_still=True)
