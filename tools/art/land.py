from clay import *
A = np.array; L = {}

# ---------- pines: boughs in tiers, each a drooping skirt with fingers; snow lies on top as its own soft layer ----------

# ---------- broad trees ----------

# ---------- grass, flowers, drifts ----------
def tuft(seed, dry=0, n=9, buds=None):
    R = random.Random(seed); V, F, C, T, N = [], [], [], [], []
    for i in range(n):
        a = i * 2.4 + R.random(); r0 = .012 + .03 * math.sqrt(i / n); h = (.17 - .05 * i / n) * (.8 + R.random() * .5); ln = .03 + .085 * (i / n) + R.random() * .02; w = .0135; p = Vector((math.cos(a) * r0, -.01, math.sin(a) * r0)); d = Vector((math.cos(a), 0, math.sin(a))); sd = Vector((-d.z, 0, d.x)); K = 4; o = len(V)
        for k in range(K + 1):
            t = k / K; q = p + Vector((0, h * (t - .18 * t * t * t), 0)) + d * ln * t * t; ww = w * (1 - t ** 1.6) * (1 if k else .8)
            for s in ((-1, 1) if k < K else (0,)): V.append(q + sd * ww * s + d * .003 * abs(s)); g = t; C.append(mix(srgb('#8f8a62'), srgb('#d8cf9f'), g) if dry else mix(srgb('#6f6f6f'), srgb('#ffffff'), g)); T.append(0 if dry else 1); nn = Vector((0, 1, 0)) * .75 + d * .45 + sd * s * .35; N.append(nn.normalized())
        for k in range(K - 1): b = o + k * 2; F += [[b, b + 1, b + 3], [b, b + 3, b + 2]]
        b = o + (K - 1) * 2; F.append([b, b + 1, b + 2])
    m = Mesh([tuple(v) for v in V], F); m.C = np.array(C); m.T = np.array(T, float); m.N0 = np.array([tuple(x) for x in N]); P = [m]
    if buds:
        for i in range(4):
            a = i * 1.7 + 1; r = .05 + .02 * (i % 2); h = .12 + .03 * (i % 3); c = Vector((math.cos(a) * r, h, math.sin(a) * r)); P.append(Clay().tube([(c.x * .3, 0, c.z * .3), tuple(c)], .003, 3, 3, caps=False).raw('#5f8f43')); pt = Clay()
            for j in range(5): b = j * 1.2566; pt.ell((c.x + math.cos(b) * .0145, c.y + .003, c.z + math.sin(b) * .0145), (.0125, .004, .0125), seg=6)
            P.append(pt.raw(buds)); P.append(Clay().ell((c.x, c.y + .006, c.z), (.0075, .005, .0075), seg=6).raw('#f3c13f'))
    if dry: d = Clay().ell((0, -.01, 0), (.07, .024, .062), seg=12).raw('#eaf2f8'); d.C *= mix(.86, 1, ss(-.02, .02, d.V[:, 1]))[:, None]; keep = [f for f in d.F if d.V[f][:, 1].max() > -.012]; d.F = np.array(keep); P.append(d)
    return join(P)
def lawn(seed, n=30):
    """a hand's breadth of meadow, coloured later like the ground under it: dark at the root, light at the tip"""
    R = random.Random(seed); V, F, C, N = [], [], [], []
    for i in range(n):
        a = i * 2.4 + R.random() * .8; q = .44 * math.sqrt((i + .5) / n); x, z = math.cos(a) * q, math.sin(a) * q; h = .07 + R.random() * .075; b = R.random() * 6.28; sd = Vector((math.cos(b), 0, math.sin(b))) * (.0125 + R.random() * .005); d = Vector((-sd.z, 0, sd.x)).normalized() * h * (.25 + R.random() * .4); p = Vector((x, -.012, z)); o = len(V); g = .94 + R.random() * .12
        for v, k in ((p - sd, .74), (p + sd, .74), (p + d * .4 - sd * .78 + Vector((0, h * .58, 0)), .96), (p + d * .4 + sd * .78 + Vector((0, h * .58, 0)), .96), (p + d + Vector((0, h, 0)), 1.)): V.append(v); C.append([min(1, k * g)] * 3); N.append((0, 1, 0))
        F += [[o, o + 1, o + 3], [o, o + 3, o + 2], [o + 2, o + 3, o + 4]]
    m = Mesh([tuple(v) for v in V], F, tint=1.); m.C = np.array(C); m.N0 = np.array(N, float); return m
