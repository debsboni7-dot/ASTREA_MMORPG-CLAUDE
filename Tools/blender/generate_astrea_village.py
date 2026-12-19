import bpy, math, os, csv, random
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "Builds", "Blender_First_Batch")
TEX = os.path.join(OUT, "Textures")
os.makedirs(TEX, exist_ok=True)

def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.materials, bpy.data.meshes, bpy.data.curves, bpy.data.images, bpy.data.cameras, bpy.data.lights):
        for block in list(datablocks):
            if block.users == 0:
                datablocks.remove(block)

def make_texture(name, base, kind, size=256):
    rng = random.Random(name)
    img = bpy.data.images.new(name, width=size, height=size, alpha=True)
    pixels = []
    rough = []
    normal = []
    noise_grid = [[rng.random() for _ in range(16)] for _ in range(16)]
    def nval(x, y):
        gx, gy = x * 15, y * 15
        ix, iy = int(gx), int(gy)
        fx, fy = gx-ix, gy-iy
        a=noise_grid[iy][ix]; b=noise_grid[iy][min(ix+1,15)]
        c=noise_grid[min(iy+1,15)][ix]; d=noise_grid[min(iy+1,15)][min(ix+1,15)]
        return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
    for y in range(size):
        for x in range(size):
            u, v = x/(size-1), y/(size-1)
            noise = nval(u,v)-0.5
            if kind == "wood":
                grain = math.sin(v*150 + math.sin(u*18)*2.5) * 0.045
                knot = math.exp(-((u-0.34)**2/0.001 + (v-0.66)**2/0.008))*0.16
                factor = 1 + noise*0.24 + grain - knot
                r = max(0,min(1,base[0]*factor)); g=max(0,min(1,base[1]*factor)); b=max(0,min(1,base[2]*factor))
                rr = max(0.25,min(0.98,0.72+noise*0.18+abs(grain)))
            elif kind == "stone":
                vein = math.sin((u*7+v*4)*math.pi)*0.035
                factor = 1 + noise*0.28 + vein
                r=max(0,min(1,base[0]*factor)); g=max(0,min(1,base[1]*factor)); b=max(0,min(1,base[2]*factor))
                rr=max(0.35,min(1,0.88+noise*0.16))
            else:
                fleck = math.sin(u*90+v*13)*0.025
                factor=1+noise*0.2+fleck
                r=max(0,min(1,base[0]*factor)); g=max(0,min(1,base[1]*factor)); b=max(0,min(1,base[2]*factor))
                rr=max(0.2,min(0.95,0.68+noise*0.12))
            pixels.extend((r,g,b,1))
            rough.extend((rr,rr,rr,1))
            # Tangent-space normal with subtle, non-flat surface variation.
            nx = 0.5 + noise*0.10
            ny = 0.5 + (math.sin(v*90)*0.018 if kind=="wood" else noise*0.08)
            normal.extend((nx,ny,1.0,1))
    img.pixels[:] = pixels
    img.filepath_raw = os.path.join(TEX, name + "_BaseColor.png")
    img.file_format = "PNG"; img.save()
    rough_img=bpy.data.images.new(name+"_Roughness",width=size,height=size,alpha=True)
    rough_img.pixels[:]=rough
    rough_img.filepath_raw=os.path.join(TEX,name+"_Roughness.png"); rough_img.file_format="PNG"; rough_img.save()
    normal_img=bpy.data.images.new(name+"_Normal",width=size,height=size,alpha=True)
    normal_img.pixels[:]=normal
    normal_img.filepath_raw=os.path.join(TEX,name+"_Normal.png"); normal_img.file_format="PNG"; normal_img.save()
    for image in (img,rough_img,normal_img): image.pack()
    return img,rough_img,normal_img

