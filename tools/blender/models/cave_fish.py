# cave_fish — what bites at Glimmer Pond (src/world/fishing.js). One joint per catch, each centred on the origin,
# nose toward +Z, back up (+Y), so the game can hold any of them up to the camera or lay it in the catch card:
#   cave_fish (root) → glowfin | pebble | lanternjaw | crystal | koi | boot      (all pivots (0, 0, 0))
#   glowfin     Glowfin Minnow — a little silver-blue minnow with glowing cyan fins (common)
#   pebble      Pebble Carp — a stout grey-brown carp, stony speckles and whiskers (common)
#   boot        an Old Boot — someone's lost work boot, laces and all (junk)
#   lanternjaw  Lanternjaw — a round, toothy cave angler with a glowing lure on a stalk (rare)
#   crystal     Crystal Trout — a sleek lilac trout studded with glowing gem spots (rare)
#   koi         Golden Koi — a gleaming gold koi with long flowing fins and cream patches (epic)
import math
import character_common as C
import crew_miner as K

NAME = 'cave_fish'


def mats(L):
    C.common_mats(L)
    C.material(L, 'EyeShine', '#ffffff', 0.0, 0.2)
    C.material(L, 'FishSilver', '#a9bccb', 0.55, 0.3, tex=('#7d93a6', '#d4e2ec', 401))
    C.material(L, 'FishBelly', '#e8eef0', 0.2, 0.4)
    C.material(L, 'Emissive_Fin', '#7ff4ff', 0.0, 0.3, emit='#3fe8ff', strength=1.6)
    C.material(L, 'CarpStone', '#7d7366', 0.1, 0.7, tex=('#4f473e', '#a39684', 402))
    C.material(L, 'CarpFin', '#5d5248', 0.0, 0.7)
    C.material(L, 'AnglerSkin', '#3f4a5a', 0.1, 0.6, tex=('#262e3a', '#5a6a80', 403))
    C.material(L, 'AnglerBelly', '#8a96a6', 0.0, 0.6)
    C.material(L, 'Teeth', '#f2ece0', 0.0, 0.35)
    C.material(L, 'Mouth', '#3a1418', 0.0, 0.6)
    C.material(L, 'Emissive_Lure', '#fff2b0', 0.0, 0.2, emit='#ffd25a', strength=3.0)
    C.material(L, 'TroutLilac', '#b49ad8', 0.35, 0.25, tex=('#7f66b0', '#d8c8f4', 404))
    C.material(L, 'Emissive_GemSpot', '#ff9ad8', 0.2, 0.1, emit='#ff6ac8', strength=1.4)
    C.material(L, 'KoiGold', '#f0b636', 0.85, 0.28)
    C.material(L, 'KoiCream', '#f6ead2', 0.1, 0.4)
    C.material(L, 'KoiFin', '#ffcf6a', 0.4, 0.35)
    C.material(L, 'BootLeather', '#5b3a22', 0.0, 0.7, tex=('#3a2414', '#7a5232', 405))
    C.material(L, 'BootSole', '#241912', 0.0, 0.85)
    C.material(L, 'Lace', '#cdb894', 0.0, 0.8)
    C.material(L, 'Weed', '#3f7a46', 0.0, 0.8)


def body(L, length, height, width, mat, shape=(0.16, 0.5, 0.84, 1.0, 0.96, 0.78, 0.45, 0.08), hump=0.0, segs=12,
         name='body'):
    """Fish body lofted tail → nose along +Z, centred on the origin. width = X radius, height = Y radius."""
    n = len(shape)
    prof = []
    for i, f in enumerate(shape):
        t = i / (n - 1)
        y = length * t
        # back hump: lifts the upper part (dz in ell_loft space is along authoring Z, which becomes −Y after the frame)
        prof.append((max(width * f, 0.002), y, max(height * f, 0.002), -hump * math.sin(math.pi * t) * height))
    with K.frame(L, (0, 0, -length / 2), (90, 0, 0)):
        C.ell_loft(L, prof, segs=segs, mat=mat, name=name)


def tail(L, z, size, mat, fork=0.6, spread=34):
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(0, s * size * 0.42, z - size * 0.42), rot=(s * spread, 0, 0),
                    scale=(size * 0.06, size * 0.22, size * 0.55), mat=mat, segs=8, rings=4, name='tail')
    if fork < 0.5:
        C.ellipsoid(L, 1.0, at=(0, 0, z - size * 0.3), scale=(size * 0.06, size * 0.3, size * 0.35), mat=mat, segs=8,
                    rings=4, name='tail_mid')


