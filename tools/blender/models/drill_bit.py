# drill_bit — origin = back of the bit (where it meets the shaft). Spiral cone along +Z, length 0.9, radius 0.28.
# Spins about its own Z axis: everything is built around that axis. Two-tone flutes make the spin readable.
import math
import bmesh


def build(L):
    # hub + flange with bolts
    L.cyl(0.12, 0.07, at=(0, 0, 0.035), axis='z', mat='SteelDark', segs=16, bevel=0.01, name='hub')
    L.cyl(0.2, 0.05, at=(0, 0, 0.095), axis='z', mat='Brass', segs=24, bevel=0.012, name='flange')
    for i in range(6):
        a = i / 6 * 2 * math.pi
        L.cyl(0.02, 0.03, at=(math.cos(a) * 0.155, math.sin(a) * 0.155, 0.06), axis='z', mat='IronBlack', segs=6,
              smooth=False, name='bolt')
    # spiral body: parametric surface, 2 helical flutes
    Z0, Z1 = 0.12, 0.875
    NU, NV = 40, 36
    TURNS = 2.1
    bm = bmesh.new()
    grid = []
    for j in range(NV + 1):
        v = j / NV
        z = Z0 + (Z1 - Z0) * v
        rb = 0.27 * (1 - v) ** 0.8 + 0.012
        row = []
        for i in range(NU):
            u = i / NU
            ph = 2 * math.pi * u * 2 - 2 * math.pi * TURNS * v * 2
            ridge = (0.5 + 0.5 * math.cos(ph)) ** 1.4
            r = rb * (0.5 + 0.5 * ridge)
            a = 2 * math.pi * u
            row.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        grid.append(row)
    uvl = bm.loops.layers.uv.verify()

    def uvp(i, j):
        v = j / NV
        return (2 * i / NU - 2 * TURNS * v, v * 3.0)
    for j in range(NV):
        for i in range(NU):
            i2 = (i + 1) % NU
            f = bm.faces.new((grid[j][i], grid[j][i2], grid[j + 1][i2], grid[j + 1][i]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                l[uvl].uv = uvp(a, b)
    back = bm.faces.new(list(reversed(grid[0])))
    for l in back.loops:
        l[uvl].uv = (0.5, 0.0)
    tip = bm.verts.new((0, 0, 0.9))
    for i in range(NU):
        i2 = (i + 1) % NU
        f = bm.faces.new((grid[NV][i], grid[NV][i2], tip))
        for l, (a, b) in zip(f.loops, ((i, NV), (i + 1, NV), (i + 0.5, NV))):
            l[uvl].uv = uvp(a, b)
    L.make_part(bm, 'DrillSteel', smooth=True, angle=60, name='spiral')
    # carbide collar where the spiral starts
    L.cyl(0.235, 0.04, at=(0, 0, 0.135), axis='z', mat='IronBlack', segs=24, bevel=0.008, name='collar')
