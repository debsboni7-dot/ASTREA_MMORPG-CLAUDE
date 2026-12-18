# Bibliothèque de modélisation ASTREA pour Blender 4.0 (scripts Python, sans service externe).
# Unités : 1 unité = 1 mètre. Axes Blender : Z haut ; le devant des objets regarde -Y (devient +Z en glTF).
import bpy, bmesh, math
from mathutils import Vector, Matrix

TEX = "/home/claude/blender_work/textures/"
OUT = "/home/claude/blender_work/out/"
PREV = "/home/claude/blender_work/previews/"

TILE = {"stone_wall": 2.0, "cobble": 1.5, "plaster": 2.0, "wood_planks": 1.0,
        "timber_dark": 1.0, "roof_tiles": 1.0, "rock": 2.0, "iron": 1.0,
        "skin": 0.6, "cloth_blue": 0.5, "cloth_brown": 0.5, "leather": 0.5, "hair": 0.4}
ROUGH = {"stone_wall": 0.9, "cobble": 0.9, "plaster": 0.95, "wood_planks": 0.8,
         "timber_dark": 0.85, "roof_tiles": 0.7, "rock": 0.95, "iron": 0.5,
         "skin": 0.7, "cloth_blue": 0.95, "cloth_brown": 0.95, "leather": 0.6, "hair": 0.8}
METAL = {"iron": 0.8}

_mat_cache = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mat_cache.clear()

def material(tex):
    if tex in _mat_cache and _mat_cache[tex].name in bpy.data.materials:
        return _mat_cache[tex]
    m = bpy.data.materials.new("M_" + tex)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    a = nt.nodes.new("ShaderNodeTexImage"); a.image = bpy.data.images.load(TEX + tex + "_albedo.jpg")
    n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(TEX + tex + "_normal.jpg")
    n.image.colorspace_settings.name = "Non-Color"
    nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.0
    nt.links.new(a.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = ROUGH.get(tex, 0.8)
    bsdf.inputs["Metallic"].default_value = METAL.get(tex, 0.0)
    _mat_cache[tex] = m
    return m

class Builder:
    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []          # noms de textures, dans l'ordre des emplacements

    def _mi(self, tex):
        if tex not in self.mats: self.mats.append(tex)
        return self.mats.index(tex)

    def box(self, center, size, tex, rot=(0, 0, 0), uvrot=False):
        if not hasattr(self, 'rotlayer'):
            self.rotlayer = self.bm.faces.layers.int.new('uvrot')
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret["verts"]
        R = Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
        for v in verts:
            c = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
            v.co = R @ c + Vector(center)
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            f.material_index = self._mi(tex)
            f[self.rotlayer] = 1 if uvrot else 0
        return faces

    def polygon_prism(self, pts2d, plane, offset, thickness, tex):
        """Prisme à partir d'un contour 2D. plane='xz' : contour dans (x,z), extrudé selon y depuis `offset`."""
        if not hasattr(self, 'rotlayer'):
            self.rotlayer = self.bm.faces.layers.int.new('uvrot')
        def p3(p):
            return Vector((p[0], offset, p[1])) if plane == 'xz' else Vector((offset, p[0], p[1]))
        verts = [self.bm.verts.new(p3(p)) for p in pts2d]
        face = self.bm.faces.new(verts)
        ret = bmesh.ops.extrude_face_region(self.bm, geom=[face])
        nv = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
        d = Vector((0, thickness, 0)) if plane == 'xz' else Vector((thickness, 0, 0))
        bmesh.ops.translate(self.bm, vec=d, verts=nv)
        base = [v for v in verts if v.is_valid]
        fs = {f for v in (base + [v for v in nv if v.is_valid]) for f in v.link_faces if f.is_valid}
        bmesh.ops.recalc_face_normals(self.bm, faces=list(self.bm.faces))
        for f in fs:
            f.material_index = self._mi(tex)
            f[self.rotlayer] = 0
        return fs

    def finish(self, name, smooth=False, uv_scale=1.0):
        bm = self.bm
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        uv = bm.loops.layers.uv.new("UVMap")
        up = Vector((0, 0, 1))
        for f in bm.faces:
            n = f.normal
            t = up.cross(n)
            t = t.normalized() if t.length > 1e-4 else Vector((1, 0, 0))
            b = n.cross(t)
            tile = TILE.get(self.mats[f.material_index], 1.0) * uv_scale
            for l in f.loops:
                p = l.vert.co
                uu, vv = p.dot(t) / tile, p.dot(b) / tile
                if hasattr(self, 'rotlayer') and f[self.rotlayer] == 1: uu, vv = vv, uu
                l[uv].uv = (uu, vv)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh); bm.free()
        for tex in self.mats: mesh.materials.append(material(tex))
        for p in mesh.polygons: p.use_smooth = smooth
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj

def set_origin(obj, pivot):
    """Place l'origine de l'objet au point `pivot` (coordonnées du monde) sans déplacer la géométrie."""
    obj.data.transform(Matrix.Translation(-Vector(pivot)))
    obj.location = Vector(pivot)

def tri_count(objs):
    t = 0
    for o in objs:
        if o.type == 'MESH':
            t += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return t

def export_glb(name, objs):
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    path = OUT + name + ".glb"
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_extras=True, export_yup=True,
                              export_cameras=False, export_lights=False,
                              export_animations=True, export_nla_strips=True,
                              export_image_format='AUTO')
    return path

def preview(name, target=(0, 0, 1), cam=(6, -6, 3.5), res=(720, 540), samples=28, ground=True, extra_frame=None):
    sc = bpy.context.scene
    if ground:
        bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
        g = bpy.context.object; g.name = "PreviewGround"
        gm = bpy.data.materials.new("PG"); gm.use_nodes = True
        gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.22, 0.34, 0.14, 1)
        gm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1.0
        g.data.materials.append(gm)
    bpy.ops.object.light_add(type='SUN', location=(8, -6, 12))
    s = bpy.context.object; s.data.energy = 4.0; s.rotation_euler = (math.radians(50), math.radians(10), math.radians(35))
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs["Color"].default_value = (0.55, 0.68, 0.9, 1); bg.inputs["Strength"].default_value = 1.1
    bpy.ops.object.camera_add(location=cam)
    c = bpy.context.object; sc.camera = c
    d = Vector(target) - Vector(cam)
    c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = PREV + name + ".png"
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath
