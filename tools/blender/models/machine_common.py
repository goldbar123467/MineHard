# Shared pieces for the auto-miner bases (piston / drill): skid plate, hazard edge, bolts, shaft port.
# Tool axis (where the game's procedural shaft comes out) = y 1.0 at the front face.
TOOL_Y = 1.0


def skid(L, w=1.2, d=1.3, paint='PaintPiston'):
    L.box((w, 0.08, d), at=(0, 0.04, 0), mat='Tread', bevel=0.02, segs=2, uv=2.5, name='skid')
    L.box((w - 0.12, 0.04, d - 0.12), at=(0, 0.1, 0), mat='IronBlack', bevel=0.012, segs=1, name='skid_top')
    # hazard strip on the front edge and the back edge
    L.box((w - 0.1, 0.05, 0.1), at=(0, 0.105, d / 2 - 0.08), mat='Hazard', bevel=0.008, segs=1, uv=3.5, name='hz')
    L.box((w - 0.1, 0.05, 0.1), at=(0, 0.105, -d / 2 + 0.08), mat='Hazard', bevel=0.008, segs=1, uv=3.5, name='hz')
    # anchor bolts
    for x in (-w / 2 + 0.07, w / 2 - 0.07):
        for z in (-d / 2 + 0.07, d / 2 - 0.07):
            L.cyl(0.035, 0.05, at=(x, 0.105, z), mat='SteelDark', segs=6, bevel=0.006, bsegs=1, smooth=False, name='bolt')


def port(L, z, r=0.15, y=TOOL_Y):
    """Collar at the front face where the procedural shaft leaves the machine (shaft runs +Z from here)."""
    L.cyl(r, 0.1, at=(0, y, z + 0.05), axis='z', mat='Brass', segs=18, bevel=0.012, bsegs=1, name='port')
    L.cyl(r * 0.78, 0.04, at=(0, y, z + 0.11), axis='z', mat='SteelDark', segs=18, name='port_lip')
    L.cyl(r * 0.55, 0.01, at=(0, y, z + 0.132), axis='z', mat='Soot', segs=18, name='port_hole')
    import math
    for i in range(6):
        a = i / 6 * 2 * math.pi
        L.rivet((math.cos(a) * r * 0.88, y + math.sin(a) * r * 0.88, z + 0.1), 'z', r=0.014, mat='IronBlack')


def lamp(L, at, r=0.035):
    L.cyl(r * 1.4, 0.03, at=(at[0], at[1] - 0.0, at[2]), axis='y', mat='IronBlack', segs=8, name='lamp_base')
    L.sphere(r, at=(at[0], at[1] + 0.03, at[2]), mat='Emissive_Indicator', segs=8, rings=5, name='lamp')
    L.torus(r * 1.05, 0.006, at=(at[0], at[1] + 0.03, at[2]), axis='y', mat='IronBlack', segs=8, ring=4, name='lamp_cage')
