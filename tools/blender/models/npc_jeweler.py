# npc_jeweler — Gem Market: Brimm the dwarf jeweler. Barrel-chested, huge ginger beard with gold braid beads,
# burgundy felt cap with a tassel, brass loupe strapped over his right eye, leather apron with tools in the pocket,
# holding a sparkling gem up in his right hand.
# Origin = floor center, ~0.8 × 1.6 × 0.6, front +Z. Articulated (see character_common.Rig):
#   jeweler (root) → body  pivot (0, 0, 0)        whole figure incl. legs (sway about the feet)
#                     ├ head   pivot (0, 1.12, 0.02)   neck (look = rotation.y, nod = rotation.x), beard moves with it
#                     ├ arm_l  pivot (0.29, 1.02, 0)    shoulder (l = +X = his left)
#                     └ arm_r  pivot (-0.29, 1.02, 0)   raise forward = negative rotation.x
import character_common as C

NAME = 'npc_jeweler'
TORSO = [  # (rx, y, rz, dz)
    (0.2, 0.4, 0.16, 0.0), (0.27, 0.55, 0.21, 0.02), (0.3, 0.72, 0.24, 0.04), (0.295, 0.86, 0.23, 0.035),
    (0.27, 0.97, 0.2, 0.01), (0.2, 1.06, 0.15, -0.01), (0.09, 1.13, 0.08, 0.0)]


def mats(L):
    C.common_mats(L)
    C.material(L, 'SkinDwarf', '#e2a983', 0.0, 0.6)
    C.material(L, 'SkinDwarfNose', '#dd8b72', 0.0, 0.5)
    C.material(L, 'HairGinger', '#c0622d', 0.0, 0.85, tex=('#7a3615', '#e08a48', 61))
    C.material(L, 'ShirtBlue', '#3d6f8f', 0.0, 0.9, tex=('#26475e', '#5a8fae', 62))
    C.material(L, 'TrouserBrown', '#5a4632', 0.0, 0.9, tex=('#382a1c', '#74604a', 63))
    C.material(L, 'FeltBurgundy', '#7a2838', 0.0, 0.95, tex=('#4a1420', '#9a3a4c', 64))
    C.material(L, 'BootLeather', '#3a2618', 0.0, 0.6, tex=('#1e130a', '#57391f', 65))


