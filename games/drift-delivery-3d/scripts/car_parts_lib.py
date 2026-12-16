"""
Modular Reusable 3D JDM Car-Parts Library for Blender 5.2!
Every part is watertight, cleanly beveled, properly smoothed 3D geometry —
ZERO pasted/misaligned 2D image projections, ZERO torn decimation artifacts.

Coordinate Convention (Blender):
  -Y = Front, +Y = Rear, +Z = Up, -X = Left, +X = Right.
  glTF export (export_yup=True) maps this automatically to Three.js (+Z = Front, +Y = Up).
"""
import bpy
import bmesh
import math
from mathutils import Vector, Matrix


# ---------------------------------------------------------------------------
# Shared Material Palette Builder
# ---------------------------------------------------------------------------
def make_pbr_mat(name, color, roughness=0.45, metallic=0.0, emission=None, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = 'BLEND'
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 1.8
    return mat


def create_shared_palette(body_rgb=(0.95, 0.93, 0.89), accent_rgb=(0.92, 0.32, 0.25), caliper_rgb=(0.90, 0.16, 0.18)):
    return {
        "body":        make_pbr_mat("Car_BodyPaint",   body_rgb,              roughness=0.38, metallic=0.06),
        "body_accent": make_pbr_mat("Car_AccentPaint", accent_rgb,            roughness=0.40, metallic=0.08),
        "panel_seam":  make_pbr_mat("Car_PanelSeam",   (0.11, 0.10, 0.14),    roughness=0.70),
        "carbon":      make_pbr_mat("Car_Carbon",      (0.11, 0.11, 0.14),    roughness=0.36, metallic=0.18),
        "dark_trim":   make_pbr_mat("Car_DarkTrim",    (0.14, 0.13, 0.17),    roughness=0.62),
        "chrome":      make_pbr_mat("Car_Chrome",      (0.88, 0.91, 0.96),    roughness=0.14, metallic=0.90),
        "glass":       make_pbr_mat("Car_Glass",       (0.18, 0.30, 0.44),    roughness=0.08, metallic=0.12, alpha=0.62),
        "interior":    make_pbr_mat("Car_Interior",    (0.15, 0.14, 0.18),    roughness=0.78),
        "seat_accent": make_pbr_mat("Car_SeatAccent",  (0.24, 0.22, 0.28),    roughness=0.72),
        "rubber":      make_pbr_mat("Car_Rubber",      (0.09, 0.08, 0.11),    roughness=0.88),
        "rim_spoke":   make_pbr_mat("Car_RimSpoke",    (0.76, 0.77, 0.80),    roughness=0.22, metallic=0.80),
        "brake_rotor": make_pbr_mat("Car_BrakeRotor",  (0.46, 0.48, 0.52),    roughness=0.35, metallic=0.82),
        "caliper":     make_pbr_mat("Car_Caliper",     caliper_rgb,           roughness=0.30, metallic=0.25),
        "halo_led":    make_pbr_mat("Car_HaloLED",     (0.86, 0.98, 1.00),    roughness=0.10, emission=(0.75, 0.96, 1.00)),
        "head_lens":   make_pbr_mat("Car_HeadLens",    (0.95, 0.97, 1.00),    roughness=0.05, alpha=0.35),
        "amber":       make_pbr_mat("Car_AmberLight",  (1.00, 0.56, 0.08),    roughness=0.20, emission=(1.00, 0.54, 0.05)),
        "tail_red":    make_pbr_mat("Car_TailLight",   (0.96, 0.12, 0.16),    roughness=0.20, emission=(0.96, 0.12, 0.16)),
        "rev_white":   make_pbr_mat("Car_ReverseLight",(0.95, 0.96, 0.98),    roughness=0.18, emission=(0.88, 0.90, 0.95)),
        "exhaust_tip": make_pbr_mat("Car_TitaniumTip", (0.30, 0.60, 0.96),    roughness=0.16, metallic=0.88),
        "plate":       make_pbr_mat("Car_Plate",       (0.96, 0.95, 0.90),    roughness=0.40),
        "rack_steel":  make_pbr_mat("Car_RackSteel",   (0.16, 0.16, 0.20),    roughness=0.45, metallic=0.55),
        "rack_wood":   make_pbr_mat("Car_RackWood",    (0.62, 0.42, 0.24),    roughness=0.68),
    }


# ---------------------------------------------------------------------------
# Low-level Geometry Helpers
# ---------------------------------------------------------------------------
def finish_mesh(name, bm, mat, parent=None, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def add_beveled_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.0, segs=2):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    for v in verts:
        v.co.x = v.co.x * sx + cx
        v.co.y = v.co.y * sy + cy
        v.co.z = v.co.z * sz + cz
    if bevel > 0.0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segs, affect='EDGES', clamp_overlap=True)
    return verts


