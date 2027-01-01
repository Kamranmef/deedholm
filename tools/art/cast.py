"""The four who talk: Burdock, Wren, Grizel and Gorm. Each is one skin over a skeleton: spine, collar bones, arms with a turning forearm, three joints in every finger,
a jaw with lips that close over real teeth, lids, brows, and chains for whatever hangs and swings. y is up, they look along +z, x < 0 is their right side (L: left in the picture)."""
from sdf import *
W_CLOTH, W_SKIN, W_HAIR, W_EYE, W_METAL, W_GLOW, W_WOOD = range(7); R9 = np.random.default_rng(9)
def noise3(P, f, s=0.): return np.sin(P[:, 0] * f + s + 1.7 * np.sin(P[:, 1] * f * .7 + s)) * np.sin(P[:, 1] * f * .9 + 1.3 * s + 1.1 * np.sin(P[:, 2] * f * .8)) * np.sin(P[:, 2] * f * 1.1 + .6 * s + 1.4 * np.sin(P[:, 0] * f * .6))

# ---------- a body being put together ----------
class Body:
    def __init__(s, name): s.name = name; s.rig = []; s.ix = {}; s.parts = []; s.props = {}
    def bone(s, n, par, a, b=None, r=.1): s.ix[n] = len(s.rig); s.rig.append((n, par, tuple(map(float, a)), tuple(map(float, b if b is not None else a)), r)); return n
    def chain(s, n, par, pts, r=.1):
        for i, (a, b) in enumerate(zip(pts, pts[1:])): par = s.bone(f'{n}{i + 1}', par, a, b, r)
    def w(s, m, names, soft=4, p=3.):
        """every point follows the bones it lies next to"""
        V = m.V; W = np.zeros((len(V), len(s.rig)))
        for n in names: _, _, a, b, r = s.rig[s.ix[n]]; W[:, s.ix[n]] = 1 / (np.maximum(seg_dist(V, a, b) - r, 0) + .02) ** p
        W /= W.sum(1, keepdims=True); return s.calm(m, W, soft)
    def calm(s, m, W, soft):
        E = np.unique(np.sort(np.concatenate([m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]]), axis=1), axis=0); deg = np.bincount(E.ravel(), minlength=len(m.V))[:, None]
        for _ in range(soft): S = np.zeros_like(W); np.add.at(S, E[:, 0], W[E[:, 1]]); np.add.at(S, E[:, 1], W[E[:, 0]]); W = .5 * W + .5 * S / np.maximum(deg, 1)
        return W
    def one(s, m, n): W = np.zeros((len(m.V), len(s.rig))); W[:, s.ix[n]] = 1; return W
    def pull(s, W, n, w): w = np.clip(w, 0, 1)[:, None]; W *= 1 - w; W[:, s.ix[n]] += w[:, 0]; return W
    def add(s, m, W, zone=W_CLOTH, fur=0.): W = s.one(m, W) if isinstance(W, str) else W; s.parts.append((m, W, np.full(len(m.V), float(zone)), np.broadcast_to(np.array(fur, float), (len(m.V),)).copy())); return m
    def twin(s, m, W, zone=W_CLOTH, fur=0.):
        """the same on the other side: what follows a bone ..R follows ..L there"""
        s.add(m, W, zone, fur); q = m.mirror(); q.N0 = None if m.N0 is None else m.N0 * (-1, 1, 1); W = s.one(m, W) if isinstance(W, str) else W; U = W.copy()
        for n, i in s.ix.items():
            if n.endswith('R') and n[:-1] + 'L' in s.ix: j = s.ix[n[:-1] + 'L']; U[:, j] = W[:, i]; U[:, i] = W[:, j]
        s.add(q, U, zone, fur)
    def done(s):
        ms = [p[0] for p in s.parts]; m = join(ms); W = np.concatenate([np.pad(p[1], ((0, 0), (0, len(s.rig) - p[1].shape[1]))) for p in s.parts]); i = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, i, 1); w = np.maximum(w, 0); m.skin = (i, w / np.maximum(w.sum(1, keepdims=True), 1e-9)); m.zone = np.concatenate([p[2] for p in s.parts]); m.fur = np.concatenate([p[3] for p in s.parts]); m.crease = 180; return m
def both(f): [f(s, 'L' if s < 0 else 'R') for s in (-1, 1)]

# ---------- hands ---------- sculpted once for the side x > 0: +y runs on from the forearm, the palm faces +z, the thumb is at -x
FX = [(-.165, .40, 0), (-.055, .43, 0), (.055, .415, 0), (.152, .375, 0)]; FA = (-.13, -.04, .05, .17); FL = (.41, .46, .43, .33); FR = (.078, .082, .078, .067); TH = [(-.11, .09, .05), (-.25, .24, .12), (-.345, .405, .165), (-.395, .545, .18)]
def joints(k=1.):
    out = []
    for (x, y, z), a, l in zip(FX, FA, FL):
        P = [A(x, y, z)]; t = 0
        for f, b in zip((.44, .31, .25), (.10, .16, .14)): t += b; P.append(P[-1] + A(math.sin(a) * math.cos(t), math.cos(a) * math.cos(t), math.sin(t)) * l * f * k)
        out.append(P)
    return out
def hand_vol(k=1., fat=1.):
    J = joints(k); f = [rod(P, [r * fat, r * 1.03 * fat, r * .97 * fat, r * .86 * fat], 13) for P, r in zip(J, FR)]; f = [melt(0, a, ell(P[1], r * 1.06 * fat)) for a, P, r in zip(f, J, FR)]
    palm = melt(.10, ell((0, .22, -.005), (.215 * fat, .27, .105 * fat)), rod([(-.165, .37, -.01), (0, .40, -.015), (.15, .345, -.01)], .083 * fat), ell((-.125, .17, .06), (.11, .19, .085), (0, 0, .4)), ell((.125, .15, .045), (.085, .18, .075), (0, 0, -.12)), rod([(0, -.42, -.01), (0, -.12, -.01), (0, .08, 0)], [.17 * fat, .135 * fat, .17 * fat], flat=.84, up=(0, 0, 1)))
    return melt(.05, palm, melt(.008, *f), rod([A(*p) for p in TH], [.1 * fat, .092 * fat, .084 * fat, .07 * fat], 13))
def give_hand(b, M, t, size, skin, tris=1250, k=1., fat=1., nails='plain', zone=W_SKIN, fur=0., tip=None):
    """M turns the hand as it was sculpted to how it lies at the end of the arm, t is the wrist"""
    M = np.array(M, float); t = np.array(t, float); put = lambda p: t + M @ (np.array(p, float) * size); J = joints(k)
    for side, sx in (('R', 1), ('L', -1)):
        q = lambda p: put(p) * (sx, 1, 1); b.bone('ha' + side, 'tw' + side, q((0, 0, 0)), q((0, .33, 0)), .12 * size)
        for n, P, r in zip('abcd', J, FR):
            par = 'ha' + side
            for i in range(3): par = b.bone(f'{n}{i + 1}{side}', par, q(P[i]), q(P[i + 1]), r * size * .8)
        par = 'ha' + side
        for i in range(3): par = b.bone(f't{i + 1}{side}', par, q(TH[i]), q(TH[i + 1]), .08 * size)
    v = hand_vol(k, fat); m = solid(v, .0135, tris, skin); m.V = m.V * size @ M.T + t; m.N0 = m.N0 @ M.T; W = np.zeros((len(m.V), len(b.rig)))
    L0 = ((m.V - t) @ M) / size; own = np.stack([np.min([seg_dist(L0, P[i], P[i + 1]) for i in range(3)], 0) / r for P, r in zip(J, FR)] + [np.min([seg_dist(L0, TH[i], TH[i + 1]) for i in range(3)], 0) / .09]); who = own.argmin(0); base = ss(.30, .46, L0[:, 1])
    for n, c in enumerate('abcdt'):
        P = J[n] if n < 4 else [A(*p) for p in TH]; I = who == n; D = np.stack([1 / (np.maximum(seg_dist(L0, P[i], P[i + 1]) - .05, 0) + .012) ** 3 for i in range(3)], 1); D /= D.sum(1, keepdims=True); up = (P[1] - P[0]) / np.linalg.norm(P[1] - P[0]); h = (L0 - P[0]) @ up; g = ss(-.05, .07, h) if n < 4 else ss(-.02, .13, h) * ss(1.9, 1.15, own[4])
        for i in range(3): W[I, b.ix[f'{c}{i + 1}R']] = (D[:, i] * g)[I]
    W[:, b.ix['haR']] = 1 - W.sum(1); a = ss(-.02, -.30, L0[:, 1]); W *= (1 - a)[:, None]; W[:, b.ix['twR']] += a; W = b.calm(m, W, 2)
    m.ao(dist=.16 * size, lo=.58, warm=(1.0, .84, .76), sky=.12)
    if zone == W_SKIN:
        for P in J: m.blend('#d9654a', .16 * np.exp(-(seg_dist(L0, P[3], P[3]) / .09) ** 2)); m.blend('#d9654a', .10 * np.exp(-(seg_dist(L0, P[1], P[1]) / .07) ** 2))
    b.twin(m, W, zone, fur)
    for n, P, r in [*zip('abcd', J, FR), ('t', [A(*p) for p in TH], .078)]:
        d = (P[3] - P[2]) / np.linalg.norm(P[3] - P[2]); back = np.cross(d, (1, 0, 0) if n != 't' else (.55, .2, .8)); back = back / np.linalg.norm(back); back = -back if back[2] > 0 and n != 't' else back
        if n == 't': back = A(-.35, .25, -.9); back = back - d * (back @ d); back /= np.linalg.norm(back)
        r = r * fat
        if nails == 'long': c = P[3] + d * r * .2; e = solid(rod([c - d * .05 + back * r * .45, c + d * .10 + back * r * .42, c + d * .25 + back * r * .05, c + d * .36 - back * r * .35], [.04, .046, .034, .006], 9, flat=.6, up=back), .009, 50, tip or '#3b1f57')
        elif nails == 'claw': c = P[3] + d * r * .55; e = solid(rod([c - d * .02 + back * r * .3, c + d * .08 + back * r * .1, c + d * .17 - back * r * .5], [.036, .030, .006], 7), .009, 36, tip or '#d8cdb8')
        else: c = P[3] + d * r * .18 + back * r * .70; x = np.cross(d, back); e = Clay().ell((0, 0, 0), 1, seg=8).raw(tip or '#f3b9a0'); e.V = np.outer(e.V[:, 0], x) * .050 * fat + np.outer(e.V[:, 1], d) * .064 * fat + np.outer(e.V[:, 2], back) * .020 * fat + c; e = e if (e.fn() * (e.V[e.F].mean(1) - c)).sum() > 0 else Mesh(e.V, e.F[:, ::-1], tip or '#f3b9a0'); e.crease = 180
        e.V = e.V * size @ M.T + t
        if e.N0 is not None: e.N0 = e.N0 @ M.T
        b.twin(e, f'{n}3R', W_METAL if nails != 'plain' else W_SKIN)
