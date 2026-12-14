# spawn_hole — origin = floor center, 1.6 x 0.3 x 1.6 (y -0.05 → 0.25). A monster burrow torn through the floor:
# broken slabs heaved up around the rim, rubble, a scorched funnel down to glowing depths (Emissive_Burrow) and
# glowing cracks running out across the floor.
import math
import random


def ring_surface(L, prof, mat, segs=18, name='funnel'):
    """Open surface of revolution (no caps) through [(radius, y), ...]."""
    def fn(u, v):
        k = v * (len(prof) - 1)
        i = min(int(k), len(prof) - 2)
        f = k - i
        r = prof[i][0] * (1 - f) + prof[i + 1][0] * f
        y = prof[i][1] * (1 - f) + prof[i + 1][1] * f
        a = u * 2 * math.pi
        return (math.cos(a) * r, y, math.sin(a) * r)
    return L.surface(fn, segs, len(prof) - 1, mat=mat, wrap_u=True, name=name)


def build(L):
    rng = random.Random(9)
    # funnel walls: rock rim -> scorched throat -> glowing floor
    ring_surface(L, [(0.7, 0.0), (0.62, 0.03), (0.52, 0.02), (0.44, -0.005)], 'Rock', name='funnel')
    ring_surface(L, [(0.44, -0.005), (0.38, -0.025), (0.33, -0.04)], 'Soot', name='throat')
    L.cyl(0.34, 0.01, at=(0, -0.045, 0), mat='Emissive_Burrow', segs=18, name='glow')
    for k in range(9):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0.05, 0.3)
        L.ico(rng.uniform(0.035, 0.06), at=(math.cos(a) * r, -0.03, math.sin(a) * r), scale=(1, 0.4, 1),
              mat='Soot' if k % 3 == 0 else 'Emissive_Burrow', sub=1, jitter=0.3, seed=k, name='pit_rock')
    # heaved floor slabs around the rim (irregular, a few gaps, some cracked in two)
    n = 12
    for k in range(n):
        if k in (3, 8):
            continue
        a = (k + rng.uniform(-0.25, 0.25)) / n * 2 * math.pi
        r = 0.56 + rng.uniform(-0.04, 0.06)
        w = rng.uniform(0.2, 0.34)
        d = rng.uniform(0.22, 0.32)
        tilt = rng.uniform(20, 50)
        ca, sa = math.cos(a), math.sin(a)
        lift = math.sin(math.radians(tilt)) * d * 0.5
        L.box((w, 0.07, d), at=(ca * r, 0.035 + lift * 0.9, sa * r),
              rot=(tilt, -math.degrees(a) + 90, rng.uniform(-12, 12)), mat='Stone', bevel=0.015, segs=1, uv=1.5,
              name='slab')
        if k % 4 == 1:
            L.box((w * 0.5, 0.06, d * 0.5), at=(ca * (r + 0.2), 0.03, sa * (r + 0.2)),
                  rot=(rng.uniform(5, 15), -math.degrees(a) + 90 + rng.uniform(-30, 30), 0), mat='Stone', bevel=0.012,
                  segs=1, uv=1.5, name='shard')
    # rubble
    for k in range(14):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0.66, 0.78)
        L.ico(rng.uniform(0.035, 0.07), at=(math.cos(a) * r, 0.02, math.sin(a) * r), scale=(1, 0.6, 1), mat='Rock', sub=1,
              jitter=0.25, seed=20 + k, flat_bottom=-0.02, name='rubble')
    # glowing cracks radiating out across the floor (between the slabs)
    for k in range(7):
        a = (k + 0.5) / 7 * 2 * math.pi
        pts = []
        r = 0.5
        ang = a
        for i in range(5):
            pts.append((math.cos(ang) * r, 0.008, math.sin(ang) * r))
            r += rng.uniform(0.05, 0.08)
            ang += rng.uniform(-0.15, 0.15)
        L.tube(pts, 0.012, mat='Emissive_Burrow', segs=4, radii=[0.02, 0.016, 0.012, 0.008, 0.004], name='crack')
