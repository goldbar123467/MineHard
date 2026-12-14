# crew_hauler — Hiring Hall crew role "Hauler": a freckled, determined hauler girl with two stiff auburn pigtail braids,
# a slate work cap with a peak, a rust shirt with rolled sleeves, BIG tan leather work gloves, a coiled rope slung
# across her body (right shoulder → left hip), khaki trousers rolled at the shins, sturdy boots and a spare cart wheel
# strapped on her back (the role silhouette: cap peak + rope bandolier + wheel).
# Accent (material Crew_Accent, tinted by rarity in game): the waist sash (knot + tails on her left hip) + the braid ties.
# Origin = floor center, ~0.8 × 1.6 × 0.6, front +Z. Articulated (see character_common.Rig):
#   crew_hauler (root) → body  pivot (0, 0, 0)            whole figure incl. legs, rope coil and the wheel
#                         ├ head   pivot (0, 1.15, 0.02)    neck (look = rotation.y, nod = rotation.x); cap + braids
#                         ├ arm_l  pivot (0.235, 1.04, 0)   shoulder (l = +X = her left)
#                         └ arm_r  pivot (-0.235, 1.04, 0)  raise forward = negative rotation.x
import math
import character_common as C
import crew_miner as K

NAME = 'crew_hauler'
TORSO = [  # (rx, y, rz, dz)
    (0.17, 0.57, 0.14, 0.0), (0.21, 0.67, 0.165, 0.01), (0.225, 0.79, 0.17, 0.02), (0.235, 0.91, 0.17, 0.025),
    (0.228, 1.0, 0.16, 0.012), (0.18, 1.08, 0.13, 0.0), (0.085, 1.14, 0.075, 0.0)]
HC = (0.0, 1.33, 0.035)
HR = (0.155, 0.16, 0.15)


def mats(L):
    K.kit_mats(L)
    C.material(L, 'SkinFreckled', '#f0c19a', 0.0, 0.6)
    C.material(L, 'NoseSoft', '#e8a088', 0.0, 0.5)
    C.material(L, 'Freckle', '#b9643a', 0.0, 0.7)
    C.material(L, 'HairAuburn', '#8e3a1a', 0.0, 0.8)
    C.material(L, 'ShirtRust', '#b5532e', 0.0, 0.85)
    C.material(L, 'Khaki', '#857650', 0.0, 0.9)
    C.material(L, 'CapSlate', '#46617c', 0.0, 0.8)
    C.material(L, 'Glove', '#cf9f5c', 0.0, 0.7)
    C.material(L, 'GloveCuff', '#a5783e', 0.0, 0.7)


def rope_coil(L):
    """Two loops of rope around the torso in a tilted plane (high on her right shoulder, low on her left hip)."""
    y0, t = 0.9, 0.86
    for k, (off, dy, r) in enumerate(((0.028, 0.03, 0.024), (0.04, -0.012, 0.025), (0.03, -0.054, 0.023))):
        pts = []
        n = 16
        for i in range(n):
            th = 2 * math.pi * i / n
            x0 = 0.24 * math.sin(th)
            y = y0 + dy - t * x0
            rx = C.interp(TORSO, y, 0) + off
            rz = C.interp(TORSO, y, 2) + off
            dz = C.interp(TORSO, y, 3)
            pts.append((rx * math.sin(th), y0 + dy - t * rx * math.sin(th), dz + rz * math.cos(th)))
        L.tube(pts, r, mat='Rope', segs=5, closed_loop=True, name='rope')
    # whipping bands where the coil is tied
    for th in (0.0, math.pi):
        x = 0.0
        y = y0 - 0.018
        z = C.interp(TORSO, y, 3) + (C.interp(TORSO, y, 2) + 0.04) * math.cos(th)
        L.cyl(0.05, 0.05, at=(x, y, z), axis='x', rot=(0, 0, -40), mat='BeltLeather', segs=8, name='rope_tie')
    # loose end hanging at the hip
    L.tube([(0.2, 0.72, 0.12), (0.24, 0.62, 0.14), (0.25, 0.52, 0.12)], 0.02, mat='Rope', segs=5,
           radii=[0.022, 0.02, 0.016], name='rope_end')