def frame(d, thumb=(0, 0, 1)):
    """how the hand lies at the end of an arm that points along d, thumb forward"""
    y = np.array(d, float) / np.linalg.norm(d); x = -(np.array(thumb, float) - y * (np.array(thumb, float) @ y)); x /= np.linalg.norm(x); return np.column_stack([x, y, np.cross(x, y)])
def spine(b, hy, hz=.08, sh=(1.0, 2.2, 0.), la=1.05, lf=1.05, belly=.6, chest=.7, neck=.22):
    b.bone('root', None, (0, -.6, 0), (0, .3, 0), belly); b.bone('belly', 'root', (0, .35, 0), (0, 1.15, 0), belly); b.bone('chest', 'belly', (0, 1.3, 0), (0, 2.2, 0), chest); b.bone('neck', 'chest', (0, 2.5, 0), (0, hy - .8, hz * .6), neck); b.bone('head', 'neck', (0, hy - .72, hz * .7), (0, hy + .3, hz), .6)
    u = A(.66, -.74, .06); u /= np.linalg.norm(u); f = A(.58, -.74, .32); f /= np.linalg.norm(f); S = A(*sh); E = S + u * la; H = E + f * lf
    def go(s, q): k = lambda p: p * (s, 1, 1); b.bone('cl' + q, 'chest', (s * .18, sh[1] + .02, .05), k(S), .16); b.bone('up' + q, 'cl' + q, k(S), k(E), .2); b.bone('fo' + q, 'up' + q, k(E), k(E + (H - E) * .55), .17); b.bone('tw' + q, 'fo' + q, k(E + (H - E) * .55), k(H), .15)
    both(go); b.S, b.E, b.H, b.u, b.f = S, E, H, u, f

# ---------- faces ---------- everything here is seen from the middle of the head
def give_face(b, at, skull, skin, eye, mouth, voxel=.026, tris=4200, lid=None, lash=None, iris='#6b4423', back=(), tone=None, fur=None, zone=W_SKIN, lo=.5, lips='#b8544c', teeth=None, lidw=1., lipr=.020, hairs=1):
    """eye: x, y, z, radius. mouth: y, z at the front, half width, how far it stands open, how much the lips run back at the sides, lip thickness"""
    at = A(*at); ex, ey, ez, er = eye; my, mz, mw, mo, mc, ml = mouth; zl = lambda x: mz - mc * x * x; h = lambda x: mo * .5 * np.sqrt(np.maximum(0, 1 - (x / mw) ** 2)); X = np.linspace(-1, 1, 9); yl = lambda x: my + .035 * (x / mw) ** 2
    hole = Vol(lambda P: np.maximum.reduce([np.abs(P[:, 1] - yl(P[:, 0])) - h(P[:, 0]), (np.abs(P[:, 0]) - mw) * .6, zl(P[:, 0]) - .48 - P[:, 2]]) * .9, (-mw, my - mo, mz - .9), (mw, my + mo, mz + .5)); deep = ell((0, my - .03, mz - .30), (mw * .86, mo * .62 + .05, .24))
    up = rod([(x * mw * 1.02, yl(x * mw) + h(x * mw) + ml * (.55 - .25 * math.exp(-(x / .16) ** 2) + .2 * math.exp(-((abs(x) - .28) / .2) ** 2)), zl(x * mw) + ml * .25) for x in X], [ml * (.35 + .65 * (1 - x * x) ** .6) * .86 for x in X], 25); dn = rod([(x * mw * .98, yl(x * mw) - h(x * mw) - ml * .55, zl(x * mw) + ml * .30) for x in X], [ml * (.3 + .8 * (1 - x * x) ** .6) for x in X], 25)
    v = carve(.018, melt(.05, skull, up, dn), melt(.03, hole, deep)); m = solid(v, voxel, tris, skin); P = m.V.copy(); N = m.N0
    # the lips, the inside of the mouth, a little blood under the skin
    near = np.minimum(up(P), dn(P)); inn = hole(P) < .012; depth = zl(P[:, 0]) - P[:, 2]; m.blend(lips, .78 * ss(lipr, lipr - .026, near) * ss(.16, .02, depth)); m.T[:] = 0
    if tone: tone(m, P, N)
    m.ao(list(back), dist=.34, lo=lo, warm=(1.0, .84, .78), sky=.2); m.blend('#4b1020', ss(.05, .13, depth) * ss(.05, .0, np.minimum(hole(P), deep(P)))); m.blend('#25060f', ss(.16, .34, depth) * ss(.05, .0, np.minimum(hole(P), deep(P))))
    # what follows the jaw: the lower lip as far as the mouth was open there, and the chin altogether
    W = b.one(m, 'head'); low = P[:, 1] < yl(P[:, 0]); dy = yl(P[:, 0]) - P[:, 1]; fx = np.sqrt(np.maximum(0, 1 - (P[:, 0] / mw) ** 2)); wide = ss(mw * 3.1, mw * 1.05, np.abs(P[:, 0])) * ss(-.25, .45, P[:, 2] - mz + .75) * ss(.0, .16, dy); k = ss(.06, .40, dy); J = np.where(low, (1 - k) * fx + k * np.maximum(wide, fx * .0), 0); J = np.where(low & (np.abs(P[:, 0]) > mw), k * wide, J); W = b.pull(W, 'jaw', J)
    pv = A(*b.rig[b.ix['jaw']][2]) - at; th = -1.14 * mo / (mz - pv[2]); rot = np.array(Euler((th, 0, 0), 'XYZ').to_matrix()); shut = lambda Q: (Q - pv) @ rot.T + pv; m.V = m.V * (1 - J[:, None]) + shut(m.V) * J[:, None]; b.shut = shut
    g = lambda c, r: np.exp(-(((P - c) / r) ** 2).sum(1)); cz = zl(mw); W = b.pull(W, 'lipU', np.where(low, 0, .85 * g((0, my + mo * .5 + .03, mz), (mw * .72, .11, .25)))); W = b.pull(W, 'lipD', np.where(low, .85 * g((0, my - mo * .5 - .03, mz), (mw * .72, .11, .25)), 0))
    for s, q in ((-1, 'L'), (1, 'R')): W = b.pull(W, 'lip' + q, .92 * g((s * mw, my + .03, cz), (mw * .62, .17, .3))); W = b.pull(W, 'chk' + q, .8 * g((s * ex * 1.28, ey - er * 1.75, ez + er * .55), (.24, .22, .3)))
    m.V = m.V + at; b.add(m, W, zone, 0. if fur is None else fur(P, N, near)); b.head = m
    # eyeballs: the chip paints iris and pupil. Two lids, each half a shell round the eye, that close on the middle
    for s, q in ((-1, 'L'), (1, 'R')):
        c = at + (s * ex, ey, ez); e = Clay().ell((0, 0, 0), er, seg=18).raw('#fffdf8'); e.N0 = e.V / er; e.C *= (.80 + .20 * ss(er * .9, -er * .4, e.V[:, 1]))[:, None]; e.V = e.V + c; b.add(e, 'eye' + q, W_EYE)
        for n, sg, r in (('lu', 1, er * 1.085), ('ld', -1, er * 1.065)):
            V, F = [], []; n1, n2 = 6, 16
            for i in range(n1 + 1):
                for j in range(n2 + 1): a = math.pi * (j / n2 - .5) * 1.1; t = i / n1 * 1.62; V.append((math.sin(a) * math.cos(t) * r, sg * math.sin(t) * r * lidw, math.cos(a) * math.cos(t) * r))
            for i in range(n1):
                for j in range(n2): o = i * (n2 + 1) + j; F += [[o, o + 1, o + n2 + 2], [o, o + n2 + 2, o + n2 + 1]] if sg > 0 else [[o, o + n2 + 2, o + 1], [o, o + n2 + 1, o + n2 + 2]]
            l = Mesh(V, F, lid or skin); l.N0 = l.V / np.linalg.norm(l.V, axis=1, keepdims=True); t = np.abs(l.V[:, 1]) / r; l.C *= (.80 + .20 * ss(.0, .25, t) - .28 * ss(.45, .95, t))[:, None]; l.V = l.V + c; b.add(l, n + q, W_SKIN)
            rim = [(math.sin(a) * r * 1.0, sg * .004, math.cos(a) * r * 1.0) for a in np.linspace(-1.5, 1.5, 15)]; th = .020 if sg > 0 else .012; L0 = lash or '#2a1a18'; z = Clay().tube([A(*p) + c for p in rim], [th * (.35 + .65 * math.cos(a * .95) ** .5 if abs(a) < 1.5 else .3) for a in np.linspace(-1.5, 1.5, 15)], 5, 16).raw(L0 if sg > 0 else tuple(srgb(lid or skin) * .72)); z.crease = 180; b.add(z, n + q, W_HAIR if sg > 0 else W_SKIN)
            if sg > 0 and lash and hairs:
                for a, ln in ((1.02, .13), (1.20, .12), (1.36, .09)): p = A(s * math.sin(a), 0, math.cos(a)) * r; d = A(s * math.sin(a), .42, math.cos(a) * .9); d /= np.linalg.norm(d); t3 = Clay().tube([p + c, p + c + d * ln * .6 + (0, .006, 0), p + c + d * ln + (0, .05, 0)], [.014, .011, .002], 4, 4).raw(lash); t3.crease = 180; b.add(t3, n + q, W_HAIR)
    # teeth and tongue
    for kind, x, wd, hg, dyy in teeth or [('u', x, mw * .145, .052, 0) for x in np.linspace(-.62, .62, 6) * mw] + [('d', x, mw * .13, .038, 0) for x in np.linspace(-.5, .5, 5) * mw]:
        y = yl(x) + (h(x) + .012 - dyy if kind == 'u' else -h(x) - .026 + dyy); t = Clay().block((x, y, zl(x) - .088 - .045 * (kind == 'd')), (wd * 2, hg * 2, .05), .32, (0, -2 * mc * x * .5, 0), 1).raw('#fff8ea'); t.V = (shut(t.V) if kind == 'd' else t.V) + at; b.add(t, 'head' if kind == 'u' else 'jaw', W_METAL)
    t = solid(carve(.03, ell((0, my - mo * .5 - .030, mz - .33), (mw * .54, .050, .17), (-.14, 0, 0)), rod([(0, my - mo * .5 + .012, mz - .42), (0, my - mo * .5 + .0, mz - .05)], .016)), .016, 200, '#d9636c'); t.V = shut(t.V) + at; t.N0 = None; b.add(t, 'jaw', W_METAL)
    b.face = dict(at=[round(float(x), 4) for x in at], eye=[ex, ey, ez, er], mouth=[my, mz, mw, mo, mc], iris=iris)