def fins(L, length, height, width, mat, dorsal=1.0, pect=1.0, z0=0.0):
    C.ellipsoid(L, 1.0, at=(0, height * 0.95, z0 + length * 0.02), rot=(-25, 0, 0),
                scale=(width * 0.12, height * 0.45 * dorsal, length * 0.2 * dorsal), mat=mat, segs=8, rings=4,
                name='dorsal')
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * width * 0.95, -height * 0.35, z0 + length * 0.12), rot=(20, s * 30, s * 40),
                    scale=(width * 0.08, height * 0.32 * pect, length * 0.12 * pect), mat=mat, segs=7, rings=4,
                    name='pectoral')
    C.ellipsoid(L, 1.0, at=(0, -height * 0.85, z0 - length * 0.18), rot=(20, 0, 0),
                scale=(width * 0.1, height * 0.22, length * 0.1), mat=mat, segs=7, rings=4, name='anal_fin')


def eyes(L, z, y, x, r):
    """Small cartoon eyes (lighter than crew_miner.eye: fish are tiny on screen)."""
    for s in (-1, 1):
        L.sphere(r, at=(s * x, y, z), mat='EyeWhite', segs=7, rings=5, name='eye')
        L.sphere(r * 0.62, at=(s * (x + r * 0.62), y + r * 0.05, z + r * 0.25), scale=(0.5, 1.05, 1.0), mat='EyeDark',
                 segs=6, rings=4, name='pupil')


def glowfin(L):
    Ln, H, W = 0.16, 0.034, 0.02
    body(L, Ln, H, W, 'FishSilver', segs=10)
    C.ellipsoid(L, 1.0, at=(0, -H * 0.35, 0.005), scale=(W * 0.85, H * 0.6, Ln * 0.36), mat='FishBelly', segs=10,
                rings=5, name='belly')
    tail(L, -Ln / 2 + 0.006, 0.05, 'Emissive_Fin')
    fins(L, Ln, H, W, 'Emissive_Fin', dorsal=1.3, pect=1.2)
    eyes(L, Ln * 0.34, H * 0.25, W * 0.72, 0.0075)


def pebble(L):
    Ln, H, W = 0.3, 0.075, 0.05
    body(L, Ln, H, W, 'CarpStone', shape=(0.2, 0.62, 0.92, 1.0, 1.0, 0.86, 0.6, 0.2), hump=0.25, segs=10)
    tail(L, -Ln / 2 + 0.01, 0.085, 'CarpFin', fork=0.4)
    fins(L, Ln, H * 1.15, W, 'CarpFin', dorsal=1.1)
    eyes(L, Ln * 0.37, H * 0.28, W * 0.62, 0.011)
    # stony speckles + whiskers
    for i, (z, y, s) in enumerate(((0.05, 0.04, 1), (-0.02, 0.05, -1), (0.0, -0.01, 1), (-0.07, 0.02, -1), (0.08, -0.02, -1),
                                   (-0.04, -0.03, 1))):
        f = math.sqrt(max(0.0, 1 - (z / (Ln * 0.55)) ** 2 - (y / (H * 1.1)) ** 2))
        L.sphere(0.008, at=(s * W * f * 0.98, y, z), scale=(0.4, 1, 1), mat='CarpFin', segs=5, rings=3, name='speckle')
    for s in (-1, 1):
        L.tube([(s * 0.012, -0.012, Ln * 0.47), (s * 0.03, -0.03, Ln * 0.5), (s * 0.045, -0.055, Ln * 0.47)], 0.0025,
               mat='CarpFin', segs=4, name='whisker')


def lanternjaw(L):
    Ln, H, W = 0.24, 0.1, 0.085
    body(L, Ln, H, W, 'AnglerSkin', shape=(0.2, 0.6, 0.95, 1.0, 1.0, 0.95, 0.8, 0.45), segs=12)
    C.ellipsoid(L, 1.0, at=(0, -H * 0.4, 0.02), scale=(W * 0.85, H * 0.6, Ln * 0.4), mat='AnglerBelly', segs=10,
                rings=5, name='belly')
    tail(L, -Ln / 2 + 0.01, 0.07, 'AnglerSkin', fork=0.3, spread=28)
    fins(L, Ln, H, W, 'AnglerSkin', dorsal=0.6, pect=1.3)
    # big underbite jaw with needle teeth
    C.ellipsoid(L, 1.0, at=(0, -H * 0.3, Ln * 0.47), scale=(W * 0.85, H * 0.3, 0.035), mat='Mouth', segs=10, rings=5,
                name='mouth')
    for i in range(7):
        a = -0.9 + 1.8 * i / 6
        x = W * 0.75 * math.sin(a)
        L.cyl(0.004, 0.022, at=(x, -H * 0.12, Ln * 0.47 + 0.02 * math.cos(a)), axis='y', r2=0.0005, mat='Teeth', segs=4,
              name='tooth')
    eyes(L, Ln * 0.3, H * 0.45, W * 0.55, 0.012)
    # the lure: a curved stalk from the forehead with a glowing bulb
    L.tube([(0, H * 0.85, Ln * 0.25), (0, H * 1.6, Ln * 0.35), (0, H * 1.75, Ln * 0.55), (0, H * 1.45, Ln * 0.72)], 0.0035,
           mat='AnglerSkin', segs=5, name='stalk')
    L.sphere(0.016, at=(0, H * 1.32, Ln * 0.74), mat='Emissive_Lure', segs=8, rings=6, name='lure')


