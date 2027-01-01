"""Clay: a small sculpting kit on top of Blender. Shapes are fused into one skin, smoothed, thinned out, painted and given soft baked shadows.
Coordinates are the game's own: y is up, faces look along +z."""
import bpy, bmesh, math, json, base64, random
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

def srgb(h):
    if not isinstance(h, str): return np.array(h, float)
    h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)])
mix = lambda a, b, t: a + (b - a) * t
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def spline(pts, n):
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []; k = len(P) - 3
    for i in range(n):
        u = i / (n - 1) * k; j = min(int(u), k - 1); t = u - j; a, b, c, d = P[j:j+4]
        out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out

class Mesh:
    def __init__(s, V, F, col='#ffffff', tint=0.): s.V = np.array(V, float).reshape(-1, 3); s.F = np.array(F, int).reshape(-1, 3); s.C = np.tile(srgb(col), (len(s.V), 1)); s.T = np.full(len(s.V), float(tint)); s.crease = 60; s.N0 = None
    keep = 0
    def hold(s): s.keep = 1; return s
    def copy(s): m = Mesh(s.V.copy(), s.F.copy()); m.C = s.C.copy(); m.T = s.T.copy(); m.crease = s.crease; return m
    def fn(s): a, b, c = (s.V[s.F[:, i]] for i in range(3)); return np.cross(b - a, c - a)
    def normals(s):
        f = s.fn(); n = np.zeros_like(s.V); [np.add.at(n, s.F[:, i], f) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    def paint(s, f):
        """f(points, normals) returns colours (n,3) or (colours, tint)"""
        r = f(s.V, s.normals()); 
        if isinstance(r, tuple): s.C, s.T = np.array(r[0], float), np.broadcast_to(np.array(r[1], float), (len(s.V),)).copy()
        else: s.C = np.array(r, float)
        return s
    def colour(s, c, tint=0.): s.C[:] = srgb(c); s.T[:] = tint; return s
    def blend(s, c, w): w = np.clip(w, 0, 1)[:, None]; s.C = s.C * (1 - w) + srgb(c) * w; return s
    def move(s, t=(0, 0, 0), r=(0, 0, 0), k=1):
        M = np.array(Euler(r, 'XYZ').to_matrix()); s.V = (s.V * np.array(k)) @ M.T + np.array(t); return s
    def mirror(s): m = s.copy(); m.V[:, 0] *= -1; m.F = m.F[:, ::-1].copy(); m.K = getattr(s, 'K', np.full(len(s.F), s.crease)); return m
    def bvh(s): return BVHTree.FromPolygons([tuple(v) for v in s.V], [tuple(map(int, f)) for f in s.F])
    def ao(s, occ=None, dist=.12, rays=56, lo=.5, warm=(1.0, .93, .86), sky=.25, self_=True):
        """soft shadows where the shape closes in on itself; sky darkens what faces the ground"""
        ms = ([s] if self_ else []) + (occ or []); b = join([m.copy() for m in ms]).bvh(); N = s.normals(); rnd = random.Random(3); D = []
        for i in range(rays): z = 1 - (i + .5) / rays; a = i * 2.39996; r = math.sqrt(1 - z * z); D.append(Vector((r * math.cos(a), r * math.sin(a), z)))
        o = np.ones(len(s.V))
        for i, (p, n) in enumerate(zip(s.V, N)):
            n = Vector(n); q = Vector((0, 0, 1)).rotation_difference(n); p0 = Vector(p) + n * dist * .02; h = w = 0
            for d in D:
                e = q @ d; k = d.z; w += k; l = b.ray_cast(p0, e, dist)
                if l[0] is not None: h += k * (1 - (l[3] / dist)) ** .7
            o[i] = 1 - h / w
        k = lo + (1 - lo) * o; k = k * (1 - sky * np.clip(-N[:, 1], 0, 1)); wv = np.array(warm); t = np.clip((1 - k) * 1.4, 0, 1)[:, None]; s.C = s.C * k[:, None] * (1 - t + t * wv); return s
def join(ms, cap=0):
    """one mesh from many; cap thins every part evenly to that many triangles"""
    ms = [m for m in ms if m is not None]; o = 0; V, F, C, T, K, N = [], [], [], [], [], []; tot = sum(len(m.F) for m in ms)
    if cap and tot > cap: small = sum(len(m.F) for m in ms if m.keep or len(m.F) <= 48 or m.N0 is not None); q = max(.12, (cap - small) / max(1, tot - small)); ms = [m if m.keep or len(m.F) <= 48 or m.N0 is not None else thin(m, max(24, int(len(m.F) * q))) for m in ms]
    for m in ms: V.append(m.V); F.append(m.F + o); C.append(m.C); T.append(m.T); K.append(getattr(m, 'K', np.full(len(m.F), m.crease))); N.append(m.N0 if m.N0 is not None else np.zeros_like(m.V)); o += len(m.V)
    r = Mesh(np.concatenate(V), np.concatenate(F)); r.C = np.concatenate(C); r.T = np.concatenate(T); r.K = np.concatenate(K); r.N0 = np.concatenate(N) if any(m.N0 is not None for m in ms) else None; return r
def cut(m, f):
    """cut the skin cleanly where f(points) crosses zero: returns the parts below and above, still shaded as one"""
    d = f(m.V).astype(float); d[np.abs(d) < 1e-7] = 1e-7; N = m.normals(); V = [*m.V]; C = [*m.C]; T = [*m.T]; NN = [*N]; E = {}; A, B = [], []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in E: t = d[a] / (d[a] - d[b]); E[k] = len(V); V.append(mix(m.V[a], m.V[b], t)); C.append(mix(m.C[a], m.C[b], t)); T.append(mix(m.T[a], m.T[b], t)); n = mix(N[a], N[b], t); NN.append(n / np.linalg.norm(n))
        return E[k]
    for t in m.F:
        p = d[t] > 0
        if p.all(): B.append(list(t)); continue
        if not p.any(): A.append(list(t)); continue
        i = int(np.where(p if p.sum() == 1 else ~p)[0][0]); a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]; ab, ac = mid(a, b), mid(a, c); one, two = (B, A) if p.sum() == 1 else (A, B); one.append([a, ab, ac]); two += [[ab, b, c], [ab, c, ac]]
    out = []
    for F in (A, B):
        F = np.array(F, int).reshape(-1, 3); u, inv = np.unique(F, return_inverse=True); q = Mesh(np.array(V)[u], inv.reshape(-1, 3)); q.C = np.array(C)[u]; q.T = np.array(T)[u]; q.N0 = np.array(NN)[u]; q.crease = m.crease; out.append(q)
    return out

