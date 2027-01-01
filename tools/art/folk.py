from clay import *
A = np.array; HI = 1.0
O = {}
def sit(m, x, y, d=0.):
    """the point on the front of a face at x, y, and which way the skin faces there"""
    h = m.bvh().ray_cast(Vector((x, y, 1)), Vector((0, 0, -1))); p, n = h[0], h[1]; n = -n if n.z < 0 else n; return p + n * d, n
def along(n): return Vector((0, 0, 1)).rotation_difference(n).to_euler()
def blush(V, at, r): return sum(np.exp(-((V - A(a)) ** 2).sum(1) / (2 * r * r)) for a in at)

# ---------- faces ----------
def skull(ear=1):
    c = Clay().ell((0, .112, -.006), (.1, .096, .098)).ell((0, .082, .002), (.0925, .07, .088)).ell((0, .054, .012), (.0725, .05, .07)).tube([(0, -.03, -.008), (0, .03, -.006)], .036)
    for s in (-1, 1):
        if ear: c.ell((s * .1, .088, -.008), (.013, .025, .02), (0, s * -.35, s * .12))
    c.ell((0, .083, .094), (.0135, .0115, .0145)); return c
SK = skull().fuse(.0045, 1500, 12)
def face(tris, eyes=1):
    m = thin(SK, tris) if tris < 1500 else SK.copy(); V = m.V
    ch = [(s * .054, .064, .076) for s in (-1, 1)]; no = [(0, .083, .112)]; e = [(s * .108, .088, -.004) for s in (-1, 1)]
    m.colour('#ffffff', 1.); m.blend('#ff9f88', .17 * blush(V, ch, .02) + .2 * blush(V, no, .009) + .3 * blush(V, e, .012)); m.ao(dist=.05, lo=.62, sky=.22); P = [m]
    if eyes:
        for s in (-1, 1):
            p, n = sit(SK, s * .037, .101, -.0032); r = along(n); P.append(Clay().ell(p, (.0128, .0182, .0075), r, 12).raw('#2a1a16').hold()); q = p + n * .0058 + Vector((.0042, .0068, .0004)); P.append(Clay().ell(q, .0044, seg=8).raw('#ffffff').hold()); q = p + n * .0066 + Vector((-.0046, -.0072, 0)); P.append(Clay().ell(q, .0021, seg=6).raw('#c9b7ae').hold())
            a, na = sit(SK, s * .053, .1325, .0012); b, nb = sit(SK, s * .037, .1385, .0022); c, nc = sit(SK, s * .0225, .1345, .0012); P.append(Clay().tube([a, b, c], [.002, .0036, .0024], 6, 7).raw('#4a3024'))
        L = [sit(SK, x, y, .0014)[0] for x, y in ((-.0185, .0585), (-.0095, .0535), (0, .0518), (.0095, .0535), (.0185, .0585))]; P.append(Clay().tube(L, [.0011, .0021, .0024, .0021, .0011], 6, 8).raw('#8c3b34').hold())
    return join(P, 1180)
O['head'] = face(820)
# what moves in a face: lids that come down over the eyes, eyes shut with joy, and a mouth that opens. The lids hang from their upper edge, so that they can be half closed
TOP = .1205
def lids(joy):
    P = []
    for s in (-1, 1):
        p, n = sit(SK, s * .037, .101, -.0030); r = along(n); m = Clay().ell(p, (.0150, .0205, .0092), r, 12).raw('#ffffff', 1.); m.blend('#ff9f88', np.full(len(m.V), .10)); m.C *= .97; P.append(m); q = Vector((0, 0, 1)).rotation_difference(n)
        L = [p + q @ Vector((u * .0135, (.0075 if joy else -.0085) * (1 - u * u) + (-.006 if joy else .0015), .0098 - .0038 * u * u)) for u in np.linspace(-1, 1, 7)]; P.append(Clay().tube(L, [.0012, .0022, .0026, .0027, .0026, .0022, .0012], 5, 9).raw('#3a2620'))
    m = join(P); m.V -= (0, TOP, 0); return m
O['lids'] = lids(0); O['joy'] = lids(1)
def gape():
    """an open mouth, set in front of the smile; the middle of it is the origin"""
    p, n = sit(SK, 0, .0520, -.0010); m = Clay().ell((0, 0, 0), (.0175, .0150, .0052), f=lambda v: Vector((v.x * (1 - .18 * v.y), v.y, v.z)), seg=14).raw('#6d2230'); t = Clay().ell((0, -.0068, .0026), (.0102, .0062, .0040), seg=10).raw('#ef8a8a'); w = Clay().ell((0, .0098, .0022), (.0112, .0034, .0036), seg=10).raw('#fffaf0'); lip = Clay().tube([(math.sin(a) * .0172 * (1 - .18 * math.cos(a)), math.cos(a) * .0150, .0012) for a in np.linspace(0, 6.2832, 15)], .0017, 5, 22, caps=False).raw('#8c3b34'); return join([m, t, w, lip])
O['gape'] = gape()

# ---------- hair: chunky locks combed over the skull, then melted together ----------
def lock(c, pts, r, flat=.55, k=1.): return c.tube(pts, [r * .55, r, r * .92, r * .25], 9, 12, flat=flat, up=(0, 1, .2))
def on(az, el, r=1.):
    """a point on the skull: az round the head from the face, el up from the ears"""
    x, y, z = math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el); return Vector((x * .104 * r, .104 + y * .101 * r, -.006 + z * .102 * r))
def shell(c, r=1.045, hair=.12, back=-.55, side=-.1):
    """the cap of hair: everything above a line that dips at the back"""
    V, F = [], []; n, h = 40, 14
    for i in range(h + 1):
        for j in range(n):
            a = 2 * math.pi * j / n; f = (1 + math.cos(a)) / 2; e0 = mix(mix(back, side, ss(0, .5, f)), hair, ss(.55, .92, f)); e = mix(e0, math.pi / 2, i / h); V.append(on(a, e, r))
    k = len(V)
    for i in range(h + 1):
        for j in range(n): a = 2 * math.pi * j / n; f = (1 + math.cos(a)) / 2; e0 = mix(mix(back, side, ss(0, .5, f)), hair, ss(.55, .92, f)); V.append(on(a, mix(e0, math.pi / 2, i / h), .9))
    I = lambda i, j, o=0: o + i * n + j % n
    for i in range(h):
        for j in range(n): F.append([I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j)]); F.append([I(i, j, k), I(i + 1, j, k), I(i + 1, j + 1, k), I(i, j + 1, k)])
    for j in range(n): F.append([I(0, j), I(0, j, k), I(0, j + 1, k), I(0, j + 1)])
    return c.add(V, F)
