# sifter_head — Gem Sifter rake. Origin = back centre (where the timber arm meets it); +Z toward the rock.
# A timber crossbar with a brass ferrule and seven bent steel tines that dig into the rubble at the rock's foot.
import math
import buildkit as K

BAKE_NOTE = 'baked through buildkit.finish_building'
MATS_EXTRA = {
    'Steel': ('#a3aab1', 0.6, 0.32, None, 0),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    L.cyl(0.05, 0.12, at=(0, 0.0, 0.06), axis='z', mat='Brass', segs=12, name='ferrule')
    L.box((0.62, 0.07, 0.07), at=(0, 0.0, 0.14), mat='Timber', bevel=0.01, segs=1, name='bar')
    for sx in (-1, 1):
        L.box((0.04, 0.09, 0.09), at=(sx * 0.32, 0.0, 0.14), mat='Brass', bevel=0, name='bar_cap')
    for k in range(7):
        x = -0.27 + k * 0.09
        # a bent tine: down from the bar, then hooked forward
        K.beam(L, (x, -0.02, 0.15), (x, -0.16, 0.19), 0.022, mat='Steel', name='tine')
        K.beam(L, (x, -0.16, 0.19), (x, -0.2, 0.27), 0.02, mat='Steel', name='tine')
    K.finish_building(L, bake=True, bake_size=256)
