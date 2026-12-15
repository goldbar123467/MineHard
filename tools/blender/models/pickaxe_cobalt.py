# pickaxe_cobalt — rare tier, v2. `pickaxe` convention. A cobalt-blue forged head with glowing blue tips
# (Emissive_Blade), silver bands, a set blue stone on each side of the eye boss, a glowing ridge along the underside
# of the pick; dark haft with blue leather grip and silver wire.
import propkit as K
import gearkit as G

HY = 0.83


def build(L):
    K.mats(L)
    G.haft(L, 0.91, wood='WoodDark', grip='LeatherBlue', wrap='Silver', collar='Silver', knob='Silver', turns=6.5)
    spine, frame, dims = G.forged_head(L, HY, body='Cobalt', tip='Emissive_Blade', droop_p=0.1, tip_from=0.74,
                                       arm_w=0.045, arm_h=0.062, eye_w=0.056, eye_h=0.082)
    for s in (0.2, -0.2):
        G.arm_ring(L, spine, frame, dims, s, 'Silver', grow=0.007, name='band')
    for sx in (-1, 1):
        L.cyl(0.03, 0.012, at=(sx * 0.054, HY, 0), axis='x', mat='Silver', segs=14, name='setting')
        K.brilliant(L, 'round', rx=0.021, rz=0.021, crown=0.008, girdle=0.002, pavilion=0.004, at=(sx * 0.06, HY, 0),
                    rot=(0, 0, -90 * sx), mat='Emissive_Blade', n=8, name='stone')
    ridge = [G.along(spine, frame, dims, 0.12 + 0.6 * i / 7, up=-0.97) for i in range(8)]
    L.tube(ridge, 0.0055, mat='Emissive_Blade', segs=5, name='ridge')
    L.box((0.05, 0.012, 0.06), at=(0, HY + 0.084, 0), mat='Silver', bevel=0.003, segs=1, name='cap')
