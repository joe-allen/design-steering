"""screen-1.png as a soft 3D tile, version 2: macOS-style window corners and neutral colours.

Only the stoplights, the Figma dots and the numbered pins are coloured.
The window, panel, card and chat window have live "Corner radius" and "Soft edge" modifiers.

Run (opens its own background Blender, separate from any open window):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python app_tile_v2.py
Options after "--":  --out DIR   --scale PERCENT   --samples N   --view hero|front|side
Positions below are in screenshot pixels (x right, y down), so they can be read off screen-1.png.
"""
import argparse
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--out", default=str(HERE))
ap.add_argument("--scale", type=int, default=100)
ap.add_argument("--samples", type=int, default=160)
ap.add_argument("--view", choices=["hero", "front", "side"], default="hero")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
OUT = Path(args.out).resolve()

PX = 0.005                  # 1 screenshot pixel = 5 mm, so the tile is about 6.4 m wide
W, H = 1284, 928            # screenshot size
CORNER = 18                 # window corner radius in screenshot pixels
DEPTH = 100                 # window thickness, front to back
FONT = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def world(x, y, z):
    """Screenshot pixel + height off the tile's middle -> x right, z up, front facing -Y."""
    return Vector(((x - W / 2) * PX, -z * PX, (H - y) * PX))


# ---------- organisation ----------
def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(c)
    return c


TILE = collection("App Window Tile")
COL = {n: collection(n, TILE) for n in
       ("Window", "Sidebar", "Main Panel", "Chat Preview", "Comment Pins")}
STUDIO = collection("Studio")

root = bpy.data.objects.new("App Window (move me)", None)
root.empty_display_type = "ARROWS"
TILE.objects.link(root)


def add(name, data, at, col, parent=None):
    ob = bpy.data.objects.new(name, data)
    COL[col].objects.link(ob)
    ob.parent = parent or root
    here = world(*at)
    ob.location = here - (Vector(parent["home"]) if parent else Vector())
    ob["home"] = here
    return ob


# ---------- materials ----------
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


def material(name, hexcolor, rough=0.5, soft=0.12):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    rgb = (*srgb(hexcolor), 1)
    m.diffuse_color = rgb                       # colour in Solid view too
    for key, value in {"Base Color": rgb, "Roughness": rough, "Subsurface Weight": soft,
                       "Subsurface Scale": 0.12, "Subsurface Radius": (1, 1, 1), "Sheen Weight": 0.25,
                       "Sheen Roughness": 0.4}.items():
        b.inputs[key].default_value = value
    return m


white = material("Window white", "FAFAFA")
panel_grey = material("Panel grey", "D6D6D6")
puff_white = material("Bubble white", "FFFFFF")
chat_grey = material("Chat background", "E8E8E8")
dark = material("Card dark", "222222", 0.42, 0)
ink = material("Ink", "262626", 0.4, 0)
text_grey = material("Text grey", "8E8E8E", soft=0)
light_grey = material("Text light grey", "C6C6C6", soft=0)
link_grey = material("Link grey", "5A5A5A", soft=0)
pin_blue = material("Pin blue", "1E82EE", 0.38)
prompt_grey = material("Prompt grey", "D2D2D2")
red, yellow, green = (material(f"Traffic {n}", h, 0.35) for n, h in
                      (("red", "EE3B2F"), ("yellow", "FAAE0A"), ("green", "22AE2E")))
figma = [material(f"Sync {n}", h, 0.38) for n, h in
         (("orange", "F2562B"), ("purple", "A259FF"), ("green", "19C97C"))]


