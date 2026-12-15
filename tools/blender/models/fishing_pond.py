# fishing_pond — Glimmer Pond, a little glowing fishing hole against the mine's west wall (src/world/fishing.js).
# Origin = floor centre of the pond. Long axis along X, the shore you fish from toward +Z (it faces the rock).
# An oval basin (the game lays an animated water surface over it at y = WATER_Y) ringed with mossy rim stones, a short
# plank jetty reaching over the rim on the +Z side with a post and a hanging lantern, a bait bucket and a little
# stool, glowing reeds and glowcap mushrooms round the far side, lily pads with tiny glowing flowers, and a few
# glowing pebbles on the bed. Baked (buildkit.finish_building); Emissive_* stay live.
import math
import random
import buildkit as K

WATER_Y = 0.2
RX, RZ = 1.75, 1.15
MATS_EXTRA = {
    'Moss':             ('#3f5a34', 0.0, 0.95, None, 0),
    'MossDark':         ('#2c4026', 0.0, 0.95, None, 0),
    'PondBed':          ('#16302f', 0.0, 0.9, None, 0),
    'LilyPad':          ('#3f7a46', 0.0, 0.7, None, 0),
    'Reed':             ('#6a7a3a', 0.0, 0.85, None, 0),
    'Stem':             ('#e8dcc4', 0.0, 0.8, None, 0),
    'IronBlack':        ('#2a2624', 0.6, 0.5, None, 0),
    'Brass':            ('#c9973a', 0.8, 0.35, None, 0),
    'Rope':             ('#b89a6a', 0.0, 0.9, None, 0),
    'Emissive_Glowcap': ('#7fffe0', 0.0, 0.35, '#3fe8c8', 2.0),
    'Emissive_Lily':    ('#ffb8e0', 0.0, 0.35, '#ff7ac8', 1.8),
    'Emissive_Reed':    ('#ffd27a', 0.0, 0.35, '#ffb347', 2.0),
    'Emissive_Pebble':  ('#8fe8ff', 0.0, 0.2, '#3fc8f0', 1.6),
}


def ell(t, sx=1.0, sz=1.0):
    return (math.cos(t) * RX * sx, math.sin(t) * RZ * sz)


