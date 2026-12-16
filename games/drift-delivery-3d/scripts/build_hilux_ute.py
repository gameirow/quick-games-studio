"""
Car #2: Stanced Widebody Toyota Hilux '97 Drift Ute — Pure Clean 3D Anime Craft!
Built from our modular reusable `car_parts_lib.py` (ZERO flat/bland SketchUp boxes!).
Features:
  - Muscular sculpted '97 Hilux long hood with turbo intercooler scoop & dark vents
  - Sloped extended cab with flush rubber window trim, wipers, chrome mirrors & visible racing bucket seats
  - True hollowed-out open pickup cargo bed with 3D corrugated floor, rolled rails, tailgate & latches
  - Tubular black steel Chase Rollbar behind cab + 4 glowing amber rally roof floodlights
  - Bolted widebody overfender flares + 4 stanced deep-dish 6-spoke TE37 wheels with rotors & calipers
  - Slatted JDM front grille, recessed projector headlights + glowing DRLs + amber corners
  - Matte carbon front splitter + silver strut rods, side skirts, rear diffuser + titanium exhaust!
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import car_parts_lib as lib

OUT_GLB = r"c:\dev\quick-games-studio\games\drift-delivery-3d\public\models\garage-hilux.glb"
RENDER_DIR = r"c:\dev\quick-games-studio\games\drift-delivery-3d\assets-staging\renders"
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
mats = lib.create_shared_palette(
    body_rgb=(0.24, 0.56, 0.84),      # Iconic vibrant JDM Street-Blue Hilux paint (tints cleanly with liveries!)
    accent_rgb=(0.94, 0.34, 0.26),    # Racing coral-red side stripe & accents
    caliper_rgb=(0.96, 0.72, 0.12),   # Gold Brembo-style drift calipers
)

root = bpy.data.objects.new("HiluxDriftUte", None)
bpy.context.collection.objects.link(root)

# Key dimensions (Blender: -Y = Front, +Y = Rear, +Z = Up, total length ~4.22m)
WHEEL_Z     =  0.42
WHEEL_R     =  0.42
FRONT_Y     = -1.32
REAR_Y      =  1.26
BED_FRONT   =  0.22
BED_REAR    =  2.06
BED_FLOOR_Z =  0.86
BED_WALL_Z  =  1.30

# ---------------------------------------------------------------------------
# 1. Sculpted '97 Hilux Hood, Cab & Open Pickup Cargo Bed
# ---------------------------------------------------------------------------
bm_body = bmesh.new()
bm_accent = bmesh.new()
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

# Classic long-hood '97 Hilux front nose + muscular fenders + sloped extended cab!
add_lofted_slices(bm_body, [
    (-2.08, 0.38, 1.00, 0.88, 0.86),   # Front grille fascia
    (-1.98, 0.36, 1.12, 0.92, 0.89),   # Front hood lip
    (-0.98, 0.36, 1.22, 0.93, 0.90),   # Hood rear / windshield cowl base
    (-0.52, 0.36, 1.82, 0.93, 0.77),   # Sloped A-pillar to roof header
    (-0.36, 0.36, 1.88, 0.93, 0.75),   # Roof crown front
    ( 0.10, 0.36, 1.88, 0.93, 0.76),   # Extended cab roof rear
    ( 0.22, 0.36, 1.82, 0.93, 0.80),   # Cab back bevel
])

# Raised turbo intercooler hood power-bulge + dark intake scoop!
lib.add_beveled_box(bm_body,  0.0, -1.44, 1.21, 0.68, 0.74, 0.08, bevel=0.025)
lib.add_beveled_box(bm_seams, 0.0, -1.80, 1.22, 0.56, 0.06, 0.05, bevel=0.01)

# Roof rain drip rails
for side in (-1.0, 1.0):
    lib.add_beveled_box(bm_body, side * 0.76, -0.13, 1.87, 0.035, 0.52, 0.03, bevel=0.006)

# Open Pickup Cargo Bed (under-chassis + corrugated floor + side walls + tailgate!)
lib.add_beveled_box(bm_body, 0.0, 1.14, 0.60, 1.80, 1.84, 0.48, bevel=0.025)
lib.add_beveled_box(bm_body, 0.0, 1.14, BED_FLOOR_Z - 0.06, 1.86, 1.86, 0.12, bevel=0.015)

# Lengthwise 3D corrugated cargo bed floor ribs
for rx in (-0.66, -0.44, -0.22, 0.0, 0.22, 0.44, 0.66):
    lib.add_beveled_box(bm_body, rx, 1.14, BED_FLOOR_Z + 0.01, 0.09, 1.72, 0.024, bevel=0.005)

# Bed side walls + rolled top rail caps + crisp body character beltline
for side in (-1.0, 1.0):
    lib.add_beveled_box(bm_body, side * 0.88, 1.14, (BED_FLOOR_Z + BED_WALL_Z) * 0.5, 0.11, 1.86, BED_WALL_Z - BED_FLOOR_Z, bevel=0.016)
    lib.add_beveled_box(bm_seams, side * 0.89, 1.14, BED_WALL_Z + 0.018, 0.13, 1.88, 0.042, bevel=0.012)  # Black protective bed-rail cap!
    # Classic 90s JDM Hilux dual-tone racing stripe along the entire side flank!
    lib.add_beveled_box(bm_accent, side * 0.935, 0.02, 0.90, 0.014, 3.86, 0.075, bevel=0.004)
    # Crisp dark beltline & door seam lines
    lib.add_beveled_box(bm_seams, side * 0.932, 0.02, 0.84, 0.012, 3.88, 0.016)
    lib.add_beveled_box(bm_seams, side * 0.932, 0.12, 0.84, 0.014, 0.016, 0.86)   # Rear door seam
    lib.add_beveled_box(bm_seams, side * 0.932, -0.94, 0.82, 0.014, 0.016, 0.78)  # Front door seam
    # Exterior tie-down cleats along pickup bed
    for hy in (0.48, 1.14, 1.82):
        lib.add_beveled_box(bm_seams, side * 0.945, hy, 1.24, 0.026, 0.07, 0.032, bevel=0.005)

# Rear tailgate + black top lip + recessed center handle
lib.add_beveled_box(bm_body,  0.0, BED_REAR - 0.05, (BED_FLOOR_Z + BED_WALL_Z) * 0.5, 1.86, 0.10, BED_WALL_Z - BED_FLOOR_Z, bevel=0.015)
lib.add_beveled_box(bm_seams, 0.0, BED_REAR - 0.045, BED_WALL_Z + 0.018, 1.88, 0.125, 0.042, bevel=0.012)
lib.add_beveled_box(bm_seams, 0.0, BED_REAR + 0.008, 1.18, 0.24, 0.024, 0.06, bevel=0.006)
# Tailgate accent stripe
lib.add_beveled_box(bm_accent, 0.0, BED_REAR + 0.006, 0.92, 1.76, 0.014, 0.07, bevel=0.004)

# Front bed bulkhead wall
lib.add_beveled_box(bm_body, 0.0, BED_FRONT + 0.05, (BED_FLOOR_Z + BED_WALL_Z) * 0.5, 1.82, 0.09, BED_WALL_Z - BED_FLOOR_Z, bevel=0.012)

# Widebody Bolted Overfender Flares (reusable from car_parts_lib!)
bm_flares = bmesh.new()
for side in (-1.0, 1.0):
    lib.add_widebody_flare(bm_flares, bm_seams, side, 0.90, FRONT_Y, WHEEL_Z, r_in=0.46, r_out=0.59, width=0.15)
    lib.add_widebody_flare(bm_flares, bm_seams, side, 0.90, REAR_Y,  WHEEL_Z, r_in=0.46, r_out=0.59, width=0.15)

lib.finish_mesh("Hilux_Body",          bm_body,   mats["body"],        parent=root)
lib.finish_mesh("Hilux_AccentStripe",  bm_accent, mats["body_accent"], parent=root)
lib.finish_mesh("Hilux_WidebodyFlares",bm_flares, mats["carbon"],      parent=root, smooth=True)
lib.finish_mesh("Hilux_PanelDetails",  bm_seams,  mats["panel_seam"],  parent=root)

# ---------------------------------------------------------------------------
# 2. Classic '97 Hilux Front Grille, Rectangular JDM Headlights + Rally Chase Rollbar
# ---------------------------------------------------------------------------
bm_trim = bmesh.new()
bm_chrome = bmesh.new()
bm_led = bmesh.new()
bm_amber = bmesh.new()

# Front bumper + slatted '97 Hilux grille with chrome center bar
lib.add_beveled_box(bm_trim,   0.0, -2.10, 0.52, 1.94, 0.14, 0.18, bevel=0.022)
lib.add_beveled_box(bm_trim,   0.0, -2.08, 0.85, 0.96, 0.06, 0.24, bevel=0.014)
lib.add_beveled_box(bm_chrome, 0.0, -2.115, 0.85, 0.92, 0.028, 0.045, bevel=0.008)  # Iconic chrome Hilux grille bar!
for gz in (0.78, 0.92):
    lib.add_beveled_box(bm_trim, 0.0, -2.105, gz, 0.90, 0.025, 0.022, bevel=0.004)

# Twin Rectangular JDM Projector Headlights + Glowing Cyan-White DRL Strip + Amber Corners!
for side in (-1.0, 1.0):
    lib.add_beveled_box(bm_trim,  side * 0.67, -2.08, 0.85, 0.36, 0.06, 0.23, bevel=0.016)
    lib.add_beveled_box(bm_led,   side * 0.64, -2.112, 0.86, 0.26, 0.025, 0.14, bevel=0.01)
    lib.add_beveled_box(bm_amber, side * 0.87, -2.075, 0.85, 0.09, 0.085, 0.21, bevel=0.014)
    # Bumper fog/turn lamps
    lib.add_beveled_box(bm_amber, side * 0.66, -2.172, 0.52, 0.22, 0.03, 0.075, bevel=0.008)

# Heavy-Duty Tubular Steel Chase Rollbar behind cab + 4 Glowing Amber Rally Roof Floodlights!
for side in (-1.0, 1.0):
    # Main vertical upright
    lib.add_cylinder(bm_trim, side * 0.78, 0.34, 1.62, 0.045, 0.70, axis='Z', segs=12)
    # Angled rear diagonal kicker bar connecting rollbar top (y=0.34, z=1.94) cleanly down to bed rail (y=0.98, z=1.30)!
    ret = bmesh.ops.create_cone(bm_trim, cap_ends=True, segments=12, radius1=0.040, radius2=0.040, depth=0.90)
    for v in ret["verts"]:
        v.co = (Matrix.Rotation(math.radians(45), 3, 'X') @ v.co) + Vector((side * 0.78, 0.66, 1.62))
# Top horizontal rollbar tube
lib.add_cylinder(bm_trim, 0.0, 0.34, 1.96, 0.045, 1.62, axis='X', segs=12)
# 4 Round Rally Roof Floodlights mounted on top of the rollbar!
for lx in (-0.46, -0.16, 0.16, 0.46):
    lib.add_cylinder(bm_trim,  lx, 0.32, 2.08, 0.095, 0.11, axis='Y', segs=14)
    lib.add_cylinder(bm_amber, lx, 0.26, 2.08, 0.078, 0.02, axis='Y', segs=14)

lib.finish_mesh("Hilux_GrilleRollbar", bm_trim,   mats["dark_trim"], parent=root)
lib.finish_mesh("Hilux_GrilleChrome",  bm_chrome, mats["chrome"],    parent=root)
lib.finish_mesh("Hilux_Headlights",    bm_led,    mats["halo_led"],  parent=root)
lib.finish_mesh("Hilux_RallyLights",   bm_amber,  mats["amber"],     parent=root)

# ---------------------------------------------------------------------------
# 3. Flush Tinted Glass Windows + Smooth Rubber Gasket Frames
# ---------------------------------------------------------------------------
bm_glass = bmesh.new()
bm_wframe = bmesh.new()

# Front sloped windshield
wf_pts = [
    Vector((-0.78, -0.945, 1.27)),
    Vector(( 0.78, -0.945, 1.27)),
    Vector(( 0.68, -0.545, 1.79)),
    Vector((-0.68, -0.545, 1.79)),
]
bm_glass.faces.new([bm_glass.verts.new(p) for p in wf_pts])
for i in range(4):
    a, b = wf_pts[i], wf_pts[(i + 1) % 4]
    d = b - a
    mid = (a + b) * 0.5 + Vector((0.0, -0.005, 0.0))
    quat = d.normalized().to_track_quat('Z', 'Y')
    ret = bmesh.ops.create_cube(bm_wframe, size=1.0)
    for v in ret["verts"]:
        v.co = (quat.to_matrix() @ Vector((v.co.x * 0.04, v.co.y * 0.03, v.co.z * (d.length + 0.04)))) + mid

# Side door + extended-cab quarter windows (100% flush!)
for side in (-1.0, 1.0):
    x_bot = side * 0.905
    x_top = side * 0.780
    pts = [
        Vector((x_bot, -0.84, 1.29)),
        Vector((x_bot,  0.08, 1.29)),
        Vector((x_top,  0.08, 1.76)),
        Vector((x_top, -0.46, 1.76)),
    ]
    verts = [bm_glass.verts.new(p) for p in pts]
    bm_glass.faces.new(verts if side > 0 else verts[::-1])
    # B-pillar vertical divider + sill trim
    lib.add_beveled_box(bm_wframe, side * 0.855, -0.14, 1.52, 0.035, 0.055, 0.48, bevel=0.005)
    lib.add_beveled_box(bm_wframe, side * 0.912, -0.38, 1.27, 0.025, 0.96, 0.038, bevel=0.005)

# Rear cab window
r_pts = [
    Vector((-0.64, 0.222, 1.36)),
    Vector(( 0.64, 0.222, 1.36)),
    Vector(( 0.60, 0.222, 1.76)),
    Vector((-0.60, 0.222, 1.76)),
]
bm_glass.faces.new([bm_glass.verts.new(p) for p in r_pts])
lib.finish_mesh("Hilux_Glass",      bm_glass,  mats["glass"],     parent=root)
lib.finish_mesh("Hilux_WindowTrim", bm_wframe, mats["dark_trim"], parent=root)

# ---------------------------------------------------------------------------
# 4. Attach Reusable Modular Parts from car_parts_lib!
# ---------------------------------------------------------------------------
lib.build_jdm_taillights(root, y_rear=2.06, z_center=0.68, x_offset=0.66, mats=mats)
lib.build_aero_kit(root, width=1.98, y_front=-2.08, y_rear=2.06, z_low=0.25, mats=mats, side_skirt_y_span=(-0.78, 0.72), x_skirt=0.96)
lib.build_exterior_details(
    root,
    y_mirror=-0.72, z_mirror=1.34, x_mirror=0.99,
    y_wiper=-0.95,  z_wiper=1.28,
    y_handle=-0.26, z_handle=1.10, x_handle=0.935,
    y_plate=2.06,   z_plate=0.52,
    mats=mats,
)
lib.build_cockpit_interior(root, y_dash=-0.76, y_seats=-0.16, z_floor=0.94, x_width=1.48, mats=mats)

# 4 Stanced Deep-Dish 6-Spoke TE37 Drift Wheels with Gold Calipers!
lib.build_drift_wheel(root, "Wheel_FL", -0.96, FRONT_Y, WHEEL_Z, -1.0, mats, tire_r=WHEEL_R, tire_w=0.36, camber_deg=3.0)
lib.build_drift_wheel(root, "Wheel_FR",  0.96, FRONT_Y, WHEEL_Z,  1.0, mats, tire_r=WHEEL_R, tire_w=0.36, camber_deg=3.0)
lib.build_drift_wheel(root, "Wheel_RL", -0.96, REAR_Y,  WHEEL_Z, -1.0, mats, tire_r=WHEEL_R, tire_w=0.36, camber_deg=3.0)
lib.build_drift_wheel(root, "Wheel_RR",  0.96, REAR_Y,  WHEEL_Z,  1.0, mats, tire_r=WHEEL_R, tire_w=0.36, camber_deg=3.0)

# ---------------------------------------------------------------------------
# 5. Export Clean Modular GLB!
# ---------------------------------------------------------------------------
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_yup=True,
    export_texcoords=False,
    export_normals=True,
    export_materials='EXPORT',
)
print(f"Exported Clean Modular Hilux '97 Drift Ute GLB: {OUT_GLB} ({os.path.getsize(OUT_GLB)//1024} KB)")

if "--no-render" in sys.argv:
    raise SystemExit(0)

# Render Front-3/4 AND Rear-3/4 Studio Previews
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

cam_o.location = (-4.0, -4.3, 1.95)
cam_o.rotation_euler = (Vector((0.0, 0.0, 0.92)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(RENDER_DIR, "hilux-v2-front.png")
bpy.ops.render.render(write_still=True)

cam_o.location = (4.0, 4.4, 2.05)
cam_o.rotation_euler = (Vector((0.0, 0.0, 0.92)) - cam_o.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(RENDER_DIR, "hilux-v2-rear.png")
bpy.ops.render.render(write_still=True)
print("Saved Hilux '97 Drift Ute front & rear preview renders!")
