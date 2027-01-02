"""Second asset pack: more people (from p.html output) and the Prius from osrf/car_demo.
usage: bake-pack2.py <bake/out> <rocketbox Avatars folder> <cast file> <prius meshes folder> <assets>"""
import sys, json, glob, struct, base64, numpy as np
from PIL import Image
out, av, cast, pr, A = sys.argv[1:6]; blob = bytearray(); ix = {}
def put(n, b):
    while len(blob) % 4: blob.append(0)
    ix[n] = [len(blob), len(b)]; blob.extend(b)
meta = [m for k in range(3) for m in json.load(open(f'{out}/people_{k}.json'))]
for c in open(cast).read().split():
    n = c.split('/')[1]; T = glob.glob(f'{av}/{c}/Textures/*_color.tga'); g = lambda k: next((t for t in T if k in t), None); im = Image.new('RGBA', (768, 512), (60, 50, 45, 0))
    im.paste(Image.open(g('body')).convert('RGB').resize((512, 512), Image.LANCZOS), (0, 0)); im.paste(Image.open(g('head')).convert('RGB').resize((256, 256), Image.LANCZOS), (512, 0))
    if g('opac'): im.paste(Image.open(g('opac')).convert('RGBA').resize((256, 256), Image.LANCZOS), (512, 256))
    im.save(f'{A}/{n}.webp', quality=80, method=6); put(n + '.bin', open(f'{out}/{n}.bin', 'rb').read())
def obj(f):
    V, N, U, P, m = [], [], [], {}, None
    for l in open(f):
        q = l.split()
        if not q: continue
        if q[0] == 'v': V.append([float(x) for x in q[1:4]])
        elif q[0] == 'vn': N.append([float(x) for x in q[1:4]])
        elif q[0] == 'vt': U.append([float(x) for x in q[1:3]])
        elif q[0] == 'usemtl': m = P.setdefault(q[1], [])
        elif q[0] == 'f':
            c = [tuple(int(i) if i else 0 for i in (x.split('/') + ['', ''])[:3]) for x in q[1:]]
            for i in range(1, len(c) - 1): m += [c[0], c[i], c[i + 1]]
    return V, N, U, P
def part(n, V, N, U, tri, xf=None):
    k = {}; I = []; [I.append(k.setdefault(t, len(k))) for t in tri]; f = lambda a: np.array([a[:, 0], a[:, 2], -a[:, 1]]).T
    p = f(np.array([V[t[0] - 1] for t in k])) * .01; q = f(np.array([N[t[2] - 1] for t in k])); u = np.array([U[t[1] - 1] if t[1] else (0, 0) for t in k]); u = u - np.floor(u.min(0)) * 0
    if xf: p = np.concatenate([p + o for o in xf]); m = len(k); I = [i + j * m for j in range(len(xf)) for i in I]; q = np.tile(q, (len(xf), 1)); u = np.tile(u, (len(xf), 1))
    b = bytearray()
    for a in [np.array(I, 'u2'), (p * 1000).round().astype('i2'), (q * 127).round().astype('i1'), (u * 2048).round().clip(-32768, 32767).astype('i2')]:
        b += a.tobytes()
        while len(b) % 4: b.append(0)
    put(n, bytes(b)); print(n, len(p), len(I) // 3, p.min(0).round(2), p.max(0).round(2), u.min(0).round(2), u.max(0).round(2)); return {'n': n, 'v': len(p), 'i': len(I)}
V, N, U, P = obj(f'{pr}/hybrid_body.obj'); car = [part('prius_' + k, V, N, U, t) for k, t in P.items()]; V, N, U, P = obj(f'{pr}/wheel.obj'); W = json.loads(sys.argv[6]); car.append(part('prius_wheels', V, N, U, next(iter(P.values())), W))
a = np.asarray(Image.open(f'{pr}/Hybrid.png').convert('RGBA')).astype(float); Image.fromarray(a[..., :3].astype('u1')).save(f'{A}/prius.jpg', quality=85); w = Image.open(f'{pr}/Wheels3.png').convert('RGB'); w.resize((512, 512)).save(f'{A}/prius_wheel.jpg', quality=82); print(w.size)
open(f'{A}/../tools/models/models2.txt', 'w').write(base64.b64encode(bytes(blob)).decode()); json.dump(ix, open(f'{A}/../tools/models/models2.json', 'w')); json.dump(car, open(f'{A}/prius.json', 'w'))
P0 = [m for m in json.load(open(f'{A}/people.json')) if m['n'] not in {x['n'] for x in meta}]; json.dump(P0 + meta, open(f'{A}/people.json', 'w')); print(len(blob), len(P0) + len(meta))