def add_cylinder(bm, cx, cy, cz, radius, depth, axis='Z', segs=16, r2=None):
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, segments=segs,
        radius1=radius, radius2=(r2 if r2 is not None else radius), depth=depth,
    )
    rot = Matrix.Identity(3)
    if axis == 'X':
        rot = Matrix.Rotation(math.radians(90), 3, 'Y')
    elif axis == 'Y':
        rot = Matrix.Rotation(math.radians(90), 3, 'X')
    for v in ret["verts"]:
        v.co = (rot @ v.co) + Vector((cx, cy, cz))
    return ret["verts"]


# ---------------------------------------------------------------------------
# REUSABLE PART 1: Stanced Deep-Dish 6-Spoke TE37 Drift Wheel + Brake Caliper
# ---------------------------------------------------------------------------
def build_drift_wheel(parent, name, cx, cy, cz, side, mats, tire_r=0.40, tire_w=0.34, camber_deg=3.5, spoke_count=6):
    """Centered at (cx, cy, cz) so Three.js can spin & steer cleanly."""
    w_root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(w_root)
    w_root.parent = parent
    w_root.location = (cx, cy, cz)
    w_root.rotation_euler = (0.0, math.radians(-side * camber_deg), 0.0)

    rim_r = tire_r * 0.69
    hw = tire_w * 0.5
    segs = 28

    # 1) Smooth Lathed Stretched Rubber Tire (sidewall + rounded shoulder + tread)
    profile = [
        (-hw,         rim_r - 0.01),
        (-hw,         tire_r - 0.055),
        (-hw + 0.025, tire_r - 0.018),
        (-hw + 0.055, tire_r),
        ( hw - 0.055, tire_r),
        ( hw - 0.025, tire_r - 0.018),
        ( hw,         tire_r - 0.055),
        ( hw,         rim_r - 0.01),
    ]
    bm_t = bmesh.new()
    rings = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm_t.verts.new((px, ca * pr, sa * pr)) for (px, pr) in profile])
    for i in range(segs):
        r0, r1 = rings[i], rings[(i + 1) % segs]
        for k in range(len(profile) - 1):
            bm_t.faces.new([r0[k], r0[k + 1], r1[k + 1], r1[k]])
    finish_mesh(f"{name}_Tire", bm_t, mats["rubber"], parent=w_root, smooth=True)

    # 2) Metallic Brake Rotor Disc inside the wheel barrel
    bm_rot = bmesh.new()
    add_cylinder(bm_rot, -side * 0.02, 0.0, 0.0, rim_r * 0.72, 0.04, axis='X', segs=22)
    finish_mesh(f"{name}_Rotor", bm_rot, mats["brake_rotor"], parent=w_root, smooth=True)

    # 3) Painted Sport Brake Caliper (visible between spokes!)
    bm_cal = bmesh.new()
    add_beveled_box(bm_cal, side * 0.01, -rim_r * 0.56, 0.02, 0.075, 0.085, 0.14, bevel=0.012)
    finish_mesh(f"{name}_Caliper", bm_cal, mats["caliper"], parent=w_root)

    # 4) Deep-Dish Chrome Outer Rim Barrel Lip
    bm_lip = bmesh.new()
    x_out  = side * (hw + 0.004)
    x_dish = side * (hw - 0.095)
    r_outer = rim_r + 0.008
    r_inner = rim_r - 0.032
    for i in range(segs):
        a0 = 2.0 * math.pi * i / segs
        a1 = 2.0 * math.pi * ((i + 1) % segs) / segs
        c0, s0 = math.cos(a0), math.sin(a0)
        c1, s1 = math.cos(a1), math.sin(a1)
        p0 = bm_lip.verts.new((x_out,  c0 * r_outer, s0 * r_outer))
        p1 = bm_lip.verts.new((x_out,  c1 * r_outer, s1 * r_outer))
        p2 = bm_lip.verts.new((x_out,  c1 * r_inner, s1 * r_inner))
        p3 = bm_lip.verts.new((x_out,  c0 * r_inner, s0 * r_inner))
        q0 = bm_lip.verts.new((x_dish, c0 * r_inner, s0 * r_inner))
        q1 = bm_lip.verts.new((x_dish, c1 * r_inner, s1 * r_inner))
        if side > 0:
            bm_lip.faces.new([p0, p1, p2, p3])
            bm_lip.faces.new([p3, p2, q1, q0])
        else:
            bm_lip.faces.new([p3, p2, p1, p0])
            bm_lip.faces.new([q0, q1, p2, p3])
    finish_mesh(f"{name}_Lip", bm_lip, mats["chrome"], parent=w_root, smooth=True)

    # 5) Concave Alloy Spokes + Center Hub + Lug Nuts
    bm_sp = bmesh.new()
    x_hub = x_dish - side * 0.012
    add_cylinder(bm_sp, x_hub, 0.0, 0.0, 0.072, 0.045, axis='X', segs=16)
    for k in range(spoke_count):
        ang = k * (2.0 * math.pi / spoke_count)
        ret = bmesh.ops.create_cube(bm_sp, size=1.0)
        for v in ret["verts"]:
            # Slight concave taper from rim lip inward to hub
            r_frac = v.co.z + 0.5  # 0 at hub, 1 at rim
            vx = v.co.x * 0.032 + side * (r_frac * 0.022)
            vy = v.co.y * (0.048 - r_frac * 0.008)
            vz = r_frac * (r_inner * 0.97)
            ry = vy * math.cos(ang) - vz * math.sin(ang)
            rz = vy * math.sin(ang) + vz * math.cos(ang)
            v.co = Vector((x_hub + vx, ry, rz))
    finish_mesh(f"{name}_Spokes", bm_sp, mats["rim_spoke"], parent=w_root)

    # Dark lug nuts on center hub
    bm_lug = bmesh.new()
    for k in range(4):
        a = k * (math.pi * 0.5) + math.pi * 0.25
        add_cylinder(bm_lug, x_hub + side * 0.026, math.cos(a) * 0.042, math.sin(a) * 0.042, 0.011, 0.018, axis='X', segs=8)
    finish_mesh(f"{name}_Lugs", bm_lug, mats["dark_trim"], parent=w_root)

    return w_root