def strands(V, f=95, a=.0011):
    az = np.arctan2(V[:, 0], V[:, 2] + .006); return a * np.sin(az * 26 + V[:, 1] * 30)
def hairdo(kind, tris=560):
    c = Clay(); R = random.Random({'short': 4, 'bob': 7, 'curl': 2, 'tail': 9, 'under': 5, 'fringe': 6}[kind])
    if kind == 'short':
        shell(c, 1.05, .56, -.62, -.02)
        for i, (a, l) in enumerate([(-.95, .36), (-.62, .42), (-.28, .46), (.08, .5), (.42, .46), (.74, .4), (1.02, .34)]): lock(c, [on(a - .5, 1.25, 1.09), on(a - .28, .95, 1.17), on(a, .66, 1.17), on(a + .16, l + .08, 1.09)], .021)
        for i in range(9): a = 1.3 + i * .44; lock(c, [on(a, 1.1, 1.05), on(a + .06, .55, 1.14), on(a + .1, .05, 1.13), on(a + .14, -.34 - .14 * math.sin((a - 1.3) / 3.6 * math.pi), 1.06)], .024)
        lock(c, [on(.4, 1.3, 1.03), on(.2, 1.35, 1.2), on(-.2, 1.2, 1.32), on(-.5, 1.05, 1.3)], .014); lock(c, [on(2.6, 1.3, 1.03), on(2.9, 1.3, 1.17), on(3.2, 1.1, 1.26), on(3.3, .95, 1.25)], .013)
    elif kind == 'bob':
        shell(c, 1.06, .5, -.7, -.35)
        for s in (-1, 1):
            for i in range(6): a = s * (1.05 + i * .33); lock(c, [on(a, .9, 1.06), on(a, .35, 1.16), on(a, -.25, 1.2) + Vector((0, -.004, 0)), on(a * .985, -.72, 1.12) + Vector((0, -.012, 0))], .026)
        for a, l in ((-.8, .3), (-.46, .36), (-.12, .4), (.2, .4), (.52, .36), (.84, .3)): lock(c, [on(a * .6, 1.2, 1.07), on(a * .85, .9, 1.14), on(a, .62, 1.14), on(a * 1.05, l + .08, 1.07)], .021)
        c.ell(on(3.14, 1.0, 1.32), (.038, .036, .036)); c.tube([on(3.14, .95, 1.1), on(3.14, .98, 1.22)], .024)
    elif kind == 'curl':
        shell(c, 1.02, .5, -.6, -.15)
        for i in range(62):
            z = 1 - (i + .5) / 62 * 1.42; a = i * 2.39996; e = math.asin(max(-1, z)); az = (a + math.pi) % (2 * math.pi) - math.pi; f = (1 + math.cos(az)) / 2
            if e > mix(-.55, .5, ss(.35, .8, f)): c.ell(on(az, e, 1.09 + R.random() * .06), .021 + R.random() * .007, seg=10)
    elif kind == 'tail':
        shell(c, 1.045, .58, -.35, .02)
        for i in range(12): a = -2.7 + i * .49; lock(c, [on(a, .42 if abs(a) < 1 else .1 if abs(a) < 1.9 else -.2, 1.05), on(a * .97 + .02, .8, 1.09), on(a * .9, 1.15, 1.08), on(3.14 * (1 if a > 0 else -1), 1.2, 1.1)], .02)
        c.ell(on(3.14, .95, 1.17), (.022, .02, .022)); b = on(3.14, .95, 1.17); c.tube([b, b + Vector((.01, .012, -.036)), b + Vector((.02, -.035, -.062)), b + Vector((.004, -.092, -.052)), b + Vector((.018, -.128, -.066))], [.014, .026, .032, .025, .004], 12)
    elif kind == 'under':  # what shows below a hat
        shell(c, 1.035, .34, -.62, -.12)
        for a, l in ((-.92, .1), (-.6, .2), (.62, .2), (.94, .1), (-.25, .3), (.12, .32)): lock(c, [on(a * .8, .7, 1.03), on(a * .92, .5, 1.075), on(a, .36, 1.075), on(a * 1.06, l + .06, 1.05)], .018)
        for i in range(9): a = 1.3 + i * .44; lock(c, [on(a, .55, 1.03), on(a, .2, 1.09), on(a + .05, -.15, 1.1), on(a + .1, -.5, 1.05)], .022)
    elif kind == 'fringe':
        tris = 300
        for a, l in ((-1.0, .0), (-.72, .14), (-.42, .26), (-.12, .32), (.2, .3), (.5, .22), (.8, .1), (1.04, -.02)): lock(c, [on(a * .6, 1.05, .99), on(a * .85, .8, 1.045), on(a, .52, 1.06), on(a * 1.05, l + .06, 1.04)], .019)
    m = c.fuse(.0042, tris, 4, tint=1., bump=None if kind == 'curl' else strands); V = m.V; N = m.normals(); g = mix(.8, 1.12, ss(-.2, .9, N[:, 1])) * mix(.86, 1.04, ss(.03, .17, V[:, 1])); m.C *= g[:, None]; m.ao([SK], dist=.035, lo=.55, sky=.1)
    if kind == 'tail': b = on(3.14, .95, 1.19); t = Clay().tube([b + Vector((math.cos(a) * .019, math.sin(a) * .019 * .6, math.sin(a) * .019 * -.8 - .012)) for a in np.linspace(0, 6.283, 9)], .0065, 8, 16, caps=False).raw('#d9594a'); m = join([m, t])
    return m
