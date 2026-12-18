import sys; sys.path.insert(0, "/home/claude/blender_work")
from astrea_lib import *
from mathutils import noise

def make_rock(name, seed, radius, subdiv, squash=(1.25, 1.0, 0.8), flat=0.35):
    b = Builder()
    b.rotlayer = b.bm.faces.layers.int.new('uvrot')
    ret = bmesh.ops.create_icosphere(b.bm, subdivisions=subdiv, radius=1.0)
    off = Vector((seed * 7.13, seed * 3.71, seed * 5.29))
    for v in ret["verts"]:
        p = v.co.copy()
        n1 = noise.noise(p * 1.3 + off)
        n2 = noise.noise(p * 3.1 + off)
        r = radius * (1.0 + 0.30 * n1 + 0.05 * n2)
        q = p.normalized() * r
        q = Vector((q.x * squash[0], q.y * squash[1], q.z * squash[2]))
        q.z = max(q.z, -flat * radius)
        v.co = q
    zmin = min(v.co.z for v in b.bm.verts)
    for v in b.bm.verts: v.co.z -= zmin
    for f in b.bm.faces:
        f.material_index = b._mi("rock"); f[b.rotlayer] = 0
    obj = b.finish(name, smooth=True)
    obj["collider_radius"] = round(radius * 1.05, 2)
    return obj

if __name__ == "__main__":
    reset()
    specs = [("rock_small_01", 1, 0.5, 3), ("rock_medium_01", 2, 1.0, 3), ("rock_large_01", 3, 2.0, 4)]
    results = []
    for (n, s, r, sd) in specs:
        reset()
        o = make_rock(n, s, r, sd)
        p = export_glb(n, [o])
        t = tri_count([o])
        print("EXPORT", n, "TRIS", t)
    # Aperçu : les trois roches ensemble (scène reconstruite)
    reset()
    objs = []
    for i, (n, s, r, sd) in enumerate(specs):
        o = make_rock(n, s, r, sd); o.location = (i * 4.2 - 4.2, 0, 0); objs.append(o)
    preview("rocks_set", target=(0, 0, 1.0), cam=(0.0, -14.0, 5.0), res=(900, 420), samples=24)