def face_bones(b, at, eye, mouth, jaw, brow):
    at = A(*at); ex, ey, ez, er = eye; my, mz, mw, mo, mc, ml = mouth; cz = mz - mc * mw * mw; b.bone('jaw', 'head', at + jaw); b.bone('lipU', 'head', at + (0, my + mo / 2, mz)); b.bone('lipD', 'jaw', at + (0, my + mo / 2, mz))
    for s, q in ((-1, 'L'), (1, 'R')):
        b.bone('lip' + q, 'head', at + (s * mw, my, cz)); b.bone('chk' + q, 'head', at + (s * ex * 1.28, ey - er * 1.75, ez + er * .55)); b.bone('eye' + q, 'head', at + (s * ex, ey, ez)); b.bone('lu' + q, 'head', at + (s * ex, ey, ez)); b.bone('ld' + q, 'head', at + (s * ex, ey, ez)); b.bone('bi' + q, 'head', at + (s * brow[0][0], *brow[0][1:])); b.bone('bo' + q, 'head', at + (s * brow[-1][0], *brow[-1][1:]))
def give_brows(b, at, pts, rad, col, bush=0., tris=220):
    """a brow from its inner to its outer end: two bones bend it"""
    v = rod(pts, rad, 21, flat=.62, up=(0, .2, 1))
    if bush: v = v.bump(lambda P: bush * np.sin(P[:, 0] * 46 + P[:, 1] * 62) * np.sin(P[:, 0] * 17 - P[:, 1] * 30), .05)
    m = solid(v, .012, tris, col); t = ss(pts[0][0], pts[-1][0], m.V[:, 0]); m.ao(dist=.1, lo=.7); m.V = m.V + A(*at); W = np.zeros((len(m.V), len(b.rig))); W[:, b.ix['biR']] = 1 - t; W[:, b.ix['boR']] = t; b.twin(m, W, W_HAIR)
def put_on(m, at): m.V = m.V + A(*at); return m
def folds(at, r, f, a, ax=(0, 1, 0)):
    """creases where cloth is pushed together round a point"""
    at = A(*at); ax = A(*ax) / np.linalg.norm(ax); return lambda P: a * np.exp(-(L(P - at) / r) ** 2) * np.sin((P - at) @ ax * f + 1.6 * np.sin(P[:, 0] * 5 + P[:, 2] * 4))

# ---------- Grizel Sloe ----------
def strands(P, c, f, a): t = np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2]); return a * np.sin(t * f + 2.2 * np.sin(P[:, 1] * 2.1 + c[0]))
def lockset(pts, r, n=3, wave=.10, seed=1, tip=.22, spread=.6):
    """a thick lock of hair: n strands that wind round one line"""
    Q = [A(*p) for p in pts]; out = []
    for i in range(n):
        a0 = i / n * 6.283 + seed; T = []
        for j, p in enumerate(Q): a = a0 + j * 1.15; q = r * spread * (1 - .55 * j / (len(Q) - 1)); T.append(p + (math.cos(a) * q + wave * math.sin(j * 1.9 + seed), 0, math.sin(a) * q))
        R = [r * (.9 if j == 0 else 1.0) * (1 - (1 - tip) * (j / (len(Q) - 1)) ** 2.2) for j in range(len(Q))]; out.append(rod(T, R, 19))
    return melt(.035, *out)