for k in ('short', 'bob', 'curl', 'tail', 'under', 'fringe'): O['hair_' + k] = hairdo(k, 760 if k == 'curl' else 560)
def beard():
    c = Clay()
    for i in range(11): a = -1.32 + i * .264; lock(c, [on(a, -.22, 1.03), on(a * .92, -.5, 1.13), on(a * .74, -.82, 1.2), on(a * .5, -1.02 - .1 * math.cos(a), 1.32)], .022, .7)
    for s in (-1, 1): lock(c, [Vector((s * .002, .072, .104)), Vector((s * .016, .073, .11)), Vector((s * .036, .066, .103)), Vector((s * .054, .058, .086))], .0125, .8)
    m = c.fuse(.0042, 520, 3, tint=1., bump=strands); m.C *= mix(.82, 1.1, ss(-.06, .06, m.V[:, 1]))[:, None]; return m.ao([SK], dist=.03, lo=.6, sky=.12)
O['beard'] = beard()

# ---------- hats, each cut to sit on the head ----------
def wizard():
    seg = 56; wob = lambda a: .008 * math.sin(a * 2 + .6) + .005 * math.sin(a * 3 + 2)
    def bend(x, y, z, a, i):
        h = max(0, y - .02); k = h * h; return (x + math.sin(h * 9 + .4) * .05 * h * 2.2 + .55 * k, y - .62 * k * h * 3, z - 1.15 * k)
    crown = Clay().lathe([(.088, -.012), (.103, -.006), (.105, .004), (.101, .02), (.096, .034), (.094, .042), (.085, .056), (.083, .064), (.082, .072), (.066, .098), (.064, .106), (.064, .113), (.05, .14), (.044, .165), (.041, .172), (.032, .2), (.022, .225), (.012, .25), (.004, .262), (0, .264)], seg, (0, .148, -.012), rot=(-.16, 0, 0), f=lambda x, y, z, a, i: bend(x * (1 + .03 * math.sin(a * 3 + y * 40)), y, z * (1 + .03 * math.sin(a * 3 + y * 40)), a, i)).raw(tint=1., crease=180)
    brim = Clay().lathe([(.084, .004), (.12, -.002), (.155, -.008), (.176, -.004), (.18, .001), (.176, .005), (.15, .001), (.118, .006), (.084, .012)], seg, (0, .148, -.012), rot=(-.16, 0, 0), f=lambda x, y, z, a, i: (x, y + wob(a) * (math.hypot(x, z) / .18) ** 2 * 1.7 - .016 * abs(math.sin(a)) * (math.hypot(x, z) / .18) ** 3, z)).raw(tint=1., crease=180)
    for m in (crown, brim): m.C *= .98; m.ao([brim, crown, SK], dist=.05, lo=.5, sky=.3)
    band = Clay().lathe([(.1, .006), (.1075, .008), (.1075, .029), (.1, .031)], seg, (0, .148, -.012), rot=(-.16, 0, 0)).raw('#4a3222', crease=50); by = Clay().block((0, .1845, .0935), (.034, .03, .009), .3, (-.2, 0, 0)).raw('#e9b23c'); hole = Clay().block((0, .1848, .0972), (.018, .014, .006), .2, (-.2, 0, 0)).raw('#4a3222'); return join([crown, brim, band, by, hole], 900)
O['wizard'] = wizard()
def beanie():
    rib = lambda x, y, z, a, i: (x * (1 + .012 * math.sin(a * 22)), y, z * (1 + .012 * math.sin(a * 22)))
    d = Clay().lathe([(.1, -.01), (.112, .01), (.112, .035), (.102, .062), (.08, .085), (.048, .099), (.018, .104), (0, .105)], 88, (0, .128, -.008), (1, 1, .99), (-.12, 0, 0), rib).raw(tint=1., crease=180); r = Clay().lathe([(.1, -.018), (.113, -.021), (.12, -.012), (.121, .004), (.117, .017), (.108, .02), (.1, .012)], 88, (0, .126, -.008), (1, 1, .99), (-.12, 0, 0), lambda x, y, z, a, i: (x * (1 + .016 * math.sin(a * 22)), y, z * (1 + .016 * math.sin(a * 22)))).raw(tint=1., crease=180); r.C *= .86
    p = Clay(); R = random.Random(1)
    for i in range(30): z = 1 - (i + .5) / 15; a = i * 2.4; q = math.sqrt(max(0, 1 - z * z)); p.ell((math.cos(a) * q * .02, .243 + z * .02, -.021 + math.sin(a) * q * .02), .0095, seg=8)
    p.ell((0, .243, -.021), .021); p = p.fuse(.004, 160, 2, '#fff4e2')
    for m in (d, r, p): m.ao([d, r, SK], dist=.04, lo=.55, sky=.15)
    return join([d, r, p], 820)
O['cap'] = beanie()
def straw():
    R = [.0]; w = lambda r: .0022 * math.sin(r * 900)
    pr = [(.083, .002)] + [(.083 + i * .0062, -.001 - .005 * (i / 15) ** 2 + w(i * .0062)) for i in range(1, 16)] + [(.18, -.002), (.177, .004)] + [(.176 - i * .0186, .0045 - .004 * (1 - i / 5) ** 2) for i in range(1, 6)]
    warp = lambda x, y, z, a, i: (x, y + (math.hypot(x, z) / .18) ** 2 * (.014 * math.sin(a * 2 + .4) + .006 * math.sin(a * 3)), z)
    b = Clay().lathe(pr, 48, (0, .149, -.01), rot=(-.14, 0, 0), f=warp).raw('#ecc877', crease=180); c = Clay().lathe([(.09, .0), (.0965, .004), (.095, .014), (.0935, .024), (.0925, .034), (.0905, .044), (.0865, .054), (.079, .064), (.066, .071), (.045, .0745), (.02, .0755), (0, .0757)], 48, (0, .149, -.01), rot=(-.14, 0, 0), f=lambda x, y, z, a, i: (x, y + .0016 * math.sin(y * 700), z)).raw('#e3bb63', crease=180)
    for m in (b, c): r = np.hypot(m.V[:, 0], m.V[:, 2] + .01); a = np.arctan2(m.V[:, 0], m.V[:, 2]); m.C *= (1 + .05 * np.sin(r * 850 + m.V[:, 1] * 300) + .035 * np.sin(a * 40))[:, None]
    rb = Clay().lathe([(.094, .005), (.1035, .008), (.1015, .027), (.09, .029)], 32, (0, .149, -.01), rot=(-.14, 0, 0)).raw(tint=1., crease=50); t = Clay().tube([(.07, .166, -.085), (.088, .158, -.11), (.098, .14, -.13)], [.008, .01, .012], 8, 8, .3).tube([(.066, .166, -.088), (.07, .154, -.116), (.07, .132, -.138)], [.008, .01, .012], 8, 8, .3).raw(tint=1.)
    for m in (b, c, rb): m.ao([b, c, SK], dist=.05, lo=.5, sky=.3)
    return join([thin(b, 420), thin(c, 260), rb, t])
