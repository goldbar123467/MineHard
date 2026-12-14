# gem_cut_round — round brilliant, 0.10 x 0.08 x 0.10, origin = bbox center, table facing +Y.
# Pale Emissive_Gem everywhere (the game tints it per gem); flat-shaded crown + pavilion facets.
import propkit as K


def build(L):
    K.brilliant(L, 'round', rx=0.05, rz=0.05, crown=0.028, girdle=0.006, pavilion=0.046, table=0.56, n=16)
    K.recenter(L)
