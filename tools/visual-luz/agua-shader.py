# A model of the water pass the game would run as a Phaser shader (tools/visual-luz/agua.frag is the same math in GLSL).
# Works on the art-px layers that cena-rio.mjs --layers writes. Everything is computed per ART pixel and every output
# colour is a tone of the project's @agua ramp (or @algodao for foam), so the water stays pixel art in the palette.
# usage: python3 agua-shader.py <layers dir> <out prefix> [--frames 8] [--haze]
#   writes <out>.png (frame 0, 4x) and <out>.gif (the loop, 4x).
import sys, numpy as np
from PIL import Image

a = sys.argv[1:]
FR = 16
if '--frames' in a: i = a.index('--frames'); FR = int(a[i + 1]); del a[i:i + 2]
HAZE = '--haze' in a
if HAZE: a.remove('--haze')
src, out = a

def load(n): return np.asarray(Image.open(f'{src}/{n}.png').convert('RGBA')).astype(np.float32)
ground, shadows, pieces, mask = load('ground'), load('shadows'), load('pieces'), load('water-mask')[..., 3] / 255
H, W = mask.shape
hexes = lambda s: np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in s.split()], np.float32)
AGUA = hexes('#012441 #03375b #1b4b6d #305f80 #467495 #5f89aa #789ec0 #91b3d6')   # mlab ramp art agua, -4 .. +3
FOAM = hexes('#ddd3bf')[0]                                                           # @algodao

# depth: art px from the bank, baked once per map on the CPU (a distance transform of the water mask)
water = mask > 0.5
dist = np.where(water, 0, 0).astype(np.float32); inside = water.copy(); d = 0
cur = water.copy()
while cur.any() and d < 12:
    d += 1
    sh = cur.copy(); sh[1:] &= cur[:-1]; sh[:-1] &= cur[1:]; sh[:, 1:] &= cur[:, :-1]; sh[:, :-1] &= cur[:, 1:]
    dist[cur & ~sh] = d; cur = sh
dist[cur] = 12

def hash2(x, y, s):  # the same integer hash as the GLSL (fract(sin) is not stable across GPUs)
    h = (x.astype(np.int64) * 374761393 + y.astype(np.int64) * 668265263 + s * 982451653) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 65535.0

def vnoise(x, y, s):  # value noise, smooth
    xi, yi = np.floor(x), np.floor(y); fx, fy = x - xi, y - yi
    u, v = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b, c, dd = hash2(xi, yi, s), hash2(xi + 1, yi, s), hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s)
    return a + (b - a) * u + (c - a) * v + (a - b - c + dd) * u * v

Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16
bay = BAYER[Y.astype(int) & 3, X.astype(int) & 3]

def water_frame(t):  # t in loops of the pattern (the game passes seconds * speed; nothing needs to loop)
    # flow runs down the screen (the river's way); streaks stretched along it
    ph = t * 2 * np.pi
    flow = Y - t * 16                                    # one loop moves the pattern 16 art px; the noise repeats every 16 rows
    n1 = vnoise(X / 7, flow / 3, 3)          # streaks
    n2 = vnoise(X / 11 + np.sin(ph) * 0.3, (Y + t * 8) / 6, 7)
    depth = np.clip(dist / 8, 0, 1)
    tone = 3.2 - 1.6 * depth + (n1 - 0.5) * 1.6 + (n2 - 0.5) * 1.0   # 0..7 along AGUA, darker in the middle
    # the sky's reflection: light patches where the slow noise is high (as the reference's pale blue sheets)
    sky = vnoise(X / 18, (Y - t * 6) / 9, 11)
    tone += np.clip((sky - 0.62) * 9, 0, 2.2)
    idx = np.clip(np.floor(tone + bay * 0.9 - 0.45), 0, 7).astype(int)   # ordered dither between two tones, never a new colour
    col = AGUA[idx]
    # foam along the bank: 1-2 px, broken, moving
    fn = vnoise(X / 2.5, (Y - t * 16) / 2.5, 5)
    foam = (dist <= 1.5) & (fn > 0.45) | (dist <= 2.5) & (fn > 0.78)
    col[foam] = AGUA[7]; col[(dist <= 1) & (fn > 0.7)] = FOAM
    # glints: a few pixels lit for a moment each loop
    g = hash2(X, Y, 21); on = (g > 0.9965) & (np.mod(g * 97 + t, 1.0) < 0.25) & (dist > 2)
    col[on] = FOAM
    return col

def compose(t):
    base = ground[..., :3].copy()
    wf = water_frame(t); m = water[..., None]
    base = np.where(m, wf, base)
    sa = shadows[..., 3:4] / 255; base = base * (1 - sa) + shadows[..., :3] * sa
    pa = pieces[..., 3:4] / 255; base = base * (1 - pa) + pieces[..., :3] * pa
    if HAZE:  # depth haze: the top of the screen (farther away) a step toward the sky's light, in a dither, no blur
        k = np.clip((60 - Y) / 60, 0, 1) * 0.18
        base = base * (1 - k[..., None]) + AGUA[7] * k[..., None]
    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).resize((W * 4, H * 4), Image.NEAREST)

frames = [compose(i / FR) for i in range(FR)]
frames[0].save(out + '.png')
frames[0].save(out + '.gif', save_all=True, append_images=frames[1:], duration=1000 // 6, loop=0)
print(out + '.png', out + '.gif', f'{FR} frames, {int(water.sum())} water px of {W * H}')