O['straw'] = straw()
def topper():
    b = Clay().lathe([(.086, .0), (.112, -.003), (.13, .001), (.139, .009), (.1395, .014), (.134, .012), (.115, .006), (.086, .009)], 44, (0, .16, -.012), rot=(-.13, 0, 0), f=lambda x, y, z, a, i: (x, y + .011 * (math.hypot(x, z) / .14) ** 2 * math.cos(2 * a) * -1, z)).raw('#2b3540', crease=180); c = Clay().lathe([(.09, -.004), (.0915, .02), (.0895, .05), (.09, .085), (.094, .118), (.0985, .134), (.0975, .139), (.09, .1405), (0, .139)], 44, (0, .16, -.012), rot=(-.13, 0, 0)).raw('#303c48', crease=70); r = Clay().lathe([(.09, .004), (.0955, .006), (.0945, .032), (.09, .034)], 44, (0, .16, -.012), rot=(-.13, 0, 0)).raw(tint=1., crease=50)
    for m in (b, c, r): m.ao([b, c, SK], dist=.05, lo=.55, sky=.25)
    return join([b, c, r], 620)
O['topper'] = topper()
def helm():
    d = Clay().lathe([(.098, -.004), (.108, .004), (.11, .022), (.106, .044), (.095, .068), (.074, .088), (.046, .1), (.018, .105), (0, .106)], 40, (0, .134, -.006), rot=(-.1, 0, 0)).raw('#c3ccd1', crease=180); b = Clay().lathe([(.1, -.004), (.128, -.012), (.139, -.0145), (.141, -.011), (.128, -.006), (.106, .006)], 40, (0, .134, -.006), rot=(-.1, 0, 0)).raw('#aeb9bf', crease=80); r = Clay().tube([(0, .152, .108), (0, .205, .086), (0, .237, .02), (0, .232, -.05), (0, .19, -.104), (0, .145, -.122)], [.007, .0085, .0085, .0085, .0085, .007], 8, 20).raw('#97a3aa'); v = Clay()
    for i in range(14): a = i / 14 * 6.283 + .22; v.ell((math.sin(a) * .1115, .1375 + math.cos(a) * .0112, -.006 + math.cos(a) * .1115), .0045, seg=6)
    p = Clay(); 
    for i in range(7): t = i / 6; p.tube([(0, .238, -.012), ((t - .5) * .03, .285, -.026 - t * .02), ((t - .5) * .05, .29 - t * .02, -.075 - t * .022), ((t - .5) * .045, .24 - t * .035, -.118 - t * .02)], [.008, .014, .013, .003], 8, 12, .7)
    p = p.fuse(.0045, 420, 2, tint=1.)
    for m in (d, b, r): m.ao([d, b, SK], dist=.05, lo=.55, sky=.25)
    p.ao(dist=.03, lo=.6, sky=.1); return join([d, b, r, v.raw('#e9c25a'), p], 980)
O['helm'] = helm()
def hood(void=False):
    """a cowl with an opening for the face, a soft point falling back, and a short cape"""
    seg, V, F = 44, [], []; n = 15; op = lambda t: 1
    def pt(a, e, r):  # a from the opening edge round the back
        return on(a, e, r)
    rows = 18; c = Clay(); edge = []
    for i in range(rows + 1):
        t = i / rows; el = mix(-1.0, 1.0, t) * math.pi / 2 * .98; 
        for j in range(seg): th = 2 * math.pi * j / seg; 
    # the opening is an oval on the front; rings run from it to the point at the back
    for i in range(rows + 1):
        t = i / rows
        for j in range(seg):
            th = 2 * math.pi * j / seg; ox, oy = math.sin(th), math.cos(th); 
            if t < .12: k = t / .12; w = mix(.083, .094, k); h = mix(.094, .106, k); z = mix(.074, .094, math.sin(k * math.pi / 2)); p = Vector((ox * w, .096 + oy * h, z - .012 * abs(ox) - .02 * max(0, -oy)))
            else:
                k = (t - .12) / .88; ph = k * math.pi * .5; w = .094 + .034 * math.sin(min(1, k * 1.6) * math.pi / 2); w *= max(0, math.cos(max(0, k - .42) / .58 * math.pi / 2)) ** .72; h = .106 + .026 * math.sin(min(1, k * 1.5) * math.pi / 2); h *= max(0, math.cos(max(0, k - .4) / .6 * math.pi / 2)) ** .72; z = mix(.094, -.135, k ** .92); tip = max(0, k - .45) / .55; p = Vector((ox * w, .1 + oy * h - .012 * k + .045 * tip * tip * (1 - .3 * tip), z - .062 * tip ** 2.2 - .02 * max(0, -oy) * (1 - k)))
            V.append(p)
    for i in range(rows):
        for j in range(seg): F.append([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j])
    c.add(V, F); m = c.raw(tint=1., crease=180); fold = np.sin(np.arctan2(m.V[:, 0], m.V[:, 1] - .1) * 5 + m.V[:, 2] * 60) * .0022 * ss(.06, -.04, m.V[:, 2]); m.V += m.normals() * fold[:, None]
    rim = Clay().tube([Vector((math.sin(a) * .0865, .096 + math.cos(a) * .0975, .086 - .012 * abs(math.sin(a)) - .02 * max(0, -math.cos(a)))) for a in np.linspace(0, 6.283, 21)], .0085, 8, 44, caps=False).raw(tint=1.); rim.C *= .8
    cape = Clay().lathe([(.055, .052), (.075, .035), (.1, .006), (.122, -.03), (.136, -.062), (.14, -.066), (.134, -.066), (.112, -.03), (.08, .01)], 44, (0, -.012, -.016), (1.05, 1, 1.02), f=lambda x, y, z, a, i: (x * (1 + .05 * math.sin(a * 7) * ss(.03, -.06, y)), y + .006 * math.sin(a * 7 + 1) * ss(0, -.05, y), z * (1 + .05 * math.sin(a * 7) * ss(.03, -.06, y)))).raw(tint=1., crease=180); cape.C *= .94
    for q in (m, rim, cape): q.ao([m, cape] + ([] if void else [SK]), dist=.05, lo=.45, sky=.2)
    P = [m, rim, cape]
    if void:
        P.append(Clay().ell((0, .096, .046), (.083, .094, .03), seg=20).raw('#16101c'))
        for s in (-1, 1): P.append(Clay().ell((s * .031, .102, .0745), (.015, .0095, .005), (0, 0, s * .32), 12).raw('#ffd86b')); P.append(Clay().ell((s * .031, .101, .079), (.0055, .006, .002), seg=8).raw('#fff8dc'))
        th = Clay()
        for i in range(7): a = -1.1 + i * .37; th.tube([(math.sin(a) * .1, .1 + math.cos(a) * .118, .06 - (i % 2) * .03), (math.sin(a) * .125, .1 + math.cos(a) * .152, .05 - (i % 2) * .035)], [.008, .0012], 6, 5)
        P.append(th.raw('#4b3a2c'))
    return join(P, 1250 if void else 900)
