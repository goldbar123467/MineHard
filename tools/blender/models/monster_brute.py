# monster_brute — The Deep: hulking cave golem. Top-heavy boulder body hunched forward, mossy shoulders, a glowing
# ember core in the chest with cracks running from it, ember shards on the back, deep-set glowing eyes,
# knuckle-dragging arms, stubby legs, a rusty shackle on one wrist and an old miner's pickaxe stuck in its back.
# Origin = floor center, 1.4 × 2.3 × 1.0, front +Z. Articulated (see character_common.Rig):
#   brute (root) ├ body   pivot (0, 0.8, 0)        pelvis (lean = rotation.x, twist = rotation.y)
#                │   ├ head   pivot (0, 1.84, 0.24)    neck
#                │   ├ arm_l  pivot (0.5, 1.74, 0.04)  shoulder (l = +X = its left); swing = rotation.x
#                │   └ arm_r  pivot (-0.5, 1.74, 0.04)
#                ├ leg_l  pivot (0.3, 0.76, 0)    hip; stride = rotation.x
#                └ leg_r  pivot (-0.3, 0.76, 0)
# Eyes = Emissive_Eyes, chest core + cracks + back shards = Emissive_Ember.
import character_common as C

NAME = 'monster_brute'
SH = (0.5, 1.74, 0.04)     # left shoulder
HIP = (0.3, 0.76, 0.0)     # left hip


def mats(L):
    C.material(L, 'GolemStone', '#6a655e', 0.0, 0.9, tex=('#34302c', '#8d877c', 41))
    C.material(L, 'GolemStoneDark', '#47423d', 0.0, 0.92, tex=('#24201d', '#5f5850', 42))
    C.material(L, 'Moss', '#56742f', 0.0, 0.95, tex=('#2a3f16', '#86a646', 43))
    C.material(L, 'Bone', '#d8c8a2', 0.0, 0.5, tex=('#a8946c', '#efe2c2', 34))


def rock(L, r, at, scale, seed, mat='GolemStone', sub=1, jitter=0.16, rot=(0, 0, 0), name='rock'):
    return L.ico(r, at=at, rot=rot, scale=scale, mat=mat, sub=sub, jitter=jitter, seed=seed, name=name)


def crack(L, pts, r=0.014):
    L.tube(pts, r, mat='Emissive_Ember', segs=4, name='crack')


def shard(L, at, rot, r, h, mat='Emissive_Ember'):
    L.lathe([(r * 1.1, -0.06), (r, h * 0.7), (0.0, h)], at=at, rot=rot, mat=mat, segs=5, smooth=False, name='shard')


def arm(L, s):
    sx, sy, sz = SH
    x = s * sx
    # shoulder boulder (covers the joint) + moss cap
    rock(L, 0.25, (x + s * 0.02, sy + 0.03, sz), (1.0, 0.85, 1.0), 10 + s, sub=2, jitter=0.12, name='shoulder')
    rock(L, 0.19, (x + s * 0.03, sy + 0.15, sz - 0.01), (1.05, 0.4, 1.05), 12 + s, mat='Moss', sub=1, jitter=0.18,
         name='moss')
    # upper arm, elbow, forearm (gorilla: forearm thicker), fist near the floor
    rock(L, 0.17, (s * 0.54, 1.45, 0.08), (0.95, 1.5, 0.95), 14 + s, rot=(0, 0, s * 6), name='upper_arm')
    rock(L, 0.13, (s * 0.55, 1.18, 0.13), (1.0, 1.0, 1.0), 16 + s, mat='GolemStoneDark', name='elbow')
    rock(L, 0.21, (s * 0.54, 0.88, 0.18), (1.0, 1.4, 1.0), 18 + s, sub=2, jitter=0.12, rot=(-8, 0, 0), name='forearm')
    # fist: knuckle block + thumb
    C.blob(L, (0.32, 0.3, 0.32), at=(s * 0.53, 0.47, 0.24), rot=(-10, 0, 0), mat='GolemStone', levels=2, name='fist')
    for k in range(3):
        L.ico(0.06, at=(s * (0.53 + (k - 1) * 0.09), 0.39, 0.38), scale=(1, 0.9, 1), mat='GolemStoneDark', sub=1,
              jitter=0.15, seed=30 + k, name='knuckle')
    L.ico(0.065, at=(s * 0.42, 0.5, 0.34), scale=(1, 1.3, 1), mat='GolemStone', sub=1, jitter=0.15, seed=34,
          name='thumb')
    crack(L, [(s * 0.68, 1.0, 0.22), (s * 0.71, 0.9, 0.25), (s * 0.68, 0.8, 0.27)], 0.012)
    if s < 0:   # rusty shackle with a broken chain on its right wrist
        L.torus(0.19, 0.035, at=(s * 0.54, 0.68, 0.21), axis='y', rot=(-8, 0, 0), mat='IronRusty', segs=14, ring=6,
                scale_minor=(0.8, 1.4), name='shackle')
        for k in range(3):
            L.torus(0.045, 0.013, at=(s * 0.56, 0.62 - k * 0.075, 0.42), axis='x' if k % 2 else 'z', mat='IronRusty',
                    segs=8, ring=4, name='chain')
    else:       # ember shard growing from the left forearm
        shard(L, (s * 0.66, 1.0, 0.06), (-55, 0, -s * 25), 0.04, 0.16)


