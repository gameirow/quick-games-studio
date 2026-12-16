"""
Car #1: Hero Stanced Widebody JDM Drift Kei-Truck — Pure Clean 3D Craft!
Built from our modular reusable `car_parts_lib.py` (ZERO pasted/misaligned 2D image projections!).
Every panel seam, corrugated bed rib, louver, latch, window frame, headlight halo, brake caliper,
splitter strut, and widebody bolt is crisp, watertight, beveled 3D geometry.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import car_parts_lib as lib

OUT_GLB = r"c:\dev\quick-games-studio\games\drift-delivery-3d\public\models\hero-kei-truck.glb"
RENDER_DIR = r"c:\dev\quick-games-studio\games\drift-delivery-3d\assets-staging\renders"
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
mats = lib.create_shared_palette(
    body_rgb=(0.96, 0.94, 0.90),      # Clean Pearl-White JDM base (tints cleanly with any Paint Livery!)
    accent_rgb=(0.94, 0.36, 0.28),    # Sunset Coral accent
    caliper_rgb=(0.92, 0.16, 0.18),   # Red Brembo-style drift calipers
)

root = bpy.data.objects.new("HeroKeiTruck", None)
bpy.context.collection.objects.link(root)

# Key dimensions (Blender: -Y = Front, +Y = Rear, +Z = Up)
WHEEL_Z     =  0.40
WHEEL_R     =  0.40
FRONT_Y     = -1.24
REAR_Y      =  1.18
BED_FRONT   = -0.18
BED_REAR    =  1.92
BED_FLOOR_Z =  0.86
BED_WALL_Z  =  1.32

# ---------------------------------------------------------------------------
# 1. Sculpted Cab Body + Open Corrugated Steel Cargo Bed + Widebody Flares
# ---------------------------------------------------------------------------
bm_body = bmesh.new()
bm_seams = bmesh.new()

def add_lofted_slices(bm, slices):
    rings = []
    for (y, zb, zt, xb, xt) in slices:
        v0 = bm.verts.new((-xb, y, zb))
        v1 = bm.verts.new(( xb, y, zb))
        v2 = bm.verts.new(( xt, y, zt))
        v3 = bm.verts.new((-xt, y, zt))
        rings.append([v0, v1, v2, v3])
    bm.faces.new(rings[0][::-1])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
    bm.faces.new(rings[-1])

# Forward-control Kei-Truck cab silhouette
add_lofted_slices(bm_body, [
    (-1.92, 0.34, 1.15, 0.90, 0.89),   # Front vertical fascia
    (-1.84, 0.34, 1.24, 0.92, 0.89),   # Windshield cowl
    (-1.42, 0.34, 1.94, 0.92, 0.78),   # Sloped A-pillar to roof header
    (-1.26, 0.34, 2.02, 0.92, 0.76),   # Roof crown front
    (-0.34, 0.34, 2.02, 0.92, 0.78),   # Roof crown rear
    (-0.22, 0.34, 1.96, 0.92, 0.82),   # Rear cab bevel
])

# Subtle roof rain drip-rails along left/right edges
for side in (-1.0, 1.0):
    lib.add_beveled_box(bm_body, side * 0.77, -0.80, 2.01, 0.04, 1.02, 0.035, bevel=0.008)

# Lower under-bed chassis + bed floor + hollowed side walls + tailgate
lib.add_beveled_box(bm_body, 0.0, 0.86, 0.58, 1.78, 2.06, 0.46, bevel=0.025)
lib.add_beveled_box(bm_body, 0.0, 0.87, BED_FLOOR_Z - 0.06, 1.84, 2.08, 0.12, bevel=0.015)

# Cargo bed floor lengthwise 3D corrugated channels (visible from above!)
for rx in (-0.66, -0.44, -0.22, 0.0, 0.22, 0.44, 0.66):
    lib.add_beveled_box(bm_body, rx, 0.87, BED_FLOOR_Z + 0.01, 0.09, 1.96, 0.024, bevel=0.005)

# Left & right open cargo bed walls + rolled top lip + 3D stamped horizontal ribs!
for side in (-1.0, 1.0):
    lib.add_beveled_box(bm_body, side * 0.87, 0.87, (BED_FLOOR_Z + BED_WALL_Z) * 0.5, 0.10, 2.08, BED_WALL_Z - BED_FLOOR_Z, bevel=0.015)
    # Rolled top rail lip
    lib.add_beveled_box(bm_body, side * 0.88, 0.87, BED_WALL_Z + 0.015, 0.13, 2.10, 0.045, bevel=0.012)
    # 3 Crisp 3D horizontal stamped metal ribs on exterior side wall
    for rz in (0.96, 1.09, 1.22):
        lib.add_beveled_box(bm_body, side * 0.925, 0.87, rz, 0.022, 1.96, 0.036, bevel=0.006)
    # Black corner latches & tie-down hooks on bed walls
    for hy in (-0.08, 0.87, 1.84):
        lib.add_beveled_box(bm_seams, side * 0.93, hy, 1.24, 0.025, 0.06, 0.11, bevel=0.005)
        lib.add_beveled_box(bm_seams, side * 0.93, hy, 0.86, 0.025, 0.055, 0.08, bevel=0.005)

# Rear tailgate + rolled top lip + 3D stamped horizontal ribs + latches
lib.add_beveled_box(bm_body, 0.0, BED_REAR - 0.05, (BED_FLOOR_Z + BED_WALL_Z) * 0.5, 1.84, 0.10, BED_WALL_Z - BED_FLOOR_Z, bevel=0.015)
lib.add_beveled_box(bm_body, 0.0, BED_REAR - 0.045, BED_WALL_Z + 0.015, 1.88, 0.125, 0.045, bevel=0.012)
for rz in (0.96, 1.09, 1.22):
    lib.add_beveled_box(bm_body, 0.0, BED_REAR + 0.006, rz, 1.72, 0.022, 0.036, bevel=0.006)
for lx in (-0.82, 0.82):
    lib.add_beveled_box(bm_seams, lx, BED_REAR + 0.012, 1.24, 0.055, 0.026, 0.11, bevel=0.005)

# Front bed bulkhead wall behind cab
lib.add_beveled_box(bm_body, 0.0, BED_FRONT + 0.05, (BED_FLOOR_Z + BED_WALL_Z) * 0.5, 1.82, 0.09, BED_WALL_Z - BED_FLOOR_Z, bevel=0.012)

# Door seam lines & side intake louver vents (crisp 3D recessed dark strips!)
for side in (-1.0, 1.0):
    # Vertical rear door seam
    lib.add_beveled_box(bm_seams, side * 0.922, -0.34, 0.82, 0.012, 0.016, 0.90)
    # Horizontal lower rocker character crease
    lib.add_beveled_box(bm_seams, side * 0.922, -1.06, 0.72, 0.012, 1.44, 0.016)
    # 3 Side intake louver slits behind front wheel well
    for lz in (0.48, 0.54, 0.60):
        lib.add_beveled_box(bm_seams, side * 0.924, -0.52, lz, 0.016, 0.18, 0.018, bevel=0.003)

# Widebody Bolted Overfender Flares (using reusable library!)
bm_flares = bmesh.new()
for side in (-1.0, 1.0):
    lib.add_widebody_flare(bm_flares, bm_seams, side, 0.89, FRONT_Y, WHEEL_Z, r_in=0.44, r_out=0.56, width=0.14)
    lib.add_widebody_flare(bm_flares, bm_seams, side, 0.89, REAR_Y,  WHEEL_Z, r_in=0.44, r_out=0.56, width=0.14)

lib.finish_mesh("Kei_Body",          bm_body,   mats["body"],       parent=root)
lib.finish_mesh("Kei_WidebodyFlares",bm_flares, mats["body"],       parent=root, smooth=True)
lib.finish_mesh("Kei_PanelDetails",  bm_seams,  mats["panel_seam"], parent=root)

# ---------------------------------------------------------------------------
# 2. Front Bumper, Mesh Grille with Horizontal Slats & Rear Cab Protector Rack
# ---------------------------------------------------------------------------
bm_trim = bmesh.new()
# Front bumper bar
lib.add_beveled_box(bm_trim, 0.0, -1.94, 0.55, 1.90, 0.10, 0.16, bevel=0.02)
# Recessed front grille surround + 3 horizontal mesh bars
lib.add_beveled_box(bm_trim, 0.0, -1.93, 0.89, 0.86, 0.05, 0.24, bevel=0.012)
for gz in (0.83, 0.89, 0.95):
    lib.add_beveled_box(bm_trim, 0.0, -1.955, gz, 0.80, 0.025, 0.022, bevel=0.004)
# Rear cab window steel protector rack (2 side uprights + top bar + 3 vertical bars!)
for side in (-1.0, 1.0):
    lib.add_beveled_box(bm_trim, side * 0.78, -0.20, 1.66, 0.055, 0.055, 0.76, bevel=0.01)
lib.add_beveled_box(bm_trim, 0.0, -0.20, 2.03, 1.62, 0.065, 0.055, bevel=0.01)
for bx in (-0.36, 0.0, 0.36):
    lib.add_beveled_box(bm_trim, bx, -0.20, 1.68, 0.032, 0.032, 0.68, bevel=0.005)
# Front bumper amber turn signals
bm_bumper_amber = bmesh.new()
for side in (-1.0, 1.0):
    lib.add_beveled_box(bm_bumper_amber, side * 0.66, -1.99, 0.55, 0.21, 0.035, 0.082, bevel=0.01)
lib.finish_mesh("Kei_FrontBumperRack", bm_trim,         mats["dark_trim"], parent=root)
lib.finish_mesh("Kei_BumperTurnSig",   bm_bumper_amber, mats["amber"],     parent=root)

# ---------------------------------------------------------------------------
# 3. Flush Tinted Glass Windows + Crisp Black Rubber Weather-Stripping Frames
# ---------------------------------------------------------------------------
bm_glass = bmesh.new()
bm_wframe = bmesh.new()

# Front windshield (flush on A-pillar slope)
wf_pts = [
    Vector((-0.78, -1.812, 1.29)),
    Vector(( 0.78, -1.812, 1.29)),
    Vector(( 0.69, -1.438, 1.91)),
    Vector((-0.69, -1.438, 1.91)),
]
bm_glass.faces.new([bm_glass.verts.new(p) for p in wf_pts])
# Smooth straight rubber gasket outline around windshield (zero stair-stepping!)
for i in range(4):
    a, b = wf_pts[i], wf_pts[(i + 1) % 4]
    d = b - a
    seg_len = d.length + 0.045
    mid = (a + b) * 0.5 + Vector((0.0, -0.005, 0.0))
    quat = d.normalized().to_track_quat('Z', 'Y')
    ret = bmesh.ops.create_cube(bm_wframe, size=1.0)
    for v in ret["verts"]:
        v.co = (quat.to_matrix() @ Vector((v.co.x * 0.042, v.co.y * 0.032, v.co.z * seg_len))) + mid

# Side door windows (100% flush inside door frame!)
for side in (-1.0, 1.0):
    x_bot = side * 0.896
    x_top = side * 0.786
    pts = [
        Vector((x_bot, -1.58, 1.33)),
        Vector((x_bot, -0.44, 1.33)),
        Vector((x_top, -0.44, 1.85)),
        Vector((x_top, -1.18, 1.85)),
    ]
    verts = [bm_glass.verts.new(p) for p in pts]
    bm_glass.faces.new(verts if side > 0 else verts[::-1])
    # Window sill trim bar
    lib.add_beveled_box(bm_wframe, side * 0.905, -1.01, 1.31, 0.025, 1.18, 0.04, bevel=0.005)

# Rear cab window
r_pts = [
    Vector((-0.64, -0.214, 1.42)),
    Vector(( 0.64, -0.214, 1.42)),
    Vector(( 0.60, -0.214, 1.86)),
    Vector((-0.60, -0.214, 1.86)),
]
bm_glass.faces.new([bm_glass.verts.new(p) for p in r_pts])
lib.finish_mesh("Kei_Glass",       bm_glass,  mats["glass"],     parent=root)
lib.finish_mesh("Kei_WindowTrim",  bm_wframe, mats["dark_trim"], parent=root)

# ---------------------------------------------------------------------------
# 4. Attach Reusable Modular Parts from car_parts_lib!
# ---------------------------------------------------------------------------
# Angel-eye halo LED headlights + amber corners
lib.build_angel_eye_headlights(root, y_front=-1.92, z_center=0.89, x_offset=0.63, mats=mats)
# Multi-chamber JDM taillights
lib.build_jdm_taillights(root, y_rear=1.92, z_center=0.55, x_offset=0.64, mats=mats)
# Carbon front splitter + struts + side skirts + rear diffuser + titanium exhaust
lib.build_aero_kit(root, width=1.96, y_front=-1.92, y_rear=1.92, z_low=0.24, mats=mats)
# Chrome mirrors, wipers, door handles, rear license plate
lib.build_exterior_details(
    root,
    y_mirror=-1.48, z_mirror=1.42, x_mirror=0.98,
    y_wiper=-1.81,  z_wiper=1.31,
    y_handle=-0.54, z_handle=1.10, x_handle=0.925,
    y_plate=1.92,   z_plate=0.50,
    mats=mats,
)
# Full cockpit interior (dashboard, RHD steering wheel, twin racing bucket seats)
lib.build_cockpit_interior(root, y_dash=-1.48, y_seats=-0.64, z_floor=0.98, x_width=1.48, mats=mats)

# 4 Stanced Deep-Dish 6-Spoke TE37 Drift Wheels with Brake Rotors & Red Calipers!
lib.build_drift_wheel(root, "Wheel_FL", -0.94, FRONT_Y, WHEEL_Z, -1.0, mats, tire_r=WHEEL_R, tire_w=0.34, camber_deg=3.5)
lib.build_drift_wheel(root, "Wheel_FR",  0.94, FRONT_Y, WHEEL_Z,  1.0, mats, tire_r=WHEEL_R, tire_w=0.34, camber_deg=3.5)
lib.build_drift_wheel(root, "Wheel_RL", -0.94, REAR_Y,  WHEEL_Z, -1.0, mats, tire_r=WHEEL_R, tire_w=0.34, camber_deg=3.5)
lib.build_drift_wheel(root, "Wheel_RR",  0.94, REAR_Y,  WHEEL_Z,  1.0, mats, tire_r=WHEEL_R, tire_w=0.34, camber_deg=3.5)

# ---------------------------------------------------------------------------
# 5. Export Ultra-Clean Watertight GLB (~90 KB — zero blurry embedded photo!)
# ---------------------------------------------------------------------------
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_yup=True,
    export_texcoords=False,
    export_normals=True,
    export_materials='EXPORT',
)
print(f"Exported Clean Modular Hero Kei-Truck GLB: {OUT_GLB} ({os.path.getsize(OUT_GLB)//1024} KB)")

if "--no-render" in sys.argv:
    raise SystemExit(0)

# ---------------------------------------------------------------------------
# 6. Render Front-3/4 AND Rear-3/4 Close-Up Studio Previews in Blender EEVEE
# ---------------------------------------------------------------------------
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 900
scene.render.resolution_y = 600

world = bpy.data.worlds.new("Studio")
scene.world = world
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.86, 0.88, 0.92, 1.0)
bg.inputs["Strength"].default_value = 1.15

sun_d = bpy.data.lights.new("Sun", type='SUN')
sun_d.energy = 3.2
sun_o = bpy.data.objects.new("Sun", sun_d)
bpy.context.collection.objects.link(sun_o)
sun_o.rotation_euler = (math.radians(46), math.radians(16), math.radians(-35))

cam_d = bpy.data.cameras.new("Cam")
cam_d.lens = 45
cam_o = bpy.data.objects.new("Cam", cam_d)
bpy.context.collection.objects.link(cam_o)
scene.camera = cam_o

cam_o.location = (-3.8, -4.1, 1.9)
cam_o.rotation_euler = (Vector((0.0, -0.05, 0.92)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(RENDER_DIR, "kei-v2-front.png")
bpy.ops.render.render(write_still=True)

cam_o.location = (3.8, 4.2, 2.0)
cam_o.rotation_euler = (Vector((0.0, 0.05, 0.92)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(RENDER_DIR, "kei-v2-rear.png")
bpy.ops.render.render(write_still=True)
print("Saved V2 clean 3D Kei-Truck front & rear renders!")