O['hood'] = hood(); O['mask'] = hood(True)
def band():
    pts = [on(a, .42 - .1 * (1 - math.cos(a)) / 2, 1.085) for a in np.linspace(0, 2 * math.pi, 29)]; b = Clay().tube(pts, .0052, 10, 40, 2.5, caps=False, up=(0, 1, 0)).raw(tint=1.); k = on(3.14, .32, 1.12); t = Clay().ell(k, (.013, .013, .01), seg=10).tube([k, k + Vector((-.022, -.012, -.012)), k + Vector((-.034, -.046, -.012)), k + Vector((-.028, -.07, -.022))], [.006, .011, .011, .013], 8, 12, .3).tube([k, k + Vector((.014, -.016, -.014)), k + Vector((.012, -.05, -.02)), k + Vector((.022, -.074, -.018))], [.006, .011, .011, .013], 8, 12, .3).raw(tint=1.); return join([b, t], 520).ao([SK], dist=.03, lo=.6, sky=.1)
O['band'] = band()

# ---------- Burdock's small self ----------
def cut2(m, f):
    """cut again without losing the shading"""
    k = m.N0; q = cut(m, f); from mathutils.kdtree import KDTree
    t = KDTree(len(m.V)); [t.insert(tuple(v), i) for i, v in enumerate(m.V)]; t.balance()
    for p in q:
        w = [[(i, 1 / (d + 1e-6)) for _, i, d in t.find_n(tuple(v), 3)] for v in p.V]; p.N0 = np.array([sum(k[i] * c for i, c in a) for a in w]); p.N0 /= np.linalg.norm(p.N0, axis=1, keepdims=True)
    return q
def badger():
    c = Clay().ell((0, .112, -.004), (.112, .098, .1)).ell((0, .076, .024), (.082, .056, .078)).ell((0, .066, .088), (.036, .03, .038)).tube([(0, -.02, -.008), (0, .03, -.006)], .044)
    for s in (-1, 1): c.ell((s * .083, .186, -.014), (.032, .033, .016), (0, s * .25, 0))
    m = c.fuse(.004, 1500, 9); m.colour('#fbf6ec'); gr = lambda V: ss(-.03, -.075, V[:, 2]); m.C = mix(m.C, srgb('#7b736e'), gr(m.V)[:, None]); m.blend('#f7a994', .12 * blush(m.V, [(-.074, .066, .07), (.074, .066, .07)], .013))
    def stripe(V): x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; mid = .045 + (y - .1) * .2 + np.clip(-z, 0, 1) * .1; hw = .021 + .01 * ss(.05, .15, y) - .02 * ss(.074, .05, y); return np.minimum(np.minimum(hw - np.abs(x - mid), (y - .05) * .8), np.minimum((z + .06) * .8, .5))
    ears = lambda V: np.minimum(np.abs(V[:, 0]) - .048, V[:, 1] - .1745)
    m.ao(dist=.05, lo=.6, sky=.2); W, S = cut(m, stripe); S.C *= srgb('#4a423f') / np.maximum(S.C.max(0), .01) * 1.0; W, E = cut2(W, ears); E.C = np.tile(srgb('#3a3432'), (len(E.V), 1)); V = E.V; inn = np.exp(-(((np.abs(V[:, 0]) - .083) / .016) ** 2 + ((V[:, 1] - .19) / .016) ** 2)) * ss(-.014, -.004, V[:, 2]); E.blend('#eba99b', inn); P = [W, S, E]
    for s in (-1, 1): p, n = sit(m, s * .044, .104, -.004); r = along(n); P.append(Clay().ell(p, (.0135, .0155, .0085), r, 14).raw('#fffdf6').hold()); P.append(Clay().ell(p + n * .0042, (.0088, .0108, .006), r, 12).raw('#1c1512').hold()); P.append(Clay().ell(p + n * .0092 + Vector((.003, .0045, 0)), .0032, seg=6).raw('#ffffff').hold())
    P.append(Clay().ell((0, .083, .122), (.0175, .013, .0115), seg=12).raw('#241d20').hold()); P.append(Clay().ell((-.005, .088, .1312), (.005, .003, .002), seg=6).raw('#8a8088')); L = [sit(m, u, w, .0002)[0] for u, w in ((-.016, .059), (-.008, .054), (0, .058), (.008, .054), (.016, .059))]; P.append(Clay().tube(L, [.0012, .002, .002, .002, .0012], 6, 12).raw('#4a3a36')); p, n = sit(m, .044, .104, .009); q = Vector((0, 0, 1)).rotation_difference(n); P.append(Clay().tube([p + q @ Vector((math.cos(a) * .0225, math.sin(a) * .0235, 0)) for a in np.linspace(0, 6.283, 17)], .0027, 7, 28, caps=False).raw('#eab33d')); P.append(Clay().tube([p + q @ Vector((.022, -.004, 0)), Vector((.088, .06, .058)), Vector((.086, .02, .05)), Vector((.06, -.012, .062))], .0012, 5, 12).raw('#eab33d')); return join(P, 2600)
