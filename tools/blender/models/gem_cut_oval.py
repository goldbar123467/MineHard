# gem_cut_oval — oval brilliant, 0.08 x 0.08 x 0.12 (long axis Z), origin = bbox center, table facing +Y.
# Pale Emissive_Gem everywhere (the game tints it per gem); flat-shaded crown + pavilion facets.
import propkit as K


def build(L):
    K.brilliant(L, 'oval', rx=0.04, rz=0.06, crown=0.028, girdle=0.006, pavilion=0.046, table=0.55, n=16)
    K.recenter(L)
