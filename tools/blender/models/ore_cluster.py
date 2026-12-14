# ore_cluster — the jackpot piece: a heavy druse of big ore crystals on a slab of host rock. The game launches a few
# of these out of epic / legendary rocks when they split (and out of every Crystal Core), so they have to look like
# a treasure even while tumbling: one tall king crystal, a ring of medium ones fanning out, small points filling the
# gaps. Rock = material Rock (tinted per layer), crystals = Emissive_Ore (tinted per mineral, glowing).
# Origin = bbox centre, ~1 m (the game scales it; size = metres).
import orekit as O


def build(L):
    import propkit as K
    O.flat_rock(L)
    O.lump(L, (0, -0.02, 0), 0.42, seed=51, scale=(1.2, 0.5, 1.05), sub=2, jitter=0.16, name='matrix')
    O.lump(L, (-0.28, -0.08, 0.2), 0.2, seed=52, scale=(1.0, 0.7, 1.0), sub=1, jitter=0.22, name='matrix')
    top = 0.12
    # king crystal + the main ring (length, radius, tilt, yaw, x, z)
    ring = [
        (0.78, 0.12, 6, 0, 0.0, 0.0),
        (0.56, 0.095, 26, 20, 0.12, 0.08),
        (0.52, 0.09, 28, 95, 0.1, -0.12),
        (0.5, 0.09, 30, 175, -0.12, -0.08),
        (0.46, 0.085, 30, 250, -0.12, 0.1),
        (0.4, 0.075, 40, 310, 0.04, 0.17),
        (0.34, 0.065, 46, 135, 0.2, -0.02),
        (0.3, 0.06, 48, 215, -0.2, -0.16),
        (0.26, 0.05, 56, 40, 0.25, 0.18),
        (0.24, 0.05, 58, 280, -0.26, 0.2),
        (0.2, 0.042, 62, 160, 0.06, -0.27),
        (0.18, 0.04, 64, 340, -0.05, 0.3),
        (0.16, 0.036, 66, 100, 0.3, -0.18),
        (0.15, 0.034, 68, 230, -0.32, -0.04),
    ]
    for i, (ln, r, tilt, yaw, x, z) in enumerate(ring):
        O.quartz(L, (x, top - abs(x) * 0.25 - abs(z) * 0.2, z), ln, r, tilt=tilt, yaw=yaw, seed=60 + i,
                 term=0.28, lean=0.2, name='crystal')
    # a few points out of the underside so it sparkles from any angle as it tumbles
    for i, (x, z, tilt, yaw) in enumerate(((0.3, 0.1, 115, 60), (-0.25, -0.2, 120, 230), (0.05, 0.3, 130, 10))):
        O.quartz(L, (x, -0.14, z), 0.16, 0.04, tilt=tilt, yaw=yaw, seed=90 + i, name='crystal')
    K.recenter(L)
