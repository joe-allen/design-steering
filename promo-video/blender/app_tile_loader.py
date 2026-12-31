"""Loading animation for app_tile_v2.blend: the ox draws itself in the middle of an empty panel.

Four seconds, then it repeats. Everything else in the window stays still.
Run (opens its own background Blender, separate from any open window):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python app_tile_loader.py
Writes app_tile_loader.blend. Options after "--":  --out DIR
"""
import argparse
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--out", default=str(HERE))
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

PX = 0.005                  # as in app_tile_v2.py: 1 screenshot pixel = 5 mm
SIZE = 430                  # ox size in screenshot pixels
RADIUS = 5.2                # line radius in screenshot pixels
FPS = 24
LAST = 4 * FPS              # 4 seconds
DRAW = (1, 77)              # frames: draws for about 3.2 s, then holds the finished ox

bpy.ops.wm.open_mainfile(filepath=str(HERE / "app_tile_v2.blend"))
scene = bpy.context.scene
panel = bpy.data.objects["Panel"]

# ---------- empty the main panel ----------
for ob in list(panel.children_recursive):
    bpy.data.objects.remove(ob)
for name in ("Chat Preview", "Comment Pins"):
    c = bpy.data.collections[name]
    assert not c.objects, f"{name} still has objects"
    bpy.data.collections.remove(c)
bpy.data.orphans_purge(do_recursive=True)

# ---------- the ox, one line per stroke ----------
col = bpy.data.collections.new("Loader")
bpy.data.collections["App Window Tile"].children.link(col)
ink = bpy.data.materials["Ink"]
front = min(v.co.y for v in panel.data.vertices)
middle = sum((Vector(v.co) for v in panel.data.vertices), Vector()) / len(panel.data.vertices)

logo = bpy.data.objects.new("Loader logo (move me)", None)
logo.empty_display_size = 0.3
logo.parent = panel
logo.location = (middle.x, front - RADIUS * PX * 0.7, middle.z)
col.objects.link(logo)


def stroke_points(d, step=0.25, cut=1.3):
    """SVG path (M and C only) -> evenly spaced points, with sharp corners slightly rounded."""
    n = [float(t) for t in re.findall(r"-?\d*\.?\d+(?:e-?\d+)?", d)]
    p = [Vector(n[i:i + 2]) for i in range(0, len(n), 2)]
    segs = [[a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + e * t ** 3
             for t in (j / 100 for j in range(101))]
            for a, b, c, e in (p[i:i + 4] for i in range(0, len(p) - 1, 3))]
    pts = list(segs[0])
    for s in segs[1:]:
        if (pts[-1] - pts[-2]).angle(s[1] - s[0]) > math.radians(25):
            corner = s[0]
            while len(pts) > 2 and (pts[-1] - corner).length < cut:
                pts.pop()
            k = next(i for i, q in enumerate(s) if (q - corner).length >= cut)
            a, b = pts[-1], s[k]
            pts += [a * (1 - t) ** 2 + corner * 2 * t * (1 - t) + b * t * t
                    for t in (j / 12 for j in range(1, 12))]
            pts += s[k:]
        else:
            pts += s[1:]
    run = [0.0]
    for a, b in zip(pts, pts[1:]):
        run.append(run[-1] + (b - a).length)
    count, out, i = round(run[-1] / step), [], 1
    for k in range(count + 1):
        at = run[-1] * k / count
        while i < len(run) - 1 and run[i] < at:
            i += 1
        out.append(pts[i - 1].lerp(pts[i], min(1, (at - run[i - 1]) / max(1e-9, run[i] - run[i - 1]))))
    return out, run[-1]


paths = [stroke_points(el.get("d"))
         for el in ET.parse(HERE / "logo.svg").iter("{http://www.w3.org/2000/svg}path")]
xs, ys = [q.x for p, _ in paths for q in p], [q.y for p, _ in paths for q in p]
cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
unit = SIZE / 92 * PX

bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=RADIUS * PX)
sphere = bpy.context.object
ball = sphere.data
ball.name = "Loader round end"
ball.materials.append(ink)
ball.shade_smooth()
bpy.data.objects.remove(sphere)


# one animated value on the logo empty, 0 = blank and 1 = finished, moves everything else
logo["Draw"] = 0.0
logo.id_properties_ui("Draw").update(min=0.0, max=1.0, description="How much of the ox is drawn")


def follow(target, path, index, expression):
    """Work a value out from the logo's Draw property."""
    d = target.driver_add(path, index).driver
    v = d.variables.new()
    v.name = "draw"
    v.targets[0].id = logo
    v.targets[0].data_path = '["Draw"]'
    d.expression = expression


total = sum(length for _, length in paths)
done = 0.0
for n, (pts, length) in enumerate(paths, 1):
    part = f"(draw - {done / total:.5f}) / {length / total:.5f}"     # 0 to 1 along this stroke
    part = f"min(1, max(0, {part}))"
    done += length
    cu = bpy.data.curves.new(f"Loader stroke {n}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution = RADIUS * PX, 8
    cu.bevel_factor_mapping_end = "SPLINE"
    cu.materials.append(ink)
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for a, q in zip(sp.points, pts):
        a.co = ((q.x - cx) * unit, 0, (cy - q.y) * unit, 1)
    sp.use_smooth = True
    ob = bpy.data.objects.new(cu.name, cu)
    ob.parent = logo
    col.objects.link(ob)

    cu.use_path, cu.path_duration = True, 100   # children ride along the path
    cu.use_path_follow = False
    follow(cu, "bevel_factor_end", -1, part)
    follow(cu, "eval_time", -1, f"100 * {part}")
    tip = bpy.data.objects.new(f"Loader tip {n}", ball)
    tip.parent = ob                             # the moving round end
    start = bpy.data.objects.new(f"Loader start {n}", ball)
    start.parent = logo                         # the round end where the line begins
    start.location = sp.points[0].co[:3]
    for o in (tip, start):
        col.objects.link(o)
        for axis in range(3):
            follow(o, "scale", axis, f"1 if {part} > 0.0001 else 0")

# ---------- timing: two keyframes, blank and finished ----------
for f, v in ((DRAW[0], 0.0), (DRAW[1], 1.0)):
    logo["Draw"] = v
    logo.keyframe_insert('["Draw"]', frame=f)
curve = next(fc for layer in logo.animation_data.action.layers for strip in layer.strips
             for bag in strip.channelbags for fc in bag.fcurves)
for k in curve.keyframe_points:
    k.interpolation, k.easing = "SINE", "EASE_IN_OUT"

scene.frame_start, scene.frame_end = 1, LAST
scene.render.fps = FPS
scene.sync_mode = "FRAME_DROP"                  # keep it at 4 seconds even if the view is slow
scene.render.filepath = "//app_tile_loader"

# ---------- open ready to play: camera view, with the scene's own lights ----------
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.region_3d.view_perspective = "CAMERA"
            space.shading.type = "MATERIAL"
            space.shading.use_scene_lights = True
            space.shading.use_scene_world = True
            space.overlay.show_overlays = False

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(Path(args.out).resolve() / "app_tile_loader.blend"))
print("DONE")