def run(V, F, mods):
    """send a mesh through Blender modifiers"""
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V], [], [tuple(map(int, f)) for f in F]); me.update(); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob)
    for kind, o in mods:
        m = ob.modifiers.new(kind, kind)
        for k, v in o.items(): setattr(m, k, v)
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); r = ev.to_mesh(); r.calc_loop_triangles(); V2 = np.empty(len(r.vertices) * 3); r.vertices.foreach_get('co', V2); F2 = np.empty(len(r.loop_triangles) * 3, int); r.loop_triangles.foreach_get('vertices', F2); ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return V2.reshape(-1, 3), F2.reshape(-1, 3)
def thin(m, tris):
    if len(m.F) <= tris: return m
    V, F = run(m.V, m.F, [('DECIMATE', dict(ratio=tris / len(m.F)))]); r = Mesh(V, F); r.crease = m.crease; d = m.bvh(); 
    from mathutils.kdtree import KDTree
    kd = KDTree(len(m.V)); [kd.insert(tuple(v), i) for i, v in enumerate(m.V)]; kd.balance(); w = [[(i, 1 / (q + 1e-6)) for _, i, q in kd.find_n(tuple(v), 3)] for v in V]; r.C = np.array([sum(m.C[i] * k for i, k in a) / sum(k for _, k in a) for a in w]); r.T = np.array([sum(m.T[i] * k for i, k in a) / sum(k for _, k in a) for a in w]); return r

def largest(m):
    """keep the biggest connected piece"""
    p = list(range(len(m.V)))
    def root(i):
        while p[i] != i: p[i] = p[p[i]]; i = p[i]
        return i
    for a, b, d in m.F: p[root(a)] = root(b); p[root(b)] = root(d)
    rt = np.array([root(i) for i in range(len(m.V))]); best = np.bincount(rt).argmax(); m.F = m.F[rt[m.F[:, 0]] == best]; u, inv = np.unique(m.F, return_inverse=True); m.V, m.C, m.T, m.F = m.V[u], m.C[u], m.T[u], inv.reshape(-1, 3); return m

