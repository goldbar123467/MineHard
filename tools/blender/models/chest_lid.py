# chest_lid — origin = the hinge line (back-top edge of the base). Spans x ±0.65, y 0 → ~0.35, z 0 → +0.9.
# The game rotates it about X (negative = opens), so everything hangs off the hinge at (y 0, z 0).
import math

SKIRT = 0.08       # straight band above the hinge line
A, B = 0.415, 0.2  # arch half-depth / height
CZ = 0.45
N = 6              # planks around the arch
T = 0.045          # plank thickness
CENTER = (CZ, SKIRT)


def arch_pts():
    pts = []
    for k in range(N + 1):
        th = math.pi * k / N
        pts.append((CZ - A * math.cos(th), SKIRT + B * math.sin(th)))  # (z, y)
    return pts


def build(L):
    P = arch_pts()
    seg_n = []
    for k in range(N):
        (z0, y0), (z1, y1) = P[k], P[k + 1]
        dz, dy = z1 - z0, y1 - y0
        ln = math.hypot(dz, dy)
        nz, ny = -dy / ln, dz / ln   # perpendicular; make it point away from the arch center
        mz, my = (z0 + z1) / 2, (y0 + y1) / 2
        if (mz - CENTER[0]) * nz + (my - CENTER[1]) * ny < 0:
            nz, ny = -nz, -ny
        seg_n.append((nz, ny))
        alpha = math.degrees(math.atan2(-dy, dz))
        L.box((1.22, T, ln + 0.004), at=(0, my + ny * T / 2, mz + nz * T / 2), rot=(alpha, 0, 0),
              mat='WoodPlank' if k % 2 == 0 else 'Wood', bevel=0.01, segs=1, uv=1.4, grain=0, name='plank')
    # end caps (arch profile, extruded along x)
    prof = [(0.02, 0.0), (0.88, 0.0)] + [(z, y) for (z, y) in reversed(P)]
    for x in (-0.6, 0.6):
        L.prism(prof, 0.05, at=(x, 0, 0), plane='zy', mat='WoodDark', bevel=0.008, segs=1, uv=1.5, grain=2, name='cap')
    # front / back skirt boards and the underside panel
    L.box((1.22, SKIRT, 0.045), at=(0, SKIRT / 2, 0.0225 + 0.0), mat='WoodPlank', bevel=0.008, segs=1, grain=0, name='skirt_b')
    L.box((1.22, SKIRT, 0.045), at=(0, SKIRT / 2, 0.8775), mat='WoodPlank', bevel=0.008, segs=1, grain=0, name='skirt_f')
    L.box((1.18, 0.03, 0.82), at=(0, 0.016, 0.45), mat='WoodPlankDark', bevel=0, grain=0, name='under')
    # iron rim along the bottom edge (matches the base rim)
    for z in (0.025, 0.875):
        L.box((1.3, 0.045, 0.05), at=(0, 0.023, z), mat='Iron', bevel=0.01, segs=1, name='rim')
    for x in (-0.625, 0.625):
        L.box((0.05, 0.045, 0.9), at=(x, 0.023, 0.45), mat='Iron', bevel=0.01, segs=1, name='rim')

    # iron straps following the faceted arch and down both skirts, rivets on every facet corner
    def strap(xc, width, t=0.018):
        w2 = width / 2
        secs = [[(xc - w2, 0.0, 0.0), (xc + w2, 0.0, 0.0), (xc + w2, 0.0, -t), (xc - w2, 0.0, -t)]]
        for k, (z, y) in enumerate(P):
            ns = [seg_n[j] for j in (k - 1, k) if 0 <= j < N]
            nz = sum(n[0] for n in ns) / len(ns)
            ny = sum(n[1] for n in ns) / len(ns)
            ln = math.hypot(nz, ny)
            nz, ny = nz / ln, ny / ln
            cosh = max(0.6, nz * ns[0][0] + ny * ns[0][1])
            off = T / cosh
            z, y = z + nz * off, y + ny * off
            if k == 0:
                z = 0.0
            if k == N:
                z = 0.9
            secs.append([(xc - w2, y, z), (xc + w2, y, z), (xc + w2, y + ny * t, z + nz * t),
                         (xc - w2, y + ny * t, z + nz * t)])
            if 0 < k < N:
                L.rivet((xc, y + ny * t, z + nz * t), (0, ny, nz), r=0.014, mat='IronBlack')
        secs.append([(xc - w2, 0.0, 0.9), (xc + w2, 0.0, 0.9), (xc + w2, 0.0, 0.9 + t), (xc - w2, 0.0, 0.9 + t)])
        L.loft(secs, mat='Iron', angle=30, name='strap')
    for xc in (-0.38, 0.38):
        strap(xc, 0.1)
    # hinge knuckles on the hinge line (x axis through the origin)
    for xc in (-0.38, 0.38):
        L.cyl(0.032, 0.14, at=(xc, 0.0, 0.0), axis='x', mat='IronBlack', segs=12, bevel=0.006, name='knuckle')
    L.cyl(0.012, 0.98, at=(0, 0.0, 0.0), axis='x', mat='SteelDark', segs=8, name='pin')
    # front hasp (hangs over the base's lock plate) + emblem
    L.box((0.15, 0.2, 0.022), at=(0, -0.02, 0.913), mat='Brass', bevel=0.008, segs=2, name='hasp')
    L.box((0.05, 0.07, 0.01), at=(0, -0.07, 0.926), mat='Soot', bevel=0, name='hasp_slot')
    L.rivet((0, 0.055, 0.924), 'z', r=0.014, mat='IronBlack')
    # brass medallion on the front facet
    k = N - 1
    (z0, y0), (z1, y1) = P[k], P[k + 1]
    nz, ny = seg_n[k]
    mz, my = (z0 + z1) / 2 + nz * T, (y0 + y1) / 2 + ny * T
    alpha = math.degrees(math.atan2(-(y1 - y0), (z1 - z0)))
    L.cyl(0.075, 0.016, at=(0, my + ny * 0.008, mz + nz * 0.008), axis='y', rot=(alpha, 0, 0), mat='Brass', segs=16,
          bevel=0.005, name='medal')
    L.cyl(0.035, 0.012, at=(0, my + ny * 0.02, mz + nz * 0.02), axis='y', rot=(alpha, 0, 0), mat='Emissive_Gold',
          segs=6, name='medal_gem')