def grizel():
    b = Body('grizel'); at = (0, 3.86, .12); skin, robe, lilac, hair = '#b9ca94', '#2f1d47', '#5a3783', '#8451b5'; spine(b, 3.86, .12, (.90, 2.20, .02), 1.06, 1.06, .7, .6)
    eye = (.365, .09, .650, .285); mouth = (-.700, .835, .340, .16, .85, .050); br = [(.14, .43, .95), (.42, .57, .88), (.74, .50, .62)]; face_bones(b, at, eye, mouth, A(0, -.22, .02), br)
    both(lambda s, q: b.bone('ear' + q, 'head', A(*at) + (s * .84, -.02, -.02), A(*at) + (s * 1.4, .3, -.2), .1))
    M = frame(b.f); give_hand(b, M, b.H, .86, skin, 1250, 1.18, .80, 'long', tip='#34194f')
    both(lambda s, q: b.bone('slv' + q, 'tw' + q, b.H * (s, 1, 1) + (0, -.20, 0), b.H * (s, 1, 1) + (0, -.9, 0), .15))
    hf = [(.74, .52, .40), (1.00, -.38, .46), (.96, -1.10, .58), (1.10, -1.80, .70), (.94, -2.42, .80)]; hb = [(.86, .18, -.42), (1.22, -.55, -.40), (1.26, -1.30, -.30), (1.46, -2.05, -.16)]
    both(lambda s, q: (b.chain('hf' + q, 'head', [A(*at) + A(*p) * (s, 1, 1) for p in hf], .2), b.chain('hb' + q, 'head', [A(*at) + A(*p) * (s, 1, 1) for p in hb], .2)))
    # the head: long, high cheekbones, a hooked nose, a pointed chin
    skull = melt(.30, ell((0, .16, -.06), (.92, .98, .92)), ell((0, -.26, .12), (.71, .70, .74)), ell((0, -.68, .24), (.45, .42, .52)), ell((0, -1.05, .48), (.14, .17, .15)), ell((.50, -.16, .50), (.20, .11, .20)).both())
    skull = carve(.30, skull, ell((.78, -.60, .76), (.18, .22, .20)).both()); skull = melt(.14, skull, rod([(-.68, .46, .56), (-.32, .44, .84), (0, .32, .88), (.32, .44, .84), (.68, .46, .56)], [.05, .07, .05, .07, .05], 25)); skull = carve(.10, skull, ell((.365, .09, 1.0), (.262, .235, .27)).both())
    nose = melt(.09, rod([(0, .28, .86), (0, .12, 1.00), (0, -.06, 1.15), (0, -.24, 1.24), (.005, -.38, 1.19)], [.045, .058, .078, .080, .040], 25), ell((0, -.20, 1.00), (.085, .09, .17)), ell((.070, -.255, 1.06), (.050, .046, .075)).both()); nose = carve(.03, nose, ell((.048, -.34, 1.06), (.026, .035, .04), (.3, 0, 0)).both()); skull = melt(.09, skull, nose); skull = melt(.02, skull, ell((.085, -.08, 1.155), .030))
    def ear(s): e = rod([(s * .82, -.05, -.02), (s * 1.02, .06, -.05), (s * 1.24, .22, -.12), (s * 1.52, .46, -.24)], [.15, .185, .12, .012], 19, flat=.42, up=(s * -.35, .25, 1)); return carve(.03, e, rod([(s * .90, -.02, .07), (s * 1.06, .08, .05), (s * 1.27, .24, -.03)], [.07, .09, .035], 13, flat=.6, up=(s * -.35, .25, 1)))
    def tone(m, P, N):
        for s in (-1, 1): d = np.linalg.norm((P - (s * .355, .10, .86)) / (1.15, 1, 1.4), axis=1); m.blend('#6d4a94', .55 * ss(.42, .20, d)); m.blend('#a3b67c', .20 * np.exp(-(L(P - (s * .60, -.48, .62)) / .26) ** 2)); m.blend('#d68f7c', .30 * np.exp(-(L(P - (s * .52, -.18, .72)) / .20) ** 2))
        m.blend('#d2786c', .30 * np.exp(-(L(P - (0, -.26, 1.28)) / .15) ** 2)); m.blend('#8f9f5c', .9 * ss(.05, .02, L(P - (.085, -.08, 1.175)))); m.blend('#9fb079', .22 * ss(.2, .9, P[:, 1]))
    give_face(b, at, melt(.10, skull, rod([(0, -1.55, -.10), (0, -.75, -.06)], [.23, .30])), skin, eye, mouth, .024, 4300, '#8a6cab', '#1d1026', '#9a3fd6', tone=tone, lips='#6d2f63', lo=.48,
        teeth=[('u', -.21, .042, .046, 0), ('u', -.115, .046, .056, 0), ('u', .06, .050, .068, 0), ('u', .16, .042, .050, 0), ('u', .24, .034, .040, 0), ('d', -.14, .040, .044, 0), ('d', -.04, .040, .038, 0), ('d', .15, .040, .050, 0)])
    m = solid(ear(1), .018, 300, skin); m.blend('#c9877b', .22 * ss(.95, 1.3, m.V[:, 0])); m.ao([b.head.copy()], dist=.2, lo=.55); b.twin(put_on(m, at), b.w(m, ['head', 'earR'], 2), W_SKIN); give_brows(b, at, br, [.036, .052, .008], '#43215f')
    # hair: a cap parted in the middle, long winding locks, and a mass at the back
    cap = carve(.10, melt(.10, ell((0, .20, -.13), (1.06, 1.06, 1.0)), ell((0, -.25, -.42), (1.0, .8, .66))), ell((0, -.30, .92), (.80, 1.02, .74))); cap = carve(.05, cap, rod([(0, 1.28, .5), (0, 1.33, -.1)], .05), half((0, 1, .0), -1.05) if 0 else ell((0, -1.35, -.1), (.9, .55, .9))); cap = cap.bump(lambda P: .022 * np.sin(np.arctan2(P[:, 1] - .0, np.abs(P[:, 0]) + .15) * 17 + 2 * np.sin(P[:, 2] * 3)) * ss(.0, .25, np.abs(P[:, 0])))
    fr = melt(.05, *[rod([(s * .05, 1.10, .46), (s * .36, .96, .74), (s * .70, .62, .66), (s * .86, .16, .52)], [.06, .13, .15, .15], 19) for s in (-1, 1)], *[rod([(s * .05, 1.16, .26), (s * .46, 1.06, .50), (s * .86, .66, .42), (s * 1.0, .12, .30)], [.06, .14, .17, .17], 19) for s in (-1, 1)])
    def dye(m, lo=.5):
        V = m.V; t = np.sin(np.arctan2(V[:, 0], V[:, 2] + .3) * 15 + 2.4 * np.sin(V[:, 1] * 2.2)); m.blend('#a877d8', .30 * ss(.2, 1, t)); m.blend('#4d2a78', .45 * ss(-.2, -1, t)); m.blend('#3f2162', .45 * ss(-.9, -2.5, V[:, 1])); return m.ao(dist=.28, lo=lo, warm=(.9, .8, 1.0), sky=.25)
    m = dye(solid(melt(.05, cap, fr), .03, 2000, hair)); b.add(put_on(m, at), 'head', W_HAIR)
    m = dye(solid(melt(.03, lockset(hf, .155, 3, .07, 1.2), lockset([(.80, .62, .16), (1.14, -.36, .22), (1.14, -1.02, .36), (1.34, -1.62, .46), (1.28, -2.05, .60)], .12, 2, .09, 3.)), .024, 950, hair)); b.twin(put_on(m, at), b.w(m, ['head', *[f'hfR{i}' for i in range(1, 5)]], 3), W_HAIR)
    m = dye(solid(lockset(hb, .22, 3, .09, 2.1, .25, .75), .03, 480, hair)); b.twin(put_on(m, at), b.w(m, ['head', *[f'hbR{i}' for i in range(1, 4)]], 3), W_HAIR)
    # a crown of blackthorn with sloes
    c = []; crown = []
    for k in range(3): crown.append(rod([(math.cos(a) * (1.03 + .05 * math.sin(a * 2 + k)), .74 + math.sin(a * 3 + k * 2.1) * .085 + k * .045, math.sin(a) * .97 - .05) for a in np.linspace(0, 6.283, 25)], .05 + .008 * k, 73, smooth=True))
    m = solid(melt(.02, *crown), .02, 900, '#3a2619'); m.blend('#5d4230', .5 * ss(0, 1, m.N0[:, 1])); m.ao([b.head.copy()] if 0 else None, dist=.16, lo=.5); b.add(put_on(m, at), 'head', W_WOOD)
    for i in range(15):
        a = -.62 + i / 14 * (math.pi + 1.24); ln = (.92, .52, .70)[i % 3] * (1 if 0 < a < math.pi else .8); x, z = math.cos(a) * 1.04, math.sin(a) * .98 - .05; o = .16 * (1 if i % 2 else -1); t = Clay().tube([(x, .74, z), (x * 1.10, .82 + ln * .42, z * 1.08), (x * 1.06 + o * .3, .82 + ln * .78, z * 1.02), (x * (.98 if i % 2 else 1.16), .82 + ln, z * .98)], [.055, .045, .028, .003], 5, 7)
        if i % 3 == 0: t.tube([(x * 1.09, .82 + ln * .35, z * 1.07), (x * 1.24, .86 + ln * .52, z * 1.16)], [.026, .002], 4, 3)
        m = t.raw('#3a2619'); m.crease = 180; m.blend('#1e120c', ss(.9, 1.5, m.V[:, 1]) * .7); b.add(put_on(m, at), 'head', W_WOOD)
    for a, y, r in ((.42, .90, .125), (.95, .80, .115), (1.32, 1.02, .105), (1.62, .84, .14), (1.95, 1.04, .095), (2.25, .82, .115), (2.78, .92, .12)): m = Clay().ell((math.cos(a) * 1.12, y, math.sin(a) * 1.05 - .05), r, seg=12).raw('#3c4fae'); m.N0 = None; m.crease = 180; m.blend('#8fa2e0', .45 * ss(y, y + r, m.V[:, 1])); m.blend('#1d2660', .6 * ss(y, y - r, m.V[:, 1])); b.add(put_on(m, at), 'head', W_METAL)
    for a, y, t in ((.7, .93, .5), (1.16, .88, -.4), (1.80, .92, .5), (2.5, .95, -.5)): m = solid(rod([(0, 0, 0), (0, .12, .03), (0, .27, -.01)], [.02, .075, .006], 9, flat=.22, up=(0, 0, 1)), .012, 60, '#5e7a46'); m.move((math.cos(a) * 1.13, y, math.sin(a) * 1.06 - .05), (.5, math.pi / 2 - a, t)); m.N0 = None; b.add(put_on(m, at), 'head', W_SKIN)
    # the robe, its sleeves, the mantle with a hem like leaves, and the high collar
    fl = lambda a, y: .055 * np.sin(a * 11 + 1.2 * np.sin(y * 1.7)) * ss(1.5, -.5, y)
    m = solid(turned([(1.66, -.75), (1.46, .05), (1.12, .95), (.86, 1.62), (.83, 2.05), (.62, 2.42), (.36, 2.66), (.27, 2.92)], (1, .80), flute=fl).bump(lambda P: .010 * noise3(P, 6)), .045, 1000, robe); m.blend('#4a3069', .5 * ss(-.3, .9, np.sin(np.arctan2(m.V[:, 0], m.V[:, 2] / .8) * 11 + 1.2 * np.sin(m.V[:, 1] * 1.7))) * ss(1.3, 0, m.V[:, 1])); m.ao(dist=.4, lo=.5, warm=(.9, .85, 1.)); b.add(m, b.w(m, ['root', 'belly', 'chest', 'neck'], 6), W_CLOTH)
    S, E, H, f = b.S, b.E, b.H, b.f; end = H - f * .02; side = A(.0, -1, 0); sl = rod([S + (-.10, .0, 0), mix(S, E, .5), E, mix(E, H, .55), end], [.33, .30, .285, .33, .45], 33); drape = rod([mix(E, H, .62) + side * .36, mix(E, H, .88) + side * .50, H + side * .78, H + side * 1.02 + (.05, 0, -.05)], [.13, .16, .11, .02], 13, flat=.5, up=(.2, 0, 1))
    sl = carve(.03, sl, rod([mix(E, H, .45), mix(E, H, .8), H + f * .25], [.14, .30, .46], 13)); sl = melt(.12, sl, drape).bump(lambda P: folds(E, .42, 17, .020, b.u)(P) + folds(mix(S, E, .25), .35, 15, .015, b.u)(P) + .012 * np.sin(np.arctan2((P - E) @ A(0, 0, 1), (P - E) @ np.cross(f, A(0, 0, 1))) * 7) * ss(.1, .8, (P - E) @ f))
    m = solid(sl, .028, 1350, robe); d = (m.V - E) @ f; r = L(np.cross(m.V - E, f)); m.blend('#7c55ad', .85 * ss(.99, 1.03, d) * ss(.30, .36, r)); m.blend('#1c1030', .8 * ss(.5, .7, d) * (((m.N0 * (m.V - E - np.outer(d, f))).sum(1)) < 0)); m.ao(dist=.35, lo=.5, warm=(.9, .85, 1.)); b.twin(m, b.w(m, ['chest', 'clR', 'upR', 'foR', 'twR', 'slvR'], 5), W_CLOTH)
    m = solid(rod([mix(E, H, .35), mix(E, H, .7), H - f * .1], [.16, .145, .125], 9), .03, 200, skin); m.C *= .7; b.twin(m, b.w(m, ['foR', 'twR'], 2), W_SKIN)
    hem = lambda a: 1.40 + .36 * np.abs(np.sin(a * 5.5 + .0)) ** .75; mt = turned([(1.46, 1.0), (1.47, 1.50), (1.38, 1.90), (1.06, 2.34), (.66, 2.60), (.46, 2.70)], (1, .84), flute=lambda a, y: .035 * np.cos(a * 11) * ss(2.5, 1.5, y), hollow=.065); mt = Vol(lambda P, f0=mt.f: np.maximum(f0(P), (hem(np.arctan2(P[:, 0], P[:, 2] / .84)) - P[:, 1]) * .55), mt.lo, mt.hi)
    m = solid(mt, .026, 1600, lilac); a = np.arctan2(m.V[:, 0], m.V[:, 2] / .84); e = m.V[:, 1] - hem(a); m.blend('#8f66c4', .8 * ss(.075, .03, e)); m.blend('#452766', .45 * ss(.6, 1, np.cos(a * 11 + math.pi)) * ss(2.5, 1.7, m.V[:, 1])); m.ao(dist=.3, lo=.5, warm=(.9, .85, 1.)); b.add(m, b.w(m, ['chest', 'clL', 'clR', 'neck'], 6), W_CLOTH)
    top = lambda a: 3.98 - .30 * np.abs(np.sin(a * 3)) - .35 * ss(1.6, 2.2, np.abs(a) * 0 + 0); cl = turned([(.46, 2.46), (.70, 2.74), (1.20, 3.20), (1.72, 3.80), (1.96, 4.25)], (1, .62), (0, 0, -.22), hollow=.06); cl = Vol(lambda P, f0=cl.f: np.maximum.reduce([f0(P), (P[:, 1] - 4.20 + .24 * np.abs(np.sin(np.arctan2(P[:, 0], -P[:, 2] - .0) * 3.5))) * .7, (P[:, 2] - .62 + .34 * (P[:, 1] - 2.6)) * .9]), cl.lo, cl.hi)
    m = solid(cl, .028, 900, lilac); out = (m.N0 * (m.V - (0, 3.2, .1))).sum(1) > 0; m.C = np.where(out[:, None], srgb('#47286b'), srgb('#7a4fae')); m.ao([b.head.copy()], dist=.5, lo=.45, warm=(.9, .85, 1.)); b.add(m, b.w(m, ['chest', 'neck'], 4), W_CLOTH)
    m = solid(ring((0, 2.34, .955), .20, .042, (math.pi / 2 - .2, 0, 0), (1, 1.15)), .016, 260, '#d9b45a'); b.add(m, 'chest', W_METAL); m = Clay().ell((0, 2.34, .95), (.18, .21, .11), (-.2, 0, 0), 14).raw('#57d596'); m.crease = 180; b.add(m, 'chest', W_GLOW)
    # her staff: a crooked branch that holds a light
    b.bone('staff', 'root', (0, 0, 0)); m = solid(melt(.05, rod([(0, -2.6, 0), (.06, -1.4, .03), (-.03, -.2, 0), (.04, 1.0, .02), (-.02, 1.9, 0), (.05, 2.35, 0)], [.085, .09, .082, .088, .10, .11], 31), *[rod([(.05, 2.25, 0), (s * .34 + .04, 2.55, .04 * s), (s * .36 + .04, 2.95, 0), (s * .12 + .04, 3.28, 0)], [.085, .07, .05, .006], 15) for s in (-1, 1)], rod([(.02, 1.35, 0), (.20, 1.55, .05), (.28, 1.78, .03)], [.05, .035, .005], 7)).bump(lambda P: .012 * np.sin(P[:, 1] * 14 + 3 * np.sin(P[:, 0] * 20))), .026, 760, '#3a2619'); m.blend('#5d4230', .5 * ss(0, 1, m.N0[:, 1])); m.ao(dist=.16, lo=.55); b.add(m, 'staff', W_WOOD); m = Clay().ell((.045, 2.78, 0), (.20, .23, .20), seg=14).raw('#c56bff'); m.crease = 180; b.add(m, 'staff', W_GLOW)
    return b

def sleeve(b, rad, col, cuff=None, thread=.016, tris=1100, names=('chest', 'clR', 'upR', 'foR', 'twR'), end=1., start=-.10, band=None):
    """a sleeve from the shoulder to the wrist, creased where the arm bends; cuff: colour, width, thickness"""
    S, E, H = b.S, b.E, b.H; pts = [S + (start, .0, 0), mix(S, E, .5), E, mix(E, H, .5), mix(E, H, end)]; v = rod(pts, rad, 33); f = folds(E, .34, 19, thread, b.u); g = folds(mix(S, E, .2), .34, 16, thread, b.u); h = folds(H, .30, 24, thread * .8, b.f)
    m = solid(v.bump(lambda P: f(P) + g(P) + h(P) + .008 * noise3(P, 7)), .028, tris, col); m.ao(dist=.3, lo=.55, sky=.22); b.twin(m, b.w(m, names, 5), W_CLOTH)
    if cuff: c, w, t = cuff; m = solid(rod([mix(E, H, end) - b.f * w * .5, mix(E, H, end) + b.f * w * .5], [rad[-1] * .98 + t, rad[-1] * .92 + t], 5), .02, 260, c); m.ao(dist=.2, lo=.6); b.twin(m, b.w(m, ['foR', 'twR'], 1), W_CLOTH)
    if band: c, at, w, R = band; p = mix(S, E, at); m = solid(rod([p - b.u * w, p + b.u * w], R, 5), .02, 200, c); b.twin(m, b.w(m, ['upR'], 0), W_CLOTH)
