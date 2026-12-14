# BEDROCK VAULT — shared Blender helpers for the procedural model scripts (Blender 4.0, headless).
#
# AUTHORING SPACE = glTF / Three.js space: meters, +Y up, FRONT = +Z. Every helper below takes positions,
# sizes and rotations in that space, so model code reads exactly like docs/MODELS.md. Each part object gets
# matrix_world = TO_BLENDER @ local, where TO_BLENDER rotates +90° about X (glTF (x,y,z) → Blender (x,-z,y)):
# glTF +Y up → Blender +Z up, glTF +Z front → Blender −Y front. The glTF exporter (+Y up) undoes exactly
# that rotation, so the GLB comes out in the authored coordinates with the origin at (0,0,0) = the pivot.
#
#   reset()                       empty scene
#   mat(name)                     material from PALETTE (Principled BSDF; Emissive_* glow)
#   box / cyl / cone / sphere / ico / torus / lathe / loft / prism / tube / grid_surface   → part objects
#   finish(name)                  apply modifiers, join every part into one mesh object named `name`
#   export_glb(obj, path)         GLB with embedded JPEG textures, +Y up, only that object
#
# Textures are generated with numpy (≤ 256 px, tileable) and packed into the GLB; UVs are box / cylinder
# projected at world scale (tiles per meter) so texel density matches across parts.

import bpy
import bmesh
import math
import os
import sys
import random
import numpy as np
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
MODELS_DIR = os.path.join(ROOT, 'assets', 'models')
PREVIEW_DIR = os.path.join(HERE, 'previews')

TO_BLENDER = Matrix.Rotation(math.radians(90.0), 4, 'X')
D2R = math.pi / 180.0


# ----------------------------------------------------------------------------------------------- scene
def reset():
    bpy.ops.wm.read_homefile(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.objects):
        for b in list(coll):
            coll.remove(b)
    _tex_cache.clear()
    random.seed(7)


def all_parts():
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


# ----------------------------------------------------------------------------------------------- color
def _s2l(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_srgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def hex_lin(h):
    r, g, b = hex_srgb(h)
    return (_s2l(r), _s2l(g), _s2l(b), 1.0)


# ----------------------------------------------------------------------------------------------- textures
_tex_cache = {}


def _vnoise(w, h, cx, cy, rng):
    """Tileable smooth value noise in [0,1], shape (h, w)."""
    g = rng.random((cy, cx))
    xs = np.arange(w) * cx / w
    ys = np.arange(h) * cy / h
    x0 = np.floor(xs).astype(int)
    y0 = np.floor(ys).astype(int)
    fx = xs - x0
    fy = ys - y0
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    x1 = (x0 + 1) % cx
    y1 = (y0 + 1) % cy
    x0 %= cx
    y0 %= cy
    a = g[np.ix_(y0, x0)]
    b = g[np.ix_(y0, x1)]
    c = g[np.ix_(y1, x0)]
    d = g[np.ix_(y1, x1)]
    fx = fx[None, :]
    fy = fy[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(w, h, cx, cy, octaves=4, seed=0, persistence=0.5):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w))
    amp, tot = 1.0, 0.0
    for i in range(octaves):
        acc += amp * _vnoise(w, h, cx * 2 ** i, cy * 2 ** i, rng)
        tot += amp
        amp *= persistence
    return acc / tot


def _lerp_col(a, b, t):
    a = np.array(hex_srgb(a) if isinstance(a, str) else a)
    b = np.array(hex_srgb(b) if isinstance(b, str) else b)
    t = np.clip(t, 0, 1)[..., None]
    return a * (1 - t) + b * t


def _image(name, rgb):
    """rgb: (h, w, 3) sRGB floats 0..1, row 0 = top. Returns a packed bpy image."""
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), dtype=np.float32)
    px[..., :3] = np.clip(rgb[::-1], 0, 1)  # Blender rows go bottom → top
    img.pixels.foreach_set(px.ravel())
    img.file_format = 'JPEG'
    img.pack()
    return img


