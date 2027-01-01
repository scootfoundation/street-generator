"""Prepare the scanned Poly Haven (CC0) surfaces used by the app. usage: bake-surfaces.py <folder of 1k scans> <assets folder>"""
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(4)
lin = lambda a: np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a < .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
load = lambda n, s=None: lin(np.asarray((lambda i: i.resize((s, s), Image.LANCZOS) if s else i)(Image.open(f'{src}/{n}.jpg').convert('RGB'))) / 255.)
def save(a, n, q=80): Image.fromarray((np.clip(srgb(a), 0, 1) * 255 + .5).astype('u1')).save(f'{out}/{n}.jpg', quality=q, optimize=True); print(n, a.shape)
def even(a, keep=.35):  # flatten large-scale brightness so tiling does not show
    from PIL import ImageFilter
    g = a.mean(2); n = g.shape[0]; t = np.tile(g, (3, 3)); im = Image.fromarray((t * 255 / t.max()).astype('u1')).filter(ImageFilter.GaussianBlur(n / 9)); b = np.asarray(im)[n:2*n, n:2*n] / 255. * t.max()
    return a * ((g.mean() / np.clip(b, 1e-3, None)) ** (1 - keep))[..., None]
# bricks: mean colour divided out, so the building's own colour sets the tone and the scan gives the variation
for n, k in [('brick_wall_09', 'brick'), ('red_brick', 'brick_r'), ('whitewashed_brick', 'brick_w')]:
    a = even(load(n + '_diff'), .5); save(a / a.mean((0, 1)) * .36, k, 82); Image.open(f'{src}/{n}_nor_gl.jpg').convert('RGB').save(f'{out}/{k}_n.jpg', quality=78)
# road: 8 m of worn asphalt with cracks and tyre marks
S = 1536; a = even(load('asphalt_04_diff', S // 2), .6); a = np.tile(a, (2, 2, 1)); c = even(load('aerial_asphalt_01_diff', S), .7).mean(2); a = a / a.mean() * (c / c.mean())[..., None] ** 1.15
spk = rng.random((S, S)); a *= (1 + (spk - .5) * .35)[..., None]; save(a / a.mean() * .2 * np.array([1.01, 1, .985]), 'road', 74)
# footway: 6 m of 1.5 m concrete flags
g = even(load('asphalt_04_diff', S // 2), .8).mean(2); g = np.tile(g, (2, 2)); g = g / g.mean(); yy, xx = np.mgrid[0:S, 0:S]; q = S // 4; t = np.repeat(np.repeat(rng.normal(1, .065, (4, 4)), q, 0), q, 1); w = np.repeat(np.repeat(rng.normal(0, .02, (4, 4)), q, 0), q, 1)
e = np.minimum(np.minimum(xx % q, q - 1 - xx % q), np.minimum(yy % q, q - 1 - yy % q)); f = g ** 1.25 * t * (1 - .45 * np.exp(-(e / 2.2) ** 2)) * (1 - .1 * np.exp(-e / 26))
for _ in range(60):
    x, y, r = rng.integers(0, S), rng.integers(0, S), rng.uniform(3, 7); d = np.hypot((xx - x + S / 2) % S - S / 2, (yy - y + S / 2) % S - S / 2); f *= 1 - rng.uniform(.15, .5) * np.clip(1.4 - d / r, 0, 1)
save(np.stack([f * (1 + w), f, f * (.955 - w)], 2) / f.mean() * .47, 'flags', 78)
a = even(load('concrete_pavement_02_diff'), .6); save(a / a.mean((0, 1)) * np.array([.44, .41, .36]), 'plaza', 80)
a = even(load('concrete_pavement_diff'), .6); save(a / a.mean((0, 1)) * np.array([.37, .355, .33]), 'pavers', 80)