def dot(at, r, col, n=10, rot=(0, 0, 0)): m = Clay().ell(at, r, rot, n).raw(col); m.crease = 180; return m

# ---------- Wren ----------
def wren():
    b = Body('wren'); at = (0, 3.62, .10); skin, teal, coat, red, hair = '#a8704a', '#2f8a90', '#e6a631', '#e2573f', '#2b1d1d'; spine(b, 3.62, .10, (.84, 2.12, .02), .94, .92, .55, .5, .2)
    eye = (.405, .02, .615, .305); mouth = (-.535, .925, .285, .16, .85, .044); br = [(.19, .41, .99), (.45, .51, .92), (.72, .41, .72)]; face_bones(b, at, eye, mouth, A(0, -.20, .02), br); M = frame(b.f); give_hand(b, M, b.H, .80, skin, 1150, .95, 1.04, tip='#d79a78')
    both(lambda s, q: b.chain('pf' + q, 'head', [A(*at) + (s * .80, .62, -.16), A(*at) + (s * 1.42, .92, -.20)], .3)); b.chain('bw', 'head', [A(*at) + (.30, 1.10, .62), A(*at) + (.55, 1.32, .76)], .1)
    for n in ('towel', 'bottle', 'sack'): b.bone(n, 'chest' if n == 'towel' else 'root', (0, 2.3, 0) if n == 'towel' else (0, 0, 0))
    skull = melt(.30, ell((0, .12, -.06), (1.03, 1.00, .97)), ell((0, -.30, .12), (.86, .66, .80)), ell((0, -.80, .42), (.20, .15, .20))); skull = carve(.10, skull, ell((.405, .02, .99), (.285, .27, .25)).both()); nose = melt(.06, rod([(0, .06, .93), (0, -.08, 1.02), (0, -.20, 1.09)], [.045, .06, .085], 13), ell((0, -.215, 1.085), (.105, .085, .09)), ell((.085, -.235, 1.01), (.055, .048, .07)).both()); nose = carve(.025, nose, ell((.05, -.30, 1.06), (.026, .03, .035)).both()); skull = melt(.08, skull, nose)
    skull = melt(.05, skull, carve(.05, ell((1.04, -.10, -.03), (.11, .21, .15), (0, -.25, .1)), ell((1.13, -.09, .04), (.06, .13, .08))).both())
    def tone(m, P, N):
        for s in (-1, 1): m.blend('#c9573f', .30 * np.exp(-(L((P - (s * .58, -.28, .78)) / (1.1, .8, 1)) / .24) ** 2)); m.blend('#7b4a35', .22 * ss(.44, .24, np.linalg.norm((P - (s * .405, .02, .9)) / (1.1, 1, 1.4), axis=1))); m.blend('#c9573f', .35 * np.exp(-(L(P - (s * 1.1, -.1, 0)) / .18) ** 2))
        m.blend('#c9573f', .28 * np.exp(-(L(P - (0, -.2, 1.16)) / .13) ** 2)); m.blend('#c08a60', .25 * ss(.15, .8, P[:, 1]) * ss(.4, .9, P[:, 2]))
    give_face(b, at, melt(.10, skull, rod([(0, -1.35, -.10), (0, -.7, -.06)], [.24, .30])), skin, eye, mouth, .025, 3600, '#9a6442', '#1c1211', '#5a3219', tone=tone, lips='#98453b', lo=.55, teeth=[('u', x, .050, .056, 0) for x in (-.155, -.052, .052, .155)])
    give_brows(b, at, br, [.040, .052, .012], '#241718')
    for x, y in ((.44, -.24), (.56, -.17), (.66, -.25), (.53, -.31), (.74, -.15)):
        for s in (-1, 1): p = b.head.bvh().ray_cast(Vector((s * x, at[1] + y, 4)), Vector((0, 0, -1)))[0]; b.add(dot(p, (.024, .021, .010), '#7c4630', 6, (0, s * .45, 0)), 'head', W_SKIN)
    # curls: little rings of hair laid close together over a cap and two puffs
    cap = carve(.08, ell((0, .26, -.14), (1.13, 1.05, 1.05)), ell((0, -.28, .98), (.92, 1.10, .80)), ell((0, -1.25, .0), (1.3, .75, 1.3)))
    def curls(c, r, n, seed, cut=None):
        R = np.random.default_rng(seed); out = []
        for i in range(n):
            z = 1 - (i + .5) / n * 2; a = i * 2.39996; d = A(math.sqrt(1 - z * z) * math.cos(a), z, math.sqrt(1 - z * z) * math.sin(a)); p = A(*c) + d * A(*r)
            if cut is not None and cut(p): continue
            q = Vector((0, 1, 0)).rotation_difference(Vector(d / A(*r)).normalized()).to_euler(); t = .15 + .05 * R.random(); out.append(ell(p + d * .01, (t, .095, t * (.75 + .3 * R.random())), tuple(q)))
        return out
    hid = lambda p: ((p - (0, -.24, .98)) / (.92, 1.08, .80)) @ ((p - (0, -.24, .98)) / (.92, 1.08, .80)) < 1.06 or p[1] < -.52
    def dye(m, c): t = L(m.V - A(*c)); m.blend('#7a4a3c', .50 * ss(.1, 1, m.N0[:, 1])); m.blend('#120b0d', .4 * ss(.1, -.9, m.N0[:, 1])); return m.ao(dist=.16, lo=.35, sky=.2, rays=40)
    m = dye(solid(melt(.045, cap, *curls((0, .26, -.14), (1.13, 1.05, 1.05), 110, 1, hid)), .028, 2500, hair), (0, .2, 0)); b.add(put_on(m, at), 'head', W_HAIR)
    c = (1.24, .84, -.18); m = dye(solid(melt(.045, ell(c, (.47, .50, .47)), *curls(c, (.48, .51, .48), 38, 2)), .028, 900, hair), c); b.twin(put_on(m, at), b.w(m, ['head', 'pfR1'], 2), W_HAIR)
    m = solid(rod([(math.cos(a) * 1.16, .16 + math.sin(a) * 1.13 + .02, .30 + .18 * math.sin(a)) for a in np.linspace(-.15, math.pi + .15, 15)], .115, 43, flat=.38, up=(0, .0, 1)).warp(lambda P: P), .024, 620, red) if 0 else solid(rod([(math.cos(a) * 1.19, .20 + math.sin(a) * 1.13, .34 + .10 * math.sin(a)) for a in np.linspace(-.1, math.pi + .1, 15)], .10, 43), .026, 560, red); m.ao(dist=.2, lo=.6); b.add(put_on(m, at), 'head', W_CLOTH)
    bow = melt(.03, ell((0, 0, 0), (.09, .10, .09)), *[melt(.04, rod([(s * .05, 0, 0), (s * .24, .09, .02), (s * .40, .10, .0)], [.06, .13, .10], 11, flat=.55, up=(0, 0, 1))) for s in (-1, 1)], *[rod([(s * .04, -.04, .01), (s * .15, -.20, .04), (s * .20, -.34, .02)], [.05, .07, .05], 9, flat=.35, up=(0, 0, 1)) for s in (-1, 1)]); bow = carve(.04, bow, ell((.33, .10, .07), (.10, .05, .06)).both()); m = solid(bow.at((.46, 1.22, .66), (-.55, .35, -.35), 1.45), .020, 620, red); m.ao(dist=.15, lo=.55); b.add(put_on(m, at), b.w(m, ['bw1'], 0), W_CLOTH)
    # clothes
    body = turned([(.98, -.7), (.95, .3), (.93, 1.15), (.90, 1.70), (.78, 2.08), (.54, 2.36), (.38, 2.55)], (1, .80)); m = solid(body.bump(lambda P: .008 * noise3(P, 7)), .04, 700, teal); m.ao(dist=.3, lo=.55); b.add(m, b.w(m, ['root', 'belly', 'chest', 'neck', 'clL', 'clR'], 5), W_CLOTH); m = solid(ring((0, 2.55, .02), .36, .075, (.08, 0, 0), (1, .92)), .022, 420, '#257278'); m.ao(dist=.2, lo=.6); b.add(m, b.w(m, ['chest', 'neck'], 2), W_CLOTH)
    sleeve(b, [.29, .265, .235, .235, .235], teal, ('#257278', .16, .035))
    fl = lambda a, y: .05 * np.sin(a * 9 + .8 * np.sin(y * 2)) * ss(1.25, -.3, y); m = solid(turned([(1.56, -.75), (1.42, .05), (1.20, .80), (1.04, 1.28), (1.02, 1.38)], (1, .82), flute=fl), .04, 900, coat); m.blend('#c27f16', .45 * ss(-.2, -1, np.sin(np.arctan2(m.V[:, 0], m.V[:, 2] / .82) * 9 + .8 * np.sin(m.V[:, 1] * 2))) * ss(1.2, .2, m.V[:, 1])); m.ao(dist=.3, lo=.55); b.add(m, b.w(m, ['root', 'belly', 'chest'], 5), W_CLOTH)
    m = solid(ring((0, 1.33, 0), 1.0, .065, (0, 0, 0), (1, .80)), .024, 520, '#d28f1e'); b.add(m, b.w(m, ['belly', 'chest'], 3), W_CLOTH); g = body.grow(.085); m = solid(inside(.05, g, box((0, 1.72, .75), (.50, .44, .6), .12)), .024, 700, coat); e = np.maximum(np.abs(m.V[:, 0]) - .50, np.abs(m.V[:, 1] - 1.72) - .44); m.blend('#c9881c', .7 * ss(-.085, -.05, e)); m.ao([], dist=.2, lo=.65); b.add(m, b.w(m, ['belly', 'chest'], 2), W_CLOTH)
    m = solid(inside(.04, body.grow(.125), box((0, 1.60, .8), (.27, .19, .5), .07)), .018, 320, '#efb747'); m.blend('#c9881c', .7 * ss(1.72, 1.755, m.V[:, 1])); b.add(m, b.w(m, ['belly', 'chest'], 0), W_CLOTH); hp = [(.085, 1.62, .93), (.085 * .5, 1.66, .93), (0, 1.62, .935), (0, 1.52, .93)]; m = solid(melt(.02, ell((-.055, 1.64, .935), (.072, .066, .05), (0, 0, -.5)), ell((.055, 1.64, .935), (.072, .066, .05), (0, 0, .5)), rod([(0, 1.62, .935), (0, 1.50, .935)], [.075, .012], 7)), .012, 220, red); b.add(m, b.w(m, ['belly', 'chest'], 0), W_CLOTH)
    st = rod([(.42, 2.08, .74), (.47, 2.32, .52), (.47, 2.47, .05), (.42, 2.28, -.45), (.34, 1.7, -.78)], .115, 21, flat=.42, up=(0, .35, 1)); m = solid(inside(.03, melt(.02, rod([(.42, 2.05, .70), (.47, 2.30, .48), (.47, 2.42, .05), (.42, 2.24, -.42), (.34, 1.7, -.72)], .135, 21)), body.grow(.10)), .024, 420, coat); m.ao(dist=.2, lo=.65); b.twin(m, b.w(m, ['chest', 'clR'], 3), W_CLOTH); b.twin(dot((.415, 2.06, .80), (.085, .085, .05), '#fbf4e4', 12, (-.2, .3, 0)), 'chest', W_METAL)
    # a towel, a bottle and a sack
    m = solid(rod([(-.56, 1.12, .96), (-.58, 1.85, .90), (-.60, 2.35, .58), (-.50, 2.62, .05), (0, 2.68, -.46), (.50, 2.62, .05), (.60, 2.35, .58), (.58, 1.85, .90), (.56, 1.22, .96)], .20, 49, flat=.52, up=(0, .5, 1)).bump(lambda P: .005 * np.sin(P[:, 0] * 40) * np.sin(P[:, 1] * 40)), .026, 1000, '#efe7d6'); m.blend(red, ss(.06, .045, np.abs(m.V[:, 1] - 1.34)) * ss(.5, .6, m.V[:, 2])); m.ao(dist=.2, lo=.6); b.add(m, 'towel', W_CLOTH)
    m = solid(turned([(.0, -.50), (.235, -.49), (.25, -.40), (.25, .22), (.235, .30), (.13, .44), (.115, .50)], hollow=0), .018, 420, '#6cc6e6'); m.blend('#2f8a90', ss(.10, .08, np.abs(m.V[:, 1] + .08))); m.blend('#d9f4ff', .5 * ss(.1, .2, m.V[:, 0])); b.add(m, 'bottle', W_METAL); m = solid(turned([(.14, .46), (.145, .56), (.07, .60), (.055, .70), (.05, .72)]), .014, 200, '#fbf4e4'); b.add(m, 'bottle', W_METAL)
    m = solid(melt(.12, ell((0, 0, 0), (.66, .60, .50)), ell((.25, .28, .05), (.30, .30, .28)), rod([(0, .45, 0), (0, .72, 0), (0, .95, 0)], [.24, .13, .25])).bump(lambda P: .02 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 11) * ss(.1, .7, P[:, 1]) + .012 * noise3(P, 6)), .03, 900, '#bd9160'); m.ao(dist=.3, lo=.5); b.add(m, 'sack', W_CLOTH); m = solid(ring((0, .71, 0), .145, .035), .014, 200, '#7a5230'); b.add(m, 'sack', W_WOOD); m = solid(inside(.02, ell((0, 0, 0), (.68, .62, .525)), box((-.18, -.12, .45), (.17, .16, .3), .03, (0, 0, .15))), .018, 160, red); b.add(m, 'sack', W_CLOTH)
    return b

