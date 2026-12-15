# pickaxe_ember — epic tier, v2. `pickaxe` convention. A blackened head that "never cools": molten seams down
# both flanks, white-hot pick tip and chisel edge (Emissive_Ember), ember slits in the eye boss, a swept horn on top,
# jagged teeth along the chisel's back; dark haft, red leather grip, iron wire, glowing iron-shod butt.
import math
import propkit as K
import gearkit as G

HY = 0.84


def build(L):
    K.mats(L)
    G.haft(L, 0.925, wood='WoodDark', grip='LeatherRed', wrap='IronBlack', collar='IronBlack', knob='Blackened', turns=6)
    L.cyl(0.02, 0.006, at=(0, -0.006, 0), mat='Emissive_Ember', segs=8, name='butt_glow')
    spine, frame, dims = G.forged_head(L, HY, body='Blackened', tip='Emissive_Ember', droop_p=0.11, droop_c=0.06,
                                       tip_from=0.72, arm_w=0.05, arm_h=0.068, eye_w=0.06, eye_h=0.088, pick=0.33, chisel=0.28)
    for s in (0.21, -0.21):
        G.arm_ring(L, spine, frame, dims, s, 'IronBlack', grow=0.008, thick=0.016, name='band')
    for sx in (-1, 1):   # molten seams along both flanks of the pick + ember slits in the boss
        seam = [G.along(spine, frame, dims, 0.16 + 0.55 * i / 7, side=sx * 0.99, up=0.15 * math.sin(i * 2.1)) for i in range(8)]
        L.tube(seam, 0.005, mat='Emissive_Ember', segs=4, name='seam')
        for z in (-0.026, 0.026):
            L.box((0.006, 0.07, 0.011), at=(sx * 0.06, HY - 0.004, z), mat='Emissive_Ember', bevel=0.002, segs=1, name='slit')
    # swept horn on top of the eye (toward -Z)
    hs = []
    for i in range(5):
        t = i / 4
        cy = HY + 0.088 + t * 0.045
        cz = -0.01 - t * t * 0.06
        r = 0.024 * (1 - t) + 0.002
        hs.append([(r * math.cos(a), cy, cz + r * math.sin(a)) for a in [k / 6 * 2 * math.pi for k in range(6)]])
    L.loft(hs, mat='Blackened', angle=35, name='horn')
    # jagged teeth along the back of the chisel
    for k, s in enumerate((-0.42, -0.58, -0.72)):
        x, y, z = G.along(spine, frame, dims, s, up=0.92)
        L.prism([(0.014, 0.0), (-0.014, 0.0), (0.005, 0.026 - k * 0.004)], 0.028 - k * 0.004, at=(0, y - 0.004, z),
                plane='zy', mat='Blackened', name='tooth')