O['badger'] = badger()
def badgerLids():
    P = []
    for s in (-1, 1): P.append(Clay().ell((s * .047, .1045, .0870), (.0190, .0200, .0130), (0, s * .42, 0), 12).raw('#4a423f'))
    m = join(P); m.V -= (0, .1240, 0); return m
O['blids'] = badgerLids()

# ---------- bodies ---------- one soft skin of clothes over the bones, so that cloth stretches and folds instead of coming apart at the joints
# They are sculpted standing with the arms held out a little. Here the waist sits at 0 and the neck at .205; WAIST lifts them onto their legs. Zones: 0 takes the colour of the coat, 1 of the sleeves, 2 of the trousers.
WAIST, ARM = .192, math.radians(42)
from rig import UP, FO, TH, SH
JOINT = {}
for s_, q_ in ((-1, 'R'), (1, 'L')):
    S_ = A((s_ * .104, .170 + WAIST, 0)); d_ = A((s_ * math.sin(ARM), -math.cos(ARM), 0)); E_ = S_ + d_ * UP; W_ = E_ + d_ * FO; JOINT[q_] = (S_, E_, W_); H_ = A((s_ * .045, .207, 0)); K_ = H_ - (0, TH, 0); JOINT['leg' + q_] = (H_, K_, K_ - (0, SH, 0))
BONES = [('pelvis', -1, (0, .168, 0), (0, .212, 0), .074, 0), ('belly', 0, (0, .222, 0), (0, .268, 0), .078, 0), ('chest', 1, (0, .285, 0), (0, .372, 0), .080, 0)]
for k_, a_, r_ in (('up', 0, .030), ('fo', 1, .028)):
    for q_, s_ in (('R', -1), ('L', 1)): BONES.append((k_ + q_, 0, tuple(JOINT[q_][a_]), tuple(JOINT[q_][a_ + 1]), r_, s_))
for k_, a_, r_ in (('th', 0, .040), ('sh', 1, .034)):
    for q_, s_ in (('R', -1), ('L', 1)): BONES.append((k_ + q_, 0, tuple(JOINT['leg' + q_][a_]), tuple(JOINT['leg' + q_][a_ + 1]), r_, s_))
IX = {b[0]: i for i, b in enumerate(BONES)}
UPPER, LOWER = ('pelvis', 'belly', 'chest', 'upR', 'upL', 'foR', 'foL'), ('pelvis', 'thR', 'thL', 'shR', 'shL')
RIG = {}
def weigh(m, names, soft=6, hem=None):
    """which bones each point follows. hem: (from, to, share) - below that height a skirt goes along with the legs under it"""
    idx, w = skin(m, [b if b[0] in names else (*b[:4], 0, 0) for b in BONES], soft)
    if hem:
        W = np.zeros((len(m.V), len(BONES))); np.put_along_axis(W, idx, w, 1); k = ss(hem[0], hem[1], m.V[:, 1]) * hem[2]; r = ss(.035, -.035, m.V[:, 0]); W *= (1 - k)[:, None]; W[:, IX['thR']] += k * r; W[:, IX['thL']] += k * (1 - r); idx = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, idx, 1); w /= w.sum(1, keepdims=True)
    return idx, w
def assemble(name, parts):
    """parts: (mesh, weights, zone, fuzz)"""
    ms = [p[0] for p in parts]; m = join(ms); m.skin = (np.concatenate([p[1][0] for p in parts]), np.concatenate([p[1][1] for p in parts])); m.zone = np.concatenate([np.broadcast_to(np.asarray(p[2], float), (len(p[0].V),)) for p in parts]); m.fur = np.concatenate([np.broadcast_to(np.asarray(p[3], float), (len(p[0].V),)) for p in parts]); m.N0 = None; RIG[name] = m
up_ = lambda m: m.move((0, WAIST, 0))
def sleeves(c, r=(.0345, .0330, .0300, .0285, .0275, .0272), to=.72):
    """arms grow out of the shoulders of a torso that is not fused yet (waist at 0)"""
    for q, s in (('R', -1), ('L', 1)): S, E, W = [p - (0, WAIST, 0) for p in JOINT[q]]; c.tube([S - (s * .030, .002, 0), S, mix(S, E, .55), E, mix(E, W, .4), mix(E, W, to)], list(r), 16, 26)
    return c
def arms(m):
    """1 where a point belongs to a sleeve"""
    return np.maximum(*[ss(.046, .036, seg_dist(m.V, *JOINT[q][:2])) * ss(.108, .120, m.V[:, 0] * s) + ss(.046, .036, seg_dist(m.V, *JOINT[q][1:])) for q, s in (('R', -1), ('L', 1))])
def cuffs(tint=1., col='#ffffff', dark=.88):
    P = []
    for q, s in (('R', -1), ('L', 1)): cu = Clay().lathe([(.021, -.0665), (.0285, -.0675), (.0315, -.064), (.0315, -.052), (.0290, -.0485), (.024, -.0485)], 20).raw(col, tint=tint, crease=80); cu.C *= dark; cu.move(tuple(JOINT[q][1]), (0, 0, s * ARM)); P.append((cu.ao(dist=.03, lo=.7), weigh(cu, ('foR', 'foL'), 0), 1, .0))
    return P
