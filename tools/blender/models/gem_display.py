# gem_display — origin = floor center, 1.2 x 1.1 x 0.6, viewing side = front (+Z). Panelled wooden cabinet with
# brass trim carrying a glass case (alpha-blended 'Glass') in a brass frame; inside, two tilted velvet trays
# (crimson + royal blue) set with rows of cut gems in every cut and colour, and a little price card.
import math
import propkit as K

BY = 0.72    # top of the cabinet (case floor)
CY = 1.08    # top of the glass case


def build(L):
    K.mats(L)
    # ---- cabinet
    L.box((1.2, 0.08, 0.6), at=(0, 0.04, 0), mat='WoodDark', bevel=0.012, segs=1, uv=1.5, grain=0, name='plinth')
    L.box((1.12, BY - 0.13, 0.52), at=(0, (BY - 0.13) / 2 + 0.08, 0), mat='WoodPlank', bevel=0.01, segs=1, uv=1.5, grain=0,
          name='body')
    for x in (-0.28, 0.28):
        L.box((0.5, 0.42, 0.02), at=(x, 0.37, 0.265), mat='WoodDark', bevel=0.008, segs=1, uv=1.5, grain=0, name='panel')
        L.box((0.4, 0.32, 0.012), at=(x, 0.37, 0.276), mat='Velvet', bevel=0.004, segs=1, name='panel_inset')
        L.sphere(0.018, at=(x + (0.2 if x < 0 else -0.2), 0.37, 0.29), mat='Brass', segs=8, rings=5, name='knob')
    L.box((1.2, 0.05, 0.6), at=(0, BY - 0.025, 0), mat='WoodDark', bevel=0.012, segs=1, uv=1.5, grain=0, name='rim')
    L.box((1.21, 0.02, 0.012), at=(0, BY - 0.03, 0.303), mat='Brass', bevel=0, name='trim')
    for x in (-0.55, 0.55):
        L.box((0.05, 0.05, 0.05), at=(x, 0.1, 0.27), mat='Brass', bevel=0.008, segs=1, name='foot_cap')
    # ---- velvet bed + tilted trays with gems
    L.box((1.1, 0.02, 0.5), at=(0, BY + 0.01, 0), mat='Velvet', bevel=0, name='bed')
    cuts = [('round', 0.022, 0.022), ('oval', 0.02, 0.028), ('pear', 0.02, 0.03), ('marquise', 0.016, 0.032),
            ('emerald', 0.02, 0.026)]
    for t, (tx, tmat) in enumerate(((-0.28, 'Velvet'), (0.28, 'VelvetBlue'))):
        L.box((0.5, 0.05, 0.36), at=(tx, BY + 0.05, 0.0), rot=(14, 0, 0), mat='WoodDark', bevel=0.006, segs=1, name='tray')
        L.box((0.46, 0.012, 0.32), at=(tx, BY + 0.078, 0.0), rot=(14, 0, 0), mat=tmat, bevel=0, name='tray_velvet')
        for r in range(2):
            z = -0.075 + r * 0.15
            y = BY + 0.098 - z * math.tan(math.radians(14))
            for c in range(4):
                x = tx - 0.16 + c * 0.107
                cut, rx, rz = cuts[(c + r * 2 + t) % 5]
                m = K.GEM_MATS[(c + r * 4 + t * 3) % 7]
                if cut == 'emerald':
                    K.step_cut(L, hx=rx, hz=rz, crown=0.009, girdle=0.003, pavilion=0.01, at=(x, y, z), rot=(14, 0, 0),
                               mat=m, name='gem')
                else:
                    K.brilliant(L, cut, rx=rx, rz=rz, crown=0.011, girdle=0.003, pavilion=0.01, at=(x, y, z),
                                rot=(14, 0, 0), mat=m, n=8 if r else 16, name='gem')
    # price card
    L.box((0.08, 0.05, 0.004), at=(0.45, BY + 0.05, 0.2), rot=(-15, -20, 0), mat='Paper', bevel=0, name='card')
    # ---- glass case + brass frame
    gh = CY - BY
    gy = (BY + CY) / 2
    L.box((1.16, gh, 0.008), at=(0, gy, 0.285), mat='Glass', bevel=0, name='glass')
    L.box((1.16, gh, 0.008), at=(0, gy, -0.285), mat='Glass', bevel=0, name='glass')
    for s in (-1, 1):
        L.box((0.008, gh, 0.56), at=(s * 0.585, gy, 0), mat='Glass', bevel=0, name='glass')
    L.box((1.16, 0.008, 0.56), at=(0, CY - 0.004, 0), mat='Glass', bevel=0, name='glass')
    f = 0.022
    for x in (-0.59, 0.59):
        for z in (-0.29, 0.29):
            L.box((f, gh, f), at=(x, gy, z), mat='Brass', bevel=0.004, segs=1, name='frame')
    for y in (BY + f / 2, CY):
        for z in (-0.29, 0.29):
            L.box((1.2, f, f), at=(0, y, z), mat='Brass', bevel=0.004, segs=1, name='frame')
        for x in (-0.59, 0.59):
            L.box((f, f, 0.6), at=(x, y, 0), mat='Brass', bevel=0.004, segs=1, name='frame')
    # lock plate + handle on top
    L.box((0.06, 0.05, 0.01), at=(0, BY + 0.05, 0.295), mat='Brass', bevel=0.003, segs=1, name='lock')
    L.cyl(0.008, 0.012, at=(0, BY + 0.05, 0.302), axis='z', mat='IronBlack', segs=6, name='keyhole')
    L.torus(0.05, 0.008, at=(0, CY + 0.012, 0), axis='z', rot=(0, 0, 0), mat='Brass', segs=10, ring=4, arc=180,
            name='handle')
