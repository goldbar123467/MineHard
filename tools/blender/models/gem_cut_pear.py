# gem_cut_pear — pear (teardrop) brilliant, 0.08 x 0.08 x 0.13, point toward +Z, origin = bbox center,
# table facing +Y. Pale Emissive_Gem everywhere (tinted in game); flat-shaded facets.
import propkit as K


def build(L):
    K.brilliant(L, 'pear', rx=0.04, rz=0.065, crown=0.028, girdle=0.006, pavilion=0.046, table=0.55, n=16)
    K.recenter(L)