# ---------- Burdock ----------
def burdock():
    b = Body('burdock'); at = (0, 3.70, .06); dark, white, cream, green, gold = '#332d2b', '#f3ecdf', '#f3ead8', '#3a7d4e', '#e5ad33'; spine(b, 3.70, .06, (1.08, 2.22, .02), 1.02, 1.0, .9, .8, .3)
    eye = (.50, .15, .695, .275); mouth = (-.545, 1.475, .30, .15, 2.5, .034); br = [(.30, .52, .97), (.53, .62, .91), (.78, .53, .74)]; face_bones(b, at, eye, mouth, A(0, -.34, .30), br); M = frame(b.f); give_hand(b, M, b.H, .88, '#3a3330', 1150, .84, 1.24, 'claw', W_HAIR, .16, '#e2d6c0')
    both(lambda s, q: b.bone('ear' + q, 'head', A(*at) + (s * .84, .70, -.14), A(*at) + (s * 1.08, 1.12, -.16), .1)); b.bone('nose', 'head', A(*at) + (0, -.15, 1.5), A(*at) + (0, -.15, 1.75), .1); b.chain('mon', 'head', [A(*at) + p for p in ((.86, .05, .98), (.92, -.27, 1.0), (.92, -.59, 1.0), (.90, -.89, 1.0))], .05); b.chain('tie', 'chest', [(0, 2.52, .98), (0, 2.52, 1.25)], .1)
    for n in ('book', 'cup'): b.bone(n, 'root', (0, 0, 0))
    skull = melt(.34, ell((0, .12, -.08), (1.13, .98, .98)), ell((.72, -.28, .10), (.42, .40, .46)).both(), rod([(0, -.16, .50), (0, -.25, 1.02), (0, -.26, 1.36)], [.58, .415, .30], 13), rod([(0, -.56, .40), (0, -.60, .95), (0, -.60, 1.26)], [.42, .265, .19], 13)); skull = melt(.10, skull, ell((.17, -.37, 1.36), (.17, .135, .17)).both()); skull = carve(.10, skull, ell((.50, .15, .98), (.265, .255, .22)).both()); skull = carve(.03, skull, rod([(0, -.22, 1.60), (0, -.44, 1.55)], .012, 2))
    def mark(P): th = np.degrees(np.arctan2(np.abs(P[:, 0]), P[:, 1] + .30)) + 3.0 * np.sin(P[:, 2] * 17 + P[:, 1] * 11) * .5; lo = np.interp(P[:, 2], [-.6, .2, .8, 1.15, 1.5], [22, 27, 27, 30, 38]); hi = np.interp(P[:, 2], [-.6, .2, .8, 1.15, 1.5], [66, 68, 70, 72, 66]); return ss(lo - 2, lo + 2, th) * ss(hi + 2, hi - 2, th) * ss(1.46, 1.30, P[:, 2])
    def tone(m, P, N):
        m.blend(dark, mark(P)); m.blend('#8a817a', ss(-.42, -.70, P[:, 2])); m.blend('#e9dccb', .5 * ss(-.5, -.95, P[:, 1]))
    fur = lambda P, N, near: np.clip((.55 + .25 * ss(.2, -.6, P[:, 2]) + .45 * ss(.55, .95, np.abs(P[:, 0])) * ss(.2, -.35, P[:, 1])) * ss(.05, .17, near) * ss(1.60, 1.15, P[:, 2]) * (1 - .8 * ss(.36, .28, np.minimum(L(P - (.50, .15, .85)), L(P - (-.50, .15, .85))))), 0, 1)
    give_face(b, at, melt(.12, skull, rod([(0, -1.5, -.15), (0, -.8, -.10)], [.55, .60])), white, eye, mouth, .027, 3900, '#332d2b', '#171213', '#7a4a20', tone=tone, fur=fur, zone=W_HAIR, lips='#2a1a1a', lo=.6, lipr=.050, hairs=0)
    give_brows(b, at, br, [.060, .080, .030], '#f6efe2')
    ear = carve(.05, ell((.98, .86, -.16), (.30, .33, .17), (.1, .25, -.35)), ell((1.02, .88, .02), (.17, .20, .12), (.1, .25, -.35))); m = solid(ear, .022, 420, dark); q = ell((1.02, .88, .02), (.19, .22, .14), (.1, .25, -.35))(m.V) < .02; m.C[q] = srgb('#d99a90'); m.blend('#f6efe2', .9 * ss(1.06, 1.14, m.V[:, 1])); m.ao(dist=.2, lo=.55); b.twin(put_on(m, at), b.w(m, ['head', 'earR'], 2) * 0 + b.one(m, 'earR'), W_HAIR, np.where(q, .0, .35))
    nose = carve(.03, melt(.05, ell((0, -.13, 1.60), (.215, .150, .135)), ell((0, -.20, 1.63), (.10, .09, .09))), ell((.095, -.145, 1.73), (.038, .030, .05), (0, 0, .4)).both()); m = solid(nose, .016, 420, '#1c171a'); m.blend('#6f6570', .45 * ss(.4, 1, m.N0[:, 1])); b.add(put_on(m, at), 'nose', W_METAL)
    m = solid(ring((.535, .15, 1.10), .350, .034, (math.pi / 2, 0, 0)).warp(lambda P: P), .016, 620, gold); R = np.array(Euler((0, .40, 0), 'XYZ').to_matrix()); c = A(.535, .15, 1.10); m.V = (m.V - c) @ R.T + c; m.N0 = m.N0 @ R.T; b.add(put_on(m, at), 'head', W_METAL)
    ch = [(.86, .05, .98), (.92, -.27, 1.0), (.92, -.59, 1.0), (.90, -.89, 1.0)]; m = solid(rod(ch, .022, 25).bump(lambda P: .010 * np.sin(P[:, 1] * 62)), .011, 420, gold); b.add(put_on(m, at), b.w(m, ['mon1', 'mon2', 'mon3'], 1), W_METAL)
    # shirt, waistcoat, bow tie
    prof = [(1.22, -.75), (1.40, .05), (1.43, .85), (1.31, 1.58), (1.10, 2.16), (.74, 2.52), (.46, 2.72)]; body = turned(prof, (1, .86)); m = solid(body.bump(lambda P: .007 * noise3(P, 7)), .045, 760, cream); m.blend('#d9cbb0', .5 * ss(.02, .0, np.abs(m.V[:, 0]))); m.ao(dist=.3, lo=.6); b.add(m, b.w(m, ['root', 'belly', 'chest', 'neck', 'clL', 'clR'], 5), W_CLOTH); m = solid(ring((0, 2.68, .03), .47, .10, (.10, 0, 0), (1, .92)), .026, 420, '#fbf5e8'); m.ao(dist=.2, lo=.65); b.add(m, b.w(m, ['chest', 'neck'], 2), W_CLOTH)
    vv = lambda P: np.where(P[:, 2] > -.1, .02 + .47 * np.maximum(0, P[:, 1] - .98) ** .9, 0) - np.abs(P[:, 0]); arm = ell((1.30, 2.02, .0), (.44, .56, .60)).both(); vest = Vol(lambda P, g=body.grow(.07).f, a=arm: np.maximum.reduce([g(P), vv(P) * .8, P[:, 1] - 2.62, -a(P), -(body(P) + .06)]), body.lo - .1, body.hi + .1); m = solid(vest, .030, 2100, green); e = np.minimum(np.abs(vv(m.V)) * .9, np.abs(arm(m.V))); m.blend('#255a36', .8 * ss(.085, .065, e)); ang = np.arctan2(m.V[:, 0], m.V[:, 2]); m.blend('#4c9662', .35 * ss(.5, 1, np.sin(ang * 22))); m.blend('#1f4c2d', .6 * ss(.022, .008, np.abs(m.V[:, 0])) * ss(1.1, .9, m.V[:, 1]) * (m.V[:, 2] > 0)); m.ao(dist=.3, lo=.6); b.add(m, b.w(m, ['root', 'belly', 'chest', 'clL', 'clR'], 5), W_CLOTH)
    for y in (.78, .32, -.14): z = float(np.interp(y, [p[1] for p in prof], [p[0] for p in prof])) * .86 + .075; b.add(dot((.0, y, z), (.088, .088, .045), gold, 12), 'belly', W_METAL)
    for s in (-1, 1): m = solid(inside(.02, body.grow(.105), box((s * .72, .52, .9), (.25, .05, .6), .03, (0, 0, s * .06))), .018, 120, '#255a36'); b.add(m, 'belly', W_CLOTH)
    m = solid(rod([(.03, .78, 1.31), (.22, .56, 1.34), (.46, .50, 1.27), (.64, .58, 1.19)], .024, 19).bump(lambda P: .010 * np.sin(P[:, 0] * 64)), .012, 300, gold); b.add(m, 'belly', W_METAL)
    lob = lambda s: carve(.05, rod([(s * .08, 2.52, 1.02), (s * .30, 2.56, 1.06), (s * .50, 2.56, .98)], [.10, .185, .20], 11, flat=.62, up=(0, 0, 1)), ell((s * .30, 2.56, 1.22), (.17, .035, .09))); m = solid(melt(.03, lob(-1), lob(1), ell((0, 2.52, 1.06), (.115, .125, .11))), .020, 900, '#cf4238'); m.blend('#8f2622', .6 * ss(.14, .10, np.abs(m.V[:, 0])) * ss(.07, .1, np.abs(m.V[:, 0]))); d = (np.sin(m.V[:, 0] * 30) * np.sin(m.V[:, 1] * 30 + m.V[:, 0] * 8)) > .72; m.ao(dist=.2, lo=.55); b.add(m, b.w(m, ['tie1', 'chest'], 2) * 0 + b.one(m, 'tie1'), W_CLOTH)
    sleeve(b, [.40, .385, .34, .37, .30], cream, ('#fbf5e8', .20, .03), .022, 1200)
    # the ledger and a cup of tea
    for s in (-1, 1): m = solid(box((s * .46, 0, 0), (.46, .62, .045), .03, (0, s * -.20, 0)), .022, 140, '#8a3f24'); b.add(m, 'book', W_WOOD); pg = box((s * .44, 0, .085), (.40, .56, .055), .03, (0, s * -.20, 0)); m = solid(pg, .020, 160, '#fbf4e4'); b.add(m, 'book', W_SKIN)
    for s in (-1, 1):
        for i in range(5): m = Clay().block((s * .44 + (0 if i else -s * .0), .38 - i * .17, .15 - 0), ((.56, .48, .58, .42, .52)[i], .028, .012), 0, (0, s * -.20, 0)).raw('#a08c70'); b.add(m, 'book', W_SKIN)
    m = solid(rod([(.02, -.62, .10), (.03, -.80, .12), (-.02, -.95, .13)], [.035, .035, .05], 7, flat=.3, up=(0, 0, 1)), .012, 80, '#cf4238'); b.add(m, 'book', W_CLOTH)
    cup = carve(.02, turned([(.16, -.20), (.20, -.17), (.33, -.02), (.385, .16), (.40, .24)]), turned([(.05, -.10), (.28, .0), (.345, .16), (.37, .40)])); m = solid(melt(.03, cup, ring((.43, .03, 0), .12, .034, (math.pi / 2, 0, 0))), .017, 760, '#e2573f'); m.blend('#fbf4e4', ss(.19, .21, m.V[:, 1])); m.ao(dist=.2, lo=.6); b.add(m, 'cup', W_METAL); m = Clay().ell((0, .13, 0), (.345, .012, .345), seg=18).raw('#b9733a'); m.crease = 180; b.add(m, 'cup', W_METAL)
    return b