def trousers():
    """hips, knees and the tops of the boots"""
    c = Clay().ell((0, .205, -.002), (.078, .040, .064), seg=20)
    for q in 'RL': H, K, N = JOINT['leg' + q]; c.tube([H + (0, .012, 0), mix(H, K, .45), K, mix(K, N, .25), mix(K, N, .54)], [.0425, .0415, .0352, .0345, .0362], 16, 20)
    m = c.fuse(.0052, 560, 3, tint=1.); m.ao(dist=.06, lo=.62, sky=.15); P = [(m, weigh(m, LOWER), 2, .35)]
    for q in 'RL':
        N = JOINT['leg' + q][1]; b = Clay().tube([(0, -.036, -.001), (0, -.06, -.002), (0, -SH, -.001)], [.0300, .0302, .0300], 14, 8).ell((0, -SH, 0), .0302, seg=14).fuse(.0046, 120, 3, '#6a462e').ao(dist=.05, lo=.6, sky=.2); cu = Clay().lathe([(.026, -.052), (.0355, -.052), (.0385, -.046), (.037, -.036), (.028, -.034)], 20).raw('#8a6242', crease=180); cu.ao([b], dist=.03, lo=.65)
        for x in (b, cu): x.move(tuple(N)); P.append((x, weigh(x, ('sh' + q,), 0), 3, 0))
    return P
def torso(flare=.118, hem=-.03, folds=7, amp=.055):
    return Clay().lathe([(0, hem + .02), (flare * .8, hem + .012), (flare, hem), (flare * .985, hem + .018), (.094, .03), (.083, .058), (.09, .1), (.095, .14), (.088, .172), (.062, .194), (.038, .204), (0, .206)], 56, k=(1, 1, .84), f=lambda x, y, z, a, i: (x * (1 + amp * math.sin(a * folds + .5) * ss(.05, hem, y)), y, z * (1 + amp * math.sin(a * folds + .5) * ss(.05, hem, y)))).ell((-.08, .158, 0), (.036, .038, .04)).ell((.08, .158, 0), (.036, .038, .04))
def creases(V, k=1.):
    """cloth gathers at the elbows, under the arms and above the belt (waist at 0)"""
    b = np.zeros(len(V)); W = V + (0, WAIST, 0)
    for q, s in (('R', -1), ('L', 1)):
        S, E, H = JOINT[q]; d = (H - S) / np.linalg.norm(H - S); t = (W - S) @ d; near = ss(.042, .030, np.linalg.norm(W - S - t[:, None] * d, axis=1)); b += near * np.exp(-((t - UP) / .020) ** 2) * np.sin((t - UP) * 420 + V[:, 2] * 60) * .0016; b += near * np.exp(-((t - .012) / .016) ** 2) * np.sin(t * 360 + V[:, 2] * 90) * .0011
    a = np.arctan2(V[:, 0], V[:, 2]); return k * (b + np.exp(-((V[:, 1] - .078) / .016) ** 2) * np.sin(a * 13 + V[:, 1] * 160) * .0013)
def belt(y=.052, r=.087, col='#5a3b28'):
    b = Clay().lathe([(r - .006, y - .011), (r + .005, y - .01), (r + .006, y + .009), (r - .006, y + .01)], 28, k=(1, 1, .85)).raw(col, crease=50); k = Clay().block((0, y, r * .85 + .005), (.036, .03, .009), .3).raw('#e6b84a'); h = Clay().block((0, y, r * .85 + .0095), (.018, .014, .004), .2).raw(col); return [b, k, h]
def collar(col='#f7eddb'):
    c = Clay().lathe([(.036, .212), (.047, .214), (.06, .2), (.071, .183), (.07, .179), (.058, .188), (.044, .2)], 40, k=(1, 1, .92), f=lambda x, y, z, a, i: (x, y - .018 * math.exp(-(a if a < 3.14 else a - 6.283) ** 2 * 6) * (i in (2, 3, 4, 5)), z + (.004 if i in (3, 4) and math.cos(a) > .7 else 0))).raw(col, crease=70); return c
def dressed(name, m, extra, hem, sleeve=True, fuzz=.6, cut_=None):
    """m: the coat with its sleeves, waist at 0; extra: what is sewn on, as (mesh, zone)"""
    P = []; up_(m); z = arms(m) if sleeve else np.zeros(len(m.V)); P.append((m, weigh(m, UPPER, 7, hem), (z > .5) * 1., fuzz))
    for e, zone in extra: up_(e); P.append((e, weigh(e, UPPER, 2, hem), zone, 0))
    assemble(name, P + (cut_ or []) + trousers())
def tunic():
    m = sleeves(torso()).fuse(.0054, 1150, 3, tint=1., bump=creases); b = belt(); c = collar(); V = m.V; m.ao(b + [c], dist=.06, lo=.55, sky=.30); m.C *= mix(.9, 1.03, ss(-.03, .16, m.V[:, 1]))[:, None]; pk = []
    for s in (-1, 1): p, n = sit(m, s * .046, .01, -.0015); pk.append(Clay().block(p, (.036, .03, .009), .35, along(n)).raw('#e4e4e4', 1.))
    st = Clay()
    for i in range(3): p, n = sit(m, 0, .158 - i * .031, .0002); st.ell(p, (.0062, .0062, .004), along(n), 8)
    c.ao([m], dist=.03, lo=.6, sky=.2); dressed('man', m, [*[(q.ao([m], dist=.03, lo=.6, sky=.2), 3) for q in b], (c, 3), *[(q, 0) for q in pk], (st.raw('#f2e2bd'), 3)], (WAIST + .040, WAIST - .028, .62), cut_=cuffs())
