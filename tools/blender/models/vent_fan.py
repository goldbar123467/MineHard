# vent_fan — ventilation fan for the mine wall (Mine Services). Origin = the fan's centre; front (+Z) faces the
# cave. A riveted iron wall plate with a mustard border, an open iron drum with a brass rim, a front grille, a motor
# can at the back; child `blades` (five pitched blades on a brass spinner) turns about Z.
import math
import buildkit as K
from mathutils import Vector as V

BAKE_NOTE = 'baked through buildkit.finish_building'
MATS_EXTRA = {
    'PaintMustard': ('#c9962e', 0.0, 0.55, None, 0),
    'Steel':        ('#a3aab1', 0.6, 0.32, None, 0),
    'SteelDark':    ('#4f555c', 0.55, 0.45, None, 0),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    # wall plate + mustard border + corner bolts
    L.box((1.12, 1.12, 0.05), at=(0, 0, -0.13), mat='IronBlack', bevel=0.01, segs=1, name='plate')
    for (dx, dy, w, h) in ((0, 0.53, 1.12, 0.06), (0, -0.53, 1.12, 0.06), (0.53, 0, 0.06, 1.12), (-0.53, 0, 0.06, 1.12)):
        L.box((w, h, 0.02), at=(dx, dy, -0.1), mat='PaintMustard', bevel=0, name='border')
    for sx in (-1, 1):
        for sy in (-1, 1):
            L.cyl(0.03, 0.03, at=(sx * 0.47, sy * 0.47, -0.09), axis='z', mat='Brass', segs=6, name='bolt')
    # open drum: an inner + outer wall lathe (open both ends), brass rim at the mouth
    L.lathe([(0.47, -0.1), (0.47, 0.12), (0.44, 0.12), (0.44, -0.1)], axis='z', mat='IronBlack', segs=28, name='drum')
    L.torus(0.47, 0.025, at=(0, 0, 0.125), axis='z', mat='Brass', segs=28, ring=4, name='rim')
    L.cyl(0.43, 0.01, at=(0, 0, -0.09), axis='z', mat='Soot', segs=24, name='throat')
    # motor can + support struts
    L.cyl(0.12, 0.16, at=(0, 0, -0.02), axis='z', mat='SteelDark', segs=14, name='motor')
    for k in range(3):
        a = k / 3 * 2 * math.pi + 0.5
        K.beam(L, (math.cos(a) * 0.1, math.sin(a) * 0.1, -0.03), (math.cos(a) * 0.45, math.sin(a) * 0.45, -0.03), 0.025,
               mat='IronBlack', name='strut')
    # front grille
    for y in (-0.24, 0.0, 0.24):
        w = 2 * math.sqrt(max(0.0, 0.46 ** 2 - y ** 2))
        L.box((w, 0.02, 0.02), at=(0, y, 0.15), mat='SteelDark', bevel=0, name='grille')
    L.box((0.02, 0.92, 0.02), at=(0, 0, 0.15), mat='SteelDark', bevel=0, name='grille')
    L.sphere(0.03, at=(0.42, 0.42, -0.08), mat='Emissive_Window', segs=8, rings=4, name='lamp')
    # blades (child): spinner + five pitched blades
    L.lathe([(0.09, 0.04), (0.07, 0.09), (0.0, 0.13)], axis='z', mat='Brass', segs=12, name='blades_spinner')
    for k in range(5):
        a = k / 5 * 2 * math.pi
        rad = V((math.cos(a), math.sin(a), 0))
        tan = V((-math.sin(a), math.cos(a), 0))
        p = math.radians(30)
        K.obox(L, rad * 0.25 + V((0, 0, 0.05)), rad * 0.16, tan * (0.075 * math.cos(p)) + V((0, 0, 0.075 * math.sin(p))),
               (tan * -math.sin(p) + V((0, 0, math.cos(p)))) * 0.008, 'Steel', name='blades_blade')
    K.finish_building(L, bake=True, bake_size=256, children={'blades_': ('blades', (0, 0, 0))})