L['lawn0'] = lawn(1); L['lawn1'] = lawn(2)
L['tuft0'] = tuft(1); L['tuft1'] = tuft(2, n=7); L['tuftD0'] = tuft(3, 1); L['tuftD1'] = tuft(4, 1, 7)
for i, c in enumerate(('#fff6e6', '#f06a80', '#a48be8')): L[f'bloom{i}'] = tuft(6 + i, 0, 6, c)
def drift(seed): m = Clay().ell((0, 0, 0), (.42, .06, .28), seg=16).ell((.2, 0, .1), (.28, .045, .2), seg=14).fuse(.03, 130, 6, '#f1f6fa'); m.F = np.array([f for f in m.F if m.V[f][:, 1].max() > .003]); m.C *= mix(.84, 1.02, ss(0, .06, m.V[:, 1]))[:, None]; return m
L['drift'] = drift(1)

# ---------- stones, logs and the camp fire ----------
def stone(seed, tris=110, k=(1, .72, .86), col='#a5a099'):
    R = random.Random(seed); c = Clay()
    for i in range(5): c.block(((R.random() - .5) * .5, (R.random() - .5) * .3, (R.random() - .5) * .5), (1.1 + R.random() * .4, 1.0 + R.random() * .35, 1.1 + R.random() * .4), .28, (R.random() * .8, R.random() * 3, R.random() * .8), 2)
    m = c.fuse(.085, tris, 9, col); m.V = m.V / np.abs(m.V).max() * np.array(k); N = m.normals(); no = np.array([noise.noise(Vector(v) * 2.2 + Vector((seed, 0, 0))) for v in m.V]); m.C *= (mix(.6, 1.1, ss(-.7, .6, m.V[:, 1])) * (1 + .1 * no))[:, None]; m.C *= A((1.0, .985, .955)); m.crease = 75; return m
S = [stone(1), stone(2, k=(1, .66, .8)), stone(3, k=(.92, .8, 1))]
for i, m in enumerate(S): L[f'stone{i}'] = m
def snowy(m): q = m.copy(); q.crease = 180; N = q.normals(); up = ss(.35, .7, N[:, 1]); q.V += N * (.07 * up)[:, None]; q.blend('#f6fafd', up); return q
for i in range(2): L[f'stoneS{i}'] = snowy(stone(4 + i, 170))
def log(a, b, r, seed=1, char=0, seg=9, n=6):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); R = random.Random(seed); m = Clay().tube([a, mix(a, b, .35) + Vector((R.random() - .5, R.random() - .5, R.random() - .5)) * r * .3, mix(a, b, .7) + Vector((R.random() - .5, R.random() - .5, R.random() - .5)) * r * .3, b], [r, r * .95, r * .97, r * .9], seg, n, caps=False).raw('#7a5539', crease=180); q = m.V - A(a); t = q @ A(d); rad = q - np.outer(t, A(d)); u = d.orthogonal().normalized(); w = d.cross(u); an = np.arctan2(rad @ A(w), rad @ A(u)); m.V += (rad / np.maximum(np.linalg.norm(rad, axis=1, keepdims=True), 1e-9)) * (.07 * r * np.sign(np.sin(an * seg / 2 + seed)))[:, None]; m.C *= (1 + .2 * np.sin(an * seg / 2 + seed))[:, None]; P = [m]
    for p, s, rr in ((a, -1, r), (b, 1, r * .9)):
        f = d * s; x = f.orthogonal().normalized(); y = f.cross(x); V = [p]; C = [srgb('#c08d58')]; F = []
        for k, (q, c) in enumerate(((.45, '#dfb57c'), (.82, '#c8955c'), (1.0, '#6d4a30'))):
            for j in range(seg): h = 2 * math.pi * j / seg; V.append(p + (x * math.cos(h) + y * math.sin(h)) * rr * q + f * .012 * r * (k < 2)); C.append(srgb(c))
        for j in range(seg):
            F.append([0, 1 + j, 1 + (j + 1) % seg])
            for k in range(2): a0, a1 = 1 + k * seg + j, 1 + k * seg + (j + 1) % seg; F += [[a0, a0 + seg, a1 + seg], [a0, a1 + seg, a1]]
        e = Mesh([tuple(v) for v in V], F); e.C = np.array(C); e.crease = 180; P.append(e)
    m = join(P)
    if char: t = (m.V - A(a)) @ A(d) / (b - a).length; g = ss(1 - char - .25, 1 - char + .15, t + np.array([.12 * noise.noise(Vector(v) * 14) for v in m.V])); m.blend('#2a2220', g); m.blend('#ff7a2a', .55 * ss(.86, 1.0, t))
    return m
