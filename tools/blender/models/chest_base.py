# chest_base — origin = floor center. 1.3 × 0.75 × 0.9 (W×H×D), open top (lid = chest_lid, hinged at the
# back-top edge y=0.75, z=−0.45). Inside: a glowing pile of gold for the reveal moment.


def build(L):
    W, H, D = 1.3, 0.75, 0.9
    hw, hd = 0.6, 0.41
    # feet
    for x in (-0.56, 0.56):
        for z in (-0.37, 0.37):
            L.box((0.16, 0.06, 0.16), at=(x, 0.03, z), mat='IronBlack', bevel=0.012, segs=1, name='foot')
    # bottom + plank walls (planks run along the long axis)
    L.box((1.18, 0.06, 0.8), at=(0, 0.09, 0), mat='WoodPlankDark', bevel=0.01, segs=1, uv=1.6, grain=0, name='bottom')
    for z in (-hd, hd):
        L.box((1.16, 0.64, 0.05), at=(0, 0.4, z), mat='WoodPlank', bevel=0.012, segs=1, uv=1.5, grain=0, name='wall_fb')
    for x in (-hw, hw):
        L.box((0.05, 0.64, 0.78), at=(x, 0.4, 0), mat='WoodPlank', bevel=0.012, segs=1, uv=1.5, grain=2, name='wall_side')
    # dark corner posts
    for x in (-0.6, 0.6):
        for z in (-0.41, 0.41):
            L.box((0.1, 0.68, 0.1), at=(x, 0.4, z), mat='WoodDark', bevel=0.02, segs=2, uv=1.5, grain=1, name='post')
    # iron rim along the top edge
    for z in (-0.425, 0.425):
        L.box((1.3, 0.05, 0.05), at=(0, 0.725, z), mat='Iron', bevel=0.01, segs=1, uv=2, name='rim')
    for x in (-0.625, 0.625):
        L.box((0.05, 0.05, 0.9), at=(x, 0.725, 0), mat='Iron', bevel=0.01, segs=1, uv=2, name='rim')
    # bottom rim
    for z in (-0.44, 0.44):
        L.box((1.28, 0.06, 0.03), at=(0, 0.1, z), mat='Iron', bevel=0.008, segs=1, name='brim')
    for x in (-0.64, 0.64):
        L.box((0.03, 0.06, 0.86), at=(x, 0.1, 0), mat='Iron', bevel=0.008, segs=1, name='brim')
    # vertical straps front + back, wrapping under
    for x in (-0.38, 0.38):
        for z, n in ((-0.447, '-z'), (0.447, 'z')):
            L.box((0.1, 0.64, 0.022), at=(x, 0.41, z), mat='Iron', bevel=0.007, segs=1, uv=2, name='strap')
            for y in (0.2, 0.42, 0.62):
                L.rivet((x, y, z + (0.011 if z > 0 else -0.011)), n, r=0.017, mat='IronBlack')
    # corner brackets (L plates) on all 8 corners
    for x in (-1, 1):
        for z in (-1, 1):
            for y in (0.2, 0.62):
                L.box((0.16, 0.16, 0.02), at=(x * 0.55, y, z * 0.462), mat='Iron', bevel=0.006, segs=1, name='brk')
                L.box((0.02, 0.16, 0.16), at=(x * 0.662, y, z * 0.37), mat='Iron', bevel=0.006, segs=1, name='brk')
                L.rivet((x * 0.55, y, z * 0.472), 'z' if z > 0 else '-z', r=0.013, mat='Brass')
                L.rivet((x * 0.672, y, z * 0.37), 'x' if x > 0 else '-x', r=0.013, mat='Brass')
    # lock plate + keyhole + staple for the lid's hasp
    L.box((0.22, 0.18, 0.024), at=(0, 0.57, 0.458), mat='Brass', bevel=0.008, segs=2, name='lock')
    L.cyl(0.022, 0.01, at=(0, 0.585, 0.472), axis='z', mat='Soot', segs=10, name='keyhole')
    L.box((0.016, 0.04, 0.01), at=(0, 0.555, 0.472), mat='Soot', bevel=0, name='keyslot')
    for x in (-0.085, 0.085):
        L.rivet((x, 0.5, 0.47), 'z', r=0.012, mat='IronBlack')
        L.rivet((x, 0.64, 0.47), 'z', r=0.012, mat='IronBlack')
    # side carry handles
    for x in (-0.68, 0.68):
        L.box((0.02, 0.12, 0.22), at=(x - (0.0 if x < 0 else 0.0), 0.5, 0), mat='Iron', bevel=0.006, segs=1, name='hplate')
        L.torus(0.075, 0.013, at=(x + (0.012 if x > 0 else -0.012), 0.53, 0), axis='x', rot=(180, 0, 0), mat='IronBlack',
                segs=14, ring=6, arc=180, name='handle')
    # interior: gold mound + loose coins + a gem
    L.ico(0.5, at=(0, 0.12, 0), scale=(1.05, 0.34, 0.7), mat='Emissive_Gold', sub=2, jitter=0.08, seed=3,
          flat_bottom=0.0, smooth=True, name='gold')
    import random
    rng = random.Random(5)
    for i in range(14):
        x = rng.uniform(-0.42, 0.42)
        z = rng.uniform(-0.25, 0.25)
        y = 0.12 + 0.16 * max(0.0, 1 - (x / 0.52) ** 2 - (z / 0.35) ** 2) ** 0.5 + 0.005
        L.cyl(0.035, 0.008, at=(x, y, z), rot=(rng.uniform(-25, 25), 0, rng.uniform(-25, 25)), mat='Gold', segs=10,
              name='coin')
    L.ico(0.05, at=(0.18, 0.28, 0.05), scale=(1, 1.4, 1), mat='Emissive_Ore', sub=0, jitter=0.1, seed=9, name='gem')