def tex_wood(name, light='#9b6b3f', dark='#4a2e18', planks=0, seed=1, size=256):
    """Grain runs along U (image x). planks>0 adds that many plank seams across V."""
    w = h = size
    warp = fbm(w, h, 2, 6, 3, seed)
    streak = fbm(w, h, 1, 40, 3, seed + 1)
    yy = np.arange(h)[:, None] / h
    rings = 0.5 + 0.5 * np.sin((yy * 14 + warp * 3.0) * 2 * np.pi)
    rings = rings ** 3
    t = 0.55 * streak + 0.45 * rings
    rgb = _lerp_col(dark, light, 0.25 + 0.75 * t)
    knots = fbm(w, h, 3, 3, 2, seed + 2)
    rgb *= (0.85 + 0.15 * np.clip((knots - 0.3) * 3, 0, 1))[..., None]
    if planks:
        ph = h // planks
        rng = np.random.default_rng(seed + 3)
        for i in range(planks):
            rgb[i * ph:(i + 1) * ph] *= rng.uniform(0.82, 1.08)
            rgb[i * ph:i * ph + 2] *= 0.35   # dark seam
            rgb[i * ph + 2:i * ph + 3] *= 0.7
        # nail heads near both ends of each plank
        for i in range(planks):
            for x in (int(w * 0.06), int(w * 0.56)):
                y = i * ph + ph // 2
                rgb[y - 2:y + 2, x - 2:x + 2] = (0.22, 0.21, 0.2)
    return _image(name, rgb)


def tex_metal(name, base='#3c3d42', light='#5d5f66', rust='#6b3a1e', rust_amt=0.18, seed=2, size=256):
    w = h = size
    n = fbm(w, h, 4, 4, 5, seed)
    fine = fbm(w, h, 32, 32, 2, seed + 1)
    rgb = _lerp_col(base, light, 0.2 + 0.6 * n + 0.2 * fine)
    r = fbm(w, h, 6, 6, 4, seed + 2)
    rmask = np.clip((r - (1 - rust_amt)) * 6, 0, 1)
    rgb = rgb * (1 - rmask[..., None]) + np.array(hex_srgb(rust)) * (0.7 + 0.5 * fine[..., None]) * rmask[..., None]
    # scratches
    rng = np.random.default_rng(seed + 5)
    for _ in range(40):
        x, y = rng.integers(0, w), rng.integers(0, h)
        L = rng.integers(8, 40)
        ang = rng.uniform(0, np.pi)
        for k in range(L):
            xi = int(x + k * np.cos(ang)) % w
            yi = int(y + k * np.sin(ang)) % h
            rgb[yi, xi] = rgb[yi, xi] * 0.6 + 0.4 * np.array(hex_srgb(light)) * 1.3
    return _image(name, rgb)


def tex_paint(name, color, chip='#34343a', seed=3, size=256):
    w = h = size
    n = fbm(w, h, 4, 4, 4, seed)
    grime = fbm(w, h, 2, 3, 3, seed + 1)
    rgb = np.array(hex_srgb(color))[None, None, :] * (0.86 + 0.2 * n[..., None])
    rgb *= (0.8 + 0.2 * (1 - grime[..., None] ** 2))
    chips = fbm(w, h, 10, 10, 3, seed + 2)
    cm = np.clip((chips - 0.74) * 10, 0, 1)[..., None]
    rgb = rgb * (1 - cm) + np.array(hex_srgb(chip)) * (0.9 + 0.3 * n[..., None]) * cm
    # streaks of dirt running down (V)
    s = fbm(w, h, 24, 1, 2, seed + 3)
    rgb *= (0.92 + 0.08 * s[..., None])
    return _image(name, rgb)


def tex_hazard(name, seed=4, size=128, period=64):
    w = h = size
    xx, yy = np.meshgrid(np.arange(w), np.arange(h))
    stripe = ((xx + yy) % period) < period // 2
    rgb = np.where(stripe[..., None], np.array(hex_srgb('#f2b51c')), np.array(hex_srgb('#1a1716')))
    n = fbm(w, h, 8, 8, 3, seed)
    wear = np.clip((n - 0.72) * 8, 0, 1)[..., None]
    rgb = rgb * (1 - wear) + np.array(hex_srgb('#55565a')) * wear
    rgb *= (0.85 + 0.2 * fbm(w, h, 16, 16, 2, seed + 1))[..., None]
    return _image(name, rgb)