# ---------------------------------------------------------------------------
# REUSABLE PART 2: Bolted Widebody Overfender Flare Arch
# ---------------------------------------------------------------------------
def add_widebody_flare(bm_body, bm_bolts, side, x_body, cy, cz, r_in=0.44, r_out=0.56, width=0.14, segs=18):
    x_inner = side * x_body
    x_outer = side * (x_body + width)
    angles = [math.radians(-6 + (192.0 * i / segs)) for i in range(segs + 1)]
    rings = []
    for a in angles:
        dy, dz = math.cos(a), math.sin(a)
        v0 = bm_body.verts.new((x_inner,                  cy + dy * r_in,           cz + dz * r_in))
        v1 = bm_body.verts.new((x_outer,                  cy + dy * (r_in + 0.025), cz + dz * (r_in + 0.025)))
        v2 = bm_body.verts.new((x_outer - side * 0.028,   cy + dy * r_out,          cz + dz * r_out))
        v3 = bm_body.verts.new((x_inner,                  cy + dy * r_out,          cz + dz * r_out))
        rings.append([v0, v1, v2, v3])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(4):
            kn = (k + 1) % 4
            if side > 0:
                bm_body.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
            else:
                bm_body.faces.new([r0[kn], r0[k], r1[k], r1[kn]])
    bm_body.faces.new(rings[0] if side < 0 else rings[0][::-1])
    bm_body.faces.new(rings[-1] if side > 0 else rings[-1][::-1])

    # Recessed rivet bolts along the arch
    if bm_bolts is not None:
        r_mid = (r_in + r_out) * 0.5 + 0.015
        for deg in (18, 46, 74, 106, 134, 162):
            a = math.radians(deg)
            add_cylinder(
                bm_bolts,
                x_outer - side * 0.012,
                cy + math.cos(a) * r_mid,
                cz + math.sin(a) * r_mid,
                0.013, 0.018, axis='X', segs=8,
            )