def wheel(L):
    with K.frame(L, (0.0, 0.86, -0.25), (0, 0, 12)):
        L.torus(0.152, 0.026, axis='z', mat='WoodFlat', segs=16, ring=4, scale_minor=(1.0, 1.3), name='wheel_rim')
        L.cyl(0.04, 0.08, axis='z', mat='WoodDarkFlat', segs=8, name='hub')
        L.cyl(0.018, 0.1, axis='z', mat='IronBlack', segs=6, name='axle')
        for i in range(6):
            a = i * 60.0
            L.box((0.022, 0.13, 0.024), at=(0.085 * math.cos(math.radians(a + 90)), 0.085 * math.sin(math.radians(a + 90)), 0),
                  rot=(0, 0, a), mat='WoodFlat', bevel=0.0, segs=1, name='spoke')
    # straps holding it: over both shoulders
    for s in (-1, 1):
        K.strap(L, TORSO, 0.84, 1.07, math.pi - s * 0.45, width=0.045, off=0.012, nv=3, mat='BeltLeather',
                name='wheel_strap')


def braids(L):
    for s in (-1, 1):
        pts = [(s * 0.145, 1.3, -0.04), (s * 0.19, 1.24, -0.02), (s * 0.23, 1.185, 0.0), (s * 0.255, 1.14, 0.015)]
        for a, b in zip(pts[:-1], pts[1:]):
            m = tuple((a[i] + b[i]) / 2 for i in range(3))
            C.ellipsoid(L, 1.0, at=m, scale=(0.034, 0.042, 0.032), rot=(0, 0, s * 50), mat='HairAuburn', segs=6,
                        rings=4, name='braid')
        L.torus(0.022, 0.011, at=(s * 0.262, 1.128, 0.018), axis='y', rot=(0, 0, s * 50), mat='Crew_Accent', segs=8,
                ring=3, name='hair_tie')
        L.cyl(0.026, 0.06, at=(s * 0.285, 1.105, 0.02), axis='y', r2=0.012, rot=(0, 0, s * 130), mat='HairAuburn',
              segs=6, name='braid_tuft')


def face(L):
    C.ellipsoid(L, 1.0, at=HC, scale=HR, mat='SkinFreckled', segs=12, rings=9, name='skull')
    C.ellipsoid(L, 1.0, at=(0, 1.255, 0.055), scale=(0.12, 0.075, 0.11), mat='SkinFreckled', segs=10, rings=5,
                name='jaw')
    for s in (-1, 1):
        C.ellipsoid(L, 1.0, at=(s * HR[0] * 0.97, 1.32, HC[2]), scale=(0.032, 0.05, 0.028), rot=(0, s * -20, 0),
                    mat='SkinFreckled', segs=6, rings=4, name='ear')
    K.eyes(L, HC, HR, 0.062, 1.345, 0.032, pr=0.62)
    K.brow(L, HC, HR, 0.066, 1.395, 0.06, 0.018, 'HairAuburn', tilt=-10, off=0.01)
    K.nose(L, (0, 1.31, K.surf_z(HC, HR, 0, 1.31, 0.01)), 0.03, 'NoseSoft')
    K.cheeks(L, HC, HR, 0.098, 1.3, 0.028)
    for s in (-1, 1):   # freckles
        for (dx, dy) in ((0.06, 1.318), (0.085, 1.326), (0.075, 1.302), (0.1, 1.312)):
            x = s * dx
            L.sphere(0.0055, at=(x, dy, K.surf_z(HC, HR, x, dy, 0.0)), mat='Freckle', segs=4, rings=3, name='freckle')
    K.grin(L, HC, HR, 1.272, 0.055, 0.03, curve=0.016, teeth=True, tongue=False)
    # hair: back of the head + bangs under the cap
    L.sphere(1.0, at=(0, 1.335, 0.02), rot=(-100, 0, 0), scale=(0.163, 0.165, 0.168), mat='HairAuburn', segs=12,
             rings=6, hemi=True, name='hair')
    for (x, r) in ((-0.07, 20), (0.0, -5), (0.07, -25)):
        C.blob(L, (0.08, 0.05, 0.05), at=(x, 1.415, K.surf_z(HC, HR, x, 1.415, -0.005)), rot=(-20, 0, r),
               mat='HairAuburn', levels=1, name='bangs')
    braids(L)


