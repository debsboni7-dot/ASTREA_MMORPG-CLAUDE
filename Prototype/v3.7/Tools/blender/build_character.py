import sys; sys.path.insert(0, "/home/claude/blender_work")
from astrea_lib import *

def rot_to(d):
    return Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix()

class Body:
    def __init__(self):
        self.b = Builder()
        self.b.rotlayer = self.b.bm.faces.layers.int.new('uvrot')
        self.groups = {}
    def _done(self, verts, tex, bone):
        for f in {f for v in verts for f in v.link_faces}:
            f.material_index = self.b._mi(tex); f[self.b.rotlayer] = 0
        self.groups.setdefault(bone, []).extend(verts)
    def cone(self, bone, p0, p1, r0, r1, tex, sx=1.0, sy=1.0, segs=8):
        p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
        ret = bmesh.ops.create_cone(self.b.bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=d.length)
        vs = ret["verts"]
        lo = [math.hypot(v.co.x, v.co.y) for v in vs if v.co.z < 0]
        if abs(sum(lo) / len(lo) - r0) > abs(sum(lo) / len(lo) - r1): r0, r1 = r1, r0; p0, p1 = p1, p0; d = -d
        R = rot_to(d); mid = (p0 + p1) / 2
        for v in vs:
            c = Vector((v.co.x * sx, v.co.y * sy, v.co.z)); v.co = R @ c + mid
        self._done(vs, tex, bone)
    def ball(self, bone, center, radii, tex, u=8, v=6):
        ret = bmesh.ops.create_uvsphere(self.b.bm, u_segments=u, v_segments=v, radius=1.0)
        for vt in ret["verts"]:
            vt.co = Vector((vt.co.x * radii[0], vt.co.y * radii[1], vt.co.z * radii[2])) + Vector(center)
        self._done(ret["verts"], tex, bone)

def build_character():
    reset()
    B = Body()
    for side, sx in (("L", 1), ("R", -1)):
        S, E, W = (sx * 0.23, 0, 1.38), (sx * 0.37, 0, 1.12), (sx * 0.49, 0, 0.88)
        Hp, Kn, An = (sx * 0.10, 0, 0.93), (sx * 0.10, 0, 0.50), (sx * 0.10, 0, 0.09)
        ua, la, hd, ul, ll, ft = (f"UpperArm_{side}", f"LowerArm_{side}", f"Hand_{side}", f"UpperLeg_{side}", f"LowerLeg_{side}", f"Foot_{side}")
        B.ball(ua, S, (0.066, 0.066, 0.066), "cloth_blue")
        B.cone(ua, S, E, 0.055, 0.047, "cloth_blue")
        B.ball(la, E, (0.047, 0.047, 0.047), "skin")
        B.cone(la, E, W, 0.044, 0.035, "skin")
        hdir = (Vector(W) - Vector(E)).normalized()
        B.ball(hd, Vector(W) + hdir * 0.05, (0.034, 0.022, 0.052), "skin")
        B.ball(ul, Hp, (0.088, 0.088, 0.088), "cloth_brown")
        B.cone(ul, Hp, Kn, 0.085, 0.062, "cloth_brown")
        B.ball(ll, Kn, (0.062, 0.062, 0.062), "cloth_brown")
        B.cone(ll, Kn, An, 0.060, 0.044, "leather")
        B.ball(ft, (sx * 0.10, -0.07, 0.05), (0.052, 0.125, 0.046), "leather")
    B.ball("Hips", (0, 0, 0.98), (0.17, 0.115, 0.115), "cloth_brown")
    B.cone("Hips", (0, 0, 0.84), (0, 0, 1.02), 0.165, 0.158, "cloth_blue", sy=0.72)        # basque de la tunique
    B.cone("Spine", (0, 0, 1.0), (0, 0, 1.20), 0.152, 0.148, "cloth_blue", sy=0.75)
    B.cone("Spine", (0, 0, 1.03), (0, 0, 1.09), 0.158, 0.158, "leather", sy=0.78)          # ceinture
    B.cone("Chest", (0, 0, 1.18), (0, 0, 1.42), 0.16, 0.205, "cloth_blue", sy=0.68)
    B.cone("Neck", (0, 0, 1.40), (0, 0, 1.52), 0.056, 0.050, "skin")
    B.ball("Head", (0, 0, 1.64), (0.095, 0.105, 0.12), "skin", u=10, v=8)
    B.ball("Head", (0, -0.108, 1.63), (0.016, 0.026, 0.026), "skin", u=6, v=4)
    B.ball("Head", (0, 0.022, 1.675), (0.102, 0.108, 0.113), "hair", u=10, v=8)
    for sx in (-1, 1):
        B.ball("Head", (sx * 0.036, -0.097, 1.665), (0.012, 0.01, 0.012), "hair", u=6, v=4)
    bm = B.b.bm; bm.verts.index_update()
    groups = {k: sorted({v.index for v in vs}) for k, vs in B.groups.items()}
    mesh_obj = B.b.finish("Human_Base_Male_Mesh", smooth=True)
    for bone, idx in groups.items():
        vg = mesh_obj.vertex_groups.new(name=bone); vg.add(idx, 1.0, 'REPLACE')
    # ----- squelette -----
    bones = [("Hips", (0, 0, 0.95), (0, 0, 1.03), None), ("Spine", (0, 0, 1.03), (0, 0, 1.18), "Hips"),
             ("Chest", (0, 0, 1.18), (0, 0, 1.42), "Spine"), ("Neck", (0, 0, 1.42), (0, 0, 1.52), "Chest"),
             ("Head", (0, 0, 1.52), (0, 0, 1.78), "Neck")]
    for side, sx in (("L", 1), ("R", -1)):
        S, E, W = (sx * 0.23, 0, 1.38), (sx * 0.37, 0, 1.12), (sx * 0.49, 0, 0.88)
        Hp, Kn, An = (sx * 0.10, 0, 0.93), (sx * 0.10, 0, 0.50), (sx * 0.10, 0, 0.09)
        hd = tuple(Vector(W) + (Vector(W) - Vector(E)).normalized() * 0.10)
        bones += [(f"UpperArm_{side}", S, E, "Chest"), (f"LowerArm_{side}", E, W, f"UpperArm_{side}"), (f"Hand_{side}", W, hd, f"LowerArm_{side}"),
                  (f"UpperLeg_{side}", Hp, Kn, "Hips"), (f"LowerLeg_{side}", Kn, An, f"UpperLeg_{side}"),
                  (f"Foot_{side}", An, (sx * 0.10, -0.17, 0.04), f"LowerLeg_{side}")]
    ad_ = bpy.data.armatures.new("Armature_Human"); arm = bpy.data.objects.new("Armature_Human", ad_)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for name, h, t, p in bones:
        e = ad_.edit_bones.new(name); e.head = h; e.tail = t
        if p: e.parent = eb[p]
        eb[name] = e
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh_obj.parent = arm
    mod = mesh_obj.modifiers.new("Armature", 'ARMATURE'); mod.object = arm
    arm["character"] = "human_base_male"; arm["race"] = "human"; arm["rigged"] = True
    arm["clips"] = "Idle,Walk"
    return arm, mesh_obj

