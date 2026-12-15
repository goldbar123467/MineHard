# cat_crown — Biscuit's little gold crown with five points and a ruby. Origin = the band's underside centre, front +Z.
import math
import buildkit as K
import propkit as P

MATS_EXTRA = {
    'Gold':  ('#e0b040', 0.9, 0.3, None, 0),
    'Velvet': ('#7a1e3a', 0.0, 0.9, None, 0),
}


def build(L):
    K.MATS.update(MATS_EXTRA)
    K.mats(L)
    P.mats(L, ['Emissive_Ruby', 'Emissive_Sapphire'])
    L.cyl(0.058, 0.03, at=(0, 0.015, 0), axis='y', mat='Gold', segs=16, name='band')
    L.sphere(0.05, at=(0, 0.02, 0), scale=(1.0, 0.6, 1.0), mat='Velvet', segs=12, rings=6, name='cap')
    for k in range(5):
        a = k / 5 * 2 * math.pi
        L.cyl(0.012, 0.04, at=(math.sin(a) * 0.056, 0.05, math.cos(a) * 0.056), axis='y', r2=0.002, mat='Gold', segs=4, name='point')
        L.sphere(0.006, at=(math.sin(a) * 0.056, 0.072, math.cos(a) * 0.056), mat='Gold', segs=6, rings=3, name='ball')
    P.brilliant(L, 'round', rx=0.012, rz=0.012, crown=0.005, girdle=0.002, pavilion=0.004, at=(0, 0.018, 0.059), rot=(90, 0, 0), mat='Emissive_Ruby', n=8, name='gem')
    for s in (-1, 1):
        P.brilliant(L, 'round', rx=0.008, rz=0.008, crown=0.004, girdle=0.002, pavilion=0.003, at=(s * 0.04, 0.018, 0.042), rot=(90, s * 40, 0), mat='Emissive_Sapphire', n=6, name='gem')
    K.finish_building(L, bake=False)
