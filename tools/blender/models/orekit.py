# orekit — shared builders for the ore models (ore_crystal, ore_chunk, ore_cluster).
#
# quartz(): a natural hexagonal crystal instead of a lathe cone: slightly irregular hexagon, a little taper toward the
# tip, and a real rhombohedral termination — the six tip faces meet the prism at alternating heights and the apex sits
# off-centre, so the tip shows big and small facets the way quartz / beryl do. Flat shaded: every facet catches the
# light on its own, which is what makes a crystal read as a crystal in game (and under bloom).
# All coordinates are authoring space (glTF: +Y up, front +Z), like the rest of bvlib.
import math
import random


def quartz(L, at, length, radius, tilt=0.0, yaw=0.0, mat='Emissive_Ore', seed=0, sides=6, base=-0.03,
           term=0.3, lean=0.18, irregular=0.14, taper=0.1, mid=True, name='crystal'):
    """Crystal growing along local +Y from `at` (tilt about X, then yaw about Y, degrees).
    term = share of the length that is the pointed termination; lean = apex offset (× radius);
    irregular = per-side radius jitter; taper = how much wider the base is than the shoulder."""
    rng = random.Random(seed)
    a0 = rng.uniform(0, 2 * math.pi)
    angs = [a0 + (i + rng.uniform(-0.12, 0.12)) * 2 * math.pi / sides for i in range(sides)]
    rad = [radius * (1 + rng.uniform(-irregular, irregular)) for _ in range(sides)]
    tip = length * rng.uniform(term * 0.8, term * 1.2)
    body = length - tip
    dz = tip * 0.2  # alternating shoulder heights → rhombic tip facets
    ox = rng.uniform(-lean, lean) * radius
    oz = rng.uniform(-lean, lean) * radius

    rings = []
    hs = [(base, 1 + taper)]
    if mid:
        hs.append((base + (body - base) * rng.uniform(0.42, 0.58), 1 + taper * 0.45 + rng.uniform(-0.03, 0.03)))
    for (y, k) in hs:
        rings.append([(math.cos(a) * r * k, y, math.sin(a) * r * k) for a, r in zip(angs, rad)])
    # shoulder: alternating heights, pulled a touch toward the apex side
    rings.append([(math.cos(a) * r + ox * 0.15, body + (dz if i % 2 == 0 else -dz * 0.6), math.sin(a) * r + oz * 0.15)
                  for i, (a, r) in enumerate(zip(angs, rad))])
    verts = [v for ring in rings for v in ring]
    apex = len(verts)
    verts.append((ox, length, oz))
    faces = []
    n = sides
    for k in range(len(rings) - 1):
        o0, o1 = k * n, (k + 1) * n
        for i in range(n):
            i2 = (i + 1) % n
            # split each (non-planar) side quad along a consistent diagonal → crisp facets
            faces.append((o0 + i, o1 + i2, o1 + i))
            faces.append((o0 + i, o0 + i2, o1 + i2))
    top = (len(rings) - 1) * n
    for i in range(n):
        faces.append((top + i, top + (i + 1) % n, apex))
    faces.append(tuple(reversed(range(0, n))))  # base cap (hidden inside the rock, but keeps it closed)
    # (make_part recalculates the winding of the closed shell, so the faces only need a consistent order)
    return L.raw(verts, faces, mat=mat, at=at, rot=(tilt, yaw, 0), smooth=False, name=name)


def flat_rock(L):
    """Untextured 'Rock' (the game only takes the geometry and tints it per layer, so a texture would only add
    file size and an image decode). Call before the first part: bvlib.mat() then reuses it."""
    import bpy
    if 'Rock' in bpy.data.materials:
        return
    m = bpy.data.materials.new('Rock')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = L.hex_lin('#4a423c')
    b.inputs['Roughness'].default_value = 0.95
    m.diffuse_color = L.hex_lin('#4a423c')


def lump(L, at, r, seed, scale=(1.0, 0.8, 1.0), mat='Rock', sub=1, jitter=0.2, flat_bottom=None, name='matrix'):
    """Faceted host-rock lump (the ore's matrix)."""
    rng = random.Random(seed)
    return L.ico(r, at=at, rot=(rng.uniform(-12, 12), rng.uniform(0, 360), rng.uniform(-12, 12)), scale=scale,
                 mat=mat, sub=sub, jitter=jitter, seed=seed, flat_bottom=flat_bottom, name=name)


def spray(L, centre, normal_deg, specs, seed, mat='Emissive_Ore', name='crystal'):
    """A spray of crystals out of one spot. specs = [(length, radius, extra_tilt_deg, yaw_deg, dx, dz)];
    normal_deg = (tilt, yaw) of the spray axis."""
    nt, ny = normal_deg
    for i, (ln, r, et, yw, dx, dz) in enumerate(specs):
        quartz(L, (centre[0] + dx, centre[1], centre[2] + dz), ln, r, tilt=nt + et, yaw=ny + yw, mat=mat,
               seed=seed * 31 + i, name=name)