def animate(arm):
    pbs = arm.pose.bones
    rest = {n: arm.data.bones[n].matrix_local.to_3x3() for n in pbs.keys()}
    for pb in pbs: pb.rotation_mode = 'QUATERNION'
    ad = arm.animation_data_create()
    def pose(spec, hips_dz=0.0):
        for pb in pbs:
            pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        for bone, rots in spec.items():
            R = Matrix.Identity(3)
            for axis, deg in rots: R = Matrix.Rotation(math.radians(deg), 3, axis) @ R
            pbs[bone].rotation_quaternion = (rest[bone].inverted() @ R @ rest[bone]).to_quaternion()
        pbs["Hips"].location = rest["Hips"].inverted() @ Vector((0, 0, hips_dz))
    def clip(name, start, nframes, step, fn):
        for f in range(0, nframes + 1, step):
            spec, dz = fn(f / nframes)
            pose(spec, dz)
            for pb in pbs:
                pb.keyframe_insert("rotation_quaternion", frame=f)
            pbs["Hips"].keyframe_insert("location", frame=f)
        act = ad.action; act.name = name
        for fc in act.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
        ad.action = None
        tr = ad.nla_tracks.new(); tr.name = name
        st = tr.strips.new(name, start, act); st.extrapolation = 'NOTHING'
    def walk(t):
        ph = 2 * math.pi * t; A, K, Bm = 28, 45, 20
        spec = {}
        for side, s in (("L", 1), ("R", -1)):
            sn = math.sin(ph + (0 if s == 1 else math.pi)); cs = math.cos(ph + (0 if s == 1 else math.pi))
            spec[f"UpperLeg_{side}"] = [('X', -A * sn)]
            spec[f"LowerLeg_{side}"] = [('X', K * max(0.0, cs))]
            spec[f"UpperArm_{side}"] = [('X', Bm * sn)]
            spec[f"LowerArm_{side}"] = [('X', -(12 + 10 * max(0.0, -sn)))]
        spec["Spine"] = [('Z', 4 * math.sin(ph))]
        return spec, 0.015 * math.cos(2 * ph)
    def idle(t):
        ph = 2 * math.pi * t
        return {"Chest": [('X', 1.2 * math.sin(ph))], "Head": [('X', -0.8 * math.sin(ph))],
                "UpperArm_L": [('X', 1.5 * math.sin(ph))], "UpperArm_R": [('X', 1.5 * math.sin(ph))]}, 0.004 * math.sin(ph)
    clip("Walk", 1, 24, 2, walk)
    clip("Idle", 100, 48, 4, idle)
    pose({}, 0.0)

if __name__ == "__main__":
    arm, mesh = build_character()
    animate(arm)
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = 148; sc.frame_set(60)
    p = export_glb("human_base_male_01", [arm, mesh])
    print("EXPORT", p, "TRIS", tri_count([mesh]), "BONES", len(arm.data.bones))
    for tr in arm.animation_data.nla_tracks: tr.mute = (tr.name != "Walk")
    sc.frame_set(7)
    preview("human_base_male_01_walk", target=(0, 0, 0.92), cam=(2.4, -3.2, 1.5), res=(540, 720), samples=24)
    for tr in arm.animation_data.nla_tracks: tr.mute = True
    sc.frame_set(60)
    sc.render.filepath = PREV + "human_base_male_01_rest.png"
    bpy.ops.render.render(write_still=True)
