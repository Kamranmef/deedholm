"""Volumes: every shape is a rule that says how far a point is from it. Shapes described like that melt into each other as softly as wanted,
can be hollowed out (a mouth, an eye socket), and know which way their skin really faces, so that few triangles still look round."""
from clay import *
from skimage import measure
A = lambda *a: np.array(a, float)
L = lambda v: np.sqrt((v * v).sum(1))
class Vol:
    def __init__(s, f, lo, hi): s.f, s.lo, s.hi = f, np.array(lo, float), np.array(hi, float)
    def __call__(s, P): return s.f(P)
    def mirror(s): return Vol(lambda P: s.f(P * (-1, 1, 1)), (-s.hi[0], *s.lo[1:]), (-s.lo[0], *s.hi[1:]))
    def both(s, k=0.): return melt(k, s, s.mirror())
    def at(s, t=(0, 0, 0), r=(0, 0, 0), k=1.):
        """moved, turned and scaled as a whole"""
        M = np.array(Euler(r, 'XYZ').to_matrix()); t = np.array(t, float); C = np.array([[a, b, c] for a in (s.lo[0], s.hi[0]) for b in (s.lo[1], s.hi[1]) for c in (s.lo[2], s.hi[2])]) @ M.T * k + t; return Vol(lambda P: s.f((P - t) @ M / k) * k, C.min(0), C.max(0))
    def bump(s, g, m=.05): return Vol(lambda P: s.f(P) - g(P), s.lo - m, s.hi + m)
    def grow(s, r): return Vol(lambda P: s.f(P) - r, s.lo - r, s.hi + r)
    def warp(s, g, m=.1): return Vol(lambda P: s.f(g(P)), s.lo - m, s.hi + m)
def ell(c, r, rot=(0, 0, 0)):
    c = np.array(c, float); r = np.array([r] * 3 if not hasattr(r, '__len__') else r, float); M = np.array(Euler(rot, 'XYZ').to_matrix()); e = np.sqrt(((M * r) ** 2).sum(1))
    def f(P): q = (P - c) @ M; a = L(q / r); b = L(q / r ** 2); return np.where(a < 1e-4, -r.min(), a * (a - 1) / np.maximum(b, 1e-9))
    return Vol(f, c - e, c + e)
def rod(pts, rad, n=None, flat=1., up=None, smooth=True):
    """a limb through pts, thicker and thinner on its way; flat squashes it along up"""
    rad = [rad] * len(pts) if not hasattr(rad, '__len__') else list(rad); n = n or max(2, (len(pts) - 1) * 6 + 1); Q = np.array([tuple(p) for p in (spline(pts, n) if smooth and len(pts) > 2 else [Vector(p) for p in pts])]); R = np.interp(np.linspace(0, len(pts) - 1, len(Q)), range(len(pts)), rad); u = None if up is None else np.array(up, float) / np.linalg.norm(up)
    def f(P):
        o = np.full(len(P), 1e9)
        for a, b, r0, r1 in zip(Q, Q[1:], R, R[1:]):
            d = b - a; t = np.clip(((P - a) @ d) / max(d @ d, 1e-12), 0, 1); q = P - a - t[:, None] * d
            if u is not None: h = q @ u; q = q + np.outer(h * (1 / flat - 1), u)
            o = np.minimum(o, (L(q) - (r0 + (r1 - r0) * t)) * (min(1, flat) if u is not None else 1))
        return o
    m = R.max() * max(1, flat); return Vol(f, Q.min(0) - m, Q.max(0) + m)
