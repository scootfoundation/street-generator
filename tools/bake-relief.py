"""Relief of the scanned bricks: red and green say which way the surface faces, blue how high it stands (js/relief.js uses it for shade).
Worked out from the scans' own relief pictures, with each brick set a little out of true, as bricklayers leave them.
usage: bake-relief.py <folder with the original brick_n.jpg, brick_r_n.jpg and brick_w_n.jpg> <assets folder>. Prints the depth for js/matter.js"""
import sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(9)


lot = lambda s: np.clip(rng.normal(), -1.5, 1.5) * s


def blur(a, px):
    """soften, carrying on over the edges of the picture"""
    n = a.shape[0]
    f = np.fft.fftfreq(n)
    g = np.exp(-2 * (np.pi * px * f) ** 2)
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g[:, None] * g[None, :]))


def height(gx, gy):
    """the surface whose slopes are nearest to these (Frankot and Chellappa). y runs down the picture"""
    n = gx.shape[0]
    f = np.fft.fftfreq(n) * 2 * np.pi
    u, v = f[None, :], f[:, None]
    d = u * u + v * v
    d[0, 0] = 1
    h = (-1j * u * np.fft.fft2(gx) - 1j * v * np.fft.fft2(gy)) / d
    h[0, 0] = 0
    return np.real(np.fft.ifft2(h))


def pieces(m):
    """a number for each patch of True, joined over the edges of the picture"""
    n = m.shape[0]
    lab = np.where(m, np.arange(n * n).reshape(n, n), -1)
    while True:
        new = lab
        for ax in (0, 1):
            for s in (1, -1):
                new = np.where(m, np.maximum(new, np.roll(new, s, ax)), -1)
        if (new == lab).all():
            return lab
        lab = new


# name, metres across, how much to deepen the scan's relief, height of a brick's face above the joint to count as brick
for name, size, gain, course in [('brick', 2.25, 1.9, 0.079), ('brick_r', 1.5, 1.25, 0.073), ('brick_w', 2.15, 1.0, 0.078)]:
    a = np.asarray(Image.open(f'{src}/{name}_n.jpg').convert('RGB')).astype(float) / 127.5 - 1
    n = a.shape[0]
    px = size / n  # metres
    z = np.clip(a[..., 2], 0.25, 1)
    gx, gy = -a[..., 0] / z * gain, a[..., 1] / z * gain  # slopes along the picture and down it
    h = height(gx, gy) * px
    h -= blur(h, course * 1.2 / px)  # the scan says nothing sound about broad shapes
    # bricks stand above their joints
    flat = blur(h, 0.003 / px)
    face = flat > np.percentile(flat, 34)
    for _ in range(3):  # part bricks that touch
        face &= np.roll(face, 1, 0) & np.roll(face, -1, 0) & np.roll(face, 1, 1) & np.roll(face, -1, 1)
    lab = pieces(face)
    add = np.zeros_like(h)
    ids, count = np.unique(lab[lab >= 0], return_counts=True)
    yy, xx = np.mgrid[0:n, 0:n]
    some = [i for i, c in zip(ids, count) if c * px * px > 0.002]
    for i in some:
        m = lab == i
        cy, cx = divmod(int(i), n)
        dx, dy = ((xx - cx + n / 2) % n - n / 2) * px, ((yy - cy + n / 2) % n - n / 2) * px
        dx, dy = dx - dx[m].mean(), dy - dy[m].mean()
        if np.ptp(dx[m]) > 0.7:
            continue  # several that could not be parted
        add = np.where(m, dx * lot(0.011) + dy * lot(0.022) + lot(0.0007), add)
    h += blur(add, 0.0025 / px)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    low, high = np.percentile(h, [0.3, 99.7])
    l = 1 / np.sqrt(gx * gx + gy * gy + 1)
    pic = np.stack([0.5 - gx * l / 2, 0.5 + gy * l / 2, np.clip((h - low) / (high - low), 0, 1)], 2)
    Image.fromarray((pic * 255 + 0.5).astype('u1')).save(f'{out}/{name}_n.jpg', quality=82, subsampling=0, optimize=True)
    print(name, 'deep:', round(high - low, 4), 'bricks:', len(some), 'slopes:', gx.std().round(3), gy.std().round(3))
