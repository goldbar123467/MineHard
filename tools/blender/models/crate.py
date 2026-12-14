# crate — origin = floor center, 0.9 cube. Plank panels, dark frame, diagonal braces, iron corner caps.
import math


def build(L):
    S = 0.9
    h = S / 2
    L.box((0.84, 0.84, 0.84), at=(0, h, 0), mat='WoodPlank', bevel=0.01, segs=1, uv=1.2, grain=0, name='core')
    # frame boards on all 12 edges
    t = 0.1
    for y in (t / 2, S - t / 2):
        for z in (-h + t / 2, h - t / 2):
            L.box((S, t, t), at=(0, y, z), mat='WoodDark', bevel=0.015, segs=2, uv=1.5, grain=0, name='frame')
        for x in (-h + t / 2, h - t / 2):
            L.box((t, t, S - 0.004), at=(x, y, 0), mat='WoodDark', bevel=0.015, segs=2, uv=1.5, grain=2, name='frame')
    for x in (-h + t / 2, h - t / 2):
        for z in (-h + t / 2, h - t / 2):
            L.box((t - 0.004, S - 0.004, t - 0.004), at=(x, h, z), mat='WoodDark', bevel=0.015, segs=2, uv=1.5, grain=1,
                  name='frame')
    # diagonal braces on the 4 sides
    dl = math.hypot(S - 2 * t, S - 2 * t)
    for z in (-0.435, 0.435):
        L.box((dl, 0.085, 0.03), at=(0, h, z), rot=(0, 0, 45 if z > 0 else -45), mat='Wood', bevel=0.008, segs=1,
              uv=1.5, grain=0, name='brace')
    for x in (-0.435, 0.435):
        L.box((0.03, 0.085, dl), at=(x, h, 0), rot=(45 if x > 0 else -45, 0, 0), mat='Wood', bevel=0.008, segs=1,
              uv=1.5, grain=2, name='brace')
    # iron corner caps + nails
    for x in (-1, 1):
        for y in (0, 1):
            for z in (-1, 1):
                L.box((0.14, 0.14, 0.14), at=(x * (h - 0.065), 0.07 + y * (S - 0.14), z * (h - 0.065)), mat='Iron', bevel=0.02,
                      segs=1, name='corner')
    for x in (-1, 1):
        for z in (-1, 1):
            for y in (0.2, 0.7):
                L.rivet((x * 0.455, y, z * (h - t / 2)), 'x' if x > 0 else '-x', r=0.012, mat='IronBlack')
    # stencil plate on the front
    L.box((0.26, 0.12, 0.012), at=(0.0, 0.62, 0.452), mat='Brass', bevel=0.004, segs=1, name='tag')