def box(c, h, r=.05, rot=(0, 0, 0)):
    c, h = np.array(c, float), np.array(h, float); M = np.array(Euler(rot, 'XYZ').to_matrix()); e = np.abs(M) @ h
    def f(P): q = np.abs((P - c) @ M) - (h - r); return L(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - r
    return Vol(f, c - e, c + e)
def ring(c, R, r, rot=(0, 0, 0), k=(1, 1)):
    """a torus lying flat (round y) before it is turned"""
    c = np.array(c, float); M = np.array(Euler(rot, 'XYZ').to_matrix()); m = R * max(k) + r
    def f(P): q = (P - c) @ M; return np.hypot(np.hypot(q[:, 0] / k[0], q[:, 2] / k[1]) * min(k) - R * min(k), q[:, 1]) - r
    return Vol(f, c - m, c + m)
def turned(prof, k=(1, 1), c=(0, 0, 0), flute=None, hollow=0.):
    """turned on a lathe: prof is (radius, height) from the bottom up. hollow leaves only a wall that thick. flute(angle, y) adds to the radius"""
    c = np.array(c, float); pr = np.array(prof, float); pr = pr[np.argsort(pr[:, 1])]; lo, hi = pr[0, 1], pr[-1, 1]; yy = np.linspace(lo, hi, 90); rr = np.interp(yy, pr[:, 1], pr[:, 0])
    for _ in range(6): rr[1:-1] = (rr[:-2] + 2 * rr[1:-1] + rr[2:]) / 4
    sl = np.gradient(rr, yy); m = rr.max() * max(k) + .2
    def f(P):
        q = P - c; x, z = q[:, 0] / k[0], q[:, 2] / k[1]; y = q[:, 1]; R = np.interp(y, yy, rr); s = np.interp(y, yy, sl)
        if flute: R = R + flute(np.arctan2(x, z), y)
        d = (np.hypot(x, z) - R) * min(k) / np.sqrt(1 + s * s); d = np.abs(d + hollow / 2) - hollow / 2 if hollow else d; e = np.maximum(lo - y, y - hi); return np.where((d > 0) & (e > 0), np.hypot(d, e), np.maximum(d, e))
    return Vol(f, c + (-m, lo, -m), c + (m, hi, m))
def melt(k, *v):
    v = [a for a in v if a is not None]
    def f(P):
        o = v[0](P)
        for a in v[1:]:
            b = a(P)
            if k > 0: h = np.maximum(k - np.abs(o - b), 0) / k; o = np.minimum(o, b) - h * h * k * .25
            else: o = np.minimum(o, b)
        return o
    return Vol(f, np.min([a.lo for a in v], 0), np.max([a.hi for a in v], 0))
def carve(k, a, *bs):
    def f(P):
        o = a(P)
        for b in bs:
            d = -b(P)
            if k > 0: h = np.maximum(k - np.abs(o - d), 0) / k; o = np.maximum(o, d) + h * h * k * .25
            else: o = np.maximum(o, d)
        return o
    return Vol(f, a.lo, a.hi)
def inside(k, a, b): r = carve(k, a, Vol(lambda P: -b(P), b.lo, b.hi)); r.lo, r.hi = np.maximum(a.lo, b.lo), np.minimum(a.hi, b.hi); return r
def half(n, d): n = np.array(n, float); n /= np.linalg.norm(n); return Vol(lambda P: P @ n - d, (-9,) * 3, (9,) * 3)
def grad(f, P, e=2e-3):
    g = np.column_stack([f(P + d) - f(P - d) for d in np.eye(3) * e]); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)
def solid(v, voxel, tris, col='#ffffff', tint=0., keep=0):
    """the surface of a volume as a mesh. First a rough look, then a fine one only where the surface is"""
    lo, hi = v.lo - voxel * 3, v.hi + voxel * 3; B = 6; n = np.ceil((hi - lo) / voxel / B).astype(int); ax = [lo[i] + (np.arange(n[i]) + .5) * voxel * B for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); c = np.concatenate([v(G[i:i + 200000]) for i in range(0, len(G), 200000)]).reshape(n)
    near = np.argwhere(np.abs(c) < voxel * B * 1.35); D = np.repeat(np.repeat(np.repeat(c, B, 0), B, 1), B, 2).astype(np.float32); off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for i in range(0, len(near), 900):
        I = (near[i:i + 900, None] * B + off[None]).reshape(-1, 3); D[I[:, 0], I[:, 1], I[:, 2]] = v(lo + (I + .5) * voxel)
    W, F, _, _ = measure.marching_cubes(D, 0., spacing=(voxel,) * 3); W = W + lo + voxel * .5; F = F[:, ::-1]; big = len(F)
    tris = tris if tris < 500 else int(500 + (tris - 500) * .76)
    if len(F) > tris: W, F = run(W, F, [('DECIMATE', dict(ratio=tris / len(F)))])
    for _ in range(2): g = grad(v, W, voxel * .5); W = W - g * np.clip(v(W), -voxel, voxel)[:, None]
    m = Mesh(W, F, col, tint); a = m.fn(); 
    if (a * grad(v, W[m.F].mean(1))).sum() < 0: m.F = m.F[:, ::-1].copy()
    m.N0 = grad(v, W, voxel * .6); m.keep = keep; m.crease = 180; return m