class Clay:
    def __init__(s): s.V = []; s.F = []; s.n = 0
    def add(s, V, F): s.V += [Vector(v) for v in V]; s.F += [[i + s.n for i in f] for f in F]; s.n += len(V); return s
    def ell(s, c, r, rot=(0, 0, 0), seg=28, f=None):
        r = (r, r, r) if not hasattr(r, '__len__') else r; q = Euler(rot, 'XYZ').to_matrix(); h = seg // 2; V = [Vector((0, 1, 0))]; F = []
        for i in range(1, h):
            a = math.pi * i / h
            for j in range(seg): b = 2 * math.pi * j / seg; V.append(Vector((math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b))))
        V.append(Vector((0, -1, 0))); I = lambda i, j: 1 + (i - 1) * seg + j % seg
        for j in range(seg):
            F.append([0, I(1, j + 1), I(1, j)]); F.append([len(V) - 1, I(h - 1, j), I(h - 1, j + 1)])
            for i in range(1, h - 1): F.append([I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j)])
        W = []
        for v in V: u = f(v) if f else v; W.append(q @ Vector((u.x * r[0], u.y * r[1], u.z * r[2])) + Vector(c))
        return s.add(W, F)
    def tube(s, pts, rad, seg=14, n=None, flat=1., up=(0, 0, 1), caps=True, smooth=True):
        """a rounded limb through pts; rad is one radius or one per point; flat squashes it across up"""
        n = n or max(10, len(pts) * 7); P = spline(pts, n) if smooth else [Vector(p) for p in pts]; n = len(P); rad = [rad] * len(pts) if not hasattr(rad, '__len__') else rad; R = np.interp(np.linspace(0, len(pts) - 1, n), range(len(pts)), rad); V, F = [], []; u = Vector(up); rings = []
        for i, p in enumerate(P):
            t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); x = u.cross(t); x = x.normalized() if x.length > 1e-5 else Vector((1, 0, 0)); y = t.cross(x).normalized(); rings.append((p, x, y, t, R[i])); u = y
        cap = [] 
        if caps:
            p, x, y, t, r = rings[0]; cap0 = [(p - t * r * math.sin(a) * .95, x, y, t, r * math.cos(a)) for a in (1.25, .85, .45)]; p, x, y, t, r = rings[-1]; cap1 = [(p + t * r * math.sin(a) * .95, x, y, t, r * math.cos(a)) for a in (.45, .85, 1.25)]; e0 = rings[0][0] - rings[0][3] * rings[0][4] * .95; e1 = rings[-1][0] + rings[-1][3] * rings[-1][4] * .95; rings = cap0 + rings + cap1
        else: e0, e1 = rings[0][0], rings[-1][0]
        for p, x, y, t, r in rings:
            for j in range(seg): a = 2 * math.pi * j / seg; V.append(p + x * math.cos(a) * r + y * math.sin(a) * r * flat)
        m = len(rings)
        for i in range(m - 1):
            for j in range(seg): F.append([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j])
        V += [e0, e1]; k = m * seg
        for j in range(seg): F.append([k, (j + 1) % seg, j]); F.append([k + 1, (m - 1) * seg + j, (m - 1) * seg + (j + 1) % seg])
        return s.add(V, F)
    def lathe(s, prof, seg=36, c=(0, 0, 0), k=(1, 1, 1), rot=(0, 0, 0), f=None):
        """prof is a list of (radius, height); f(x, y, z, angle, i) may bend each point"""
        q = Euler(rot, 'XYZ').to_matrix(); V, F = [], []; m = len(prof); ar = sum((a[0] + b[0]) / 2 * (b[1] - a[1]) for a, b in zip(prof, prof[1:])); ar += (prof[-1][0] + prof[0][0]) / 2 * (prof[0][1] - prof[-1][1]) * (prof[-1][0] > 1e-6 and prof[0][0] > 1e-6 and math.hypot(prof[0][0] - prof[-1][0], prof[0][1] - prof[-1][1]) < .3 * max(p[0] for p in prof) and len(prof) > 4)
        for i, (r, y) in enumerate(prof):
            for j in range(seg):
                a = 2 * math.pi * j / seg; p = (math.sin(a) * r, y, math.cos(a) * r); p = f(*p, a, i) if f else p; V.append(q @ Vector((p[0] * k[0], p[1] * k[1], p[2] * k[2])) + Vector(c))
        for i in range(m - 1):
            for j in range(seg): F.append([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j][::-1 if ar < -1e-9 else 1])
        return s.add(V, F)
    def block(s, c, size, bevel=.2, rot=(0, 0, 0), seg=3):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))) for v in bm.verts]
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(size) * bevel, segments=seg, profile=.5, affect='EDGES')
        q = Euler(rot, 'XYZ').to_matrix(); bm.verts.ensure_lookup_table(); bm.verts.index_update(); V = [q @ v.co + Vector(c) for v in bm.verts]; F = [[v.index for v in f.verts] for f in bm.faces]; bm.free(); return s.add(V, F)
    def raw(s, col='#ffffff', tint=0., crease=60):
        T = [];
        for f in s.F:
            for i in range(1, len(f) - 1): T.append([f[0], f[i], f[i + 1]])
        m = Mesh([tuple(v) for v in s.V], T, col, tint); a, b, c = (m.V[m.F[:, i]] for i in range(3)); m.F = m.F[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-14]; m.crease = crease; return m
    def fuse(s, voxel, tris, soft=6, col='#ffffff', tint=0., bump=None, crease=180):
        """melt everything into one skin"""
        V, F = run(s.V, s.F, [('REMESH', dict(mode='VOXEL', voxel_size=voxel)), ('SMOOTH', dict(factor=.5, iterations=soft))])
        if bump: m = Mesh(V, F); V = V + m.normals() * bump(V)[:, None]
        V, F = run(V, F, [('DECIMATE', dict(ratio=min(1, tris / max(1, len(F)))))]) if len(F) > tris else (V, F); m = Mesh(V, F, col, tint); m.crease = crease; return m