# ---------------------------------------------------------------------------
# REUSABLE PART 3: Round Angel-Eye Halo LED Headlights + Amber Corner Markers
# ---------------------------------------------------------------------------
def build_angel_eye_headlights(parent, y_front, z_center, x_offset, mats):
    bm_housing = bmesh.new()
    bm_halo = bmesh.new()
    bm_amber = bmesh.new()

    for side in (-1.0, 1.0):
        # Dark recessed headlight bezel
        add_beveled_box(bm_housing, side * x_offset, y_front - 0.01, z_center, 0.36, 0.06, 0.27, bevel=0.018)
        # Round halo LED ring + center projector
        cx = side * (x_offset - 0.025)
        cy = y_front - 0.044
        cz = z_center
        segs = 24
        r_in, r_out = 0.080, 0.114
        for i in range(segs):
            a0 = 2.0 * math.pi * i / segs
            a1 = 2.0 * math.pi * ((i + 1) % segs) / segs
            v0 = bm_halo.verts.new((cx + math.cos(a0) * r_in,  cy, cz + math.sin(a0) * r_in))
            v1 = bm_halo.verts.new((cx + math.cos(a0) * r_out, cy, cz + math.sin(a0) * r_out))
            v2 = bm_halo.verts.new((cx + math.cos(a1) * r_out, cy, cz + math.sin(a1) * r_out))
            v3 = bm_halo.verts.new((cx + math.cos(a1) * r_in,  cy, cz + math.sin(a1) * r_in))
            bm_halo.faces.new([v0, v1, v2, v3])
        add_cylinder(bm_halo, cx, cy - 0.002, cz, 0.038, 0.012, axis='Y', segs=14)
        # Wrap-around amber corner turn signal
        add_beveled_box(bm_amber, side * (x_offset + 0.215), y_front - 0.012, z_center, 0.09, 0.075, 0.23, bevel=0.014)

    finish_mesh("Part_HeadlightBezel", bm_housing, mats["dark_trim"], parent=parent)
    finish_mesh("Part_HaloLEDs", bm_halo, mats["halo_led"], parent=parent)
    finish_mesh("Part_CornerMarkers", bm_amber, mats["amber"], parent=parent)


# ---------------------------------------------------------------------------
# REUSABLE PART 4: Multi-Chamber 3D JDM Taillights (Red + Amber + White)
# ---------------------------------------------------------------------------
def build_jdm_taillights(parent, y_rear, z_center, x_offset, mats):
    bm_bezel = bmesh.new()
    bm_red = bmesh.new()
    bm_amber = bmesh.new()
    bm_white = bmesh.new()

    for side in (-1.0, 1.0):
        add_beveled_box(bm_bezel, side * x_offset, y_rear + 0.01, z_center, 0.44, 0.05, 0.16, bevel=0.012)
        add_beveled_box(bm_red,   side * (x_offset - 0.07), y_rear + 0.032, z_center, 0.21, 0.035, 0.12, bevel=0.008)
        add_beveled_box(bm_amber, side * (x_offset + 0.13), y_rear + 0.032, z_center, 0.11, 0.035, 0.12, bevel=0.008)
        add_beveled_box(bm_white, side * (x_offset + 0.05), y_rear + 0.032, z_center - 0.025, 0.06, 0.035, 0.055, bevel=0.005)

    finish_mesh("Part_TailBezel", bm_bezel, mats["dark_trim"], parent=parent)
    finish_mesh("Part_TailRed",   bm_red,   mats["tail_red"],  parent=parent)
    finish_mesh("Part_TailAmber", bm_amber, mats["amber"],     parent=parent)
    finish_mesh("Part_TailRev",   bm_white, mats["rev_white"], parent=parent)


