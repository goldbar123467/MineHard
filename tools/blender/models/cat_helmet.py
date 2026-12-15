# cat_helmet — Biscuit's tiny miner's hard hat with a glowing headlamp. Origin = where it sits on her head (the hat's
# underside centre), front +Z. ~0.15 × 0.08 × 0.16. The game parents it to the cat's head joint.
import buildkit as K

MATS_EXTRA = {
    'HatYellow':    ('#e8b42a', 0.1, 0.45, None, 0),
    'IronBlack':    ('#26282b', 0.6, 0.5, None, 0),
    'Emissive_Lamp': ('#fff2c8', 0.0, 0.3, '#ffd88a', 2.6),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    L.sphere(0.068, at=(0, 0.0, 0), scale=(1.0, 0.8, 1.05), mat='HatYellow', segs=14, rings=7, name='dome')
    L.cyl(0.085, 0.008, at=(0, 0.002, 0.008), axis='y', mat='HatYellow', segs=16, name='brim')
    L.box((0.012, 0.014, 0.1), at=(0, 0.052, -0.005), mat='HatYellow', bevel=0.004, segs=1, name='ridge')
    L.cyl(0.018, 0.016, at=(0, 0.03, 0.066), axis='z', rot=(-15, 0, 0), mat='IronBlack', segs=10, name='lamp_body')
    L.cyl(0.014, 0.004, at=(0, 0.032, 0.075), axis='z', rot=(-15, 0, 0), mat='Emissive_Lamp', segs=10, name='lamp_lens')
    K.finish_building(L, bake=False)
