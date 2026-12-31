"""Animates logo_3d.blend: the tubing draws itself into the ox, then makes one slow turn.

Run (opens its own background Blender, separate from any open window):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python logo_3d_animation.py -- --frames-dir DIR
Frames go to DIR as PNGs, and existing ones are skipped, so a stopped render can resume.
When every frame is there, they are joined into logo_3d_animation.mp4.
Options after "--":  --samples N   --scale PERCENT   --only 1,50,100 (test frames, no video)
"""
import argparse
import math
import sys
import time
from bisect import bisect_right
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--frames-dir", required=True)
ap.add_argument("--samples", type=int, default=64)
ap.add_argument("--scale", type=int, default=100)
ap.add_argument("--only", default="")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
FRAMES = Path(args.frames_dir).resolve()
FRAMES.mkdir(parents=True, exist_ok=True)

FPS = 24
DRAW = (0.4, 5.9)           # seconds: the line draws itself
TURN = (3.9, 13.0)          # seconds: one full turn, starting before the drawing ends
END = 14.0                  # seconds: holds on the finished logo
LAST = round(END * FPS)

bpy.ops.wm.open_mainfile(filepath=str(HERE / "logo_3d.blend"))
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
scene = bpy.context.scene
root = bpy.data.objects["Logo"]


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)


def glide(t, ramp=0.15):
    """Constant speed with a soft start and stop."""
    t = min(1.0, max(0.0, t))
    v = 1 / (1 - ramp)
    if t < ramp:
        return v * t * t / (2 * ramp)
    if t > 1 - ramp:
        return 1 - v * (1 - t) ** 2 / (2 * ramp)
    return v * (t - ramp / 2)


# ---------- split the tubes into pieces that can be drawn one after another ----------
pieces, balls, total = [], [], 0.0
for name in ("stroke-1", "stroke-2"):
    old = bpy.data.objects[name]
    cu = old.data
    for n, sp in enumerate(cu.splines):
        pts = [Vector(p.co[:3]) for p in sp.points]
        run = [0.0]
        for a, b in zip(pts, pts[1:]):
            run.append(run[-1] + (b - a).length)
        c = bpy.data.curves.new(f"{name} part {n}", "CURVE")
        c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", cu.bevel_depth, cu.bevel_resolution
        c.bevel_factor_mapping_end = "SPLINE"
        c.materials.append(cu.materials[0])
        s = c.splines.new("POLY")
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts):
            p.co = (*q, 1)
        s.use_smooth = True
        ob = bpy.data.objects.new(c.name, c)
        ob.parent = root
        scene.collection.objects.link(ob)
        balls.append((bpy.data.objects[f"{name} round {n}"], total))
        pieces.append((ob, pts, run, total))
        total += run[-1]
    balls.append((bpy.data.objects[f"{name} round {len(cu.splines)}"], total))
    bpy.data.objects.remove(old)

tip = bpy.data.objects.new("Drawing tip", balls[0][0].data)     # rounds off the moving end
tip.parent = root
scene.collection.objects.link(tip)


# ---------- keyframes ----------
def show(ob, frame):
    """Appear at a frame."""
    for f, v in ((frame - 1, 0.0), (frame, 1.0)):
        ob.scale = (v, v, v)
        ob.keyframe_insert("scale", frame=f)


drawn = [total * glide((f / FPS - DRAW[0]) / (DRAW[1] - DRAW[0])) for f in range(LAST + 1)]
for ob, at in balls:
    show(ob, next(f for f, d in enumerate(drawn) if d > 0 and d >= at - 1e-6))
for ob, pts, run, start in pieces:
    show(ob, next(f for f, d in enumerate(drawn) if d > start))
    for f, d in enumerate(drawn):
        t = min(1.0, max(0.0, (d - start) / run[-1]))
        before = drawn[max(0, f - 1)] < start + run[-1]
        after = drawn[min(LAST, f + 1)] > start
        if before and after:
            ob.data.bevel_factor_end = t
            ob.data.keyframe_insert("bevel_factor_end", frame=f)
        if start < d <= start + run[-1]:
            i = min(bisect_right(run, d - start), len(run) - 1)
            u = (d - start - run[i - 1]) / (run[i] - run[i - 1])
            tip.location = pts[i - 1].lerp(pts[i], u)
            tip.keyframe_insert("location", frame=f)
show(tip, next(f for f, d in enumerate(drawn) if d > 0))
for f in range(LAST + 1):
    t = (f / FPS - TURN[0]) / (TURN[1] - TURN[0])
    root.rotation_euler.z = 2 * math.pi * (0.5 * glide(t, 0.3) + 0.5 * smooth(t))
    root.keyframe_insert("rotation_euler", index=2, frame=f)

# ---------- render ----------
scene.frame_start, scene.frame_end = 1, LAST
r = scene.render
r.fps = FPS
r.resolution_x = r.resolution_y = 1080
r.resolution_percentage = args.scale
r.use_persistent_data = True
r.image_settings.file_format = "PNG"
scene.cycles.samples = args.samples
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "METAL"
if not args.only:
    scene.frame_set(LAST)
    r.filepath = "//logo_3d_animation_frames/"
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "logo_3d_animation.blend"))

todo = [int(f) for f in args.only.split(",")] if args.only else range(1, LAST + 1)
for f in todo:
    path = FRAMES / f"{f:04d}.png"
    if path.exists() and not args.only:
        continue
    t0 = time.time()
    scene.frame_set(f)
    part = FRAMES / "partial.png"
    r.filepath = str(part)
    bpy.ops.render.render(write_still=True)
    part.replace(path)          # so a stopped render never leaves a half-written frame
    print(f"FRAME {f}/{LAST} {time.time() - t0:.1f}s", flush=True)

# ---------- video ----------
if not args.only:
    v = bpy.data.scenes.new("Video")
    ed = v.sequence_editor_create()
    strip = ed.strips.new_image("Frames", str(FRAMES / "0001.png"), 1, 1)
    for f in range(2, LAST + 1):
        strip.elements.append(f"{f:04d}.png")
    v.frame_start, v.frame_end = 1, LAST
    v.view_settings.view_transform = "Standard"     # the frames already have their final look
    vr = v.render
    vr.fps = FPS
    vr.resolution_x = vr.resolution_y = 1080 * args.scale // 100
    vr.image_settings.media_type = "VIDEO"
    vr.image_settings.file_format = "FFMPEG"
    vr.ffmpeg.format, vr.ffmpeg.codec = "MPEG4", "H264"
    vr.ffmpeg.constant_rate_factor = "HIGH"
    vr.filepath = str(HERE / "logo_3d_animation.mp4")
    bpy.ops.render.render(animation=True, scene=v.name)
    print("VIDEO", vr.filepath)