# ---------- the cushion ----------
def cushion(name, box, corner, height, mat, col, on=None, parent=None, sink=0.5, dome=0.0,
            power=2.2, detail=(10, 12)):
    """Puffy rounded rectangle. box = left, top, right, bottom. `on` = surface it rests on.

    Returns the object; its .surface function is kept in SURF so other cushions can sit on it.
    """
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    r = min(corner, min(w, h) / 2 * 0.998)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    base = (lambda x, y: on(x, y) + height * 0.15) if on else (lambda x, y: 0.0)

    def puff(x, y):
        qx, qy = abs(x - cx) - (w / 2 - r), abs(y - cy) - (h / 2 - r)
        out = math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0)
        t = min(max(out / r, 0), 1)             # 0 on the plateau, 1 at the rim
        t = 1 if t > 1 - 1e-6 else t            # front and back meet exactly at the rim
        bulge = (1 - min(1, abs((x - cx) / (w / 2))) ** 2.5) * (1 - min(1, abs((y - cy) / (h / 2))) ** 2.5)
        return (1 - t ** power) ** (1 / power), bulge

    def top(x, y):
        p, b = puff(x, y)
        return base(x, y) + height * p + dome * b * p

    def bottom(x, y):
        p, b = puff(x, y)
        return base(x, y) - (height * p + dome * b * p) * (1 if on is None else sink)

    rings, arc = detail
    nx = max(1, min(60, round((w - 2 * r) / 14)))
    ny = max(1, min(60, round((h - 2 * r) / 14)))
    ix, iy = w / 2 - r, h / 2 - r

    def outline(rad):
        pts = []
        for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for i in range(arc + 1):
                a = math.pi / 2 * (q + i / arc)
                pts.append((cx + sx * ix + rad * math.cos(a), cy + sy * iy + rad * math.sin(a)))
            n = nx if q % 2 == 0 else ny        # straight side to the next corner
            for i in range(1, n):
                f = 1 - 2 * i / n
                pts.append((cx + f * ix, cy + iy + rad) if q == 0 else
                           (cx - ix - rad, cy + f * iy) if q == 1 else
                           (cx - f * ix, cy - iy - rad) if q == 2 else
                           (cx + ix + rad, cy - f * iy))
        return pts

    bm = bmesh.new()
    origin = world(cx, cy, base(cx, cy))
    for surf in (top, bottom):
        def vert(p):
            return bm.verts.new(world(*p, surf(*p)) - origin)
        loops = [[vert(p) for p in outline(r * math.cos(math.pi / 2 * k / rings))]
                 for k in range(rings + 1)]
        grid = [[vert((cx - ix + 2 * ix * i / nx, cy - iy + 2 * iy * j / ny)) for i in range(nx + 1)]
                for j in range(ny + 1)]
        for a, b in zip(loops, loops[1:]):
            for i in range(len(a)):
                j = (i + 1) % len(a)
                bm.faces.new((a[i], a[j], b[j], b[i]))
        for a, b in zip(grid, grid[1:]):
            for i in range(nx):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    ob = add(name, me, (cx, cy, base(cx, cy)), col, parent)
    SURF[ob.name] = top
    return ob


SURF = {}


def slab(name, box, corner, height, mat, col, on=None, parent=None, soft=0.8):
    """Flat-faced window shape: a plain box whose rounding is two live Bevel modifiers.

    Without `on` it is centred front to back and `height` is half its depth.
    """
    x0, y0, x1, y1 = box
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    base = on(cx, cy) if on else 0.0
    front, back = height * PX, (height if on is None else height * 0.5) * PX
    w, h = (x1 - x0) / 2 * PX, (y1 - y0) / 2 * PX
    bm = bmesh.new()
    v = [bm.verts.new((x, y, z)) for y in (-front, back) for x, z in ((-w, -h), (w, -h), (w, h), (-w, h))]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        bm.faces.new([v[i] for i in f])
    weight = bm.edges.layers.float.new("bevel_weight_edge")
    for i in range(4):                          # the four corners seen from the front
        bm.edges.get((v[i], v[i + 4]))[weight] = 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    ob = add(name, me, (cx, cy, base), col, parent)
    for title, limit, width, segments in (("Corner radius", "WEIGHT", corner, 16),
                                          ("Soft edge", "ANGLE", corner * soft, 10)):
        m = ob.modifiers.new(title, "BEVEL")
        m.limit_method, m.width, m.segments = limit, width * PX, segments
        m.harden_normals = True
    SURF[ob.name] = lambda x, y: base + height
    return ob


def pill(name, x, y, length, thick, mat, col, on, height=None):
    """A line of text drawn as a soft bar, on top of object `on`."""
    thick *= 1.2
    return cushion(name, (x, y - thick / 2, x + length, y + thick / 2), thick, height or thick * 0.4,
                   mat, col, SURF[on.name], on)


def ball(name, x, y, radius, mat, col, on, height=None, power=2.2):
    return cushion(name, (x - radius, y - radius, x + radius, y + radius), radius,
                   height or radius * 0.8, mat, col, SURF[on.name], on,
                   power=power)


font = bpy.data.fonts.load(FONT) if Path(FONT).exists() else None


def label(name, text, x, y, size, mat, col, on, align="CENTER", depth=3.0):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = text
    if font:
        cu.font = font
    cu.size = size * PX
    cu.align_x, cu.align_y = align, "CENTER"
    cu.extrude = depth * PX
    cu.bevel_depth = size * 0.022 * PX
    cu.bevel_resolution = 4
    cu.materials.append(mat)
    ob = add(name, cu, (x, y, SURF[on.name](x, y) + depth * 0.4), col, on)
    # lie flat on the curved surface under the middle of the text
    top = SURF[on.name]
    mx = x + (size * 2 if align == "LEFT" else 0)
    right = (world(mx + 9, y, top(mx + 9, y)) - world(mx - 9, y, top(mx - 9, y))).normalized()
    up = (world(mx, y - 9, top(mx, y - 9)) - world(mx, y + 9, top(mx, y + 9))).normalized()
    out = right.cross(up).normalized()
    ob.rotation_euler = Matrix((right, out.cross(right), out)).transposed().to_euler()
    return ob