tunic()
def suit():
    m = sleeves(torso(.1, -.022, 2, .0)).fuse(.0054, 1050, 3, tint=1., bump=creases); V = m.V; sh = Clay().tube([(0, .197, .044), (0, .165, .0655), (0, .115, .0735), (0, .078, .07)], [.031, .034, .022, .004], 12, 18, .4, up=(0, 0, 1)).raw('#fbf5ea'); L = []
    for s in (-1, 1): P = [sit(m, s * x, y, d)[0] for x, y, d in ((.034, .19, .002), (.041, .165, .0045), (.031, .13, .0048), (.012, .092, .003), (.004, .076, .001))]; L.append(Clay().tube(P, [.005, .0125, .0125, .008, .003], 8, 16, .38, up=(0, 0, 1)).raw('#4b6379'))
    t = Clay().ell((0, .184, .0665), (.011, .009, .008), seg=10).tube([(0, .176, .07), (0, .148, .0805), (0, .112, .0835), (0, .096, .081)], [.0045, .0085, .0115, .002], 8, 12, .4, up=(0, 0, 1)).raw(tint=1.); bt = Clay()
    for y in (.055, .024): p, n = sit(m, .012, y, 0); bt.ell(p, (.006, .006, .004), along(n), 8)
    p, n = sit(m, .055, .135, .001); h = Clay().block(p + Vector((0, .004, 0)), (.022, .013, .006), .3, along(n)).raw(tint=1.); m.ao([sh, *L], dist=.05, lo=.55, sky=.30); c = collar('#fbf5ea'); ex = [(sh.ao([m, *L, t], dist=.03), 3), *[(q.ao([m], dist=.03, lo=.6), 3) for q in L], (t, 0), (bt.raw('#e6b84a'), 3), (h, 0), (c.ao([m], dist=.03, lo=.6), 3)]
    # the jacket itself is always dark blue and takes the colour of the sleeves
    P = []; up_(m); P.append((m, weigh(m, UPPER, 7, (WAIST + .030, WAIST - .022, .5)), 1, .45)); [(up_(e), P.append((e, weigh(e, UPPER, 2, (WAIST + .030, WAIST - .022, .5)), z, 0))) for e, z in ex]; assemble('suitman', P + cuffs(0., '#fbf5ea', 1.) + trousers())
suit()
def armour():
    m = sleeves(torso(.122, -.045, 8, .07)).fuse(.0056, 900, 3, tint=1., bump=creases); pl = Clay().lathe([(.05, .2), (.066, .192), (.092, .174), (.103, .146), (.104, .112), (.095, .078), (.09, .062), (.099, .052), (.099, .046), (.086, .05)], 44, k=(1, 1, .9), f=lambda x, y, z, a, i: (x, y, z + .012 * max(0, math.cos(a)) ** 8 * ss(.05, .11, y))).raw('#c3ccd1', crease=60); pads = []
    for s in (-1, 1):
        pa = Clay()
        for k in range(3): pa.ell((s * (.102 + k * .010), .180 - k * .017, 0), (.039 - k * .002, .0225, .047 - k * .002), (0, 0, -s * .55), 14)
        pads.append(thin(pa.raw('#aeb9bf'), 240))
    st = Clay().tube([(0, .19, .064), (0, .14, .108), (0, .07, .087)], [.004, .005, .004], 6, 12).raw('#e6b84a'); b = belt(.047, .099); m.ao([pl], dist=.06, lo=.5, sky=.3); hem = (WAIST + .030, WAIST - .045, .66); P = []; up_(m); P.append((m, weigh(m, UPPER, 7, hem), (arms(m) > .5) * 1., .3))
    for e in (pl.ao(pads, dist=.05, lo=.55, sky=.3), st): up_(e); P.append((e, weigh(e, ('chest',), 0), 3, 0))
    for e in b: up_(e); P.append((e, weigh(e, UPPER, 2, hem), 3, 0))
    for e, q in zip(pads, 'RL'): up_(e.ao([pl], dist=.05, lo=.6, sky=.35)); P.append((e, weigh(e, ('chest', 'up' + q), 2), 3, 0))
    assemble('knight', P + cuffs() + trousers())
armour()
def cloak():
    seg = 48; rag = lambda a: .022 * math.sin(a * 9) + .014 * math.sin(a * 17 + 1)
    m = Clay().lathe([(.04, .2), (.07, .192), (.098, .168), (.116, .12), (.13, .05), (.146, -.04), (.158, -.125), (.152, -.122), (.12, -.04), (.1, .06), (.05, .15)], seg, f=lambda x, y, z, a, i: (x * (1 + .07 * math.sin(a * 6 + .7) * ss(.15, -.1, y)), y + rag(a) * ss(-.02, -.12, y), z * (1 + .07 * math.sin(a * 6 + .7) * ss(.15, -.1, y)))).raw(tint=1., crease=180); m.ao(dist=.08, lo=.45, sky=.3); m.C *= mix(.72, 1.02, ss(-.12, .12, m.V[:, 1]))[:, None]; f = Clay(); R = random.Random(2)
    for i in range(34): a = i / 34 * 6.283; r = .072 + R.random() * .012; f.tube([(math.sin(a) * r, .197 + R.random() * .01, math.cos(a) * r * .9), (math.sin(a) * (r + .03), .178, math.cos(a) * (r + .028) * .9)], [.013, .003], 7, 5)
    f = f.fuse(.005, 420, 2, '#6d5a48').ao([m], dist=.03, lo=.55); p = Clay().ell((0, .176, .083), (.013, .013, .007), seg=12).raw('#c9a24a'); hem = (WAIST + .060, WAIST - .125, .72); P = []; T = ('pelvis', 'belly', 'chest')
    for e, z, u in ((m, 0, .5), (f, 3, .9), (p, 3, 0)): up_(e); P.append((e, weigh(e, T, 4, hem if e is m else None), z, u))
    s = Clay()
    for q, sg in (('R', -1), ('L', 1)): S, E, W = JOINT[q]; s.tube([S - (sg * .020, .004, 0), S, mix(S, E, .5), E, mix(E, W, .72)], [.031, .0335, .0300, .0272, .0270], 14, 20)
    s = s.fuse(.0050, 420, 2, tint=1.); s.ao(dist=.05, lo=.6, sky=.2); P.append((s, weigh(s, ('chest', 'upR', 'upL', 'foR', 'foL')), 1, .3)); assemble('rogue', P + cuffs() + trousers())
cloak()

if __name__ == '__main__':
    import rig, gear; O.update(rig.O); O.update(gear.O)  # hands and feet; tools
    pack(O, '../../models/folk', 'folk'); t = open('../../models/folk.js').read(); B = [[n, p, *[round(float(v), 4) for v in a]] for n, p, a, e, r, sd in BONES]; open('../../models/folk.js', 'w').write(t + ''.join(pack_rigged(k, m, BONES) for k, m in RIG.items()) + 'Object.assign(window.RIGS = window.RIGS || {}, { person: ' + json.dumps(B, separators=(',', ':')) + ' });\n')
