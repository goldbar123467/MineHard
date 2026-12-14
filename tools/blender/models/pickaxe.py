# pickaxe — origin = grip point at the bottom of the handle. Handle along +Y (0.9 long); head crosses the
# top at y≈0.8 along Z: sharp pick point toward +Z, flat chisel toward −Z, head length 0.62.
import math


def hexsec(cy, z, hw, hh):
    return [(hw, cy, z), (hw * 0.55, cy + hh, z), (-hw * 0.55, cy + hh, z),
            (-hw, cy, z), (-hw * 0.55, cy - hh, z), (hw * 0.55, cy - hh, z)]


def build(L):
    # --- handle (wood, grain along the shaft)
    L.lathe([(0.0, 0.0), (0.033, 0.0), (0.045, 0.012), (0.045, 0.03), (0.035, 0.045), (0.033, 0.30),
             (0.036, 0.62), (0.038, 0.74), (0.038, 0.87), (0.031, 0.9), (0.0, 0.9)],
            mat='Wood', segs=12, grain_axis=True, uv_tiles=0.5, uv_v=1.2, name='handle')
    # leather grip + spiral wrap
    L.cyl(0.0375, 0.25, at=(0, 0.175, 0), mat='Leather', segs=12, uv_v=4, name='grip')
    pts = []
    turns, y0, y1, rr = 5.5, 0.06, 0.29, 0.0385
    n = int(turns * 10)
    for i in range(n + 1):
        t = i / n
        a = t * turns * 2 * math.pi
        pts.append((rr * math.cos(a), y0 + (y1 - y0) * t, rr * math.sin(a)))
    L.tube(pts, 0.0055, mat='Leather', segs=5, name='wrap')
    # brass ferrules
    L.cyl(0.042, 0.018, at=(0, 0.052, 0), mat='Brass', segs=12, bevel=0.004, name='ferrule0')
    L.cyl(0.042, 0.018, at=(0, 0.300, 0), mat='Brass', segs=12, bevel=0.004, name='ferrule1')
    L.cyl(0.041, 0.02, at=(0, 0.70, 0), mat='Brass', segs=12, bevel=0.004, name='ferrule2')

    # --- head: eye collar
    L.box((0.098, 0.15, 0.135), at=(0, 0.80, 0), mat='Iron', bevel=0.016, name='eye')
    for y in (0.737, 0.863):
        L.box((0.106, 0.02, 0.143), at=(0, y, 0), mat='Brass', bevel=0.005, segs=1, name='band')
    for x in (-0.049, 0.049):
        for z in (-0.035, 0.035):
            L.rivet((x, 0.80, z), '-x' if x < 0 else 'x', r=0.012, h=0.009, mat='Brass')
    # wedge cap on top of the handle (end grain shows through the eye)
    L.box((0.075, 0.012, 0.085), at=(0, 0.872, 0), mat='IronBlack', bevel=0.003, segs=1, name='cap')

    # --- pick arm (+Z): tapers to a point, curves down
    def pick(t):
        z = 0.06 + t * 0.26
        cy = 0.80 - 0.065 * t ** 1.8
        hw = 0.042 * (1 - t) ** 0.9 + 0.003
        hh = 0.058 * (1 - t) ** 1.1 + 0.003
        return hexsec(cy, z, hw, hh)
    ts = [0, 0.2, 0.4, 0.58]
    L.loft([pick(t) for t in ts], mat='Iron', angle=35, name='pick_iron')
    ts2 = [0.58, 0.72, 0.86, 1.0]
    L.loft([pick(t) for t in ts2], mat='Steel', angle=35, name='pick_steel')

    # --- chisel arm (−Z): flattens and widens into a blade
    def chisel(t):
        z = -0.06 - t * 0.24
        cy = 0.80 - 0.04 * t ** 1.6
        hw = 0.042 + 0.022 * t
        hh = 0.058 * (1 - t) ** 1.3 + 0.007
        return hexsec(cy, z, hw, hh)
    L.loft([chisel(t) for t in [0, 0.25, 0.5, 0.62]], mat='Iron', angle=35, name='chisel_iron')
    L.loft([chisel(t) for t in [0.62, 0.8, 1.0]], mat='Steel', angle=35, name='chisel_steel')
