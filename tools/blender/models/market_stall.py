# market_stall — origin = floor center, 2.6 x 2.8 x 1.4, customer side = front (+Z); counter top at y = 1.05,
# room for the trader to stand behind it (z ≈ -0.1). Timber frame under a striped plum/saffron tent roof with
# bunting along the front gable, tied-back teal curtains, three hanging lanterns (Emissive_Glass), a saffron
# counter cloth with tassels, gem trays + a scale on the counter and a back rack of pots, jars and rolled rugs.
import math
import random
import propkit as K

PX, PZ = 1.2, 0.6          # post positions
EAVE, RIDGE = 2.36, 2.74   # roof heights
CT = 1.05                  # counter top


def roof_y(x):
    s = min(abs(x) / 1.3, 1.0)
    return RIDGE - (RIDGE - EAVE) * s - 0.05 * math.sin(math.pi * s)


def lantern(L, x, y, z):
    L.cyl(0.005, 0.2, at=(x, y + 0.1, z), axis='y', mat='IronBlack', segs=4, name='chain')
    L.lathe([(0.0, 0.06), (0.06, 0.02), (0.065, 0.0)], at=(x, y - 0.02, z), mat='Brass', segs=8, name='lamp_cap')
    L.sphere(0.06, at=(x, y - 0.1, z), scale=(1, 1.2, 1), mat='Emissive_Glass', segs=8, rings=5, name='lamp_glass')
    L.cyl(0.035, 0.03, at=(x, y - 0.18, z), axis='y', mat='Brass', segs=8, name='lamp_base')