def crystal(L):
    Ln, H, W = 0.34, 0.07, 0.042
    body(L, Ln, H, W, 'TroutLilac', segs=10)
    C.ellipsoid(L, 1.0, at=(0, -H * 0.4, 0.0), scale=(W * 0.85, H * 0.55, Ln * 0.4), mat='FishBelly', segs=10,
                rings=5, name='belly')
    tail(L, -Ln / 2 + 0.01, 0.09, 'TroutLilac', fork=0.7)
    fins(L, Ln, H, W, 'TroutLilac', dorsal=0.9)
    eyes(L, Ln * 0.36, H * 0.25, W * 0.7, 0.01)
    for (z, y) in ((0.08, 0.03), (0.03, 0.045), (-0.03, 0.04), (-0.08, 0.025), (0.0, 0.0), (0.06, -0.005), (-0.06, 0.005)):
        for s in (-1, 1):
            f = math.sqrt(max(0.0, 1 - (z / (Ln * 0.5)) ** 2 - (y / H) ** 2))
            L.sphere(0.006, at=(s * W * f * 0.98, y, z), scale=(0.35, 1, 1), mat='Emissive_GemSpot', segs=5, rings=3,
                     smooth=False, name='gem_spot')


def koi(L):
    Ln, H, W = 0.36, 0.075, 0.055
    body(L, Ln, H, W, 'KoiGold', shape=(0.18, 0.58, 0.9, 1.0, 0.98, 0.82, 0.55, 0.15), segs=12)
    for (z, y, sy, sz) in ((0.05, 0.022, 0.62, 0.05), (-0.06, 0.008, 0.6, 0.042)):
        f = math.sqrt(max(0.0, 1 - (z / (Ln * 0.52)) ** 2))
        C.ellipsoid(L, 1.0, at=(0, y, z), scale=(W * 1.012 * f, H * sy * f, sz), mat='KoiCream', segs=10, rings=5,
                    name='patch')
    # long flowing tail + fins
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(0, s * 0.035, -Ln / 2 - 0.04), rot=(s * 26, 0, 0), scale=(0.005, 0.03, 0.075),
                    mat='KoiFin', segs=8, rings=4, name='tail')
    fins(L, Ln, H, W, 'KoiFin', dorsal=1.2, pect=1.5)
    eyes(L, Ln * 0.38, H * 0.25, W * 0.6, 0.0105)
    for s in (-1, 1):
        L.tube([(s * 0.012, -0.015, Ln * 0.48), (s * 0.026, -0.03, Ln * 0.52), (s * 0.034, -0.05, Ln * 0.5)], 0.0022,
               mat='KoiFin', segs=4, name='barbel')


def boot(L):
    # a work boot lying on its side (toe toward +Z), dripping pond weed
    C.blob(L, (0.11, 0.09, 0.24), at=(0, -0.03, 0.03), mat='BootLeather', levels=2, taper=(0.92, 0.8), name='foot')
    L.cyl(0.05, 0.14, at=(0, 0.05, -0.06), axis='y', mat='BootLeather', segs=10, name='shaft')
    L.torus(0.05, 0.008, at=(0, 0.12, -0.06), axis='y', mat='BootLeather', segs=10, ring=3, name='collar')
    C.ellipsoid(L, 1.0, at=(0, -0.068, 0.03), scale=(0.054, 0.012, 0.118), mat='BootSole', segs=10, rings=3,
                name='sole')
    for k in range(4):   # criss-cross laces up the front of the shaft
        L.box((0.056, 0.005, 0.005), at=(0, 0.0 + k * 0.03, -0.008), rot=(0, 0, 18 if k % 2 else -18), mat='Lace',
              bevel=0.0, segs=1, name='lace')
    L.tube([(0.02, 0.12, -0.02), (0.04, 0.07, 0.0), (0.03, 0.02, 0.02)], 0.006, mat='Weed', segs=4, name='weed')
    L.tube([(-0.03, 0.11, -0.08), (-0.06, 0.06, -0.1), (-0.05, 0.0, -0.11)], 0.005, mat='Weed', segs=4, name='weed')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    for nm, fn in (('glowfin', glowfin), ('pebble', pebble), ('boot', boot), ('lanternjaw', lanternjaw),
                   ('crystal', crystal), ('koi', koi)):
        with rig.joint(nm, pivot=(0, 0, 0)):
            fn(L)
    rig.install()
