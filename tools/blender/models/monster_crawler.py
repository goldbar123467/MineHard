# monster_crawler — The Deep: armored cave crawler (pill-bug carapace, glowing crystal growths, mandibles).
# Origin = floor center, 0.9 × 0.6 × 1.1, front +Z. Articulated (see character_common.Rig):
#   crawler (root) → body  pivot (0, 0.32, -0.05)   carapace center
#                     ├ head    pivot (0, 0.32, 0.29)    neck   (nod = rotation.x, look = rotation.y)
#                     └ leg_fl / leg_fr / leg_bl / leg_br    pivot at the hip on the body (l = +X = its left)
#                       legs swing forward/back about Y (stride) and lift about Z.
# Eyes = Emissive_Eyes, back crystals = Emissive_Crystal. Few materials per part (draw calls: they come in swarms).
import character_common as C

NAME = 'monster_crawler'
HIP_Y = 0.28


def mats(L):
    C.material(L, 'Chitin', '#2c2a3c', 0.15, 0.42, tex=('#141320', '#46405c', 31))
    C.material(L, 'ChitinPlate', '#3a3550', 0.2, 0.38, tex=('#1c1a2a', '#5a5274', 32))
    C.material(L, 'ChitinBelly', '#6b5640', 0.0, 0.7, tex=('#3b2c1f', '#8a7252', 33))
    C.material(L, 'Bone', '#d8c8a2', 0.0, 0.5, tex=('#a8946c', '#efe2c2', 34))