def build(L):
    K.mats(L)
    rng = random.Random(17)
    # ---- frame
    for x in (-PX, PX):
        for z in (-PZ, PZ):
            L.box((0.1, EAVE, 0.1), at=(x, EAVE / 2, z), mat='WoodDark', bevel=0.012, segs=1, uv=1.5, grain=1, name='post')
            L.box((0.14, 0.06, 0.14), at=(x, 0.03, z), mat='IronBlack', bevel=0, name='post_foot')
    for z in (-PZ, PZ):
        for s in (-1, 1):
            x0, x1 = s * PX, 0.0
            y0, y1 = EAVE, RIDGE - 0.04
            ln = math.hypot(x1 - x0, y1 - y0)
            ang = math.degrees(math.atan2(y1 - y0, x1 - x0))
            L.box((ln + 0.08, 0.08, 0.08), at=((x0 + x1) / 2, (y0 + y1) / 2 - 0.03, z), rot=(0, 0, ang), mat='WoodDark',
                  bevel=0.01, segs=1, uv=1.5, grain=0, name='rafter')
        L.box((2 * PX + 0.1, 0.08, 0.08), at=(0, EAVE - 0.1, z), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=0,
              name='tie_beam')
    L.box((0.07, 0.07, 2 * PZ + 0.16), at=(0, RIDGE - 0.06, 0), mat='WoodDark', bevel=0.01, segs=1, grain=2, name='ridge')
    for z in (-PZ - 0.08, PZ + 0.08):
        L.sphere(0.04, at=(0, RIDGE + 0.02, z), mat='Brass', segs=8, rings=5, name='finial')

    # ---- tent roof (striped, sagging between ridge and eaves)
    def roof(u, v):
        x = (u - 0.5) * 2.6
        z = (v - 0.5) * 1.4
        return (x, roof_y(x) - 0.015 * math.sin(math.pi * v), z)
    L.surface(roof, 20, 4, mat='CanvasBazaar', uvfn=lambda u, v: (v * 2.4, u * 2.0), name='roof')
    # bunting along the front gable edge
    for s in (-1, 1):
        for k in range(5):
            x = s * (0.14 + k * 0.24)
            y = roof_y(x)
            L.prism([(-0.08, 0.0), (0.08, 0.0), (0.0, -0.17)], 0.012, at=(x, y + 0.01, 0.705),
                    rot=(0, 0, -s * 15), mat='ClothSaffron' if (k + (s > 0)) % 2 else 'ClothTeal', name='pennant')
    # tied-back curtains on the front posts
    for s in (-1, 1):
        secs = []
        for y, w, off in ((EAVE - 0.06, 0.5, 0.0), (1.9, 0.32, 0.05), (1.55, 0.08, 0.06), (1.35, 0.14, 0.04),
                          (1.15, 0.2, 0.0)):
            xc = s * (PX - 0.06 - w / 2 + off * 0.5)
            secs.append([(xc - w / 2, y, PZ + 0.07), (xc + w / 2, y, PZ + 0.07), (xc + w / 2, y, PZ + 0.1),
                         (xc - w / 2, y, PZ + 0.1)])
        L.loft(secs, mat='ClothTeal', angle=50, name='curtain')
        L.torus(0.05, 0.012, at=(s * (PX - 0.08), 1.55, PZ + 0.085), axis='y', mat='Rope', segs=8, ring=3, name='tie')
    # lanterns
    for x in (-0.72, 0.72):
        lantern(L, x, EAVE - 0.18, PZ)
    lantern(L, 0.0, RIDGE - 0.32, PZ)

    # ---- counter (front)
    CZ0, CZ1 = 0.18, 0.62
    cz = (CZ0 + CZ1) / 2
    L.box((2.28, 0.06, CZ1 - CZ0 + 0.04), at=(0, 0.03, cz), mat='IronBlack', bevel=0.01, segs=1, name='plinth')
    L.box((2.24, CT - 0.1, CZ1 - CZ0), at=(0, (CT - 0.1) / 2 + 0.05, cz), mat='WoodPlank', bevel=0.012, segs=1, uv=1.5,
          grain=0, name='counter')
    L.box((2.4, 0.06, CZ1 - CZ0 + 0.14), at=(0, CT - 0.03, cz + 0.02), mat='WoodDark', bevel=0.015, segs=1, uv=1.2,
          grain=0, name='counter_top')
    # saffron cloth over the counter front with a teal band and tassels
    L.box((2.2, 0.012, 0.36), at=(0, CT + 0.006, cz + 0.03), mat='ClothSaffron', bevel=0, uv=1.5, name='cloth_top')
    L.box((2.2, 0.42, 0.012), at=(0, CT - 0.21, CZ1 + 0.09), mat='ClothSaffron', bevel=0, uv=1.5, name='cloth_front')
    L.box((2.2, 0.06, 0.016), at=(0, CT - 0.36, CZ1 + 0.095), mat='ClothTeal', bevel=0, uv=1.5, name='cloth_band')
    for k in range(9):
        x = -1.0 + k * (2.0 / 8)
        L.lathe([(0.0, 0.0), (0.018, 0.012), (0.012, 0.07), (0.004, 0.09), (0.0, 0.09)], at=(x, CT - 0.5, CZ1 + 0.095),
                mat='ClothTeal', segs=5, smooth=False, name='tassel')
    L.cyl(0.07, 0.015, at=(0, CT - 0.18, CZ1 + 0.1), axis='z', mat='Brass', segs=12, name='emblem')
    K.brilliant(L, 'round', rx=0.04, rz=0.04, crown=0.016, girdle=0.003, pavilion=0.006, at=(0, CT - 0.18, CZ1 + 0.112),
                rot=(90, 0, 0), mat='Emissive_Amethyst', n=8, name='emblem_gem')
    # gem trays on the counter
    for tx, mat in ((-0.62, 'VelvetBlue'), (-0.1, 'Velvet')):
        L.box((0.42, 0.03, 0.26), at=(tx, CT + 0.027, cz + 0.02), mat='WoodDark', bevel=0.006, segs=1, name='tray')
        L.box((0.38, 0.01, 0.22), at=(tx, CT + 0.043, cz + 0.02), mat=mat, bevel=0, name='tray_velvet')
        for k in range(4):
            K.brilliant(L, 'round' if k % 2 else 'oval', rx=0.026, rz=0.026 if k % 2 else 0.034, crown=0.013, girdle=0.003,
                        pavilion=0.012, at=(tx - 0.09 + (k % 2) * 0.18, CT + 0.066, cz - 0.04 + (k // 2) * 0.12),
                        mat=K.GEM_MATS[(k + (tx > -0.5) * 3) % 7], n=8, name='gem')
    # brass scale
    SX = 0.62
    L.cyl(0.07, 0.025, at=(SX, CT + 0.0125, cz), axis='y', mat='Brass', segs=10, name='scale_base')
    L.cyl(0.012, 0.28, at=(SX, CT + 0.15, cz), axis='y', mat='Brass', segs=6, name='scale_post')
    L.box((0.38, 0.016, 0.016), at=(SX, CT + 0.29, cz), mat='Brass', bevel=0.003, segs=1, name='scale_beam')
    for dx in (-0.17, 0.17):
        L.cyl(0.003, 0.14, at=(SX + dx, CT + 0.22, cz), axis='y', mat='Iron', segs=3, name='string')
        L.lathe([(0.0, 0.0), (0.06, 0.006), (0.065, 0.025), (0.0, 0.012)], at=(SX + dx, CT + 0.13, cz), mat='Brass', segs=10,
                name='pan')
    K.crystal(L, (SX - 0.17, CT + 0.14, cz), 0.06, 0.018, 10, 0, mat='Emissive_Ruby', seed=3)
    # jar of crystals
    L.lathe([(0.0, 0.0), (0.06, 0.0), (0.07, 0.04), (0.07, 0.15), (0.045, 0.18), (0.045, 0.2), (0.0, 0.2)],
            at=(0.28, CT, cz - 0.05), mat='GlassDark', segs=10, name='jar')
    L.cyl(0.05, 0.03, at=(0.28, CT + 0.215, cz - 0.05), axis='y', mat='Copper', segs=10, name='jar_lid')
    for j in range(3):
        K.crystal(L, (0.28 + (j - 1) * 0.022, CT + 0.03, cz - 0.05), 0.11, 0.02, (j - 1) * 18, 0, mat='Emissive_Aqua', seed=j)

    # ---- back rack: two shelves with wares
    RZ = -0.52
    for x in (-1.0, 1.0):
        L.box((0.07, 1.75, 0.07), at=(x, 0.875, RZ), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=1, name='rack_post')
    for y in (0.75, 1.3, 1.72):
        L.box((2.1, 0.04, 0.26), at=(0, y, RZ), mat='WoodDark', bevel=0.008, segs=1, uv=1.5, grain=0, name='shelf')
    # pots + jars
    wares = [(-0.8, 0.77, 'pot'), (-0.45, 0.77, 'pot'), (0.6, 0.77, 'rug'), (-0.85, 1.32, 'jar'), (-0.5, 1.32, 'jar'),
             (-0.12, 1.32, 'pot'), (0.3, 1.32, 'jar'), (0.7, 1.32, 'pot'), (-0.6, 1.74, 'rug'), (0.15, 1.74, 'pot'),
             (0.55, 1.74, 'jar'), (0.85, 1.74, 'jar')]
    for i, (x, y, kind) in enumerate(wares):
        if kind == 'pot':
            L.lathe([(0.0, 0.0), (0.07, 0.0), (0.11, 0.08), (0.1, 0.16), (0.06, 0.21), (0.07, 0.24), (0.0, 0.235)],
                    at=(x, y, RZ), mat='Copper' if i % 2 else 'Brass', segs=8, name='pot')
        elif kind == 'jar':
            L.lathe([(0.0, 0.0), (0.05, 0.0), (0.055, 0.12), (0.035, 0.15), (0.0, 0.15)], at=(x, y, RZ), mat='GlassDark',
                    segs=8, name='jar')
            L.ico(0.035, at=(x, y + 0.06, RZ), scale=(1, 1.4, 1), mat=K.GEM_MATS[i % 7], sub=0, jitter=0.1, seed=i,
                  name='jar_glow')
        else:
            for j in range(3):
                L.cyl(0.055, 0.5, at=(x + (j - 1) * 0.0, y + 0.055 + j * 0.0, RZ - 0.06 + j * 0.06), axis='x',
                      mat='CanvasBazaar' if j % 2 else 'ClothTeal', segs=8, uv_tiles=1, name='rug')
    # sacks beside the counter
    for x, z, m in ((-1.08, 0.3, 'Straw'), (1.05, 0.25, 'Straw')):
        L.lathe([(0.0, 0.0), (0.14, 0.01), (0.16, 0.12), (0.12, 0.26), (0.05, 0.3), (0.07, 0.34), (0.0, 0.34)],
                at=(x, 0, z), mat='Paper', segs=10, name='sack')