def pbr(name, base, kind):
    base_img, rough_img, normal_img = make_texture(name,base,kind)
    mat=bpy.data.materials.new(name); mat.diffuse_color=(*base,1); mat.use_nodes=True
    nodes=mat.node_tree.nodes; links=mat.node_tree.links
    bs=nodes.get("Principled BSDF")
    tex=nodes.new("ShaderNodeTexImage"); tex.image=base_img; tex.label="PBR Base Color"
    links.new(tex.outputs["Color"],bs.inputs["Base Color"])
    rt=nodes.new("ShaderNodeTexImage"); rt.image=rough_img; rt.label="PBR Roughness"; rt.image.colorspace_settings.name="Non-Color"
    links.new(rt.outputs["Color"],bs.inputs["Roughness"])
    nt=nodes.new("ShaderNodeTexImage"); nt.image=normal_img; nt.label="PBR Normal"; nt.image.colorspace_settings.name="Non-Color"
    nm=nodes.new("ShaderNodeNormalMap"); links.new(nt.outputs["Color"],nm.inputs["Color"]); links.new(nm.outputs["Normal"],bs.inputs["Normal"])
    return mat

def cube(name, loc, scale, mat, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.name=name; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat: o.data.materials.append(mat)
    if bevel:
        mod=o.modifiers.new("Soft_Edges","BEVEL"); mod.width=bevel; mod.segments=2
        o.modifiers.new("Weighted_Normals","WEIGHTED_NORMAL")
    return o

def mesh_obj(name, verts, faces, mat):
    me=bpy.data.meshes.new(name+"_Mesh"); me.from_pydata(verts,[],faces); me.materials.append(mat); me.update()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    return ob

def export_selected(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    path=os.path.join(OUT,name+".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_animations=True, export_materials="EXPORT",
        export_texcoords=True, export_normals=True, export_tangents=True)
    if not os.path.exists(path) or os.path.getsize(path)<1000:
        raise RuntimeError("Export GLB invalide: "+name)
    return path

def make_house(wood, stone, plaster, roof):
    objs=[]
    objs.append(cube("House_Stone_Foundation",(0,0,0.25),(5.4,4.4,0.5),stone,0.08))
    objs.append(cube("House_Left_Wall",(-2.45,0,1.85),(0.45,4,3.0),plaster))
    objs.append(cube("House_Right_Wall",(2.45,0,1.85),(0.45,4,3.0),plaster))
    objs.append(cube("House_Back_Wall",(0,1.8,1.85),(4.5,0.4,3.0),plaster))
    # Front wall segments leave a true doorway opening.
    objs.append(cube("House_Front_Left",(-1.55,-1.8,1.85),(1.8,0.4,3.0),plaster))
    objs.append(cube("House_Front_Right",(1.55,-1.8,1.85),(1.8,0.4,3.0),plaster))
    objs.append(cube("House_Front_Above_Door",(0,-1.8,3.05),(1.3,0.4,0.6),plaster))
    # Timber frame.
    for x in (-2.35,-1.15,1.15,2.35):
        for y in (-1.92,1.68):
            objs.append(cube("Timber_Post",(x,y,1.9),(0.18,0.18,3.15),wood,0.025))
    for z in (0.55,3.25):
        objs.append(cube("Timber_Beam_Front",(0,-1.94,z),(4.8,0.2,0.18),wood,0.025))
        objs.append(cube("Timber_Beam_Back",(0,1.72,z),(4.8,0.2,0.18),wood,0.025))
    # Gable end and two roof planes.
    verts=[(-2.4,-1.95,3.25),(2.4,-1.95,3.25),(0,-1.95,5.25),(-2.4,1.95,3.25),(2.4,1.95,3.25),(0,1.95,5.25)]
    objs.append(mesh_obj("Gable_Front_Back",verts,[(0,1,2),(3,5,4)],plaster))
    for side in (-1,1):
        x0=0; x1=side*2.8
        v=[(x0,-2.2,5.35),(x1,-2.2,3.15),(x1,2.2,3.15),(x0,2.2,5.35)]
        objs.append(mesh_obj("Roof_Plane",v,[(0,1,2,3)],roof))
        # Decorative roof battens.
        for y in (-1.75,-1.0,-0.25,0.5,1.25,1.75):
            beam=cube("Roof_Batten",(side*1.35,y,4.25),(2.95,0.07,0.09),wood,0.015)
            beam.rotation_euler[1]=side*0.62; objs.append(beam)
    # Windows and lintels.
    for x in (-1.75,1.75):
        objs.append(cube("Window_Frame",(x,-2.03,2.2),(0.72,0.12,0.95),wood,0.035))
        objs.append(cube("Window_Shutter",(x,-2.105,2.2),(0.5,0.04,0.72),roof,0.02))
        objs.append(cube("Window_Crossbar",(x,-2.14,2.2),(0.55,0.035,0.07),wood,0.01))
    # Chimney stack.
    objs.append(cube("Chimney",(1.55,0.85,4.35),(0.65,0.65,2.2),stone,0.04))
    objs.append(cube("Chimney_Cap",(1.55,0.85,5.48),(0.82,0.82,0.16),wood,0.03))
    return objs

def make_door(wood, iron):
    # Pivot is located at the left hinge, allowing an in-game open animation.
    w,h,t=1.05,2.15,0.13
    verts=[(0,-t/2,0),(w,-t/2,0),(w,-t/2,h),(0,-t/2,h),
           (0,t/2,0),(w,t/2,0),(w,t/2,h),(0,t/2,h)]
    ob=mesh_obj("Interactive_Door_Leaf",verts,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],wood)
    ob.location=(-0.525,0,0)
    parts=[ob]
    for z in (0.35,1.8):
        parts.append(cube("Iron_Hinge",(0.03,0,z),(0.16,0.2,0.12),iron,0.015))
    parts.append(cube("Door_Handle",(0.82,-0.1,1.05),(0.12,0.1,0.12),iron,0.025))
    for o in parts[1:]: o.parent=ob
    ob.rotation_mode="XYZ"
    ob.rotation_euler[2]=0; ob.keyframe_insert(data_path="rotation_euler",frame=1)
    ob.rotation_euler[2]=-1.25; ob.keyframe_insert(data_path="rotation_euler",frame=32)
    ob.rotation_euler[2]=0; ob.keyframe_insert(data_path="rotation_euler",frame=64)
    if ob.animation_data and ob.animation_data.action: ob.animation_data.action.name="Door_Open_Close"
    return parts

def make_chest(wood, iron):
    body=cube("Chest_Body",(0,0,0.48),(1.35,0.85,0.85),wood,0.08)
    parts=[body]
    for x in (-0.48,0,0.48):
        parts.append(cube("Iron_Band",(x,-0.435,0.48),(0.08,0.035,0.86),iron,0.012))
    lid=mesh_obj("Chest_Lid", [(-0.7,-0.84,-0.11),(0.7,-0.84,-0.11),(0.7,0.06,-0.11),(-0.7,0.06,-0.11),(-0.7,-0.84,0.11),(0.7,-0.84,0.11),(0.7,0.06,0.11),(-0.7,0.06,0.11)], [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)], wood)
    # Origin sits at the rear hinge edge, so the lid swings around a real pivot.
    lid.location=(0,0.39,1.0); lid.rotation_mode="XYZ"
    lid.keyframe_insert(data_path="rotation_euler",frame=1)
    lid.rotation_euler[0]=math.radians(-105); lid.keyframe_insert(data_path="rotation_euler",frame=32)
    lid.rotation_euler[0]=0; lid.keyframe_insert(data_path="rotation_euler",frame=64)
    if lid.animation_data and lid.animation_data.action: lid.animation_data.action.name="Chest_Open_Close"
    parts.append(lid)
    lock=cube("Chest_Lock",(0,-0.48,0.86),(0.18,0.08,0.25),iron,0.025); parts.append(lock)
    return parts