def leg(L, side, front):
    """side +1 = left (+X), front +1/-1. Hip on the body, knee up and out, foot on the floor."""
    hz = 0.12 if front > 0 else -0.2
    hip = (side * 0.2, HIP_Y, hz)
    knee = (side * 0.36, 0.45, hz + front * 0.07)
    ankle = (side * 0.43, 0.14, hz + front * 0.17)
    foot = (side * 0.43, 0.0, hz + front * 0.2)
    L.sphere(0.07, at=hip, mat='Chitin', segs=10, rings=6, name='hip_ball')
    C.limb(L, hip, knee, 0.068, 0.056, mat='Chitin', segs=8, steps=2, bulge=0.3, name='femur')
    L.sphere(0.06, at=knee, mat='Chitin', segs=10, rings=6, name='knee')
    C.limb(L, knee, ankle, 0.056, 0.036, mat='Chitin', segs=8, steps=2, bulge=0.2, name='tibia')
    L.torus(0.038, 0.012, at=ankle, axis='y', mat='Bone', segs=8, ring=4, name='cuff')
    # hooked claw
    C.limb(L, ankle, foot, 0.036, 0.008, mat='Bone', segs=6, steps=1, name='claw')
    # spines on the knee and the shin
    for t, ln in ((0.0, 0.09), (0.45, 0.06)):
        p = [knee[i] + (ankle[i] - knee[i]) * t for i in range(3)]
        tip = (p[0] + side * ln * 0.8, p[1] + ln * 0.5, p[2] - front * ln * 0.3)
        C.limb(L, p, tip, 0.018, 0.002, mat='Bone', segs=5, steps=1, name='spine')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0.3, -0.05)):
        # abdomen + thorax
        C.ellipsoid(L, 1.0, at=(0, 0.31, -0.2), scale=(0.29, 0.16, 0.3), mat='Chitin', segs=14, rings=8, name='abdomen')
        C.ellipsoid(L, 1.0, at=(0, 0.3, 0.12), scale=(0.22, 0.13, 0.19), mat='Chitin', segs=12, rings=8, name='thorax')
        C.ellipsoid(L, 1.0, at=(0, 0.22, -0.1), scale=(0.24, 0.08, 0.36), mat='ChitinBelly', segs=12, rings=6, name='belly')
        # overlapping armor plates (pill bug), front plate covers the thorax
        plates = [(0.17, 0.24, 0.15, 0.13), (0.02, 0.29, 0.18, 0.14), (-0.14, 0.3, 0.19, 0.13),
                  (-0.29, 0.28, 0.17, 0.12), (-0.42, 0.22, 0.14, 0.1)]
        for k, (z, sx, sy, sz) in enumerate(plates):
            C.ellipsoid(L, 1.0, at=(0, 0.32 + (0.01 if k else -0.01), z), scale=(sx, sy, sz), rot=(-8 + k * 5, 0, 0),
                        mat='ChitinPlate', segs=14, rings=8, name='plate')
            # bony rim knobs along each plate's sides
            for s in (-1, 1):
                L.sphere(0.032, at=(s * (sx - 0.02), 0.28, z), mat='Bone', segs=6, rings=4, name='knob')
        # rock crust on the back + the glowing crystal cluster growing from it (reads from far in the dark)
        L.ico(0.1, at=(0.0, 0.47, -0.16), scale=(1.5, 0.45, 1.9), mat='ChitinBelly', sub=1, jitter=0.2, seed=3, name='crust')
        crystals = [((0.0, 0.47, -0.15), (6, 0, 4), 0.06, 0.13), ((0.07, 0.47, -0.06), (18, 0, -34), 0.042, 0.1),
                    ((-0.08, 0.47, -0.24), (-20, 0, 32), 0.046, 0.11), ((0.08, 0.46, -0.27), (-30, 0, -30), 0.034, 0.08),
                    ((-0.07, 0.47, -0.03), (24, 0, 30), 0.034, 0.08), ((0.0, 0.46, -0.32), (-40, 0, 0), 0.03, 0.07)]
        for (p, r, rad, h) in crystals:
            L.lathe([(rad * 1.05, -0.04), (rad, h * 0.72), (0.0, h)], at=p, rot=r, mat='Emissive_Crystal', segs=6,
                    smooth=False, name='crystal')
        # tail spike
        C.limb(L, (0, 0.28, -0.46), (0, 0.22, -0.55), 0.05, 0.01, mat='Bone', segs=6, steps=1, name='tail')

    with rig.joint('head', pivot=(0, 0.3, 0.29), parent='body'):
        C.ellipsoid(L, 1.0, at=(0, 0.29, 0.37), scale=(0.18, 0.12, 0.13), mat='ChitinPlate', segs=12, rings=8, name='skull')
        C.ellipsoid(L, 1.0, at=(0, 0.36, 0.37), scale=(0.2, 0.065, 0.13), rot=(-12, 0, 0), mat='ChitinPlate', segs=12,
                    rings=6, name='brow')
        # glowing eyes: two big, two small
        for s in (-1, 1):
            L.sphere(0.04, at=(s * 0.07, 0.32, 0.47), mat='Emissive_Eyes', segs=10, rings=6, name='eye')
            L.sphere(0.025, at=(s * 0.135, 0.315, 0.43), mat='Emissive_Eyes', segs=8, rings=5, name='eye_s')
            # mandibles curl inward
            C.limb(L, (s * 0.085, 0.24, 0.44), (s * 0.08, 0.225, 0.51), 0.034, 0.025, mat='Bone', segs=7, steps=1,
                   name='mandible')
            C.limb(L, (s * 0.08, 0.225, 0.51), (s * 0.02, 0.22, 0.555), 0.025, 0.004, mat='Bone', segs=7, steps=1,
                   name='mandible_tip')
            # antennae
            L.tube([(s * 0.05, 0.38, 0.43), (s * 0.12, 0.47, 0.48), (s * 0.2, 0.54, 0.46), (s * 0.27, 0.57, 0.39)],
                   0.01, mat='ChitinPlate', segs=5, radii=[0.016, 0.012, 0.009, 0.004], name='antenna')
        # mouth slit between the mandibles
        C.ellipsoid(L, 1.0, at=(0, 0.25, 0.47), scale=(0.065, 0.028, 0.03), mat='Bone', segs=8, rings=4, name='mouth')

    for nm, side, front in (('leg_fl', 1, 1), ('leg_fr', -1, 1), ('leg_bl', 1, -1), ('leg_br', -1, -1)):
        hz = 0.12 if front > 0 else -0.2
        with rig.joint(nm, pivot=(side * 0.2, HIP_Y, hz), parent='body'):
            leg(L, side, front)
    rig.install()