L['seat'] = join([log((-.36, .13, 0), (.36, .13, 0), .125, 3, seg=12, n=8), log((-.24, .035, -.12), (-.24, .035, .12), .04, 5, seg=6, n=3), log((.24, .035, -.12), (.24, .035, .12), .04, 6, seg=6, n=3)])
def fire():
    P = []
    for i in range(6): a = i * 1.0472 + .2; q = Vector((math.cos(a), 0, math.sin(a))); P.append(log(q * .4 + Vector((0, .045, 0)), q * .055 + Vector((math.cos(a + 1.3) * .03, .4 + .03 * (i % 2), math.sin(a + 1.3) * .03)), .05, i + 2, .5, 8, 6))
    P.append(log((-.3, .055, -.09), (.12, .055, .05), .052, 12, .4, 8, 5)); P.append(log((.3, .055, .07), (-.1, .055, -.04), .05, 13, .4, 8, 5)); ash = Clay().lathe([(.46, .0), (.4, .018), (.25, .035), (.1, .045), (0, .048)], 20).raw('#544a45', crease=180); ash.C *= (.8 + .4 * np.random.RandomState(2).rand(len(ash.V)))[:, None]; ash.blend('#ff6a1f', .75 * ss(.3, .05, np.hypot(ash.V[:, 0], ash.V[:, 2]))); P.append(ash)
    for i in range(9): a = i * 2.4; r = .1 + .02 * i; P.append(Clay().ell((math.cos(a) * r, .05, math.sin(a) * r), (.03, .022, .026), (0, a, 0), 6).raw('#ff8a33' if i % 3 else '#3a302c'))
    return join(P)
L['firelogs'] = fire()
def ring():
    P = []; R = random.Random(8)
    for i in range(12): a = i * .5236 + R.random() * .08; k = .148 + R.random() * .035; m = stone(20 + i, 90, (1, .74, .9), ['#a7a199', '#928d87', '#b5aea4'][i % 3]); m.move(r=(0, a + R.random(), 0), k=k); m.move(t=(math.sin(a) * .63, k * .5, math.cos(a) * .63)); w = np.exp(-((np.hypot(m.V[:, 0], m.V[:, 2]) - .48) / .06) ** 2); m.blend('#4b4442', .6 * w); P.append(m)
    f = join(P); return f.ao(dist=.12, rays=36, lo=.5, sky=.15)
L['firering'] = ring()
if __name__ == '__main__': pack(L, '../../models/land', 'land')