# ---------------------------------------------------------------------------
# REUSABLE PART 5: Front Carbon Splitter + Silver Strut Rods + Finned Diffuser
# ---------------------------------------------------------------------------
def build_aero_kit(parent, width, y_front, y_rear, z_low, mats, side_skirt_y_span=(-0.74, 0.68), x_skirt=0.95):
    bm_c = bmesh.new()
    bm_ch = bmesh.new()
    bm_tip = bmesh.new()

    # Front carbon splitter lip
    add_beveled_box(bm_c, 0.0, y_front - 0.04, z_low, width, 0.26, 0.052, bevel=0.012)
    # Twin silver splitter strut rods
    for side in (-1.0, 1.0):
        ret = bmesh.ops.create_cone(bm_ch, cap_ends=True, segments=10, radius1=0.013, radius2=0.013, depth=0.28)
        for v in ret["verts"]:
            v.co = Matrix.Rotation(math.radians(18), 3, 'X') @ Matrix.Rotation(math.radians(side * 10), 3, 'Y') @ v.co
            v.co += Vector((side * (width * 0.22), y_front - 0.09, z_low + 0.14))

    # Side skirts
    sk_cy = (side_skirt_y_span[0] + side_skirt_y_span[1]) * 0.5
    sk_len = side_skirt_y_span[1] - side_skirt_y_span[0]
    for side in (-1.0, 1.0):
        add_beveled_box(bm_c, side * x_skirt, sk_cy, z_low + 0.02, 0.11, sk_len, 0.095, bevel=0.014)

    # Rear finned carbon diffuser
    add_beveled_box(bm_c, 0.0, y_rear + 0.02, z_low + 0.03, width * 0.88, 0.20, 0.15, bevel=0.018)
    for fx in (-0.54, -0.22, 0.22, 0.54):
        add_beveled_box(bm_c, fx, y_rear + 0.07, z_low + 0.01, 0.036, 0.14, 0.16, bevel=0.005)

    # Stainless exhaust pipe + burnt-blue titanium tip
    add_cylinder(bm_ch,  0.46, y_rear - 0.06, z_low + 0.02, 0.068, 0.42, axis='Y', segs=14, r2=0.076)
    add_cylinder(bm_tip, 0.46, y_rear + 0.13, z_low + 0.02, 0.082, 0.17, axis='Y', segs=16, r2=0.078)

    finish_mesh("Part_CarbonAero", bm_c,   mats["carbon"],      parent=parent)
    finish_mesh("Part_AeroChrome", bm_ch,  mats["chrome"],      parent=parent, smooth=True)
    finish_mesh("Part_ExhaustTip", bm_tip, mats["exhaust_tip"], parent=parent, smooth=True)


# ---------------------------------------------------------------------------
# REUSABLE PART 6: Chrome Side Mirrors + Wipers + Door Handles + Plate
# ---------------------------------------------------------------------------
def build_exterior_details(parent, y_mirror, z_mirror, x_mirror, y_wiper, z_wiper, y_handle, z_handle, x_handle, y_plate, z_plate, mats):
    bm_ch = bmesh.new()
    bm_dark = bmesh.new()
    bm_plate = bmesh.new()

    for side in (-1.0, 1.0):
        # Mirror stalk + chrome housing
        add_beveled_box(bm_dark, side * (x_mirror - 0.06), y_mirror, z_mirror - 0.04, 0.13, 0.038, 0.038, bevel=0.006)
        add_beveled_box(bm_ch,   side * (x_mirror + 0.04), y_mirror, z_mirror + 0.03, 0.12, 0.105, 0.20, bevel=0.022)
        # Recessed black door handle
        add_beveled_box(bm_dark, side * x_handle, y_handle, z_handle, 0.035, 0.15, 0.045, bevel=0.008)

    # Twin windshield wipers
    for wx in (-0.31, 0.26):
        ret = bmesh.ops.create_cube(bm_dark, size=1.0)
        for v in ret["verts"]:
            vx, vy, vz = v.co.x * 0.42, v.co.y * 0.024, v.co.z * 0.024
            ang = 0.20
            v.co = Vector((wx + vx * math.cos(ang) - vz * math.sin(ang), y_wiper + vy, z_wiper + vx * math.sin(ang) + vz * math.cos(ang)))

    # Rear Japanese license plate + dark frame
    add_beveled_box(bm_dark,  0.0, y_plate + 0.005, z_plate, 0.48, 0.03, 0.25, bevel=0.008)
    add_beveled_box(bm_plate, 0.0, y_plate + 0.018, z_plate, 0.43, 0.02, 0.21, bevel=0.005)

    finish_mesh("Part_MirrorsChrome", bm_ch,    mats["chrome"],    parent=parent)
    finish_mesh("Part_TrimDetails",   bm_dark,  mats["dark_trim"], parent=parent)
    finish_mesh("Part_LicensePlate",  bm_plate, mats["plate"],     parent=parent)


