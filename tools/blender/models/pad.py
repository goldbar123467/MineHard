# pad — machine pad. Origin = floor center, radius 1.15, height 0.12. Steel tread plate inside a slanted
# hazard-stripe ring, bolts, and four amber guide lights (Emissive_Pad).
import math
import bmesh

R = 1.15


def build(L):
    # base disc
    L.cyl(R, 0.06, at=(0, 0.03, 0), axis='y', mat='IronBlack', segs=40, bevel=0.015, name='base')
    # hazard ring: alternating slanted segments (geometry, crisp at any distance)
    N = 36
    ri, ro, y0, y1 = 0.88, 1.1, 0.06, 0.1
    skew = 2 * math.pi / N * 0.6
    bm = bmesh.new()
    top_o = [bm.verts.new((ro * math.cos(2 * math.pi * i / N), y1, ro * math.sin(2 * math.pi * i / N))) for i in range(N)]
    top_i = [bm.verts.new((ri * math.cos(2 * math.pi * i / N + skew), y1, ri * math.sin(2 * math.pi * i / N + skew))) for i in range(N)]
    bot_o = [bm.verts.new((R * math.cos(2 * math.pi * i / N), y0, R * math.sin(2 * math.pi * i / N))) for i in range(N)]
    bot_i = [bm.verts.new((ri * math.cos(2 * math.pi * i / N + skew), y0, ri * math.sin(2 * math.pi * i / N + skew))) for i in range(N)]
    for i in range(N):
        j = (i + 1) % N
        f = bm.faces.new((top_o[i], top_o[j], top_i[j], top_i[i]))
        f.material_index = i % 2
        f = bm.faces.new((bot_o[i], bot_o[j], top_o[j], top_o[i]))
        f.material_index = 2
        f = bm.faces.new((top_i[i], top_i[j], bot_i[j], bot_i[i]))
        f.material_index = 2
        f = bm.faces.new((bot_i[i], bot_i[j], bot_o[j], bot_o[i]))
        f.material_index = 2
    L.uv_box(bm, 2.0)
    L.make_part(bm, ['PaintYellow', 'PaintBlack', 'IronBlack'], smooth=True, angle=30, name='ring')
    # tread plate
    L.cyl(0.9, 0.05, at=(0, 0.075, 0), axis='y', mat='Tread', segs=40, uv_v=2.5, name='plate')
    # center emblem: brass ring + iron hub
    L.torus(0.36, 0.022, at=(0, 0.1, 0), axis='y', mat='Brass', segs=32, ring=6, scale_minor=(1.0, 0.6), name='emblem')
    L.cyl(0.14, 0.03, at=(0, 0.1, 0), axis='y', mat='IronBlack', segs=16, bevel=0.008, name='hub')
    L.cyl(0.07, 0.008, at=(0, 0.116, 0), axis='y', mat='Brass', segs=6, smooth=False, name='hub_bolt')
    # bolts around the plate
    for k in range(12):
        a = (k + 0.5) / 12 * 2 * math.pi
        L.cyl(0.028, 0.02, at=(math.cos(a) * 0.8, 0.105, math.sin(a) * 0.8), axis='y', mat='SteelDark', segs=6,
              bevel=0.005, bsegs=1, smooth=False, name='bolt')
    # guide lights on the ring at the 4 cardinal points (front = +Z)
    for k in range(4):
        a = k / 4 * 2 * math.pi
        L.box((0.16, 0.03, 0.06), at=(math.sin(a) * 0.99, 0.105, math.cos(a) * 0.99), rot=(0, math.degrees(a), 0),
              mat='IronBlack', bevel=0.008, segs=1, name='light_housing')
        L.box((0.12, 0.02, 0.035), at=(math.sin(a) * 0.99, 0.112, math.cos(a) * 0.99), rot=(0, math.degrees(a), 0),
              mat='Emissive_Pad', bevel=0, name='light')
    # chevron pointing to the front (+Z) on the plate
    L.prism([(-0.16, 0.0), (0.0, 0.14), (0.16, 0.0), (0.16, 0.07), (0.0, 0.21), (-0.16, 0.07)], 0.012,
            at=(0, 0.1, 0.52), rot=(90, 0, 0), plane='xy', mat='PaintYellow', name='chevron')
