# townsfolk_kit — shared pieces for the Undertown townsfolk (townsfolk_baker | townsfolk_lamplighter | townsfolk_kid).
# Unlike the crew (whose legs are part of `body`), townsfolk WALK: each leg is a thigh joint with a shin joint under it,
# both hanging from the model root, so the torso can sway and bob while the feet stay planted.
#   <name> (root) → body   pivot (0, HIP, 0)            torso + skirt / coat (no legs)
#                    │ ├ head   pivot (0, NECK, ~0.02)   look = rotation.y, nod = rotation.x
#                    │ ├ arm_l  pivot (+SX, SY, 0)       l = +X = their left; raise forward = negative rotation.x
#                    │ └ arm_r  pivot (-SX, SY, 0)
#                    ├ leg_l  pivot (+HX, HIP, 0)       thigh; swing forward = negative rotation.x
#                    │ └ shin_l pivot (+HX, KNEE, 0.01)  shin + boot; bend = positive rotation.x
#                    ├ leg_r / shin_r                    mirrored
# Rest pose = standing straight. Material Town_Accent is re-tinted per person in game (scarf / shirt stripes ...).
import math
import character_common as C
import crew_miner as K


def kit_mats(L):
    K.kit_mats(L)
    C.material(L, 'Town_Accent', '#c25a48', 0.0, 0.75)   # flat: tinted per person in game


def legs(rig, L, hip, knee, hx, thigh=(0.085, 0.07), shin=(0.065, 0.055), pants='Cloth', boot='BootBrown',
         boot_size=(0.15, 0.13, 0.25), sock=None, knee_cap=None):
    """Thigh + shin joints for both legs. thigh / shin = (top radius, bottom radius)."""
    for nm, s in (('l', 1), ('r', -1)):
        x = s * hx
        with rig.joint(f'leg_{nm}', pivot=(x, hip, 0.0)):
            C.limb(L, (x, hip + 0.03, 0.0), (x, knee, 0.01), thigh[0], thigh[1], mat=pants, segs=9, steps=1,
                   name='thigh')
            L.sphere(thigh[1] * 1.02, at=(x, knee, 0.01), mat=knee_cap or pants, segs=8, rings=5, name='knee')
        with rig.joint(f'shin_{nm}', pivot=(x, knee, 0.01), parent=f'leg_{nm}'):
            ank = boot_size[1] * 0.8
            C.limb(L, (x, knee, 0.01), (x, ank, 0.0), shin[0], shin[1], mat=sock or pants, segs=9, steps=1,
                   name='shin')
            w, h, d = boot_size
            C.ellipsoid(L, 1.0, at=(x, h * 0.5 + 0.015, 0.035), scale=(w * 0.55, h * 0.6, d * 0.55), mat=boot,
                        segs=10, rings=6, name='boot')
            C.ellipsoid(L, 1.0, at=(x, 0.014, 0.035), scale=(w * 0.53, 0.014, d * 0.54), mat='Sole', segs=10, rings=3,
                        name='sole')


def arms(rig, L, sx, sy, elbow, wrist, r, sleeve, fore, hand_mat='Skin', hand=0.12, cuff=None, extra=None):
    """Both arms (shoulder pivots at (±sx, sy, 0)); elbow / wrist given for the LEFT arm (x mirrored for the right).
    extra(side, wrist_pos) is called inside each arm's joint to add props (basket, pole ...)."""
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * sx, sy, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            e = (s * elbow[0], elbow[1], elbow[2])
            w = (s * wrist[0], wrist[1], wrist[2])
            K.arm(L, s, sh, e, w, r=r, sleeve=sleeve, fore=fore, cuff=cuff, cuff_r=r[1] * 1.1 if cuff else None,
                  segs=9)
            hp = (w[0] + s * 0.006, w[1] - hand * 0.55, w[2] + 0.02)
            K.hand(L, hp, s, hand, hand_mat, rot=(-10, 0, 0), lite=True)
            if extra:
                extra(s, hp)


def head_base(L, hc, hr, skin, ear_y=None, nose_r=0.032, nose_mat='NoseSoft', blush=True):
    C.ellipsoid(L, 1.0, at=hc, scale=hr, mat=skin, segs=14, rings=10, name='skull')
    K.ears(L, hc, hr, ear_y if ear_y is not None else hc[1] - 0.01, mat=skin)
    K.nose(L, (0, hc[1] - 0.025, K.surf_z(hc, hr, 0, hc[1] - 0.025, 0.006)), nose_r, nose_mat)
    if blush:
        K.cheeks(L, hc, hr, hr[0] * 0.62, hc[1] - 0.045, 0.03)


def skirt(L, y_top, y_hem, r_top, r_hem, mat, segs=18, flare=1.0, z=0.0, name='skirt'):
    """Bell skirt / coat tail as a lathe (open at the hem)."""
    prof = []
    n = 5
    for i in range(n + 1):
        t = i / n
        y = y_top + (y_hem - y_top) * t
        r = r_top + (r_hem - r_top) * (t ** (0.8 * flare))
        prof.append((r, y))
    prof.reverse()   # lathe wants bottom → top
    L.lathe(prof, at=(0, 0, z), mat=mat, segs=segs, name=name)
    L.torus(r_hem, 0.016, at=(0, y_hem + 0.008, z), axis='y', mat=mat, segs=segs, ring=3, name=name + '_hem')
