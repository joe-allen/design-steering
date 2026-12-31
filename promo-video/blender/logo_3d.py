"""logo.svg as a 3D sculpture: each stroke becomes a round tube, rendered with Cycles.

Run (opens its own background Blender, separate from any open window):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python logo_3d.py
Options after "--":  --out DIR   --scale PERCENT   --samples N   --front (flat check view)
"""
import argparse
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import bpy
from mathutils import Vector, geometry

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--out", default=str(HERE))
ap.add_argument("--scale", type=int, default=100)
ap.add_argument("--samples", type=int, default=256)
ap.add_argument("--front", action="store_true", help="only render an orthographic front check")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
OUT = Path(args.out).resolve()

UNIT = 0.1          # 1 SVG unit = 0.1 m, so the logo is about 9 m tall
STEP = 0.25         # spacing of points along a stroke, in SVG units
SIZE = 92.0         # SVG viewBox

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------- read the SVG ----------
def bezier_segments(d):
    """Absolute M/C path data -> list of cubic segments."""
    tokens = re.findall(r"[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?", d)
    assert {t for t in tokens if t.isalpha()} <= {"M", "C"}, "only M and C are supported"
    n = [float(t) for t in tokens if not t.isalpha()]
    pts = [Vector((n[i], n[i + 1])) for i in range(0, len(n), 2)]
    return [pts[i:i + 4] for i in range(0, len(pts) - 1, 3)]


def sample(segments):
    """Evenly spaced points, plus the indices where the stroke turns sharply."""
    pts, corners = [segments[0][0]], []
    for k, (a, b, c, e) in enumerate(segments):
        fine = [a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + e * t ** 3
                for t in (i / 200 for i in range(201))]
        length = sum((q - p).length for p, q in zip(fine, fine[1:]))
        n = max(2, round(length / STEP))
        done, i = 0.0, 1
        for p, q in zip(fine, fine[1:]):
            done += (q - p).length
            if i < n and done >= length * i / n:
                pts.append(q)
                i += 1
        pts.append(e)
        if k + 1 < len(segments):
            out = segments[k + 1][1] - e
            if (e - c).length and out.length and (e - c).angle(out) > math.radians(25):
                corners.append(len(pts) - 1)
    return pts, corners


strokes = []
for el in ET.parse(HERE / "logo.svg").iter("{http://www.w3.org/2000/svg}path"):
    pts, corners = sample(bezier_segments(el.get("d")))
    strokes.append(dict(name=el.get("id"), pts=pts, corners=corners,
                        radius=float(el.get("stroke-width")) / 2, z=[0.0] * len(pts)))

# ---------- where lines cross, pass one over the other ----------
crossings = []
for si, s in enumerate(strokes):
    for ti in range(si, len(strokes)):
        t = strokes[ti]
        for i in range(len(s["pts"]) - 1):
            a, b = s["pts"][i], s["pts"][i + 1]
            for j in range(i + 12 if si == ti else 0, len(t["pts"]) - 1):
                c = t["pts"][j]
                if abs(a.x - c.x) > 1 or abs(a.y - c.y) > 1:
                    continue
                if geometry.intersect_line_line_2d(a, b, c, t["pts"][j + 1]):
                    crossings.append((si, i, ti, j))
visits = sorted([(si, i, n) for n, (si, i, _, _) in enumerate(crossings)] +
                [(ti, j, n) for n, (_, _, ti, j) in enumerate(crossings)])
level, up = {}, 1
for si, i, n in visits:         # alternate over / under along the line
    side = -level[n] if n in level else up
    level.setdefault(n, side)
    up = -side
    s = strokes[si]
    reach = 5.0                 # length of the ramp either side, in SVG units
    for k in range(max(0, i - int(reach / STEP)), min(len(s["pts"]), i + int(reach / STEP) + 1)):
        w = 0.5 + 0.5 * math.cos(math.pi * (k - i) * STEP / reach)
        lift = side * s["radius"] * 1.02 * w
        if abs(lift) > abs(s["z"][k]):
            s["z"][k] = lift
print("CROSSINGS", len(crossings))
for s in strokes:               # soften the joins between neighbouring ramps
    for _ in range(3):
        z = s["z"]
        s["z"] = [sum(z[max(0, k - 2):k + 3]) / len(z[max(0, k - 2):k + 3]) for k in range(len(z))]


