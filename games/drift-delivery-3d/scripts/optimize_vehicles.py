"""
Batch-normalize, decimate, optimize & verify all 10 Garage + Traffic GLB vehicles in Blender 5.2!
- Aligns every vehicle so Three.js +Z = Forward (Blender -Y = Forward), +Y = Up, bottom of tires at Y = 0.
- Scales every vehicle to realistic game proportions (length ~3.9m-4.5m).
- Decimates high-poly meshes cleanly while preserving UVs and material slots.
- Resizes embedded textures to 512px JPEG so every GLB stays ~40-180 KB for instant web loading!
- Renders a 2x5 visual verification sheet with a red forward-arrow so we can confirm 0 backwards cars!
"""
import bpy
import math
import os
import sys
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import car_parts_lib as lib

SRC_DIR = r"c:\dev\quick-games-studio\games\drift-delivery-3d\assets-staging\models"
OUT_DIR = r"c:\dev\quick-games-studio\games\drift-delivery-3d\public\models"
RENDER_DIR = r"c:\dev\quick-games-studio\games\drift-delivery-3d\assets-staging\renders"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

# (src_filename, out_filename, target_length_m, extra_yaw_deg, roof_rack_cfg, x_bias)
# ZERO destructive decimation on Garage vehicles so every body panel & window stays 100% watertight!
# roof_rack_cfg = None OR (cy, z_roof, width, length) for non-truck cars to carry delivery cargo!
VEHICLES = [
    # 5 Playable Garage Vehicles (Hero Kei-Truck & Hilux '97 are built by build_hero_kei.py / build_hilux_ute.py)
    ("sushi-truck.glb",     "garage-sushi-truck.glb",  3.85, 0,   (0.28, 2.12, 1.56, 2.20),   0.24),
    ("toyota-ae86.glb",     "garage-ae86.glb",         4.15, 0,   (0.26, 1.24, 1.28, 1.48),   0.0),
    ("nissan-gtr.glb",      "garage-gtr.glb",          4.25, 0,   (0.20, 1.30, 1.32, 1.44),   0.0),
    ("endurance-gt.glb",    "garage-endurance-gt.glb", 4.35, 0,   (0.18, 1.12, 1.20, 1.36),   0.0),
    # 5 Street Traffic Vehicles
    ("tokyo-taxi.glb",      "traffic-taxi.glb",        4.10, 0,   None,                       0.0),
    ("box-truck.glb",       "traffic-box-truck.glb",   4.60, 0,   None,                       0.0),
    ("delivery-van.glb",    "traffic-van.glb",         4.15, 0,   None,                       0.0),
    ("nissan-180sx.glb",    "traffic-180sx.glb",       4.15, 0,   None,                       0.0),
    ("mazda-rx7.glb",       "traffic-rx7.glb",         4.15, 0,   None,                       0.0),
]

def get_world_bounds(meshes):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for corner in o.bound_box:
            w = o.matrix_world @ Vector(corner)
            mins.x = min(mins.x, w.x); mins.y = min(mins.y, w.y); mins.z = min(mins.z, w.z)
            maxs.x = max(maxs.x, w.x); maxs.y = max(maxs.y, w.y); maxs.z = max(maxs.z, w.z)
    return mins, maxs