# ---------- Gorm ----------
def gorm():
    b = Body('gorm'); at = (0, 3.52, .30); skin, hide, leaf, red, wood = '#df9a70', '#6f4d37', '#52672f', '#c9582b', '#a8713d'; spine(b, 3.52, .30, (1.40, 2.10, .04), 1.16, 1.14, 1.2, 1.1, .4)
    eye = (.39, .05, .740, .245); mouth = (-.62, .985, .36, .19, .75, .052); br = [(.12, .36, 1.04), (.42, .44, 1.00), (.78, .33, .76)]; face_bones(b, at, eye, mouth, A(0, -.25, .05), br); M = frame(b.f); give_hand(b, M, b.H, 1.20, skin, 1250, .92, 1.22, tip='#f2c3a0')
    b.chain('bd', 'jaw', [A(*at) + p for p in ((0, -.85, .62), (0, -1.20, .74), (0, -1.55, .84), (0, -1.90, .88))], .35); both(lambda s, q: b.chain('ts' + q, 'head', [A(*at) + p for p in ((s * .35, -.44, 1.08), (s * .72, -.46, .98), (s * 1.04, -.22, .86))], .1)); b.bone('pail', 'head', A(*at) + (0, .5, 0), A(*at) + (0, 1.5, 0), .5); b.bone('club', 'root', (0, 0, 0))
    skull = melt(.28, ell((0, .05, -.05), (1.03, .96, .95)), ell((0, -.38, .10), (.93, .66, .82)), rod([(-.66, .27, .62), (-.3, .24, .90), (.3, .24, .90), (.66, .27, .62)], .14, 21)); skull = carve(.10, skull, ell((.39, .05, 1.06), (.24, .20, .22)).both()); nose = melt(.09, rod([(0, .16, .94), (0, -.05, 1.08)], [.09, .13], 5), ell((0, -.16, 1.15), (.215, .185, .20)), ell((.17, -.20, 1.03), (.115, .10, .13)).both()); nose = carve(.04, nose, ell((.10, -.32, 1.10), (.045, .05, .06)).both()); skull = melt(.08, skull, nose, carve(.06, ell((1.06, -.06, -.02), (.14, .27, .18), (0, -.3, .1)), ell((1.18, -.05, .07), (.07, .17, .09))).both())
    skull = melt(.02, skull, rod([(.62, -.02, .76), (.74, -.22, .70)], .014, 2)) if 0 else skull
    def tone(m, P, N):
        for s in (-1, 1): m.blend('#d2543a', .36 * np.exp(-(L((P - (s * .60, -.20, .78)) / (1.1, .8, 1)) / .25) ** 2)); m.blend('#a8603f', .28 * ss(.38, .2, np.linalg.norm((P - (s * .39, .05, .95)) / (1.1, 1, 1.4), axis=1))); m.blend('#d2543a', .4 * np.exp(-(L(P - (s * 1.12, -.05, 0)) / .22) ** 2))
        m.blend('#d2503a', .55 * np.exp(-(L(P - (0, -.15, 1.26)) / .20) ** 2)); m.blend('#8d5636', .30 * ss(-.35, -.6, P[:, 1]))
    give_face(b, at, melt(.15, skull, rod([(0, -1.3, -.20), (0, -.6, -.1)], [.50, .60])), skin, eye, mouth, .027, 3500, '#c27f58', '#3a1d12', '#5f7d2e', tone=tone, lips='#a8493a', lo=.55, hairs=0, teeth=[('u', -.24, .052, .058, 0), ('u', -.12, .056, .066, 0), ('u', .12, .058, .070, 0), ('u', .24, .050, .056, 0), ('d', -.16, .052, .050, 0), ('d', -.04, .052, .046, 0), ('d', .09, .054, .052, 0), ('d', .2, .046, .044, 0)])
    give_brows(b, at, br, [.085, .125, .045], '#b04a20', .005, 360)
    # the beard: locks that hang from cheeks, chin and lip, in three tiers
    R = np.random.default_rng(4); lk = [ell((0, -.92, .44), (.66, .34, .44)), ell((.70, -.50, .36), (.24, .46, .36)).both()]
    for row, n, y0, y1, out in ((0, 13, -.02, -1.10, 1.0), (1, 11, -.55, -1.62, .93), (2, 7, -.95, -1.98, .74)):
        for i in range(n):
            a = (i / (n - 1) - .5) * (3.0 if row == 0 else 2.5 if row == 1 else 1.5); s, k = math.sin(a), math.cos(a); w = (1 if i % 2 else -1) * .09; mid0 = abs(a) < .62 and row < 2; ys = -.98 if mid0 else y0 - abs(R.normal(0, .04)); ye = y1 - .16 * k + R.normal(0, .06); md = (ys + ye) / 2; r = .135 if row else .14
            lk.append(rod([(s * 1.0, ys, k * .93 * (.86 if mid0 else 1)), (s * 1.06 * out + w * .5, md, k * .98 * out + .02), (s * .84 * out - w, ye + .1, k * .9 * out + .06), (s * .66 * out - w * .1, ye - .12, k * .86 * out + .13)], [r * .8, r * 1.15, r * .85, r * .16], 15))
    bd = carve(.05, melt(.035, *lk), ell((0, -.60, 1.10), (.43, .25, .50)), ell((0, .22, .9), (1.2, .32, .6))).bump(lambda P: .016 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 46 + 3 * np.sin(P[:, 1] * 3.1))); m = solid(bd, .026, 3000, red); t = np.sin(np.arctan2(m.V[:, 0], m.V[:, 2]) * 23 + 3 * np.sin(m.V[:, 1] * 3.1)); m.blend('#ee8444', .40 * ss(.2, 1, t)); m.blend('#8a3315', .45 * ss(-.2, -1, t)); m.ao([b.head.copy().move(tuple(-A(*at)))] if 0 else None, dist=.25, lo=.42, warm=(1., .82, .74)); put_on(m, at); b.add(m, b.w(m, ['head', 'jaw', 'bd1', 'bd2', 'bd3'], 4), W_HAIR)
    tm = melt(.03, rod([(.02, -.38, 1.14), (.24, -.47, 1.19), (.55, -.47, 1.09), (.85, -.34, .95), (1.02, -.10, .90), (.95, .06, .92)], [.12, .155, .14, .11, .07, .02], 25), rod([(.05, -.33, 1.16), (.3, -.38, 1.19), (.58, -.36, 1.07), (.8, -.24, .97)], [.08, .10, .08, .03], 15)).bump(lambda P: .010 * np.sin(P[:, 1] * 60 + P[:, 0] * 12)); m = solid(tm, .020, 800, '#dd6e38'); m.blend('#f09a5c', .4 * ss(.3, 1, m.N0[:, 1])); m.ao(dist=.2, lo=.5, warm=(1., .82, .74)); put_on(m, at); b.twin(m, b.w(m, ['head', 'tsR1', 'tsR2'], 3), W_HAIR)
    # a bucket for a helmet
    tilt = (-.06, 0, .07); pr = [(1.20, .30), (1.18, .75), (1.13, 1.25), (1.09, 1.62)]; fl = lambda a, y: -.045 * np.exp(-(np.sin(a * 8) / .16) ** 2); pail = carve(.03, turned(pr, (1, .97), flute=fl), turned([(1.08, .1), (1.07, .5), (1.02, 1.1), (1.0, 1.48)], (1, .97))); m = solid(pail.at((0, 0, -.02), tilt), .030, 1700, wood); a = np.arctan2(m.V[:, 0], m.V[:, 2]); m.blend('#7c4d27', .5 * (np.sin(np.floor((a + math.pi) * 8 / math.pi) * 12.9) * .5 + .5)); m.blend('#4a2c17', .8 * ss(.22, .05, np.abs(np.sin(a * 8))) * ss(.9, 1.05, np.hypot(m.V[:, 0], m.V[:, 2]))); m.ao(dist=.3, lo=.5); b.add(put_on(m, at), 'pail', W_WOOD)
    for y, rr in ((.52, 1.20), (1.36, 1.125)): m = Clay().lathe([(rr - .03, y - .075), (rr + .035, y - .07), (rr + .045, y), (rr + .035, y + .07), (rr - .03, y + .075)], 40, (0, 0, -.02), (1, 1, .97), tilt).raw('#8f979d'); m.crease = 50; b.add(put_on(m, at), 'pail', W_METAL)
    m = solid(rod([(math.cos(a) * 1.24, .92 + math.sin(a) * .20, .25 + math.sin(a) * 1.02) for a in np.linspace(0, math.pi, 13)], .034, 31).at((0, 0, -.02), tilt), .018, 420, '#70777d'); b.add(put_on(m, at), 'pail', W_METAL)
    for s in (-1, 1): b.add(put_on(dot((s * 1.22, .92, .24), (.07, .09, .09), '#70777d', 10), at), 'pail', W_METAL)
    # tunic, belt, cloak of leaves with brambles
    prof = [(1.80, -.75), (1.93, .15), (1.90, .95), (1.68, 1.65), (1.28, 2.22), (.86, 2.56), (.58, 2.80)]; body = turned(prof, (1, .86)); m = solid(body.bump(lambda P: .014 * noise3(P, 5)), .05, 900, hide); m.ao(dist=.35, lo=.55); b.add(m, b.w(m, ['root', 'belly', 'chest', 'neck'], 6), W_CLOTH); m = solid(ring((0, .22, 0), 1.90, .13, (0, 0, 0), (1, .86)), .034, 620, '#3b2a1e'); b.add(m, b.w(m, ['root', 'belly'], 2), W_WOOD); m = solid(carve(.03, box((0, .22, 1.72), (.30, .27, .09), .07), box((0, .22, 1.8), (.17, .14, .2), .04)), .018, 420, '#dcb557'); b.add(m, 'belly', W_METAL)
    hm = lambda a: .98 + .16 * np.abs(np.sin(a * 6.5)); ck = turned([(2.06, .7), (2.03, 1.15), (1.82, 1.70), (1.42, 2.24), (.98, 2.60), (.72, 2.78)], (1, .88), hollow=.10); ck = Vol(lambda P, f0=ck.f: np.maximum(f0(P), (hm(np.arctan2(P[:, 0], P[:, 2] / .88)) - P[:, 1]) * .7), ck.lo, ck.hi).bump(lambda P: .05 * np.maximum(0, np.sin(np.arctan2(P[:, 0], P[:, 2] / .88) * 9 + np.floor(P[:, 1] * 3.6) * math.pi)) * (1 - np.mod(P[:, 1] * 3.6, 1)), .1); m = solid(ck, .036, 2000, leaf); m.blend('#3a4a22', .6 * ss(.35, .0, np.mod(m.V[:, 1] * 3.6, 1))); m.blend('#7c9540', .35 * ss(.5, .95, np.mod(m.V[:, 1] * 3.6, 1))); m.ao(dist=.3, lo=.45); b.add(m, b.w(m, ['chest', 'belly', 'clL', 'clR', 'neck'], 6), W_SKIN)
    lf = solid(carve(.02, rod([(0, 0, 0), (0, -.20, .02), (0, -.52, .0)], [.03, .16, .008], 11, flat=.26, up=(0, 0, 1)), rod([(0, 0, .055), (0, -.46, .03)], .012, 2)), .016, 54, leaf); cs = ck
    for i in range(46):
        a = R.random() * 6.283 if i > 18 else -1.5 + i / 18 * 3.0; y = 1.10 + R.random() * 1.35; rr = float(np.interp(y, [.7, 1.15, 1.70, 2.24, 2.60], [2.06, 2.03, 1.82, 1.42, .98])) + .05; q = lf.copy(); q.N0 = lf.N0.copy(); q.C[:] = srgb(('#7d9840', '#5f7a35', '#435726', '#8aa54a', '#a08a3a')[i % 5]); q.C *= (.75 + .3 * ss(-.5, -.1, q.V[:, 1]))[:, None]; sl = -.35 - .55 * ss(1.4, 2.4, y); E0 = Euler((sl, a, 0), 'YXZ').to_matrix() if 0 else (Matrix.Rotation(a, 3, 'Y') @ Matrix.Rotation(sl, 3, 'X') @ Matrix.Rotation(R.normal(0, .35), 3, 'Z')); E0 = np.array(E0); k = .8 + .5 * R.random(); q.V = (q.V * k) @ E0.T + (math.sin(a) * rr, y + .15, math.cos(a) * rr * .88); q.N0 = q.N0 @ E0.T; b.add(q, b.w(q, ['chest', 'belly', 'clL', 'clR'], 0), W_SKIN)
    for k in range(2): m = solid(rod([(math.sin(a) * (1.72 - k * .32), 1.74 + k * .46 + math.sin(i * 2) * .09, math.cos(a) * (1.58 - k * .28)) for i, a in enumerate(np.linspace(-1.5, 1.5, 9))], .060, 41), .026, 420, '#5a3a22'); b.add(m, b.w(m, ['chest', 'clL', 'clR'], 3), W_WOOD)
    for x, y, z in ((-.98, 1.98, 1.36), (.92, 1.72, 1.52), (.12, 2.10, 1.50), (-1.46, 1.55, 1.10)):
        for u, v in ((0, 0), (.15, .06), (.06, -.13)): b.add(dot((x + u, y + v, z), .105, '#5f2d78', 9), b.w(dot((x + u, y + v, z), .105, '#5f2d78', 9), ['chest', 'clL', 'clR'], 0), W_METAL)
    S, E, H = b.S, b.E, b.H; m = solid(melt(.06, rod([mix(S, E, .30), mix(S, E, .55), E, mix(E, H, .28), mix(E, H, .65), H], [.40, .43, .355, .405, .33, .235], 31), ell(mix(S, E, .58) + (.02, .02, .14), (.24, .27, .24), (0, 0, .7))), .034, 900, skin); m.blend('#b96a45', .30 * np.exp(-(L(m.V - E) / .30) ** 2)); m.ao(dist=.3, lo=.55, warm=(1, .84, .76)); b.twin(m, b.w(m, ['clR', 'upR', 'foR', 'twR'], 5), W_SKIN)
    m = solid(rod([S + (-.18, 0, 0), mix(S, E, .2), mix(S, E, .42)], [.58, .59, .54], 13).bump(lambda P: .016 * noise3(P, 7)), .034, 520, '#7d5a40'); m.ao(dist=.3, lo=.55); b.twin(m, b.w(m, ['clR', 'upR', 'foR', 'twR'], 5), W_CLOTH); m = solid(rod([mix(E, H, .46), mix(E, H, .84)], [.415, .325], 9), .028, 420, '#5a3a22'); d = (m.V - E) @ b.f; m.blend('#d0a04a', ss(.03, .015, np.abs(d - .60)) + ss(.03, .015, np.abs(d - .86))); m.ao(dist=.2, lo=.6); b.twin(m, b.w(m, ['foR', 'twR'], 1), W_WOOD)
    m = solid(rod([(0, -.75, 0), (0, -.1, 0), (.02, .6, 0), (.05, 1.5, 0), (.04, 2.15, 0)], [.13, .115, .15, .34, .40], 25).bump(lambda P: .02 * noise3(P, 4)), .034, 760, wood); m.blend('#7c4d27', .45 * ss(.2, 1, np.sin(m.V[:, 0] * 30 + 2 * np.sin(m.V[:, 1] * 3)))); m.blend('#4a2c17', .8 * ss(.38, .30, np.abs(m.V[:, 1] + .0)) * ss(.5, 1, np.sin(m.V[:, 1] * 38) * .5 + .5)); m.ao(dist=.2, lo=.6); b.add(m, 'club', W_WOOD); m = solid(ring((.05, 1.32, 0), .315, .05), .02, 300, '#8f979d'); b.add(m, 'club', W_METAL)
    for i in range(13): a = i * 2.4; y = 1.05 + (i % 5) * .25; rr = float(np.interp(y, [.6, 1.5, 2.15], [.16, .33, .39])); n = A(math.sin(a), .12, math.cos(a)); m = Clay().tube([A(.04, y, 0) + n * rr * .9, A(.04, y, 0) + n * (rr + .12), A(.04, y, 0) + n * (rr + .26)], [.075, .05, .004], 6, 4).raw('#c9ced2'); m.crease = 180; b.add(m, 'club', W_METAL)
    return b

# ---------- to the game ----------
def tell(b):
    return [[n, b.ix[p] if p else -1, *[round(x, 4) for x in (*a, *(e if e != a else (a[0], a[1] - .2, a[2])))]] for n, p, a, e, _ in b.rig]
if __name__ == '__main__':
    import sys, time
    which = sys.argv[1:] or ['burdock', 'wren', 'grizel', 'gorm']; path = '../../models/cast.js'
    for n in which:
        t = time.time(); b = globals()[n](); m = b.done(); s = '/* ' + n + ' */ ' + pack_rigged('c_' + n, m, b.rig) + f"(window.CASTS = window.CASTS || {{}}).{n} = {json.dumps(dict(rig=tell(b), face=b.face), separators=(',', ':'))};\n"; open(f'/tmp/cast_{n}.js', 'w').write(s); print(n, round(time.time() - t, 1), 's')
    import os
    L0 = [open(f'/tmp/cast_{n}.js').read() for n in ('burdock', 'wren', 'grizel', 'gorm') if os.path.exists(f'/tmp/cast_{n}.js')]; open(path, 'w').write('/* Deedholm: the four who talk, sculpted with tools/art. Made by a script: edit the sculptures, not this file. */\n' + ''.join(L0))
