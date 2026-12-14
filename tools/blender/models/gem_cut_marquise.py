# gem_cut_marquise — marquise (navette) brilliant, 0.07 x 0.07 x 0.14, points toward +/-Z, origin = bbox center,
# table facing +Y. Pale Emissive_Gem everywhere (tinted in game); flat-shaded facets.
import propkit as K


def build(L):
    K.brilliant(L, 'marquise', rx=0.035, rz=0.07, crown=0.024, girdle=0.005, pavilion=0.041, table=0.52, n=16)
    K.recenter(L)