def make_bridge(stone, wood, iron):
    objs=[]
    # Stone abutments and repeated deck slabs.
    for x in (-3.3,3.3):
        objs.append(cube("Bridge_Abutment",(x,0,-0.35),(1.1,3.0,1.2),stone,0.08))
    for i in range(14):
        x=-3.0+i*(6/13)
        z=0.12+0.38*(1-(x/3.3)**2)
        objs.append(cube("Stone_Deck_Slab",(x,0,z),(0.48,2.7,0.28),stone,0.035))
    for y in (-1.28,1.28):
        for i in range(9):
            x=-3.0+i*0.75
            z=0.65+0.35*(1-(x/3.3)**2)
            objs.append(cube("Bridge_Railing_Post",(x,y,z),(0.18,0.18,0.9),wood,0.025))
        rail=cube("Bridge_Rail",(0,y,1.15),(6.5,0.2,0.18),wood,0.035); objs.append(rail)
    return objs

def make_rock(stone):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=(0,0,0))
    ob=bpy.context.object; ob.name="Rock_Weathered_LowPoly"
    rng=random.Random(29)
    for v in ob.data.vertices:
        f=1+rng.uniform(-0.13,0.13)
        v.co.x*=1.25*f; v.co.y*=0.95*f; v.co.z*=0.8*f
    ob.data.materials.append(stone)
    for p in ob.data.polygons: p.use_smooth=False
    return [ob]

