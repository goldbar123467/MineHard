# pickaxe_sunforged — legendary tier, v2. `pickaxe` convention. A gold forged head with a blazing sun disc on each
# side of the eye boss (Emissive_Sun + rays), sun-white glowing pick tip and a flared crescent chisel edge, a three-ray
# crest on top, gold filigree bands; white leather grip with gold wire, gold pommel with a sun gem.
import math
import propkit as K
import gearkit as G

HY = 0.86


def build(L):
    K.mats(L)
    G.haft(L, 0.945, wood='WoodDark', grip='LeatherWhite', wrap='Gold', collar='Gold', knob='Gold', turns=7)
    L.sphere(0.022, at=(0, -0.012, 0), mat='Emissive_Sun', segs=8, rings=4, name='pommel_gem')
    spine, frame, dims = G.forged_head(L, HY, body='Gold', tip='Emissive_Sun', droop_p=0.11, droop_c=0.07, tip_from=0.74,
                                       arm_w=0.05, arm_h=0.068, eye_w=0.062, eye_h=0.092, pick=0.35, chisel=0.3, chisel_w=0.1)
    for s in (0.18, -0.18, 0.36, -0.36):
        G.arm_ring(L, spine, frame, dims, s, 'Silver' if abs(s) > 0.3 else 'Gold', grow=0.006, name='band')
    # sun discs on the boss flanks: a glowing disc + eight gold rays
    for sx in (-1, 1):
        L.cyl(0.032, 0.008, at=(sx * 0.064, HY, 0), axis='x', mat='Emissive_Sun', segs=16, name='sun_disc')
        L.torus(0.034, 0.005, at=(sx * 0.066, HY, 0), axis='x', mat='Gold', segs=16, ring=3, name='sun_ring')
        for k in range(8):
            a = k / 8 * 2 * math.pi
            L.box((0.006, 0.006, 0.022), at=(sx * 0.064, HY + math.sin(a) * 0.05, math.cos(a) * 0.05), rot=(-math.degrees(a), 0, 0),
                  mat='Gold', bevel=0, name='ray')
    # three-ray crest on top
    for k, a in enumerate((-25, 0, 25)):
        L.box((0.008, 0.05 - abs(a) * 0.0006, 0.014), at=(0, HY + 0.11, math.sin(math.radians(a)) * 0.03),
              rot=(a, 0, 0), mat='Gold', bevel=0, name='crest')
    L.box((0.05, 0.012, 0.06), at=(0, HY + 0.09, 0), mat='Gold', bevel=0.003, segs=1, name='cap')
    # glowing ridge along the pick's underside
    ridge = [G.along(spine, frame, dims, 0.14 + 0.58 * i / 7, up=-0.96) for i in range(8)]
    L.tube(ridge, 0.005, mat='Emissive_Sun', segs=5, name='ridge')
