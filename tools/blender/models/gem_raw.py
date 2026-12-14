# gem_raw — rough (unpolished) gem: a cluster of hexagonal crystals (Emissive_Gem, tinted in game) growing out of
# a small lump of host rock. ~0.14 x 0.12 x 0.14, origin = bbox center.
import propkit as K


def build(L):
    L.ico(0.058, at=(0, -0.032, 0), scale=(1.15, 0.62, 1.0), mat='Rock', sub=1, jitter=0.22, seed=3, name='matrix')
    L.ico(0.028, at=(0.045, -0.04, 0.035), scale=(1, 0.7, 1), mat='Rock', sub=0, jitter=0.2, seed=4, name='matrix')
    # (x, y, z, length, radius, tilt, yaw)
    S = 1.28
    spec = [
        (0.0, -0.02, 0.0, 0.085, 0.022, 6, 20),
        (0.012, -0.022, 0.01, 0.066, 0.017, 34, 60),
        (-0.014, -0.022, 0.006, 0.06, 0.016, 36, -70),
        (0.004, -0.022, -0.014, 0.058, 0.016, 38, 175),
        (-0.008, -0.025, 0.016, 0.044, 0.012, 58, -20),
        (0.02, -0.026, -0.008, 0.04, 0.011, 62, 115),
        (-0.022, -0.026, -0.012, 0.036, 0.01, 64, -135),
    ]
    for i, (x, y, z, ln, r, tilt, yaw) in enumerate(spec):
        K.crystal(L, (x * S, y * S, z * S), ln * S, r * S, tilt, yaw, seed=i, base=-0.006)
    K.recenter(L)