# ---------- window ----------
body = slab("Window body", (0, 0, W, H), CORNER, DEPTH / 2, white, "Window")
for i, (n, m) in enumerate((("red", red), ("yellow", yellow), ("green", green))):
    ball(f"Traffic light {n}", 81 + 54 * i, 68, 21, m, "Window", body)

# ---------- sidebar ----------
c = "Sidebar"


def bull(x, y, size, radius):
    """The logo's strokes as one tube, lying on the window."""
    cu = bpy.data.curves.new("Logo bull", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius * PX
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    cu.materials.append(ink)
    k = size / 92
    top = SURF[body.name]
    mid = (x + size / 2, y + size / 2)
    home = world(*mid, top(*mid))
    for el in ET.parse(HERE / "logo.svg").iter("{http://www.w3.org/2000/svg}path"):
        n = [float(t) for t in re.findall(r"-?\d*\.?\d+(?:e-?\d+)?", el.get("d"))]
        p = [Vector(n[i:i + 2]) for i in range(0, len(n), 2)]
        pts = [p[0]]
        for i in range(0, len(p) - 1, 3):
            a, b, d, e = p[i:i + 4]
            pts += [a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + d * 3 * t * t * (1 - t) + e * t ** 3
                    for t in (j / 14 for j in range(1, 15))]
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for q, v in zip(sp.points, pts):
            px, py = x + v.x * k, y + v.y * k
            q.co = (*(world(px, py, top(px, py) + radius * 0.6) - home), 1)
        sp.use_smooth = True
    return add("Logo bull", cu, (*mid, top(*mid)), c, body)


bull(52, 128, 112, 2.7)
label("App name", "Design\nSteering", 163, 182, 25, ink, c, body, "LEFT")

for title, y, rows in (("Projects", 420, (72, 104, 92)), ("Critiques", 610, (142, 160, 128))):
    pill(f"{title} heading", 70, y, 104, 19, ink, c, body)
    label(f"{title} add", "+", 232, y, 34, ink, c, body)
    for i, length in enumerate(rows):
        pill(f"{title} item {i + 1}", 70, y + 42 + 38 * i, length, 16, text_grey, c, body)
ball("Settings", 82, 806, 13, text_grey, c, body)

# ---------- main panel ----------
c = "Main Panel"
panel = slab("Panel", (276, 46, 1238, 882), 12, 14, panel_grey, c, SURF[body.name], body)
pill("Page title", 318, 124, 330, 30, ink, c, panel)
pill("Page subtitle", 318, 182, 440, 18, text_grey, c, panel)


def button(name, x0, x1, mat=puff_white):
    return cushion(name, (x0, 98, x1, 150), 14, 15, mat, c, SURF[panel.name], panel)


b = button("Button download", 772, 908)
pill("Download label", 794, 124, 48, 15, ink, c, b)
for i in range(3):
    ball(f"Download dot {i + 1}", 862 + 13 * i, 124, 4.5, ink, c, b)
b = button("Button sync", 922, 1046)
pill("Sync label", 942, 124, 48, 15, ink, c, b)
for i, (dx, dy) in enumerate(((0, -8), (16, -8), (0, 8))):
    ball(f"Sync dot {i + 1}", 1006 + dx, 124 + dy, 7.5, figma[i], c, b)
b = button("Button reply", 1060, 1162, chat_grey)
pill("Reply label", 1084, 124, 54, 15, text_grey, c, b)
pill_bar = cushion("Scrollbar", (1198, 98, 1214, 290), 8, 9, text_grey, c, SURF[panel.name], panel)

ball("Comment checkbox", 330, 790, 11, puff_white, c, panel)
pill("Comment number", 352, 790, 50, 18, link_grey, c, panel)
pill("Comment line 1", 414, 790, 560, 18, ink, c, panel)
pill("Comment line 2", 320, 824, 480, 18, ink, c, panel)

# ---------- chat preview ----------
c = "Chat Preview"
card = slab("Preview card", (314, 216, 1166, 758), 12, 16, dark, c, SURF[panel.name], panel)
chat = slab("Chat window", (350, 248, 1130, 728), 12, 14, chat_grey, c, SURF[card.name], card)
pill("Chat title", 416, 284, 150, 18, ink, c, chat)
ball("Chat sparkle", 388, 284, 12, ink, c, chat)
label("Chat close", "×", 1088, 283, 36, ink, c, chat)
beta = cushion("Beta tag", (992, 268, 1066, 300), 16, 9, puff_white, c, SURF[chat.name], chat)
pill("Beta label", 1011, 284, 36, 10, text_grey, c, beta)
for i in range(3):
    ball(f"Chat tab {i + 1}", 388, 338 + 40 * i, 10, ink if i == 0 else light_grey, c, chat)


def bubble(name, box, mat=puff_white, corner=16, height=16):
    return cushion(name, box, corner, height, mat, c, SURF[chat.name], chat)


b = bubble("Bubble welcome", (420, 316, 690, 362))
pill("Welcome text", 444, 339, 222, 13, text_grey, c, b)
b = bubble("Bubble intro", (420, 376, 1100, 490), corner=18, height=18)
pill("Intro text 1", 448, 404, 620, 13, text_grey, c, b)
pill("Intro text 2", 448, 433, 400, 13, text_grey, c, b)
pill("Intro link", 862, 433, 190, 13, link_grey, c, b)
pill("Intro text 3", 448, 462, 500, 13, text_grey, c, b)
for i, (x0, x1, y) in enumerate(((420, 690, 526), (708, 1010, 526), (420, 764, 576), (782, 1074, 576))):
    b = bubble(f"Prompt {i + 1}", (x0, y - 19, x1, y + 19), prompt_grey, 19, 14)
    ball(f"Prompt {i + 1} sparkle", x0 + 24, y, 7, link_grey, c, b)
    pill(f"Prompt {i + 1} text", x0 + 42, y, x1 - x0 - 66, 11, link_grey, c, b)
b = bubble("Bubble question", (850, 614, 1100, 668), ink, 16, 18)
pill("Question text", 880, 641, 190, 14, puff_white, c, b)
pill("Thinking text", 424, 684, 210, 16, text_grey, c, chat)

# ---------- numbered comment pins ----------
c = "Comment Pins"
for n, x, y, on in ((196, 868, 540, chat), (197, 1066, 612, chat), (198, 668, 672, chat)):
    rim = ball(f"Pin {n} rim", x, y, 37, puff_white, c, on, 26, 4.5)
    pin = ball(f"Pin {n}", x, y, 31, pin_blue, c, rim, 9, 3.5)
    label(f"Pin {n} number", str(n), x, y, 27, puff_white, c, pin, depth=1.5)

# ---------- studio ----------
def studio(name, data, loc=(0, 0, 0)):
    ob = bpy.data.objects.new(name, data)
    ob.location = loc
    STUDIO.objects.link(ob)
    return ob


wd = bpy.data.worlds.new("World")
scene.world = wd
wd.use_nodes = True
bg = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (1, 1, 1, 1)
bg.inputs[1].default_value = 0.6

prof = [(-40, 0), (4, 0)] + [(4 + 5 * math.sin(a), 5 - 5 * math.cos(a))
                             for a in (math.pi / 2 * i / 24 for i in range(1, 25))] + [(9, 40)]
me = bpy.data.meshes.new("Backdrop")
me.from_pydata([(x, y, z) for y, z in prof for x in (-50, 50)], [],
               [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)])