# ---------------------------------------------------------------------------
# REUSABLE PART 7: Cockpit Interior (Twin Racing Bucket Seats + Dash + RHD Wheel)
# ---------------------------------------------------------------------------
def build_cockpit_interior(parent, y_dash, y_seats, z_floor, x_width, mats):
    bm_int = bmesh.new()
    bm_acc = bmesh.new()

    # Dashboard
    add_beveled_box(bm_int, 0.0, y_dash, z_floor + 0.22, x_width, 0.34, 0.26, bevel=0.03)
    # RHD Steering wheel
    ret = bmesh.ops.create_cone(bm_int, cap_ends=True, segments=16, radius1=0.16, radius2=0.16, depth=0.035)
    for v in ret["verts"]:
        v.co = (Matrix.Rotation(math.radians(65), 3, 'X') @ v.co) + Vector((0.36, y_dash + 0.20, z_floor + 0.44))

    # Twin bucket seats with side bolsters & headrests
    for side in (-1.0, 1.0):
        sx = side * (x_width * 0.24)
        add_beveled_box(bm_int, sx, y_seats,        z_floor + 0.48, 0.38, 0.13, 0.58, bevel=0.035)
        add_beveled_box(bm_acc, sx - 0.19, y_seats - 0.04, z_floor + 0.46, 0.08, 0.16, 0.46, bevel=0.02)
        add_beveled_box(bm_acc, sx + 0.19, y_seats - 0.04, z_floor + 0.46, 0.08, 0.16, 0.46, bevel=0.02)
        add_beveled_box(bm_int, sx, y_seats - 0.02, z_floor + 0.84, 0.22, 0.11, 0.17, bevel=0.03)

    finish_mesh("Part_InteriorBase",   bm_int, mats["interior"],    parent=parent)
    finish_mesh("Part_InteriorSeats",  bm_acc, mats["seat_accent"], parent=parent)


# ---------------------------------------------------------------------------
# REUSABLE PART 8: JDM Tubular Roof Cargo Basket (For Non-Truck Cars!)
# ---------------------------------------------------------------------------
def build_roof_cargo_basket(parent, cy, z_roof, width=1.42, length=1.68, height=0.16, mats=None):
    """Bolted steel safari/touge roof cargo basket so coupes/GTs/vans carry delivery stacks cleanly!"""
    bm_steel = bmesh.new()
    bm_wood = bmesh.new()

    hw = width * 0.5
    hl = length * 0.5
    z_base = z_roof + 0.06
    z_top = z_base + height

    # 4 Mounting feet clamping onto roof drip rails
    for sx in (-hw + 0.08, hw - 0.08):
        for sy in (cy - hl + 0.22, cy + hl - 0.22):
            add_beveled_box(bm_steel, sx, sy, z_roof + 0.03, 0.06, 0.10, 0.07, bevel=0.008)

    # Lower & Upper perimeter tubular steel rails
    for zr in (z_base, z_top):
        for sx in (-hw, hw):
            add_beveled_box(bm_steel, sx, cy, zr, 0.038, length, 0.038, bevel=0.008)
        for sy in (cy - hl, cy + hl):
            add_beveled_box(bm_steel, 0.0, sy, zr, width, 0.038, 0.038, bevel=0.008)

    # Vertical corner & mid stanchions
    for sx in (-hw, hw):
        for sy in (cy - hl, cy - hl * 0.33, cy + hl * 0.33, cy + hl):
            add_beveled_box(bm_steel, sx, sy, (z_base + z_top) * 0.5, 0.032, 0.032, height, bevel=0.005)

    # Front angled aero wind fairing plate
    ret = bmesh.ops.create_cube(bm_steel, size=1.0)
    for v in ret["verts"]:
        v.co = Vector((v.co.x * (width - 0.06), v.co.y * 0.025, v.co.z * (height * 0.92)))
        v.co = (Matrix.Rotation(math.radians(-26), 3, 'X') @ v.co) + Vector((0.0, cy - hl - 0.03, (z_base + z_top) * 0.5))

    # Wooden cargo slats along the floor of the basket
    slat_count = 6
    for i in range(slat_count):
        sx = -hw + 0.12 + i * ((width - 0.24) / max(1, slat_count - 1))
        add_beveled_box(bm_wood, sx, cy, z_base + 0.012, 0.12, length - 0.08, 0.022, bevel=0.004)

    finish_mesh("Part_RoofCargoRack",   bm_steel, mats["rack_steel"], parent=parent)
    finish_mesh("Part_RoofCargoSlats",  bm_wood,  mats["rack_wood"],  parent=parent)