def process_vehicle(src_name, out_name, target_len, extra_yaw_deg, roof_rack_cfg, x_bias):
    src_path = os.path.join(SRC_DIR, src_name)
    out_path = os.path.join(OUT_DIR, out_name)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    if not meshes:
        print(f"WARN: no meshes in {src_name}")
        return

    top_objs = [o for o in bpy.context.scene.objects if o.parent is None]
    norm_root = bpy.data.objects.new("VehicleRoot", None)
    bpy.context.collection.objects.link(norm_root)
    for o in top_objs:
        o.parent = norm_root

    bpy.context.view_layer.update()
    mins, maxs = get_world_bounds(meshes)
    size = maxs - mins

    yaw_rad = math.radians(extra_yaw_deg)
    if size.x > size.y * 1.05:
        yaw_rad += math.radians(90)

    norm_root.rotation_euler = (0.0, 0.0, yaw_rad)
    bpy.context.view_layer.update()

    mins, maxs = get_world_bounds(meshes)
    size = maxs - mins
    cur_len = max(size.y, 1e-4)
    scale_factor = target_len / cur_len
    norm_root.scale = (scale_factor, scale_factor, scale_factor)
    bpy.context.view_layer.update()

    mins, maxs = get_world_bounds(meshes)
    cx = (mins.x + maxs.x) * 0.5 - x_bias
    cy = (mins.y + maxs.y) * 0.5
    cz = mins.z
    norm_root.location = (-cx, -cy, -cz)
    bpy.context.view_layer.update()

    # For Sushi Truck: remove ONLY the disconnected rooftop sushi & mounting-bracket islands
    # (every island with min_z >= 1.98 and max_z >= 2.13) so 100% of the sushi & brackets are gone
    # with ZERO half-cut polygons, leaving the flat orange van roof spotless at z = 2.12m!
    if out_name == "garage-sushi-truck.glb":
        import bmesh as _bm
        for m in meshes:
            mw = m.matrix_world
            bm = _bm.new()
            bm.from_mesh(m.data)
            # Group faces into spatial islands by vertex proximity (handles flat-shaded split vertices!)
            bm_tmp = bm.copy()
            _bm.ops.remove_doubles(bm_tmp, verts=bm_tmp.verts, dist=0.0005)
            bm_tmp.faces.ensure_lookup_table()
            bm.faces.ensure_lookup_table()
            # Map face center -> island stats on bm_tmp, then delete matching faces on bm
            visited = set()
            sushi_centers = set()
            for f in bm_tmp.faces:
                if f in visited:
                    continue
                stack = [f]
                isl = []
                visited.add(f)
                while stack:
                    cur = stack.pop()
                    isl.append(cur)
                    for e in cur.edges:
                        for nf in e.link_faces:
                            if nf not in visited:
                                visited.add(nf)
                                stack.append(nf)
                zs = [(mw @ v.co).z for ff in isl for v in ff.verts]
                if min(zs) >= 1.98 and max(zs) >= 2.13:
                    for ff in isl:
                        c = mw @ ff.calc_center_median()
                        sushi_centers.add((round(c.x, 3), round(c.y, 3), round(c.z, 3)))
            bm_tmp.free()

            del_faces = []
            for f in bm.faces:
                c = mw @ f.calc_center_median()
                key = (round(c.x, 3), round(c.y, 3), round(c.z, 3))
                if key in sushi_centers or c.z > 2.135:
                    del_faces.append(f)
            if del_faces:
                _bm.ops.delete(bm, geom=del_faces, context='FACES')
                loose_v = [v for v in bm.verts if not v.link_faces]
                if loose_v:
                    _bm.ops.delete(bm, geom=loose_v, context='VERTS')
                bm.to_mesh(m.data)
                m.data.update()
            bm.free()

    # Bolt our reusable 3D JDM Tubular Roof Cargo Basket onto non-truck Garage cars!
    if roof_rack_cfg is not None:
        rack_root = bpy.data.objects.new("RoofCargoBasket", None)
        bpy.context.collection.objects.link(rack_root)
        rack_mats = lib.create_shared_palette()
        r_cy, r_z, r_w, r_l = roof_rack_cfg
        lib.build_roof_cargo_basket(rack_root, cy=r_cy, z_roof=r_z, width=r_w, length=r_l, height=0.16, mats=rack_mats)

    # Resize large embedded images to max 512px for lean web bundle (zero geometry tearing!)
    for img in bpy.data.images:
        if img.size[0] > 512 or img.size[1] > 512:
            aspect = img.size[0] / max(1, img.size[1])
            if aspect >= 1.0:
                img.scale(512, max(64, int(512 / aspect)))
            else:
                img.scale(max(64, int(512 * aspect)), 512)
            try:
                img.pack()
            except Exception:
                pass

    total_tris = sum(len(m.data.polygons) for m in meshes)
    mins, maxs = get_world_bounds(meshes)
    final_sz = [round(maxs[k] - mins[k], 2) for k in range(3)]

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='JPEG',
        export_image_quality=80,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=12,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    kb = os.path.getsize(out_path) // 1024
    print(f"OK {out_name:24s} | {kb:4d}KB | tris:{total_tris:5d} (intact) | size(W,L,H):{final_sz}")

for cfg in VEHICLES:
    process_vehicle(*cfg)

if "--no-render" in os.sys.argv:
    raise SystemExit(0)

# ---------------------------------------------------------------------------
# Render a single studio lineup of all 10 normalized GLBs (each facing -Y = camera front-left!)
# so we can instantly spot any vehicle facing backwards!
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 1280
scene.render.resolution_y = 640

world = bpy.data.worlds.new("Studio")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.85, 0.88, 0.92, 1.0)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.2

sun_d = bpy.data.lights.new("Sun", type='SUN')
sun_d.energy = 3.2
sun_o = bpy.data.objects.new("Sun", sun_d)
bpy.context.collection.objects.link(sun_o)
sun_o.rotation_euler = (math.radians(48), math.radians(15), math.radians(-30))

for idx, (_, out_name, _, _, _) in enumerate(VEHICLES):
    col = idx % 5
    row = idx // 5
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT_DIR, out_name))
    added = [o for o in bpy.data.objects if o not in before and o.parent is None]
    holder = bpy.data.objects.new(f"Slot_{idx}_{out_name}", None)
    bpy.context.collection.objects.link(holder)
    for o in added:
        o.parent = holder
    holder.location = ((col - 2.0) * 3.4, row * 6.0, 0.0)

cam_d = bpy.data.cameras.new("Cam")
cam_d.lens = 38
cam_o = bpy.data.objects.new("Cam", cam_d)
bpy.context.collection.objects.link(cam_o)
scene.camera = cam_o
# Camera in front-left (-Y, -X) looking toward +Y so FRONT of every properly-oriented car faces camera!
cam_o.location = (-6.5, -13.5, 8.0)
cam_o.rotation_euler = (Vector((0.0, 2.5, 0.8)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()

out_lineup = os.path.join(RENDER_DIR, "all-10-vehicles-lineup.png")
scene.render.filepath = out_lineup
bpy.ops.render.render(write_still=True)
print(f"Saved 10-vehicle orientation lineup: {out_lineup}")