def glowcap(L, x, z, h, r, mat='Emissive_Glowcap', tilt=0.0, y0=0.0):
    L.cyl(r * 0.22, h, at=(x, y0 + h / 2, z), axis='y', r2=r * 0.16, rot=(tilt * 8, 0, tilt * 10), mat='Stem', segs=6,
          name='stem')
    top = (x + tilt * h * 0.15, y0 + h, z + tilt * h * 0.12)
    L.lathe([(0.0, 0.0), (r, 0.0), (r * 0.9, r * 0.25), (r * 0.5, r * 0.5), (0.0, r * 0.58)],
            at=(top[0], top[1] - r * 0.08, top[2]), mat=mat, segs=10, angle=60, name='cap')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    rng = random.Random(21)
    # the basin: a shallow oval dish under the water line
    def dish(u, v):
        t = -2 * math.pi * u
        r = v
        return (math.cos(t) * RX * 1.06 * r, 0.025 + (WATER_Y + 0.03 - 0.025) * r ** 3, math.sin(t) * RZ * 1.06 * r)
    L.surface(dish, 20, 4, mat='PondBed', wrap_u=True, name='basin')
    # rim stones round the oval (a gap at the jetty)
    n = 26
    for i in range(n):
        t = i / n * 2 * math.pi + rng.uniform(-0.05, 0.05)
        if abs(math.atan2(math.sin(t - math.pi / 2), math.cos(t - math.pi / 2))) < 0.32:
            continue
        x, z = ell(t, 1.1, 1.16)
        s = rng.uniform(0.2, 0.34)
        K.pebble(L, (x, 0.08 + s * 0.3, z), (s, s * rng.uniform(0.55, 0.8), s * rng.uniform(0.75, 1.0)),
                 mat='StoneWarm' if i % 3 else 'StoneDark', seed=40 + i, name='rim')
        if i % 2 == 0:
            L.sphere(s * 0.7, at=(x * 1.01, 0.1 + s * 0.62, z * 1.01), scale=(1.1, 0.32, 0.9), mat='Moss', segs=8,
                     rings=4, name='moss')
    # outer ring of small stones + moss on the floor
    for i in range(16):
        t = i / 16 * 2 * math.pi + 0.2
        if abs(math.atan2(math.sin(t - math.pi / 2), math.cos(t - math.pi / 2))) < 0.5:
            continue
        x, z = ell(t, 1.38, 1.5)
        s = rng.uniform(0.1, 0.18)
        K.pebble(L, (x, s * 0.4, z), (s, s * 0.6, s * 0.85), mat='StoneDark', seed=80 + i, name='pebble')
        L.sphere(0.22, at=(x * 0.97, 0.02, z * 0.97), scale=(1.2, 0.2, 1.0), mat='MossDark', segs=8, rings=3,
                 name='floor_moss')
    # the jetty: two stringers + planks from the shore out over the rim, posts in the water
    zj0, zj1, yj = 0.55, 2.05, 0.27
    for x in (-0.36, 0.36):
        K.beam(L, (x, yj - 0.05, zj0), (x, yj - 0.05, zj1), 0.08, 0.09, mat='TimberDark', name='stringer')
        K.beam(L, (x, -0.02, zj0 + 0.12), (x, yj - 0.05, zj0 + 0.12), 0.1, 0.1, mat='TimberDark', name='jetty_post')
    for k in range(8):
        z = zj0 + 0.08 + k * (zj1 - zj0 - 0.16) / 7
        L.box((0.92 + rng.uniform(-0.04, 0.04), 0.045, 0.17), at=(rng.uniform(-0.02, 0.02), yj, z), rot=(0, rng.uniform(-3, 3), 0),
              mat='Timber', bevel=0.01, segs=1, name='plank')
    # lantern post at the jetty's left corner
    K.beam(L, (-0.5, 0.0, zj1 - 0.05), (-0.5, 1.45, zj1 - 0.05), 0.1, 0.1, mat='TimberDark', name='lamp_post')
    K.beam(L, (-0.5, 1.4, zj1 - 0.05), (-0.5, 1.4, zj1 - 0.5), 0.07, 0.07, mat='TimberDark', name='lamp_arm')
    K.hanging_lantern(L, -0.5, 1.37, zj1 - 0.45, glass='Emissive_Window', chain=0.18, s=0.9)
    # bait bucket + stool on the shore
    K.barrel(L, 0.82, zj1 + 0.05, h=0.3, r=0.16, mat='Timber', hoop='IronBlack', lid='TimberDark')
    L.torus(0.13, 0.012, at=(0.82, 0.34, zj1 + 0.05), axis='x', arc=180, mat='IronBlack', segs=8, ring=3, name='bail')
    L.cyl(0.2, 0.05, at=(-0.95, 0.4, zj1 + 0.15), axis='y', mat='Timber', segs=10, name='stool_top')
    for k in range(3):
        a = k / 3 * 2 * math.pi
        K.beam(L, (-0.95 + math.cos(a) * 0.08, 0.38, zj1 + 0.15 + math.sin(a) * 0.08),
               (-0.95 + math.cos(a) * 0.17, 0.0, zj1 + 0.15 + math.sin(a) * 0.17), 0.035, 0.035, mat='TimberDark',
               name='stool_leg')
    # glowing reeds round the far side
    for c, (t, cnt) in enumerate(((-2.2, 7), (-1.2, 6), (-0.4, 5), (3.6, 5))):
        cx, cz = ell(t, 1.02, 1.0)
        for k in range(cnt):
            x = cx + rng.uniform(-0.25, 0.25)
            z = cz + rng.uniform(-0.18, 0.18)
            h = rng.uniform(0.55, 1.0)
            lean = (rng.uniform(-8, 8), 0, rng.uniform(-8, 8))
            L.cyl(0.011, h, at=(x, WATER_Y - 0.05 + h / 2, z), axis='y', r2=0.006, rot=lean, mat='Reed', segs=4,
                  name='reed')
            if k % 2 == 0:
                tip = (x + math.sin(math.radians(lean[2])) * -h * 0.5, WATER_Y - 0.05 + h * 0.9,
                       z + math.sin(math.radians(lean[0])) * h * 0.5)
                L.cyl(0.024, 0.12, at=tip, axis='y', rot=lean, mat='Emissive_Reed', segs=6, name='reed_tip')
    # glowcap mushrooms on the rim
    for (t, h, r) in ((-1.75, 0.42, 0.13), (-1.55, 0.28, 0.09), (-2.6, 0.32, 0.1), (0.25, 0.36, 0.11), (0.45, 0.22, 0.07),
                      (3.0, 0.3, 0.1)):
        x, z = ell(t, 1.22, 1.3)
        glowcap(L, x, z, h, r, tilt=rng.uniform(-0.8, 0.8), y0=0.12)
    # lily pads with a few glowing flowers, and glowing pebbles on the bed
    for k, (x, z, r) in enumerate(((-0.9, -0.35, 0.2), (-1.15, 0.15, 0.15), (0.95, -0.5, 0.22), (1.25, -0.1, 0.14),
                                   (0.2, -0.75, 0.17))):
        a0 = rng.uniform(0, 2 * math.pi)
        L.cyl(r, 0.012, at=(x, WATER_Y + 0.008, z), axis='y', mat='LilyPad', segs=12, name='lily_pad')
        L.box((r * 0.9, 0.016, 0.035), at=(x + math.cos(a0) * r * 0.5, WATER_Y + 0.009, z + math.sin(a0) * r * 0.5),
              rot=(0, -math.degrees(a0), 0), mat='PondBed', bevel=0, segs=1, name='lily_notch')
        if k % 2 == 0:
            for j in range(5):
                a = j / 5 * 2 * math.pi
                L.sphere(0.03, at=(x + math.cos(a) * 0.035, WATER_Y + 0.04, z + math.sin(a) * 0.035),
                         scale=(1.0, 0.6, 0.5), rot=(0, -math.degrees(a), 30), mat='Emissive_Lily', segs=6, rings=4,
                         name='petal')
            L.sphere(0.018, at=(x, WATER_Y + 0.05, z), mat='Emissive_Reed', segs=6, rings=4, name='flower_heart')
    for k in range(9):
        t = rng.uniform(0, 2 * math.pi)
        d = rng.uniform(0.2, 0.75)
        x, z = math.cos(t) * RX * d, math.sin(t) * RZ * d
        s = rng.uniform(0.035, 0.06)
        K.pebble(L, (x, 0.05 + (1 - d) * 0.0, z), (s, s * 0.6, s), mat='Emissive_Pebble', seed=120 + k, name='glowstone')
    K.finish_building(L, bake=True, bake_size=512)
