# gem_workbench — origin = floor center, 2.0 x 1.0 x 0.9, jeweler sits at the front (+Z). Heavy bench top with a
# bench pin and leather catch-skin below it, drawer cabinet (top drawer pulled out, full of gems), and a
# working clutter on top: velvet pad of cut gems, ring clamp holding a gem, loupe, tweezers, hammer, sorting tray
# of rough gems, a sketch, and a small oil lamp (Emissive_Glass).
import math
import random
import propkit as K

TOP = 0.84   # bench top surface


def build(L):
    K.mats(L)
    rng = random.Random(6)
    # ---- frame
    for x in (-0.93, 0.93):
        for z in (-0.37, 0.37):
            L.box((0.09, TOP - 0.08, 0.09), at=(x, (TOP - 0.08) / 2, z), mat='WoodDark', bevel=0.012, segs=1, uv=1.5, grain=1,
                  name='leg')
        L.box((0.07, 0.07, 0.7), at=(x, 0.16, 0), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=2, name='stretcher')
    L.box((1.8, 0.07, 0.06), at=(0, 0.16, -0.37), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=0, name='stretcher')
    L.box((2.0, 0.08, 0.86), at=(0, TOP - 0.04, 0), mat='WoodDark', bevel=0.018, segs=2, uv=1.0, grain=0, name='top')
    L.box((2.0, 0.025, 0.03), at=(0, TOP - 0.02, 0.432), mat='Brass', bevel=0.005, segs=1, name='edge')
    # bench pin + catch skin
    L.prism([(0.0, 0.0), (0.12, 0.0), (0.12, 0.025), (0.0, 0.04)], 0.14, at=(-0.2, TOP - 0.06, 0.37), plane='zy',
            mat='Wood', name='bench_pin')

    def sling(u, v):
        x = -0.2 + (u - 0.5) * 0.56
        z = 0.38 - v * 0.42
        y = TOP - 0.12 - 0.1 * math.sin(math.pi * u) * (0.4 + 0.6 * math.sin(math.pi * v))
        return (x, y, z)
    L.surface(sling, 8, 5, mat='Leather', name='catch_skin')
    # ---- drawer cabinet on the right
    CX, CW = 0.6, 0.6
    L.box((CW, TOP - 0.14, 0.72), at=(CX, (TOP - 0.14) / 2 + 0.06, -0.01), mat='WoodPlank', bevel=0.012, segs=1, uv=1.5,
          grain=0, name='cabinet')
    for k, y in enumerate((0.2, 0.42)):
        L.box((CW - 0.06, 0.18, 0.03), at=(CX, y, 0.36), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=0, name='drawer')
        L.sphere(0.02, at=(CX, y, 0.385), mat='Brass', segs=8, rings=5, name='knob')
    # top drawer left ajar
    DY, DZ = 0.63, 0.36
    L.box((CW - 0.06, 0.16, 0.03), at=(CX, DY, DZ + 0.06), mat='WoodDark', bevel=0.01, segs=1, uv=1.5, grain=0, name='drawer')
    L.sphere(0.02, at=(CX, DY, DZ + 0.085), mat='Brass', segs=8, rings=5, name='knob')
    for s in (-1, 1):
        L.box((0.02, 0.1, 0.1), at=(CX + s * 0.25, DY - 0.01, DZ + 0.01), mat='WoodPlank', bevel=0.004, segs=1, name='drawer_side')
    # ---- on the bench top
    Y = TOP
    # velvet pad of cut gems
    L.box((0.4, 0.016, 0.26), at=(-0.62, Y + 0.008, 0.12), rot=(0, 6, 0), mat='Velvet', bevel=0.004, segs=1, name='pad')
    cuts = [('round', 0.026, 0.026), ('oval', 0.022, 0.03), ('pear', 0.022, 0.032), ('marquise', 0.018, 0.034),
            ('round', 0.02, 0.02)]
    for k, (cut, rx, rz) in enumerate(cuts):
        x = -0.76 + (k % 3) * 0.13
        z = 0.06 + (k // 3) * 0.12
        K.brilliant(L, cut, rx=rx, rz=rz, crown=0.012, girdle=0.003, pavilion=0.018, at=(x, Y + 0.035, z),
                    rot=(0, rng.uniform(-30, 30), 0), mat=K.GEM_MATS[(k + 2) % 7], n=16, name='gem')
    K.step_cut(L, hx=0.024, hz=0.032, crown=0.01, girdle=0.003, pavilion=0.016, at=(-0.5, Y + 0.033, 0.18),
               rot=(0, 20, 0), mat='Emissive_Emerald', name='gem')
    # ring clamp holding a gem
    CXc = 0.0
    L.box((0.12, 0.03, 0.1), at=(CXc, Y + 0.015, 0.18), mat='IronBlack', bevel=0.008, segs=1, name='clamp_base')
    L.cyl(0.018, 0.08, at=(CXc, Y + 0.07, 0.18), axis='y', mat='IronBlack', segs=8, name='clamp_post')
    for s in (-1, 1):
        L.box((0.016, 0.03, 0.05), at=(CXc + s * 0.03, Y + 0.12, 0.18), mat='Steel', bevel=0.004, segs=1, name='jaw')
    L.box((0.1, 0.012, 0.012), at=(CXc, Y + 0.105, 0.18), mat='Brass', bevel=0.003, segs=1, name='screw')
    K.brilliant(L, 'round', rx=0.024, rz=0.024, crown=0.013, girdle=0.003, pavilion=0.02, at=(CXc, Y + 0.143, 0.18),
                mat='Emissive_Ruby', n=16, name='gem')
    # loupe
    L.torus(0.035, 0.008, at=(0.2, Y + 0.008, 0.28), mat='Brass', segs=12, ring=4, name='loupe')
    L.cyl(0.03, 0.006, at=(0.2, Y + 0.008, 0.28), axis='y', mat='GlassDark', segs=12, name='loupe_lens')
    L.box((0.08, 0.01, 0.014), at=(0.26, Y + 0.006, 0.31), rot=(0, -25, 0), mat='Brass', bevel=0.003, segs=1, name='loupe_grip')
    # tweezers
    for s in (-1, 1):
        L.box((0.16, 0.006, 0.008), at=(0.33, Y + 0.004, 0.18 + s * 0.008), rot=(0, 20 + s * 3, 0), mat='Steel', bevel=0,
              name='tweezer')
    # small hammer
    L.cyl(0.01, 0.22, at=(-0.2, Y + 0.012, 0.25), axis='x', rot=(0, -15, 0), mat='Wood', segs=6, name='hammer_handle')
    L.box((0.04, 0.035, 0.07), at=(-0.31, Y + 0.02, 0.22), rot=(0, -15, 0), mat='SteelDark', bevel=0.006, segs=1,
          name='hammer_head')
    # sketch
    L.box((0.3, 0.004, 0.22), at=(-0.2, Y + 0.002, -0.2), rot=(0, -8, 0), mat='Paper', bevel=0, name='paper')
    # sorting tray of rough gems
    TX, TZ = 0.55, -0.12
    L.box((0.4, 0.035, 0.28), at=(TX, Y + 0.0175, TZ), mat='Wood', bevel=0.006, segs=1, uv=2, grain=0, name='tray')
    for x in (-0.066, 0.066):
        L.box((0.012, 0.05, 0.27), at=(TX + x, Y + 0.025, TZ), mat='WoodDark', bevel=0, name='divider')
    L.box((0.39, 0.05, 0.012), at=(TX, Y + 0.025, TZ), mat='WoodDark', bevel=0, name='divider')
    for k in range(6):
        cx = TX + (k % 3 - 1) * 0.132
        cz = TZ + (k // 3 - 0.5) * 0.13
        for j in range(2):
            K.crystal(L, (cx + rng.uniform(-0.03, 0.03), Y + 0.02, cz + rng.uniform(-0.025, 0.025)), rng.uniform(0.04, 0.06),
                      rng.uniform(0.012, 0.018), rng.uniform(10, 50), rng.uniform(0, 360), mat=K.GEM_MATS[k], seed=k * 3 + j)
    # oil lamp
    LX, LZ = 0.86, -0.3
    L.lathe([(0.0, 0.0), (0.06, 0.0), (0.065, 0.02), (0.04, 0.04), (0.0, 0.04)], at=(LX, Y, LZ), mat='Brass', segs=10,
            name='lamp_base')
    L.lathe([(0.025, 0.04), (0.04, 0.07), (0.035, 0.12), (0.022, 0.15), (0.0, 0.15)], at=(LX, Y, LZ), mat='Emissive_Glass',
            segs=10, name='lamp_glass')