# ---------- packing ----------
def split(m):
    """one vertex per different normal: smooth across gentle bends, crisp on sharp ones"""
    fn = m.fn(); L = np.linalg.norm(fn, axis=1, keepdims=True); un = fn / np.maximum(L, 1e-15); at = [[] for _ in m.V]
    for i, f in enumerate(m.F):
        for v in f: at[v].append(i)
    K = getattr(m, 'K', np.full(len(m.F), m.crease)); key = {}; P, N, C, T, F = [], [], [], [], []
    for i, f in enumerate(m.F):
        g = []; ck = math.cos(math.radians(K[i]))
        for v in f:
            if m.N0 is not None and np.abs(m.N0[v]).sum() > 0: n = m.N0[v]
            else: n = sum(fn[j] for j in at[v] if K[i] >= 180 or un[i] @ un[j] > ck)
            l = np.linalg.norm(n); n = n / l if l > 1e-15 else un[i]; k = (int(v), *np.round(n * 24).astype(int))
            if k not in key: key[k] = len(P); P.append(m.V[v]); N.append(n); C.append(m.C[v]); T.append(m.T[v])
            g.append(key[k])
        F.append(g)
    return np.array(P), np.array(N), np.array(C), np.array(T), np.array(F)
def octa(n):
    n = n / np.abs(n).sum(1, keepdims=True); a = n[:, :2].copy(); neg = n[:, 2] < 0; b = (1 - np.abs(a[:, ::-1])) * np.where(a >= 0, 1, -1); a[neg] = b[neg]; return np.clip(np.round(a * 127), -127, 127).astype(np.int8)