def tex_bricks(name, seed=5, size=256, rows=4, cols=2, base='#6d625a', dark='#3b332e', mortar='#24201d'):
    w = h = size
    rng = np.random.default_rng(seed)
    n = fbm(w, h, 8, 8, 4, seed)
    rgb = np.zeros((h, w, 3))
    rh = h // rows
    cw = w // cols
    for r in range(rows):
        off = (cw // 2) * (r % 2)
        for c in range(cols + 1):
            x0 = c * cw - off
            tone = rng.uniform(0.0, 1.0)
            col = _lerp_col(dark, base, tone * np.ones(1))[0]
            for xs in range(max(0, x0), min(w, x0 + cw)):
                rgb[r * rh:(r + 1) * rh, xs] = col
    rgb *= (0.75 + 0.45 * n)[..., None]
    m = np.zeros((h, w), bool)
    for r in range(rows):
        m[r * rh:r * rh + 4] = True
        off = (cw // 2) * (r % 2)
        for c in range(cols + 1):
            x = (c * cw - off) % w
            m[r * rh:(r + 1) * rh, max(0, x - 2):x + 2] = True
    rgb[m] = np.array(hex_srgb(mortar)) * (0.8 + 0.4 * n[m])[:, None]
    soot = fbm(w, h, 2, 2, 3, seed + 9)
    rgb *= (0.75 + 0.25 * soot)[..., None]
    return _image(name, rgb)


def tex_rock(name, a='#2e2a28', b='#5a514a', seed=6, size=256):
    w = h = size
    n = fbm(w, h, 6, 6, 5, seed)
    f = fbm(w, h, 40, 40, 2, seed + 1)
    rgb = _lerp_col(a, b, 0.15 + 0.85 * n) * (0.85 + 0.25 * f)[..., None]
    return _image(name, rgb)


def tex_leather(name, seed=7, size=128):
    w = h = size
    n = fbm(w, h, 6, 6, 4, seed)
    f = fbm(w, h, 48, 48, 2, seed + 1)
    rgb = _lerp_col('#2a170c', '#6a4026', 0.2 + 0.6 * n) * (0.85 + 0.2 * f)[..., None]
    return _image(name, rgb)


def tex_canvas(name, a='#8e2a1c', b='#d9c49a', seed=8, size=128, stripes=2):
    w = h = size
    xx = np.arange(w)[None, :].repeat(h, 0)
    s = ((xx * stripes * 2) // w) % 2 == 0
    rgb = np.where(s[..., None], np.array(hex_srgb(a)), np.array(hex_srgb(b)))
    weave = fbm(w, h, 64, 64, 1, seed)
    n = fbm(w, h, 4, 4, 3, seed + 1)
    rgb = rgb * (0.82 + 0.12 * weave[..., None] + 0.12 * n[..., None])
    return _image(name, rgb)


def tex_tread(name, seed=9, size=128, cells=8):
    """Diamond tread plate."""
    w = h = size
    xx, yy = np.meshgrid(np.arange(w), np.arange(h))
    cw = w / cells
    u = (xx % cw) / cw - 0.5
    v = (yy % cw) / cw - 0.5
    odd = ((xx // cw + yy // cw) % 2) == 0
    a = np.where(odd, u + v, u - v)
    b = np.where(odd, u - v, u + v)
    bump = (np.abs(a) < 0.09) & (np.abs(b) < 0.36)
    n = fbm(w, h, 4, 4, 4, seed)
    rgb = _lerp_col('#2f3136', '#4d5057', 0.2 + 0.6 * n)
    rgb[bump] = rgb[bump] * 1.55
    return _image(name, rgb)


def tex_coals(name, seed=10, size=128):
    w = h = size
    n = fbm(w, h, 6, 6, 4, seed)
    rgb = _lerp_col('#2a0a02', '#ffd27a', np.clip((n - 0.35) * 2.2, 0, 1) ** 1.5)
    return _image(name, rgb)


def tex_flute(name, size=128):
    """1D profile along U for the drill flutes: dark groove → bright steel blade edge."""
    u = np.arange(size) / size
    ridge = (0.5 + 0.5 * np.cos(2 * np.pi * u)) ** 1.4
    t = np.clip((ridge - 0.45) / 0.3, 0, 1)
    t = t * t * (3 - 2 * t)
    row = _lerp_col('#141519', '#a9b1b9', t)
    rgb = np.repeat(row[None, :, :], 8, 0)
    n = fbm(size, 8, 16, 1, 2, 3)
    rgb *= (0.9 + 0.15 * n)[..., None]
    return _image(name, rgb)


def texture(kind):
    if kind in _tex_cache:
        return _tex_cache[kind]
    fn = {
        'wood': lambda: tex_wood('T_wood', seed=11),
        'planks': lambda: tex_wood('T_planks', '#a2703f', '#4b2f17', planks=4, seed=12),
        'wood_dark': lambda: tex_wood('T_wood_dark', '#6a4527', '#2a190c', seed=13),
        'planks_dark': lambda: tex_wood('T_planks_dark', '#73492a', '#2b1a0d', planks=4, seed=14),
        'iron': lambda: tex_metal('T_iron', seed=21),
        'iron_rusty': lambda: tex_metal('T_iron_rusty', '#3a3431', '#5a524c', rust_amt=0.35, seed=22),
        'paint_piston': lambda: tex_paint('T_paint_piston', '#c9822f', seed=31),
        'paint_drill': lambda: tex_paint('T_paint_drill', '#3f7cc4', seed=32),
        'paint_laser': lambda: tex_paint('T_paint_laser', '#2c2a36', chip='#55525e', seed=33),
        'paint_red': lambda: tex_paint('T_paint_red', '#8e2a1c', seed=34),
        'hazard': lambda: tex_hazard('T_hazard'),
        'bricks': lambda: tex_bricks('T_bricks'),
        'rock': lambda: tex_rock('T_rock'),
        'leather': lambda: tex_leather('T_leather'),
        'canvas': lambda: tex_canvas('T_canvas'),
        'tread': lambda: tex_tread('T_tread'),
        'coals': lambda: tex_coals('T_coals'),
        'flute': lambda: tex_flute('T_flute'),
    }[kind]
    _tex_cache[kind] = fn()
    return _tex_cache[kind]


# ----------------------------------------------------------------------------------------------- materials
# name: (base color, metallic, roughness, texture kind or None, emission color or None, emission strength)
PALETTE = {
    'Wood':         ('#8a5a33', 0.0, 0.78, 'wood', None, 0),
    'WoodPlank':    ('#8a5a33', 0.0, 0.80, 'planks', None, 0),
    'WoodDark':     ('#4f3320', 0.0, 0.82, 'wood_dark', None, 0),
    'WoodPlankDark': ('#4f3320', 0.0, 0.82, 'planks_dark', None, 0),
    'Iron':         ('#3c3d42', 0.55, 0.55, 'iron', None, 0),
    'IronRusty':    ('#3a3431', 0.5, 0.65, 'iron_rusty', None, 0),
    'IronBlack':    ('#232427', 0.5, 0.6, None, None, 0),
    'Steel':        ('#9aa2aa', 0.7, 0.4, None, None, 0),
    'SteelDark':    ('#5c636b', 0.6, 0.45, None, None, 0),
    'Brass':        ('#c99a3c', 0.7, 0.38, None, None, 0),
    'Copper':       ('#b8693a', 0.7, 0.42, None, None, 0),
    'Leather':      ('#4a2c1a', 0.0, 0.75, 'leather', None, 0),
    'Rope':         ('#9c8256', 0.0, 0.9, None, None, 0),
    'Stone':        ('#6d625a', 0.0, 0.92, 'bricks', None, 0),
    'Rock':         ('#4a423c', 0.0, 0.95, 'rock', None, 0),
    'Hazard':       ('#f2b51c', 0.25, 0.55, 'hazard', None, 0),
    'PaintPiston':  ('#c9822f', 0.35, 0.5, 'paint_piston', None, 0),
    'PaintDrill':   ('#3f7cc4', 0.35, 0.5, 'paint_drill', None, 0),
    'PaintLaser':   ('#2c2a36', 0.45, 0.42, 'paint_laser', None, 0),
    'PaintRed':     ('#8e2a1c', 0.2, 0.6, 'paint_red', None, 0),
    'Tread':        ('#3a3c42', 0.6, 0.5, 'tread', None, 0),
    'DrillSteel':   ('#9aa2aa', 0.65, 0.38, 'flute', None, 0),
    'Rubber':       ('#1c1b1b', 0.0, 0.9, None, None, 0),
    'Canvas':       ('#8e2a1c', 0.0, 0.9, 'canvas', None, 0),
    'GaugeFace':    ('#e6dcc2', 0.0, 0.5, None, None, 0),
    'Soot':         ('#141212', 0.0, 0.95, None, None, 0),
    'Paper':        ('#d8c9a3', 0.0, 0.9, None, None, 0),
    'Gold':         ('#f0b840', 0.8, 0.3, None, None, 0),
    'GlassDark':    ('#1a1d22', 0.2, 0.1, None, None, 0),
    'Water':        ('#0d1a1f', 0.0, 0.05, None, None, 0),
    'PaintYellow':  ('#e8a817', 0.2, 0.55, None, None, 0),
    'PaintBlack':   ('#18171a', 0.2, 0.6, None, None, 0),
    'Cloth':        ('#3d5a4a', 0.0, 0.95, None, None, 0),
    'Emissive_Coals':     ('#3a0f04', 0.0, 0.9, 'coals', '#ff6a1a', 2.2),
    'Emissive_Glass':     ('#ffd9a0', 0.0, 0.2, None, '#ffb347', 1.8),
    'Emissive_Lens':      ('#ffd0f6', 0.0, 0.1, None, '#ff4ae0', 2.5),
    'Emissive_Crystal':   ('#b4d4f2', 0.0, 0.25, None, '#78b8ff', 0.55),
    'Emissive_Indicator': ('#ffcf80', 0.0, 0.3, None, '#ffb347', 1.8),
    'Emissive_Energy':    ('#e070d8', 0.0, 0.35, None, '#ff4ae0', 1.1),
    'Emissive_Gold':      ('#ffcf5a', 0.8, 0.3, None, '#ffb020', 0.35),
    'Emissive_Ore':       ('#9fe8f0', 0.0, 0.2, None, '#5ef2ff', 1.4),
    'Emissive_Pad':       ('#ffcf80', 0.0, 0.3, None, '#ffb347', 1.5),
    'Emissive_Slot':      ('#e6eeff', 0.0, 0.3, None, '#c4d8ff', 1.3),
    'Emissive_Rune':      ('#ffe2a8', 0.6, 0.3, None, '#ffc35a', 0.9),
    'Emissive_Gem':       ('#f4f8ff', 0.0, 0.08, None, '#ffffff', 0.6),
    'Emissive_Eyes':      ('#ffd060', 0.0, 0.3, None, '#ff8a20', 3.0),
    'Emissive_Wraith':    ('#9ad8ff', 0.0, 0.3, None, '#7fd4ff', 1.6),
    'Emissive_Burrow':    ('#ff6a2a', 0.0, 0.8, None, '#ff4a1a', 1.4),
    'Emissive_Blade':     ('#bfe8ff', 0.6, 0.2, None, '#5ab8ff', 1.2),
    'Emissive_Ember':     ('#ff8a3c', 0.4, 0.4, None, '#ff5a1a', 1.8),
    'Emissive_Sun':       ('#ffe7a0', 0.7, 0.3, None, '#ffc040', 1.6),
}


def mat(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    col, metal, rough, tex, emit, strength = PALETTE[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = hex_lin(col)
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    if tex:
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = texture(tex)
        tn.location = (-400, 200)
        nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
    if emit:
        bsdf.inputs['Emission Color'].default_value = hex_lin(emit)
        bsdf.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = hex_lin(col)
    return m


# ----------------------------------------------------------------------------------------------- UVs
def uv_box(bm, scale=2.0, grain=None, offset=None):
    """World-scale box projection (scale = texture tiles per meter). grain = axis index (0 x, 1 y, 2 z)
    that U should follow when the face allows it (wood grain along the board)."""
    uvl = bm.loops.layers.uv.verify()
    ox, oy = offset if offset else (random.random(), random.random())
    bm.normal_update()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        a, b = [(2, 1), (0, 2), (0, 1)][ax]
        if grain is not None and grain == b:
            a, b = b, a
        for l in f.loops:
            co = l.vert.co
            l[uvl].uv = (co[a] * scale + ox, co[b] * scale + oy)


def uv_cyl(bm, axis=1, tiles_u=1.0, scale_v=2.0, grain_along_axis=False, cap_scale=None):
    """Cylindrical projection about `axis` (through the local origin); caps get planar UVs."""
    uvl = bm.loops.layers.uv.verify()
    bm.normal_update()
    a1, a2 = [(1, 2), (2, 0), (0, 1)][axis]
    ox, oy = random.random(), random.random()
    cs = cap_scale if cap_scale is not None else scale_v
    for f in bm.faces:
        n = f.normal
        if abs(n[axis]) > 0.85:
            for l in f.loops:
                co = l.vert.co
                l[uvl].uv = (co[a1] * cs + ox, co[a2] * cs + oy)
            continue
        angs = []
        for l in f.loops:
            co = l.vert.co
            angs.append(math.atan2(co[a2], co[a1]))
        if max(angs) - min(angs) > math.pi:
            angs = [x + 2 * math.pi if x < 0 else x for x in angs]
        for l, ang in zip(f.loops, angs):
            u = ang / (2 * math.pi) * tiles_u + ox
            v = l.vert.co[axis] * scale_v + oy
            l[uvl].uv = (v, u) if grain_along_axis else (u, v)


# ----------------------------------------------------------------------------------------------- parts
def auto_smooth(me, angle, smooth=True):
    """Blender 4.0 auto smooth; 4.1+ (incl. the bpy module, 5.x) marks sharp edges by angle instead."""
    if hasattr(me, 'use_auto_smooth'):
        me.use_auto_smooth = True
        me.auto_smooth_angle = angle
    elif smooth and hasattr(me, 'set_sharp_from_angle'):
        me.set_sharp_from_angle(angle=angle)


def _mtx(at=(0, 0, 0), rot=(0, 0, 0)):
    return Matrix.LocRotScale(Vector(at), Euler([r * D2R for r in rot], 'XYZ'), None)


def make_part(bm, material, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, segs=2, smooth=True, angle=40,
              name='part', recalc=True, bevel_angle=35):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    auto_smooth(me, angle * D2R, smooth)
    for m_ in (material if isinstance(material, (list, tuple)) else [material]):
        me.materials.append(mat(m_) if isinstance(m_, str) else m_)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world = TO_BLENDER @ _mtx(at, rot)
    if bevel > 0:
        md = ob.modifiers.new('Bevel', 'BEVEL')
        md.width = bevel
        md.segments = segs
        md.limit_method = 'ANGLE'
        md.angle_limit = bevel_angle * D2R
        md.harden_normals = smooth
        md.use_clamp_overlap = True
    return ob


def _xf(bm, M):
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)


AXIS_ROT = {  # rotate a +Z-aligned primitive onto the given axis
    'z': Matrix.Identity(4),
    'y': Matrix.Rotation(-math.pi / 2, 4, 'X'),
    'x': Matrix.Rotation(math.pi / 2, 4, 'Y'),
}
AXIS_IDX = {'x': 0, 'y': 1, 'z': 2}


def box(size, at=(0, 0, 0), rot=(0, 0, 0), mat='Iron', bevel=0.015, segs=2, uv=2.0, grain=None,
        smooth=True, taper=None, name='box'):
    """size = (w, h, d). taper=(sx, sz) scales the TOP face (y+) for trapezoid shapes."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if taper and v.co.y > 0:
            v.co.x *= taper[0]
            v.co.z *= taper[1]
    uv_box(bm, uv, grain)
    return make_part(bm, mat, at, rot, bevel, segs, smooth, name=name)


def cyl(r, h, at=(0, 0, 0), axis='y', rot=(0, 0, 0), mat='Iron', r2=None, segs=16, bevel=0.0, bsegs=2,
        caps=True, uv_tiles=1.0, uv_v=2.0, grain_axis=False, smooth=True, name='cyl'):
    """Cylinder / truncated cone centered at `at`, length h along `axis`; r2 = radius at the + end."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r,
                          radius2=r if r2 is None else r2, depth=h)
    uv_cyl(bm, 2, uv_tiles, uv_v, grain_axis)
    _xf(bm, AXIS_ROT[axis])
    return make_part(bm, mat, at, rot, bevel, bsegs, smooth, name=name)


def sphere(r, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat='Iron', segs=16, rings=10, smooth=True,
           name='sphere', hemi=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    if hemi:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
        edges = [e for e in bm.edges if e.is_boundary]
        if edges:
            bmesh.ops.contextual_create(bm, geom=edges)
    _xf(bm, AXIS_ROT['y'])
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    uv_box(bm, 2.0)
    return make_part(bm, mat, at, rot, 0, 2, smooth, name=name)


def ico(r, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat='Rock', sub=1, jitter=0.15, seed=0,
        smooth=False, flat_bottom=None, name='ico'):
    """Faceted rock / coal lump. flat_bottom = local y below which verts are clamped."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    rng = random.Random(seed)
    for v in bm.verts:
        k = 1.0 + rng.uniform(-jitter, jitter)
        v.co = Vector((v.co.x * scale[0] * k, v.co.y * scale[1] * k, v.co.z * scale[2] * k))
        if flat_bottom is not None and v.co.y < flat_bottom:
            v.co.y = flat_bottom
    uv_box(bm, 2.0)
    return make_part(bm, mat, at, rot, 0, 2, smooth, angle=30, name=name)


def torus(R, r, at=(0, 0, 0), axis='y', rot=(0, 0, 0), mat='Iron', segs=16, ring=8, arc=360.0,
          scale_minor=(1, 1), smooth=True, name='torus'):
    """Ring of major radius R in the plane ⟂ axis. scale_minor stretches the tube section (radial, axial)."""
    bm = bmesh.new()
    full = abs(arc - 360.0) < 1e-6
    nU = segs if full else segs + 1
    grid = []
    for i in range(nU):
        a = (arc * D2R) * i / segs
        row = []
        for j in range(ring):
            b = 2 * math.pi * j / ring
            rr = R + r * scale_minor[0] * math.cos(b)
            row.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), r * scale_minor[1] * math.sin(b))))
        grid.append(row)
    for i in range(segs if full else segs):
        i2 = (i + 1) % nU
        for j in range(ring):
            j2 = (j + 1) % ring
            bm.faces.new((grid[i][j], grid[i2][j], grid[i2][j2], grid[i][j2]))
    if not full:
        bm.faces.new(list(reversed(grid[0])))
        bm.faces.new(grid[-1])
    uv_box(bm, 3.0)
    _xf(bm, AXIS_ROT[axis])
    return make_part(bm, mat, at, rot, 0, 2, smooth, name=name)


def lathe(profile, at=(0, 0, 0), axis='y', rot=(0, 0, 0), mat='Iron', segs=16, smooth=True, uv_tiles=1.0,
          uv_v=2.0, grain_axis=False, angle=40, name='lathe'):
    """Revolve [(radius, height), ...] (bottom → top) about the axis. radius 0 at an end closes it to a point;
    otherwise ends are capped with n-gons."""
    bm = bmesh.new()
    rings = []
    for (rad, y) in profile:
        if rad <= 1e-6:
            rings.append([bm.verts.new((0, 0, y))])
        else:
            rings.append([bm.verts.new((rad * math.cos(2 * math.pi * i / segs), rad * math.sin(2 * math.pi * i / segs), y))
                          for i in range(segs)])
    for a, b in zip(rings[:-1], rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(segs):
            i2 = (i + 1) % segs
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[i2]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[i2], b[0]))
            else:
                bm.faces.new((a[i], a[i2], b[i2], b[i]))
    if len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))
    if len(rings[-1]) > 1:
        bm.faces.new(rings[-1])
    uv_cyl(bm, 2, uv_tiles, uv_v, grain_axis)
    _xf(bm, AXIS_ROT[axis])
    return make_part(bm, mat, at, rot, 0, 2, smooth, angle=angle, name=name)


def loft(sections, mat='Iron', at=(0, 0, 0), rot=(0, 0, 0), cap=True, closed=True, smooth=True, angle=40,
         uv=2.0, bevel=0.0, name='loft'):
    """Bridge a list of rings (each a list of N (x, y, z) points, same winding)."""
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in sec] for sec in sections]
    N = len(sections[0])
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(N if closed else N - 1):
            i2 = (i + 1) % N
            bm.faces.new((a[i], a[i2], b[i2], b[i]))
    if cap and closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    uv_box(bm, uv)
    return make_part(bm, mat, at, rot, bevel, 2, smooth, angle=angle, name=name)


def prism(poly, depth, at=(0, 0, 0), rot=(0, 0, 0), mat='Iron', plane='xy', bevel=0.0, segs=2, uv=2.0,
          grain=None, smooth=True, name='prism'):
    """Extrude a 2D polygon (CCW). plane 'xy' extrudes along z (centered), 'zy' along x, 'xz' along y."""
    bm = bmesh.new()
    half = depth / 2.0
    back = []
    front = []
    for (u, v) in poly:
        if plane == 'xy':
            back.append(bm.verts.new((u, v, -half)))
            front.append(bm.verts.new((u, v, half)))
        elif plane == 'zy':
            back.append(bm.verts.new((-half, v, u)))
            front.append(bm.verts.new((half, v, u)))
        else:  # 'xz'
            back.append(bm.verts.new((u, -half, v)))
            front.append(bm.verts.new((u, half, v)))
    n = len(poly)
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(n):
        i2 = (i + 1) % n
        bm.faces.new((back[i], back[i2], front[i2], front[i]))
    uv_box(bm, uv, grain)
    return make_part(bm, mat, at, rot, bevel, segs, smooth, name=name)


def _frames(pts):
    """Parallel-transport frames along a polyline."""
    tans = []
    for i in range(len(pts)):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, len(pts) - 1)]
        tans.append((b - a).normalized())
    ref = Vector((0, 1, 0)) if abs(tans[0].y) < 0.9 else Vector((1, 0, 0))
    n = tans[0].cross(ref).normalized()
    out = []
    for i, t in enumerate(tans):
        if i > 0:
            n = (n - t * n.dot(t)).normalized()
        out.append((t, n, t.cross(n).normalized()))
    return out


def tube(points, r, at=(0, 0, 0), rot=(0, 0, 0), mat='Iron', segs=8, caps=True, radii=None, smooth=True,
         closed_loop=False, name='tube'):
    pts = [Vector(p) for p in points]
    fr = _frames(pts)
    bm = bmesh.new()
    rings = []
    for k, (p, (t, n, b)) in enumerate(zip(pts, fr)):
        rr = radii[k] if radii else r
        rings.append([bm.verts.new(p + (n * math.cos(2 * math.pi * i / segs) + b * math.sin(2 * math.pi * i / segs)) * rr)
                      for i in range(segs)])
    pairs = list(zip(rings[:-1], rings[1:]))
    if closed_loop:
        pairs.append((rings[-1], rings[0]))
    for a, c in pairs:
        for i in range(segs):
            i2 = (i + 1) % segs
            bm.faces.new((a[i], a[i2], c[i2], c[i]))
    if caps and not closed_loop:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    uv_box(bm, 3.0)
    return make_part(bm, mat, at, rot, 0, 2, smooth, name=name)


def surface(fn, nu, nv, mat='Iron', at=(0, 0, 0), rot=(0, 0, 0), wrap_u=False, smooth=True, angle=40,
            uvfn=None, name='surface', cap_start=None, cap_end=None):
    """Parametric grid: fn(u, v) → (x, y, z) for u, v in [0, 1]. wrap_u closes the U direction."""
    bm = bmesh.new()
    cols = nu if wrap_u else nu + 1
    grid = [[bm.verts.new(fn(i / nu, j / nv)) for i in range(cols)] for j in range(nv + 1)]
    uvl = bm.loops.layers.uv.verify()
    for j in range(nv):
        for i in range(nu):
            i2 = (i + 1) % cols if wrap_u else i + 1
            f = bm.faces.new((grid[j][i], grid[j][i2], grid[j + 1][i2], grid[j + 1][i]))
            if uvfn:
                for l, (uu, vv) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    l[uvl].uv = uvfn(uu / nu, vv / nv)
    if cap_start:
        bm.faces.new(list(reversed(grid[0])) if cap_start == 'rev' else grid[0])
    if cap_end:
        bm.faces.new(grid[-1] if cap_end != 'rev' else list(reversed(grid[-1])))
    if not uvfn:
        uv_box(bm, 2.0)
    return make_part(bm, mat, at, rot, 0, 2, smooth, angle=angle, name=name)


def raw(verts, faces, mat='Iron', at=(0, 0, 0), rot=(0, 0, 0), smooth=False, uv=2.0, bevel=0.0, name='raw'):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    uv_box(bm, uv)
    return make_part(bm, mat, at, rot, bevel, 2, smooth, name=name)


def rivet(at, normal='z', r=0.018, mat='Iron', h=0.012, segs=6):
    """Low dome rivet sitting on a surface at `at`; `normal` = outward direction: 'x','-x','y','-y','z','-z'
    or any (x, y, z) vector."""
    if isinstance(normal, str):
        sign = -1.0 if normal.startswith('-') else 1.0
        nv = [0.0, 0.0, 0.0]
        nv[AXIS_IDX[normal[-1]]] = sign
        normal = nv
    nvec = Vector(normal).normalized()
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r * 0.5, depth=h)
    bottom = [f for f in bm.faces if f.normal.z < -0.9]
    bmesh.ops.delete(bm, geom=bottom, context='FACES_ONLY')
    for v in bm.verts:
        v.co.z += h / 2
    _xf(bm, Vector((0, 0, 1)).rotation_difference(nvec).to_matrix().to_4x4())
    uv_box(bm, 2.0)
    return make_part(bm, mat, at, (0, 0, 0), 0, 2, False, name='rivet', recalc=False)


def text(body, size, at=(0, 0, 0), rot=(0, 0, 0), depth=0.02, mat='Brass', align='CENTER', name='text'):
    """Extruded text mesh (built-in font), laid in the XY plane facing +Z (authoring space)."""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.size = size
    cu.extrude = depth / 2
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.resolution_u = 3
    tmp = bpy.data.objects.new(name + '_tmp', cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    # font meshes are in XY with +Z extrusion: that is already authoring space (front = +Z)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    uv_box(bm, 2.0)
    return make_part(bm, mat, at, rot, 0, 2, False, name=name, recalc=False)


# ----------------------------------------------------------------------------------------------- finish
def _activate(ob):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def finish(name):
    parts = all_parts()
    for ob in parts:
        if ob.modifiers:
            _activate(ob)
            for md in list(ob.modifiers):
                bpy.ops.object.modifier_apply(modifier=md.name)
    if os.environ.get('BV_PARTS'):
        agg = {}
        for ob in parts:
            key = ob.name.split('.')[0]
            agg[key] = agg.get(key, 0) + sum(len(p.vertices) - 2 for p in ob.data.polygons)
        print('BVPARTS', name, sorted(agg.items(), key=lambda kv: -kv[1])[:14])
    me = bpy.data.meshes.new(name)
    if hasattr(me, 'use_auto_smooth'):
        me.use_auto_smooth = True
        me.auto_smooth_angle = 40 * D2R
    target = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(target)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for ob in parts:
        ob.select_set(True)
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()
    target = bpy.context.view_layer.objects.active
    target.name = name
    target.data.name = name
    # drop unused material slots, keep order stable
    used = set(p.material_index for p in target.data.polygons)
    if len(used) < len(target.data.materials):
        _activate(target)
        bpy.ops.object.material_slot_remove_unused()
    return target


def stats(ob):
    me = ob.data
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    # Blender (x, y, z) → glTF (x, z, -y)
    g = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
    return dict(tris=tris, verts=len(me.vertices), min=g.min(0).round(3).tolist(), max=g.max(0).round(3).tolist(),
                materials=[m.name for m in me.materials])


def export_glb(ob, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    _activate(ob)
    kw = dict(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_image_format='JPEG', export_jpeg_quality=80, export_image_quality=80,
        export_texcoords=True, export_normals=True, export_tangents=False, export_colors=False,
        export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False,
        export_extras=False, export_skins=False, export_morph=False)
    # drop options this Blender's exporter doesn't know (4.0 → 5.x renamed/removed a few)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    if 'export_vertex_color' in props and 'export_colors' not in props:
        kw['export_vertex_color'] = 'NONE'
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props})
    return os.path.getsize(path)
