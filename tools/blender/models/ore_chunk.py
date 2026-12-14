# ore_chunk — a lump of ore knocked off the rock: a wedge of host rock (material Rock) split open along a vein, with
# a crust of ore crystals (Emissive_Ore) erupting from the broken face and a few strays on the back. Debris: the game
# spawns it when a vein cracks and when a rarer rock splits, tints the rock per layer and the crystals per mineral,
# and tumbles it with physics, so it must read from every side. Origin = bbox centre, ~0.9 m across (the game scales
# it like its other debris, size = metres).
import orekit as O


def build(L):
    import propkit as K
    O.flat_rock(L)
    O.lump(L, (0, -0.08, 0), 0.38, seed=21, scale=(1.2, 0.62, 1.0), sub=1, jitter=0.22, name='matrix')
    O.lump(L, (0.26, -0.16, -0.14), 0.2, seed=22, scale=(1.0, 0.75, 1.1), sub=1, jitter=0.25, name='matrix')
    # the broken face: a dense crust of crystals leaning up and toward +Z (length, radius, tilt, yaw, dx, dz)
    O.spray(L, (0.0, 0.02, 0.04), (24, 0), [
        (0.56, 0.11, 0, 0, 0.0, 0.0),
        (0.44, 0.095, 16, 75, 0.13, -0.03),
        (0.42, 0.09, 18, -70, -0.13, -0.01),
        (0.36, 0.08, 22, 165, 0.02, -0.13),
        (0.3, 0.07, 30, 120, 0.2, 0.07),
        (0.28, 0.066, 32, -125, -0.2, 0.08),
        (0.22, 0.055, 40, 25, 0.07, 0.18),
        (0.2, 0.05, 42, -30, -0.09, 0.19),
        (0.18, 0.045, 46, 200, -0.16, -0.16),
    ], seed=3, name='crystal')
    # stray points on the back and underside, so it sparkles while it tumbles
    O.quartz(L, (-0.34, -0.1, -0.1), 0.2, 0.05, tilt=72, yaw=-100, seed=41, name='crystal')
    O.quartz(L, (0.34, -0.06, -0.26), 0.17, 0.045, tilt=64, yaw=150, seed=42, name='crystal')
    O.quartz(L, (-0.05, -0.26, -0.2), 0.15, 0.04, tilt=128, yaw=200, seed=43, name='crystal')
    O.quartz(L, (0.1, -0.28, 0.2), 0.13, 0.035, tilt=140, yaw=20, seed=44, name='crystal')
    K.recenter(L)