def leg(L, s):
    x = s * HIP[0]
    rock(L, 0.22, (x, 0.62, 0.0), (1.0, 0.95, 1.0), 50 + s, sub=2, jitter=0.12, name='thigh')
    rock(L, 0.18, (x + s * 0.02, 0.34, 0.03), (1.0, 1.0, 1.0), 52 + s, sub=1, jitter=0.14, name='shin')
    C.blob(L, (0.36, 0.2, 0.48), at=(x + s * 0.02, 0.1, 0.08), mat='GolemStoneDark', levels=2, name='foot')
    for k in range(3):
        L.ico(0.055, at=(x + s * 0.02 + (k - 1) * 0.11, 0.06, 0.32), scale=(1, 0.8, 1.1), mat='GolemStone', sub=1,
              jitter=0.15, seed=60 + k, name='toe')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0.8, 0)):
        # pelvis + belly + chest (much wider at the top, leaning forward)
        C.blob(L, (0.74, 0.36, 0.52), at=(0, 0.84, 0.0), mat='GolemStoneDark', levels=2, name='pelvis')
        C.blob(L, (0.92, 0.86, 0.72), at=(0, 1.34, 0.05), rot=(12, 0, 0), taper=(1.28, 1.02), mat='GolemStone',
               levels=2, name='torso')
        # hunched back hump + mossy top
        rock(L, 0.33, (0, 1.8, -0.12), (1.5, 0.85, 1.05), 3, sub=2, jitter=0.1, name='hump')
        rock(L, 0.3, (0, 1.94, -0.13), (1.35, 0.36, 1.0), 4, mat='Moss', sub=1, jitter=0.15, name='moss')
        # loose boulders on the back and belly plates
        for k, (p, sc) in enumerate((((0.25, 1.52, -0.32), 0.14), ((-0.28, 1.38, -0.3), 0.15), ((0.0, 1.16, -0.3), 0.13),
                                     ((0.3, 1.14, 0.3), 0.11), ((-0.32, 1.1, 0.28), 0.12))):
            rock(L, sc, p, (1.2, 1.0, 0.8), 70 + k, mat='GolemStoneDark', name='boulder')
        # ember shards breaking out of the back (silhouette + glow from behind)
        shard(L, (-0.2, 1.88, -0.24), (-30, 0, 22), 0.06, 0.3)
        shard(L, (-0.05, 1.92, -0.3), (-42, 0, 4), 0.05, 0.24)
        shard(L, (-0.32, 1.78, -0.22), (-25, 0, 48), 0.04, 0.18)
        # ember core in the chest + cracks
        L.ico(0.12, at=(0, 1.48, 0.4), scale=(1.0, 1.15, 0.6), mat='Emissive_Ember', sub=1, jitter=0.12, seed=5,
              name='core')
        L.torus(0.13, 0.035, at=(0, 1.48, 0.38), axis='z', rot=(12, 0, 0), mat='GolemStoneDark', segs=10, ring=5,
                name='core_rim')
        crack(L, [(0.1, 1.55, 0.4), (0.22, 1.64, 0.38), (0.33, 1.62, 0.33), (0.42, 1.7, 0.26)])
        crack(L, [(-0.1, 1.43, 0.4), (-0.22, 1.36, 0.38), (-0.29, 1.4, 0.36), (-0.4, 1.3, 0.29)])
        crack(L, [(0.03, 1.35, 0.39), (0.06, 1.22, 0.36), (0.0, 1.08, 0.33)], 0.012)
        # old miner's pickaxe stuck in its back (head buried in the hump, handle up and back)
        L.cyl(0.026, 0.62, at=(0.3, 2.0, -0.36), axis='y', rot=(-35, 0, -30), mat='Wood', segs=7, name='pick_handle')
        L.box((0.06, 0.07, 0.4), at=(0.17, 1.76, -0.26), rot=(-35, 0, -30), mat='IronRusty', bevel=0.012, segs=1,
              taper=(0.6, 0.6), name='pick_head')
    with rig.joint('head', pivot=(0, 1.84, 0.24), parent='body'):
        C.blob(L, (0.38, 0.32, 0.34), at=(0, 1.96, 0.33), mat='GolemStone', levels=2, name='skull')
        # heavy brow ridge + deep-set eyes
        C.blob(L, (0.44, 0.11, 0.16), at=(0, 2.05, 0.45), rot=(-10, 0, 0), mat='GolemStoneDark', levels=1, name='brow')
        for s in (-1, 1):
            L.sphere(0.04, at=(s * 0.09, 1.98, 0.49), scale=(1.2, 0.8, 0.8), mat='Emissive_Eyes', segs=10, rings=6,
                     name='eye')
            # stubby stone horns
            L.lathe([(0.06, 0.0), (0.05, 0.08), (0.0, 0.16)], at=(s * 0.17, 2.08, 0.3), rot=(-20, 0, -s * 35),
                    mat='GolemStoneDark', segs=6, smooth=False, name='horn')
        # jutting jaw with stalagmite teeth
        C.blob(L, (0.42, 0.14, 0.24), at=(0, 1.82, 0.41), mat='GolemStoneDark', levels=1, name='jaw')
        for k, x in enumerate((-0.14, -0.05, 0.05, 0.14)):
            L.lathe([(0.027, 0.0), (0.0, 0.075 if k in (0, 3) else 0.045)], at=(x, 1.88, 0.5), mat='Bone', segs=5,
                    smooth=False, name='tooth')
        rock(L, 0.14, (0, 2.13, 0.27), (1.3, 0.45, 1.2), 8, mat='Moss', sub=1, jitter=0.15, name='moss_cap')
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        with rig.joint(nm, pivot=(s * SH[0], SH[1], SH[2]), parent='body'):
            arm(L, s)
    for nm, s in (('leg_l', 1), ('leg_r', -1)):
        with rig.joint(nm, pivot=(s * HIP[0], HIP[1], HIP[2])):
            leg(L, s)
    rig.install()