def main():
    clear_scene()
    wood=pbr("PBR_Oak_Wood",(0.24,0.105,0.045),"wood")
    stone=pbr("PBR_Weathered_Stone",(0.36,0.34,0.30),"stone")
    plaster=pbr("PBR_Lime_Plaster",(0.66,0.57,0.43),"stone")
    roof=pbr("PBR_Terracotta_Roof",(0.34,0.095,0.055),"roof")
    iron=pbr("PBR_Dark_Forged_Iron",(0.095,0.105,0.11),"stone")

    batches=[
        ("Village_House_A",make_house(wood,stone,plaster,roof)),
        ("Interactive_Door_A",make_door(wood,iron)),
        ("Interactive_Chest_A",make_chest(wood,iron)),
        ("Stone_Arch_Bridge_A",make_bridge(stone,wood,iron)),
        ("Weathered_Rock_A",make_rock(stone))
    ]
    # Store the complete editable source scene before per-asset exports.
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,"ASTREA_Village_Batch.blend"))
    records=[]
    for name,objects in batches:
        path=export_selected(name,objects)
        records.append((name,path,len(objects)))
    # Preview render from a clean camera setup.
    bpy.ops.object.select_all(action="DESELECT")
    for batch_name, batch_objects in batches:
        if batch_name != "Village_House_A":
            for obj in batch_objects: obj.hide_render=True
    bpy.ops.object.camera_add(location=(9,-12,9))
    cam=bpy.context.object; cam.name="Preview_Camera"
    direction=Vector((0,0,2))-cam.location
    cam.rotation_euler=direction.to_track_quat("-Z","Y").to_euler()
    bpy.context.scene.camera=cam
    bpy.ops.object.light_add(type="AREA",location=(1,-6,10))
    light=bpy.context.object; light.data.energy=1800; light.data.shape="DISK"; light.data.size=8
    scene=bpy.context.scene; scene.render.engine="BLENDER_EEVEE"
    scene.render.resolution_x=1200; scene.render.resolution_y=900; scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.filepath=os.path.join(OUT,"Preview.png")
    bpy.ops.render.render(write_still=True)
    # Registry records only files that were actually exported.
    registry=os.path.join(ROOT,"Assets_Source","Asset_Registry.csv")
    exists=os.path.exists(registry)
    existing_ids=set()
    if exists and os.path.getsize(registry)>0:
        with open(registry,"r",newline="",encoding="utf-8") as source:
            existing_ids={row.get("asset_id","") for row in csv.DictReader(source)}
    with open(registry,"a",newline="",encoding="utf-8") as f:
        w=csv.writer(f)
        if not exists or os.path.getsize(registry)==0:
            w.writerow(["asset_id","name","category","subcategory","source_tool","source_reference","source_file","output_file","format","license","polycount","texture_resolution","rigged","animations","platform","status","version","created_at","notes"])
        for name,path,count in records:
            asset_id="AST-"+name.upper()
            if asset_id in existing_ids:
                continue
            category="Buildings" if name.startswith(("Village","Stone_Arch")) else "Props"
            sub="Villages" if category=="Buildings" else "Interactive"
            if "Rock" in name: category="Environment"; sub="Biomes"
            animation="Door_Open_Close" if name=="Interactive_Door_A" else ("Chest_Open_Close" if name=="Interactive_Chest_A" else "No")
            w.writerow([asset_id,name,category,sub,"Blender","Procedural Blender Python","Tools/blender/generate_astrea_village.py",os.path.relpath(path,ROOT),"GLB","Original project asset", "generated", "256x256 PBR", "No", animation, "Mobile/PC", "Generated - pending review","1","2026-12-12","Editable Blender source: Builds/Blender_First_Batch/ASTREA_Village_Batch.blend"])
            existing_ids.add(asset_id)
    print("ASTREA_BATCH_OK",[(n,os.path.getsize(p)) for n,p,c in records])

if __name__=="__main__":
    main()