def cap(L):
    with K.frame(L, (0, 1.43, 0.0), (-6, 0, -4)):
        L.lathe([(0.168, 0.0), (0.172, 0.03), (0.165, 0.07), (0.14, 0.11), (0.09, 0.135), (0.0, 0.142)],
                mat='CapSlate', segs=16, name='cap')
        L.sphere(0.02, at=(0, 0.142, 0), scale=(1, 0.6, 1), mat='CapSlate', segs=6, rings=3, name='cap_button')
        L.torus(0.168, 0.012, at=(0, 0.012, 0), axis='y', mat='BeltLeather', segs=14, ring=4, scale_minor=(0.6, 1.4),
                name='cap_band')
        # peak: a flattened half-disc (front half) sticking out at the front, tilted down a bit
        L.sphere(1.0, at=(0, 0.014, 0.03), rot=(102, 0, 0), scale=(0.16, 0.235, 0.016), mat='CapSlate', segs=14,
                 rings=4, hemi=True, name='cap_peak')


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0, 0)):
        for s in (-1, 1):
            K.boot(L, s * 0.115, z=0.04, w=0.165, h=0.17, d=0.27, lite=True)
            C.limb(L, (s * 0.11, 0.2, 0.01), (s * 0.12, 0.62, 0.0), 0.085, 0.105, mat='Khaki', segs=10, steps=1,
                   name='leg')
            L.torus(0.088, 0.024, at=(s * 0.11, 0.3, 0.01), axis='y', mat='Khaki', segs=8, ring=3, name='roll')
        C.ell_loft(L, TORSO, segs=16, mat='ShirtRust', name='torso')
        K.band(L, TORSO, 0.53, 0.62, off=0.012, mat='Khaki', bulge=0.006, name='hips')
        # waist sash (accent): band + knot on her left hip + two tails
        K.band(L, TORSO, 0.6, 0.68, off=0.024, mat='Crew_Accent', bulge=0.008, name='sash')
        C.ellipsoid(L, 1.0, at=(0.19, 0.635, 0.135), scale=(0.05, 0.045, 0.04), mat='Crew_Accent', segs=8, rings=5,
                    name='sash_knot')
        for k, (dx, rz) in enumerate(((0.17, 8), (0.215, -10))):
            L.box((0.055, 0.16, 0.014), at=(dx, 0.54, 0.15 - k * 0.02), rot=(-6, 25, rz), mat='Crew_Accent', bevel=0.005,
                  segs=1, name='sash_tail')
        L.torus(0.06, 0.02, at=(0, 1.11, 0.0), axis='y', mat='ShirtRust', segs=10, ring=3, name='collar')
        rope_coil(L)
        wheel(L)
    with rig.joint('head', pivot=(0, 1.15, 0.02), parent='body'):
        face(L)
        cap(L)
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * 0.235, 1.04, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            elbow = (s * 0.3, 0.82, 0.0)
            wrist = (s * 0.32, 0.65, 0.06)
            K.arm(L, s, sh, elbow, wrist, r=(0.085, 0.075, 0.062, 0.056), sleeve='ShirtRust', fore='SkinFreckled',
                  cuff='ShirtRust', cuff_r=0.072)
            # big work glove with a flared cuff
            L.cyl(0.072, 0.09, at=(s * 0.322, 0.665, 0.065), axis='y', r2=0.09, rot=(-18, 0, s * 6), mat='GloveCuff',
                  segs=10, name='glove_cuff')
            K.hand(L, (s * 0.328, 0.575, 0.085), s, 0.145, 'Glove', rot=(-15, 0, 0))
    rig.install()
