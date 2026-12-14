# weapon_cobalt_blade — rare. Origin = grip, blade along +Y to y≈0.95, pommel below (y≈-0.14). Edges face +/-Z.
# Cobalt-blue blade with glowing ice-blue edges (Emissive_Blade), swept silver guard with a set stone, blue leather
# grip with silver wire, faceted silver pommel with a glowing stone.
import propkit as K
import gearkit as G


def build(L):
    K.mats(L)
    L.lathe([(0.0, -0.14), (0.016, -0.14), (0.03, -0.125), (0.032, -0.108), (0.022, -0.092), (0.014, -0.085),
             (0.0, -0.085)], mat='Silver', segs=8, smooth=False, name='pommel')
    for sx in (-1, 1):
        K.brilliant(L, 'round', rx=0.014, rz=0.014, crown=0.006, girdle=0.002, pavilion=0.004, at=(sx * 0.024, -0.114, 0),
                    rot=(0, 0, -90 * sx), mat='Emissive_Blade', n=8, name='pommel_stone')
    G.grip(L, -0.085, 0.066, 0.0185, mat='LeatherBlue', wrap='Silver', turns=6)
    L.cyl(0.023, 0.014, at=(0, 0.07, 0), mat='Silver', segs=10, bevel=0.003, bsegs=1, name='collar')
    # swept guard: quillons along +/-Z curving up toward the blade
    for s in (1, -1):
        pts = [(0.0, 0.085, s * 0.02), (0.0, 0.086, s * 0.055), (0.0, 0.095, s * 0.08), (0.0, 0.112, s * 0.097)]
        L.tube(pts, 0.011, mat='Silver', segs=6, radii=[0.013, 0.012, 0.01, 0.007], name='quillon')
        L.sphere(0.011, at=(0.0, 0.114, s * 0.098), mat='Silver', segs=8, rings=5, name='quillon_tip')
    L.box((0.04, 0.036, 0.05), at=(0, 0.088, 0), mat='CobaltDark', bevel=0.008, segs=1, name='guard_block')
    for sx in (-1, 1):
        K.brilliant(L, 'oval', rx=0.012, rz=0.016, crown=0.006, girdle=0.002, pavilion=0.004, at=(sx * 0.021, 0.088, 0),
                    rot=(0, 0, -90 * sx), mat='Emissive_Blade', n=8, name='guard_stone')
    G.blade(L, 0.1, 0.95, 0.042, 0.0085, tip=0.15, core='Cobalt', edge='Emissive_Blade', edge_frac=0.3,
            fuller='CobaltDark', fuller_w=0.01)