me.shade_smooth()
me.materials.append(material("Backdrop grey", "BDBDBD", 0.9, 0))
studio("Backdrop", me)

centre = Vector((0, 0, H / 2 * PX))
root.location.z = 0.02


def aim(ob, at):
    ob.rotation_euler = (at - ob.location).to_track_quat("-Z", "Y").to_euler()


def area(name, loc, size, power, color):
    li = bpy.data.lights.new(name, "AREA")
    li.size, li.energy, li.color = size, power, color
    aim(studio(name, li, loc), centre)


area("Key light", (-7, -7, 10), 3.5, 1500, (1, 1, 1))
area("Fill light", (9, -9, 4), 7, 420, (1, 1, 1))
area("Rim light", (5, 4.5, 9), 2.5, 800, (1, 1, 1))

cam = studio("Camera", bpy.data.cameras.new("Camera"))
scene.camera = cam
cam.data.lens = 88
if args.view == "hero":
    root.rotation_euler = (math.radians(-5), 0, math.radians(24))
    cam.location = (0, -19.5, 5.4)
elif args.view == "side":
    cam.location = (-15, -9, 5)
else:
    cam.location = (0, -20, centre.z)
aim(cam, centre + Vector((0, 0, -0.05)))

r = scene.render
r.resolution_x, r.resolution_y = 2000, 1600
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
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = 0.08
scene.view_settings.look = "AgX - Medium High Contrast"

name = "app_tile_v2" if args.view == "hero" else f"app_tile_v2_{args.view}_check"
r.filepath = str(OUT / f"{name}.png")
if args.view == "hero":
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / f"{name}.blend"))
bpy.ops.render.render(write_still=True)
print("DONE", len(TILE.all_objects), "objects")
