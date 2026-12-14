# gem_cut_emerald — emerald (step) cut, 0.09 x 0.07 x 0.12, origin = bbox center, table facing +Y.
# Pale Emissive_Gem everywhere (tinted in game); 2 crown steps + table, 3 pavilion steps to a short keel.
import propkit as K


def build(L):
    K.step_cut(L, hx=0.045, hz=0.06, crown=0.022, girdle=0.006, pavilion=0.042)
    K.recenter(L)