# ---------- build ----------
def material(name, color, rough, **inputs):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    for key, value in inputs.items():
        b.inputs[key.replace("_", " ")].default_value = value
    return m


black = material("Logo black", (0.006, 0.006, 0.007), 0.28, Coat_Weight=0.6, Coat_Roughness=0.08)
paper = material("Backdrop", (0.84, 0.79, 0.71), 0.9)
bottom = max(p.y + s["radius"] for s in strokes for p in s["pts"])


def place(p, z):
    """SVG point -> world: x right, height up, depth towards the viewer (-Y)."""
    return Vector(((p.x - SIZE / 2) * UNIT, -z * UNIT, (bottom - p.y) * UNIT))


root = bpy.data.objects.new("Logo", None)
scene.collection.objects.link(root)
for s in strokes:
    cu = bpy.data.curves.new(s["name"], "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = s["radius"] * UNIT
    cu.bevel_resolution = 10
    cu.materials.append(black)
    ends = [0, *s["corners"], len(s["pts"]) - 1]
    for a, b in zip(ends, ends[1:]):
        sp = cu.splines.new("POLY")
        sp.points.add(b - a)
        for k in range(a, b + 1):
            sp.points[k - a].co = (*place(s["pts"][k], s["z"][k]), 1)
        sp.use_smooth = True
    ob = bpy.data.objects.new(s["name"], cu)
    ob.parent = root
    scene.collection.objects.link(ob)
    for n, k in enumerate(ends):    # round caps and round joins, as in the SVG
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=s["radius"] * UNIT,
                                             location=place(s["pts"][k], s["z"][k]))
        ball = bpy.context.object
        ball.name = f"{s['name']} round {n}"
        ball.data.materials.append(black)
        ball.data.shade_smooth()
        ball.parent = root

# ---------- studio ----------
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (1, 1, 1, 1)
bg.inputs[1].default_value = 1.0 if args.front else 0.35

cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
scene.collection.objects.link(cam)
scene.camera = cam
centre = Vector((0, 0, (bottom - SIZE / 2) * UNIT))
r = scene.render
if args.front:
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = SIZE * UNIT
    cam.location = centre + Vector((0, -30, 0))
    cam.rotation_euler = (math.pi / 2, 0, 0)
    r.resolution_x = r.resolution_y = 920
else:
    # floor curving up into a wall
    prof = [(-40, 0), (5, 0)] + [(5 + 6 * math.sin(a), 6 - 6 * math.cos(a))
                                 for a in (math.pi / 2 * i / 24 for i in range(1, 25))] + [(11, 45)]
    me = bpy.data.meshes.new("Backdrop")
    me.from_pydata([(x, y, z) for y, z in prof for x in (-60, 60)], [],
                   [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)])
    me.shade_smooth()
    me.materials.append(paper)
    scene.collection.objects.link(bpy.data.objects.new("Backdrop", me))

    def area(name, loc, size, power, color=(1, 1, 1)):
        li = bpy.data.lights.new(name, "AREA")
        li.size, li.energy, li.color = size, power, color
        ob = bpy.data.objects.new(name, li)
        ob.location = loc
        ob.rotation_euler = (centre - ob.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(ob)

    area("Key", (-11, -10, 15), 4, 3600, (1, 0.94, 0.86))
    area("Fill", (14, -12, 7), 9, 700, (0.88, 0.94, 1))
    area("Back", (6, 7, 16), 1.5, 3800, (1, 0.96, 0.9))    # throws the outline onto the floor
    cam.data.lens = 84
    cam.location = (9.5, -24, 8.5)
    cam.rotation_euler = (centre + Vector((-0.1, 0, -0.55)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    r.resolution_x = r.resolution_y = 1600

r.resolution_percentage = args.scale
r.engine = "CYCLES"
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as e:
    print("GPU unavailable, using CPU:", e)
scene.view_settings.view_transform = "Standard" if args.front else "AgX"

name = "logo_3d_front_check" if args.front else "logo_3d"
r.filepath = str(OUT / f"{name}.png")
if not args.front:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / f"{name}.blend"))
bpy.ops.render.render(write_still=True)
