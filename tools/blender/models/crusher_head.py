# crusher_head — Rock Crusher jaws. Origin = back centre (where the arm beams meet it); +Z toward the rock.
# A yellow jaw housing with two counter-rotating spiked steel rollers (children `roll_l` / `roll_r`, axles along Y
# through (∓0.15, 0, 0.36)) held between iron cheek plates; the game spins them from the crusher's master speed.
import math
import buildkit as K

RX, RZ = 0.15, 0.36
MATS_EXTRA = {
    'PaintCrusher': ('#d6a12e', 0.0, 0.5, None, 0),
    'Steel':        ('#a3aab1', 0.6, 0.32, None, 0),
    'SteelDark':    ('#4f555c', 0.55, 0.45, None, 0),
}


def roller(L, pre, x):
    L.cyl(0.12, 0.4, at=(x, 0, RZ), axis='y', mat='SteelDark', segs=14, name=pre + '_drum')
    for y in (-0.15, 0.0, 0.15):
        L.torus(0.122, 0.012, at=(x, y, RZ), axis='y', mat='Steel', segs=14, ring=3, name=pre + '_band')
    for row, y in enumerate((-0.1, 0.05, 0.18)):
        for k in range(7):
            a = (k / 7) * 2 * math.pi + row * 0.45
            d = (math.cos(a), 0, math.sin(a))
            L.lathe([(0.03, 0.0), (0.0, 0.075)], at=(x + d[0] * 0.12, y - 0.03, RZ + d[2] * 0.12), axis='y',
                    rot=(0, -math.degrees(a), -90), mat='Steel', segs=5, smooth=False, name=pre + '_tooth')


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # housing + cheeks + axle caps
    L.box((0.62, 0.34, 0.2), at=(0, 0, 0.1), mat='PaintCrusher', bevel=0.02, segs=1, name='housing')
    for sy in (-1, 1):
        L.box((0.66, 0.04, 0.42), at=(0, sy * 0.21, 0.27), mat='IronBlack', bevel=0.01, segs=1, name='cheek')
        for sx in (-1, 1):
            L.cyl(0.05, 0.05, at=(sx * RX, sy * 0.24, RZ), axis='y', mat='Brass', segs=10, name='axle_cap')
    for sx in (-1, 1):
        L.box((0.1, 0.1, 0.06), at=(sx * RX, 0.0, 0.02), mat='IronBlack', bevel=0, name='lug')
    L.box((0.3, 0.05, 0.03), at=(0, 0.1, 0.205), mat='IronBlack', bevel=0, name='scraper')
    roller(L, 'roll_l', -RX)
    roller(L, 'roll_r', RX)
    K.finish_building(L, bake=True, bake_size=512, children={'roll_l_': ('roll_l', (-RX, 0, RZ)), 'roll_r_': ('roll_r', (RX, 0, RZ))})