def pack(meshes, path, name, limit=44000):
    """{name: Mesh} to one script the game can load: path + .js"""
    parts, head, blob, tv, tf, size = [], {}, b'', 0, 0, {}
    def flush():
        nonlocal head, blob
        if head: parts.append(f"(window.MESHES = window.MESHES || []).push([{json.dumps(head, separators=(',', ':'))}, '{base64.b64encode(blob).decode()}']);\n")
        head, blob = {}, b''
    for k, m in meshes.items():
        P, N, C, T, F = split(m); lo = P.min(0); sc = max((P.max(0) - lo).max(), 1e-9); q = np.round((P - lo) / sc * 65535).astype('<u2'); assert len(P) < 65536
        c = np.clip(np.round(C * 255), 0, 255).astype(np.uint8); t = np.clip(np.round(T * 255), 0, 255).astype(np.uint8)
        d = b''.join([q.tobytes(), octa(N).tobytes(), np.column_stack([c, t]).tobytes(), F.astype('<u2').tobytes()])
        if len(blob) + len(d) > limit: flush()
        head[k] = [len(P), len(F), *[round(float(x), 6) for x in lo], round(float(sc), 6)]; blob += d; tv += len(P); tf += len(F); size[k] = len(F)
    flush(); tot = 0
    open(path + '.js', 'w').write('/* Deedholm models, sculpted with tools/art. Made by a script: edit the sculptures, not this file. */\n' + ''.join(parts)); tot = sum(map(len, parts))
    print(f'{name}: {len(meshes)} meshes, {tv} points, {tf} triangles, {tot // 1024} KB'); print('  ' + ', '.join(f'{k} {v}' for k, v in size.items())); return len(parts)

# ---------- skeleton and skin ----------
def seg_dist(V, a, b): a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((V - a) @ d) / max(d @ d, 1e-12), 0, 1); return np.linalg.norm(V - (a + t[:, None] * d), axis=1)
def skin(m, bones, soft=5):
    """bones: name, parent, start, end, radius, side (-1, 0, 1). Every point follows the bones whose flesh it lies in; neighbours are blended so that joints bend softly"""
    V = m.V; W = np.zeros((len(V), len(bones)))
    for i, (n, p, a, b, r, side) in enumerate(bones):
        if r <= 0: continue
        d = np.maximum(seg_dist(V, a, b) - r, 0) + .0022; w = 1 / d ** 3
        if side: w = w * ss(-.006, .006, V[:, 0] * side)
        W[:, i] = w
    W /= W.sum(1, keepdims=True); E = np.unique(np.sort(np.concatenate([m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]]), axis=1), axis=0); deg = np.bincount(E.ravel(), minlength=len(V))[:, None]
    for _ in range(soft): S = np.zeros_like(W); np.add.at(S, E[:, 0], W[E[:, 1]]); np.add.at(S, E[:, 1], W[E[:, 0]]); W = .5 * W + .5 * S / np.maximum(deg, 1)
    idx = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, idx, 1); return idx, w / w.sum(1, keepdims=True)
def pack_rigged(k, m, rig):
    """like clay.pack, with the bones each point follows, how much, and how long the fur is there"""
    idx, w = m.skin; tag = np.arange(len(m.V)); q = Mesh(m.V, m.F); q.C = np.column_stack([tag / len(m.V), tag * 0, tag * 0]); q.T = m.T; q.crease = 180; P, N, C, T, F = split(q); src = np.round(C[:, 0] * len(m.V)).astype(int); lo = P.min(0); sc = (P.max(0) - lo).max(); col = np.clip(np.round(m.C[src] * 255), 0, 255).astype(np.uint8); t = np.clip(np.round(m.T[src] * 255), 0, 255).astype(np.uint8); W = np.round(w[src] * 255).astype(int); W[:, 0] += 255 - W.sum(1)
    d = b''.join([np.round((P - lo) / sc * 65535).astype('<u2').tobytes(), octa(N).tobytes(), np.column_stack([col, t]).tobytes(), idx[src].astype(np.uint8).tobytes(), W.astype(np.uint8).tobytes(), np.column_stack([np.round(m.fur[src] * 255), np.round(getattr(m, 'zone', m.fur * 0)[src]), src * 0, src * 0]).astype(np.uint8).tobytes(), F.astype('<u2').tobytes()])
    print(k, len(P), 'points', len(F), 'triangles', len(rig), 'bones', len(d) // 1024, 'KB'); return f"(window.MESHES = window.MESHES || []).push([{json.dumps({k: [len(P), len(F), *[round(float(x), 6) for x in lo], round(float(sc), 6), 1]}, separators=(',', ':'))}, '{base64.b64encode(d).decode()}']);\n"