def build(L):
    mats(L)
    rig = C.Rig(L, NAME)
    with rig.joint('body', pivot=(0, 0, 0)):
        # boots + short legs
        for s in (-1, 1):
            C.blob(L, (0.19, 0.15, 0.3), at=(s * 0.13, 0.075, 0.04), mat='BootLeather', levels=2, name='boot')
            L.torus(0.085, 0.02, at=(s * 0.13, 0.17, 0.0), axis='y', mat='BootLeather', segs=10, ring=4, name='boot_cuff')
            C.limb(L, (s * 0.13, 0.15, 0.0), (s * 0.13, 0.46, 0.0), 0.085, 0.1, mat='TrouserBrown', segs=10, steps=1,
                   name='leg')
        # barrel torso (shirt)
        C.ell_loft(L, TORSO, segs=16, mat='ShirtBlue', name='torso')
        # leather apron: bib + skirt hanging over the legs, neck strap, pocket with tools
        C.front_panel(L, TORSO, 0.28, 1.0, 1.05, 0.55, off=0.012, nu=10, nv=5, mat='Leather', below=0.45, name='apron')
        for s in (-1, 1):
            C.limb(L, (s * 0.1, 1.0, 0.19), (s * 0.08, 1.1, 0.06), 0.012, mat='Leather', segs=4, steps=1, name='strap')
        L.box((0.2, 0.12, 0.03), at=(0.0, 0.7, 0.305), rot=(-8, 0, 0), mat='Leather', bevel=0.008, segs=1,
              name='pocket')
        L.box((0.21, 0.02, 0.035), at=(0.0, 0.76, 0.31), rot=(-8, 0, 0), mat='BootLeather', bevel=0.004, segs=1,
              name='pocket_hem')
        L.cyl(0.008, 0.12, at=(-0.05, 0.79, 0.3), axis='y', rot=(0, 0, 10), mat='Steel', segs=5, name='tweezers')
        L.cyl(0.012, 0.1, at=(0.04, 0.8, 0.3), axis='y', rot=(0, 0, -8), mat='Wood', segs=6, name='file')
        L.box((0.035, 0.03, 0.025), at=(0.05, 0.86, 0.3), mat='SteelDark', bevel=0.004, segs=1, name='hammer_head')
        # belt with a gold buckle + gem pouch on the hip
        L.torus(0.29, 0.025, at=(0, 0.6, 0.03), axis='y', mat='BootLeather', segs=18, ring=4, scale_minor=(0.6, 1.4),
                rot=(0, 0, 0), name='belt')
        L.box((0.07, 0.06, 0.02), at=(0.0, 0.6, 0.32), mat='Gold', bevel=0.006, segs=1, name='buckle')
        C.ellipsoid(L, 1.0, at=(0.27, 0.5, 0.1), scale=(0.06, 0.08, 0.06), mat='Leather', segs=8, rings=6, name='pouch')
        L.torus(0.03, 0.008, at=(0.27, 0.57, 0.1), axis='y', mat='Gold', segs=8, ring=4, name='pouch_tie')
    with rig.joint('head', pivot=(0, 1.12, 0.02), parent='body'):
        C.ellipsoid(L, 1.0, at=(0, 1.3, 0.03), scale=(0.165, 0.17, 0.16), mat='SkinDwarf', segs=14, rings=10, name='skull')
        for s in (-1, 1):
            C.ellipsoid(L, 1.0, at=(s * 0.165, 1.3, 0.02), scale=(0.03, 0.05, 0.035), mat='SkinDwarf', segs=8, rings=5,
                        name='ear')
            # beady eyes, bushy brows, mustache halves
            L.sphere(0.026, at=(s * 0.064, 1.322, 0.172), mat='EyeDark', segs=8, rings=5, name='eye')
            C.blob(L, (0.09, 0.04, 0.05), at=(s * 0.068, 1.37, 0.175), rot=(0, 0, -s * 14), mat='HairGinger', levels=1,
                   name='brow')
            C.ellipsoid(L, 1.0, at=(s * 0.06, 1.235, 0.205), scale=(0.08, 0.035, 0.045), rot=(0, s * 15, -s * 22),
                        mat='HairGinger', segs=8, rings=5, name='mustache')
            # sideburns into the beard
            C.ellipsoid(L, 1.0, at=(s * 0.13, 1.22, 0.08), scale=(0.06, 0.12, 0.08), mat='HairGinger', segs=8, rings=6,
                        name='sideburn')
        # big nose
        L.sphere(0.06, at=(0, 1.285, 0.2), scale=(1.0, 0.9, 0.9), mat='SkinDwarfNose', segs=10, rings=7, name='nose')
        # big beard down over the chest, braided tip with gold beads
        C.ellipsoid(L, 1.0, at=(0, 1.13, 0.13), scale=(0.18, 0.17, 0.12), mat='HairGinger', segs=12, rings=8, name='beard')
        C.ellipsoid(L, 1.0, at=(0, 0.98, 0.19), scale=(0.11, 0.12, 0.08), rot=(-12, 0, 0), mat='HairGinger', segs=10,
                    rings=6, name='beard_low')
        L.torus(0.035, 0.012, at=(0, 0.9, 0.22), axis='y', rot=(-15, 0, 0), mat='Gold', segs=8, ring=4, name='bead')
        C.ellipsoid(L, 1.0, at=(0, 0.86, 0.225), scale=(0.035, 0.05, 0.03), mat='HairGinger', segs=8, rings=5,
                    name='braid_tip')
        L.torus(0.025, 0.01, at=(0, 0.83, 0.225), axis='y', rot=(-15, 0, 0), mat='Gold', segs=6, ring=4, name='bead')
        # brass loupe over his right eye (−X) on a leather strap
        L.cyl(0.03, 0.05, at=(-0.064, 1.322, 0.2), axis='z', mat='Brass', segs=10, name='loupe')
        L.cyl(0.036, 0.015, at=(-0.064, 1.322, 0.228), axis='z', mat='Brass', segs=10, name='loupe_rim')
        L.cyl(0.027, 0.006, at=(-0.064, 1.322, 0.237), axis='z', mat='Lens', segs=10, name='loupe_lens')
        L.torus(0.168, 0.01, at=(0, 1.34, 0.03), axis='y', rot=(0, 0, 10), mat='BootLeather', segs=16, ring=4,
                name='loupe_strap')
        # felt cap with a band and a drooping tassel tail
        L.lathe([(0.176, 1.385), (0.18, 1.42), (0.165, 1.47), (0.13, 1.515), (0.07, 1.545), (0.0, 1.555)], at=(0, 0, 0.02),
                mat='FeltBurgundy', segs=16, name='cap')
        L.torus(0.177, 0.022, at=(0, 1.4, 0.02), axis='y', mat='BootLeather', segs=14, ring=4, name='cap_band')
        L.tube([(0.0, 1.52, -0.02), (0.02, 1.59, -0.08), (0.05, 1.58, -0.16), (0.07, 1.5, -0.2)], 0.05, mat='FeltBurgundy',
               segs=8, radii=[0.08, 0.06, 0.04, 0.025], name='cap_tail')
        L.sphere(0.035, at=(0.075, 1.46, -0.21), mat='Gold', segs=8, rings=5, name='tassel')
    for nm, s in (('arm_l', 1), ('arm_r', -1)):
        sh = (s * 0.29, 1.02, 0.0)
        with rig.joint(nm, pivot=sh, parent='body'):
            elbow = (s * 0.355, 0.78, 0.02)
            wrist = (s * 0.37, 0.6, 0.12) if s > 0 else (s * 0.34, 0.68, 0.2)
            L.sphere(0.09, at=sh, mat='ShirtBlue', segs=8, rings=5, name='shoulder')
            C.limb(L, sh, elbow, 0.085, 0.075, mat='ShirtBlue', segs=10, steps=1, name='upper_arm')
            L.torus(0.072, 0.025, at=elbow, axis='y', mat='ShirtBlue', segs=10, ring=4, name='rolled_sleeve')
            C.limb(L, elbow, wrist, 0.068, 0.058, mat='SkinDwarf', segs=10, steps=1, name='forearm')
            hand = (wrist[0], wrist[1] - 0.05, wrist[2] + 0.03) if s > 0 else (wrist[0], wrist[1] - 0.02, wrist[2] + 0.05)
            C.mitten(L, hand, s, size=0.125, mat='SkinDwarf', rot=(-20 if s > 0 else -60, 0, 0))
            if s < 0:   # holding a cut gem up to show it off
                L.lathe([(0.0, -0.025), (0.03, 0.0), (0.022, 0.012), (0.0, 0.014)], at=(s * 0.33, 0.71, 0.28),
                        rot=(70, 0, 0), mat='Emissive_Gem', segs=8, smooth=False, name='gem')
    rig.install()
