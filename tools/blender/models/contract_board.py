# contract_board — origin = floor centre, 2.0 × 2.2 × 0.4. The Company Office's job board: two timber posts on stone
# footings, a cork board in a dark timber frame (face at z ≈ 0.045, x −0.78..0.78, y 0.78..1.74; the game may pin
# its own contract cards there) with pinned paper notes, a blank brass header plate, a green shingled gable roof, a
# hanging lantern and a little ledge with an ink pot and quill.
import math
import random
import townkit as T


def build(L):
    T.mats(L)
    rng = random.Random(5)
    # posts + footings
    for x in (-0.9, 0.9):
        L.box((0.22, 0.16, 0.22), at=(x, 0.08, 0), mat='StoneWarm', bevel=0.025, segs=1, name='footing')
        L.box((0.12, 1.95, 0.12), at=(x, 0.16 + 0.975, 0), mat='TimberDark', bevel=0.015, segs=1, name='post')
        L.box((0.15, 0.03, 0.15), at=(x, 0.175, 0), mat='Brass', bevel=0.006, segs=1, name='post_band')
    # frame + cork
    L.box((1.72, 1.1, 0.07), at=(0, 1.26, 0), mat='TimberDark', bevel=0.02, segs=1, name='frame')
    L.box((1.56, 0.96, 0.02), at=(0, 1.26, 0.032), mat='Cork', bevel=0.004, segs=1, name='cork')
    for y in (0.72, 1.8):
        L.box((1.8, 0.07, 0.1), at=(0, y, 0), mat='Timber', bevel=0.015, segs=1, name='rail')
    # header plate (blank) + rivets
    L.box((0.7, 0.13, 0.02), at=(0, 1.88, 0.03), mat='Brass', bevel=0.01, segs=1, name='header')
    for x in (-0.32, 0.32):
        L.rivet((x, 1.88, 0.042), 'z', r=0.012, mat='IronBlack')
    # pinned notes
    notes = [(-0.58, 1.5, 0.34, 0.42, 'Paper'), (-0.18, 1.55, 0.3, 0.36, 'PaintCream'), (0.22, 1.47, 0.36, 0.44, 'Paper'),
             (0.58, 1.55, 0.3, 0.34, 'PaintCream'), (-0.5, 1.02, 0.36, 0.32, 'PaintCream'), (-0.08, 1.04, 0.32, 0.4, 'Paper'),
             (0.33, 1.02, 0.3, 0.3, 'FlowerYellow'), (0.62, 1.08, 0.22, 0.28, 'Paper')]
    for k, (x, y, w, h, m) in enumerate(notes):
        rz = rng.uniform(-6, 6)
        L.box((w, h, 0.004), at=(x, y, 0.045 + k * 0.0006), rot=(0, 0, rz), mat=m, bevel=0, name='note')
        for j in range(3):   # scribbled lines
            L.box((w * rng.uniform(0.5, 0.75), 0.012, 0.002), at=(x - w * 0.05, y + h * (0.12 - j * 0.16), 0.0485 + k * 0.0006),
                  rot=(0, 0, rz), mat='Ink', bevel=0, name='scribble')
        L.sphere(0.018, at=(x - math.sin(rz * L.D2R) * h * 0.4, y + math.cos(rz * L.D2R) * h * 0.4, 0.055),
                 mat='PaintRed' if k % 3 else 'Brass', segs=8, rings=5, name='pin')
    # gable roof (ridge along X)
    for s in (-1, 1):
        L.box((2.0, 0.035, 0.27), at=(0, 2.06, s * 0.105), rot=(s * 32, 0, 0), mat='PaintGreen', bevel=0.01, segs=1,
              name='roof')
        for k in range(3):   # shingle courses: thin battens across the slope
            d = 0.04 + k * 0.075
            L.box((2.02, 0.014, 0.02), at=(0, 2.16 - math.sin(32 * L.D2R) * d + 0.02, s * math.cos(32 * L.D2R) * d),
                  rot=(s * 32, 0, 0), mat='TimberDark', bevel=0, name='shingle')
    L.cyl(0.035, 2.06, at=(0, 2.16, 0), axis='x', mat='TimberDark', segs=8, name='ridge')
    for x in (-1.0, 1.0):
        L.box((0.04, 0.22, 0.32), at=(x * 0.98, 2.02, 0), mat='TimberDark', bevel=0.008, segs=1, name='gable_end')
    # lantern on a bracket off the left post
    L.box((0.3, 0.035, 0.035), at=(-0.9 + 0.1, 2.0, 0.08), mat='IronBlack', bevel=0, name='lamp_arm')
    T.lantern(L, (-0.68, 1.98, 0.1), s=1.1, name='lamp')
    # ledge with ink pot + quill
    L.box((0.6, 0.03, 0.12), at=(0.45, 0.7, 0.09), mat='Timber', bevel=0.008, segs=1, name='ledge')
    L.lathe([(0.0, 0.0), (0.035, 0.0), (0.04, 0.03), (0.02, 0.05), (0.012, 0.06), (0.0, 0.06)], at=(0.3, 0.715, 0.09),
            mat='Ink', segs=8, name='inkpot')
    L.box((0.008, 0.2, 0.03), at=(0.32, 0.8, 0.09), rot=(0, 0, -18), mat='PaintCream', bevel=0, name='quill')
    L.box((0.18, 0.04, 0.1), at=(0.55, 0.735, 0.09), rot=(0, 8, 0), mat='Paper', bevel=0.006, segs=1, name='paper_stack')
