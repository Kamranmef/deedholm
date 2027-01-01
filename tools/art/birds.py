"""The birds: ducks, ducklings, gulls and two small songbirds. Each is one soft skin over the skeleton that a real bird has: a stiff back, a long bendy neck, a wing of upper arm, forearm and
hand, and a follicle for every flight feather, so that a wing opens like a fan and folds into a Z against the side. What looks like a knee that bends backwards is the ankle; the knee hides in the belly.
They stand on y = 0, look along +z and are sculpted with the wings spread."""
from clay import *
RIG, O = {}, {}
D2R = math.pi / 180
def nz(V, f, k=0): return np.array([noise.noise(Vector(v) * f + Vector((k, 0, 0))) for v in V])
def near(V, c, r0, r1): return ss(r1, r0, np.linalg.norm(V - np.array(c), axis=1))
def over(C, col, w): w = np.clip(w, 0, 1)[:, None]; return C * (1 - w) + srgb(col) * w

class Bird:
    def __init__(s): s.ang = {}; s.bones = [('root', -1, (0, 0, 0), (0, 0, 0), 0, 0)]; s.parts = []
    def at(s, n): return next(i for i, b in enumerate(s.bones) if b[0] == n)
    def bone(s, n, p, a, e, r=0, side=0): s.bones.append((n, s.at(p), tuple(map(float, a)), tuple(map(float, e)), r, side)); return len(s.bones) - 1
    def soft(s, m, names, fur=.0, it=5):
        """a part that bends with the bones named"""
        B = [b if b[0] in names else (*b[:4], 0, 0) for b in s.bones]; s.parts.append((m, *skin(m, B, it), np.broadcast_to(np.asarray(fur, float), (len(m.V),)).copy())); return m
    def hard(s, m, name, fur=0.):
        """a part that rides on one bone"""
        i = np.zeros((len(m.V), 4), int); i[:, 0] = s.at(name); w = np.zeros((len(m.V), 4)); w[:, 0] = 1; s.parts.append((m, i, w, np.full(len(m.V), fur))); return m
    def done(s, name):
        ms = [p[0] for p in s.parts]; m = join(ms); m.N0 = None; m.K = np.full(len(m.F), 180); m.skin = (np.concatenate([p[1] for p in s.parts]), np.concatenate([p[2] for p in s.parts])); m.fur = np.clip(np.concatenate([p[3] for p in s.parts]), 0, 1)
        O[name] = m; RIG[name] = [[n, p, *[round(v, 4) for v in a], *([round(s.ang[n], 1)] if n in s.ang else [])] for n, p, a, e, r, sd in s.bones]

def feather(root, ang, L, w, col, y=0., tip=None, edge=None, seg=4, n=6):
    """one flight feather lying in the plane of the wing; ang is measured from straight out (0) towards straight back (-90)"""
    d = Vector((math.cos(ang * D2R), 0, math.sin(ang * D2R))); r = Vector(root) + Vector((0, y, 0)); P = [r + d * L * t + Vector((0, -.05 * L * t * t, 0)) for t in (0, .25, .62, .90, 1.)]
    m = Clay().tube(P, [w * .34, w * .47, w * .52, w * .34, w * .08], seg, n, flat=.10, up=(0, 1, 0), caps=False, smooth=False).raw(col); q = (m.V - np.array(r)) @ np.array(d) / L
    if edge: m.blend(edge[0], ss(edge[1], edge[1] + .06, q))
    if tip: m.blend(tip[0], ss(tip[1] - .04, tip[1] + .04, q) * (1 if len(tip) < 3 else ss(tip[2] + .04, tip[2] - .04, q)))
    m.C *= (.90 + .12 * ss(.0, .5, q))[:, None]; return m

def wings(b, S, l, a, prim, sec, ter, arm, colours, fur=.14):
    """S the left shoulder; l and a the lengths and directions of upper arm, forearm and hand; prim, sec, ter: how many feathers, how long, how wide, from which direction to which"""
    for s, q in ((-1, 'l'), (1, 'r')):
        pts = [np.array(S, float)]
        for L, g in zip(l, a): pts.append(pts[-1] + L * np.array((math.cos(g * D2R), 0, math.sin(g * D2R))))
        mir = np.array((s, 1, 1)); H, E, W, T = [p * mir for p in pts]; b.bone('hum' + q, 'chest', H, E, .016, s); b.bone('uln' + q, 'hum' + q, E, W, .014, s); b.bone('han' + q, 'uln' + q, W, T, .012, s); b.ang.update(zip(('hum' + q, 'uln' + q, 'han' + q), a))
        for kind, (n, L, w, a0, a1), (p0, p1), par in (('p', prim, (pts[2], pts[3]), 'han'), ('s', sec, (pts[1], pts[2]), 'uln'), ('t', ter, (pts[0], pts[1]), 'hum')):
            for i in range(n):
                t = (i + .5) / n if kind != 'p' else .06 + .94 * i / max(1, n - 1); u = i / max(1, n - 1); r = mix(p0, p1, t if kind != 's' else 1 - t); ang = mix(a0, a1, u); ln = L * (1 if kind != 'p' else .80 + .28 * math.sin(min(1, u * 1.25) * math.pi * .55)); nm = f'{kind}{i}{q}'
                b.bone(nm, par + q, r * mir, r * mir, 0); b.ang[nm] = ang; m = feather(r, ang, ln, w, *colours(kind, i, n), y=-.0012 * (i if kind == 'p' else -i * .6) - (.002 if kind == 'p' else 0)) if not isinstance(colours(kind, i, n), dict) else feather(r, ang, ln, w, y=-.0012 * (i if kind == 'p' else -i * .6) - (.002 if kind == 'p' else 0), **colours(kind, i, n))
                b.hard(m if s > 0 else m.mirror(), nm, 0)
        c = Clay().tube([tuple(p) for p in (pts[0] - np.array((.008, 0, 0)), *pts[1:])], [arm * 1.25, arm * 1.15, arm, arm * .45], 12, 18, flat=.42, up=(0, 1, 0)).tube([tuple(pts[0]), tuple(mix(pts[0], pts[2], .5) + np.array((0, 0, -.002))), tuple(pts[2])], [arm * .9, arm * .72, arm * .7], 10, 10, flat=.34, up=(0, 1, 0))
        back = np.array((0, 0, -arm * .9)); c.tube([tuple(pts[0] + back), tuple(pts[1] + back * .6), tuple(pts[2] + back * 1.2)], [arm * .9, arm * 1.0, arm * .8], 10, 10, flat=.26, up=(0, 1, 0))
        m = c.fuse(arm * .24, 150, 2); m.colour(colours('c', 0, 1)['col']); m.C *= (1 + .10 * nz(m.V, 160))[:, None]
        if s < 0: m = m.mirror()
        b.soft(m, ['hum' + q, 'uln' + q, 'han' + q], fur, 3)

def legs(b, hip, ank, foot, r, col, toes, feathered=None):
    for s, q in ((-1, 'l'), (1, 'r')):
        M = np.array((s, 1, 1)); h, k, f = [np.array(p, float) * M for p in (hip, ank, foot)]; b.bone('sh' + q, 'hips', h, k, r * 1.6, s); b.bone('ta' + q, 'sh' + q, k, f, r * 1.2, s); b.bone('ft' + q, 'ta' + q, f, f + (0, -f[1] * .5, .02), r, s)
        th = Clay().tube([tuple(h), tuple(mix(h, k, .55)), tuple(k)], [r * 3.0, r * 2.0, r * .9], 7, 4, caps=False).raw(feathered or col); b.hard(th, 'sh' + q, .2 if feathered else 0)
        ta = Clay().ell(tuple(k), r * 1.05, seg=6).tube([tuple(k), tuple(mix(k, f, .5)), tuple(f)], [r, r * .82, r * .95], 5, 4, caps=False).raw(col); b.soft(ta, ['ta' + q, 'ft' + q], 0, 1); ft = toes(f, s, r).colour(col) if True else None; ft.C *= .97; b.hard(ft, 'ft' + q)
def web(f, s, r, k=1.):
    """a webbed foot: three toes with skin between them, and a small one behind"""
    x, y, z = f; c = Clay(); tip = [(-.015 * k, .030 * k), (.001 * s, .036 * k), (.015 * k, .030 * k)]; c.tube([(x, y, z), (x, r * 1.1, z + .006 * k)], [r, r], 5, 2, caps=False)
    for a, d in tip: c.tube([(x, r * 1.1, z + .002), (x + a * .55, r * .95, z + d * .55), (x + a, r * .62, z + d)], [r * .95, r * .78, r * .3], 4, 3, caps=False)
    V = [(x, r * 1.15, z)] + [(x + a * .97, r * .62, z + d * .95) for a, d in tip] + [(x - .0068 * k, r * .62, z + .0275 * k), (x + .0068 * k, r * .62, z + .0275 * k)]; top = [[0, 1, 4], [0, 4, 2], [0, 2, 5], [0, 5, 3]]; n = len(V); c.add(V + [(a, .0006, d) for a, _, d in V], [t[::-1] for t in top] + [[p + n for p in t] for t in top]); c.tube([(x, r * 1.1, z), (x, r * .7, z - .010 * k)], [r * .7, r * .2], 4, 2, caps=False); return c.raw()
def claws(f, s, r, k=1.):
    x, y, z = f; c = Clay().tube([(x, y, z), (x, r * 1.2, z + .002)], [r, r], 4, 2, caps=False)
    for a, d in ((-.55, 1.), (0, 1.15), (.55, 1.), (3.1, .8)): c.tube([(x, r * 1.2, z), (x + math.sin(a) * .011 * k * d, r * 1.0, z + math.cos(a) * .011 * k * d), (x + math.sin(a) * .019 * k * d, r * .45, z + math.cos(a) * .019 * k * d)], [r * .9, r * .75, r * .2], 4, 3, caps=False)
    return c.raw()
def eyes(b, x, y, z, r, lid, head='head', ring=None, yaw=1.15):
    """dark beads on the sides of the head. They are pressed flat for a blink, and then the lid under them shows"""
    b.bone('eye', head, (0, y, z), (0, y, z))
    for s in (-1, 1):
        R = (0, yaw * s, 0); q = Euler(R, 'XYZ').to_matrix(); at = lambda p: tuple(Vector((x * s, y, z)) + q @ Vector(p))
        b.hard(Clay().ell(at((0, 0, -r * .22)), (r * 1.04, r * 1.0, r * .55), R, seg=8).raw(lid), head)
        if ring: b.hard(Clay().ell(at((0, 0, -r * .10)), (r * 1.24, r * 1.24, r * .42), R, seg=8).raw(ring), head)
        b.hard(Clay().ell(at((0, 0, 0)), (r, r * 1.05, r * .62), R, seg=8).raw('#17131a'), 'eye'); b.hard(Clay().ell(at((r * -.22 * s, r * .38, r * .50)), (r * .30, r * .32, r * .2), R, seg=5).raw('#ffffff'), 'eye')
def spine(b, hips, back, chest, neck, head, crown, tail, r):
    """hips and back are one stiff plate in a bird; all the bending is in the neck"""
    b.bone('hips', 'root', hips, back, r, 0); b.bone('back', 'hips', back, chest, r, 0); b.bone('chest', 'back', chest, neck[0], r * .95, 0); p = 'chest'
    for i in range(len(neck)): e = neck[i + 1] if i + 1 < len(neck) else head; b.bone(f'nk{i + 1}', p, neck[i], e, r * (.62 - .08 * i), 0); p = f'nk{i + 1}'
    b.bone('head', p, head, crown, r * .50, 0); b.bone('tail', 'hips', tail[0], tail[1], r * .55, 0)
BODY = lambda b, n: ['hips', 'back', 'chest', *[f'nk{i + 1}' for i in range(n)], 'head', 'tail']

# ---------- ducks ----------
def duck(name, drake):
    b = Bird(); NK = [(0, .106, .050), (0, .126, .066), (0, .146, .074)]; spine(b, (0, .088, -.045), (0, .090, -.012), (0, .092, .022), NK, (0, .164, .077), (0, .186, .088), [(0, .096, -.080), (0, .112, -.130)], .046)
    c = Clay().ell((0, .086, -.022), (.0530, .0470, .0780)).ell((0, .082, .028), (.0480, .0470, .0480)).ell((0, .092, -.062), (.0400, .0330, .0440)); c.tube([(0, .096, -.080), (0, .104, -.112), (0, .114, -.140)], [.031, .021, .006], 14, 10, flat=.50, up=(0, 1, 0)); c.tube([(0, .092, .038), (0, .120, .063), (0, .146, .074), (0, .172, .080)], [.0390, .0262, .0222, .0225], 16, 14)
    c.ell((0, .1785, .0860), (.0272, .0262, .0318)).ell((0, .1720, .1010), (.0190, .0160, .0190)); [c.ell((.0120 * s, .1725, .0960), (.0150, .0145, .0190)) for s in (-1, 1)]
    m = c.fuse(.0034, 1250, 4); V = m.V; x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; N = m.normals(); up = ss(-.1, .7, N[:, 1]); head = ss(.1455, .1495, y + (z - .074) * .25) * ss(.03, .05, z); n1, n2 = nz(V, 120), nz(V, 300, 5)
    if drake:
        C = np.tile(srgb('#d9d3c8'), (len(V), 1)); C = over(C, '#a79a88', .75 * ss(.105, .122, y) * ss(.05, .02, z)); C = C * (1 + .07 * np.sin(z * 900 + n1 * 6))[:, None]; C = over(C, '#6d3f2c', ss(.020, .036, z + (y - .09) * .35) * (1 - head)); ring = ss(.1385, .1410, y + (z - .074) * .25) * ss(.1475, .1450, y + (z - .074) * .25) * ss(.03, .05, z); C = over(C, '#fbf8f0', ring); C = over(C, '#23703f', head); C = over(C, '#2f9a8c', .45 * head * ss(.1, .9, N[:, 1] * .6 + .4 * np.sin(n1 * 9))); C = over(C, '#2b2a30', ss(-.070, -.084, z) * ss(.118, .108, y)); C = over(C, '#f2efe8', ss(-.112, -.122, z))
    else:
        C = np.tile(srgb('#a9825a'), (len(V), 1)); sc = ss(.15, .75, np.sin(z * 210 + np.sin(x * 130) * 1.6 + n1 * 3.)) * (1 - head); C = over(C, '#5f432f', .72 * sc * mix(.55, 1, up)); C = over(C, '#dcc19a', .55 * ss(.3, .9, np.sin(z * 210 + 1.9 + np.sin(x * 130) * 1.6 + n1 * 3.)) * (1 - head)); C = over(C, '#e2caa4', .6 * ss(.078, .055, y)); C = over(C, '#c8a77c', head * .9); C = over(C, '#5a4030', head * (ss(.190, .198, y) + .9 * ss(.006, .002, np.abs(y - .1815 - (z - .095) * .05)) * ss(.008, .016, x)))
    m.C = C; m.ao(dist=.04, rays=26, lo=.72, sky=.16); b.soft(m, BODY(b, 3), np.clip(.40 - .18 * head - .25 * ss(-.10, -.12, z), .06, 1))
    bill = '#e8c23c' if drake else '#d9863f'; u = Clay().tube([(0, .1755, .1120), (0, .1715, .1260), (0, .1690, .1390), (0, .1695, .1510), (0, .1690, .1560)], [.0125, .0112, .0118, .0126, .0070], 9, 9, flat=.42, up=(0, 1, 0)).raw(bill); [u.blend('#4a3b24', near(u.V, (.0045 * s, .1775, .1270), .0008, .0026)) for s in (-1, 1)]; u.blend('#5a4a2a', .8 * near(u.V, (0, .1700, .1550), .0015, .0040)); b.hard(u, 'head')
    b.bone('jaw', 'head', (0, .1665, .1090), (0, .1640, .15)); b.hard(Clay().tube([(0, .1670, .1100), (0, .1648, .1290), (0, .1650, .1500)], [.0095, .0095, .0098], 7, 5, flat=.28, up=(0, 1, 0)).raw(mix(srgb(bill), srgb('#8a4a20'), .25)), 'jaw'); eyes(b, .0235, .1850, .0960, .0056, '#1f5a34' if drake else '#b08c62')
    if drake: [b.hard(Clay().tube([(.006 * s, .1120, -.112), (.008 * s, .1260, -.124), (.009 * s, .1330, -.113), (.009 * s, .1270, -.106)], [.0045, .0040, .0032, .0012], 5, 6).raw('#26252b'), 'tail') for s in (-1, 1)]
    grey, br = ('#a59a8b', '#7b6c5d') if drake else ('#8f6c4a', '#6a4d37')
    def col(k, i, n):
        if k == 'c': return dict(col=grey)
        if k == 'p': return dict(col=br, edge=('#4a4038', .55))
        if k == 's': return dict(col='#2c55b4' if i < n - 1 else grey, tip=('#fbf8f0', .93), edge=('#1d1f28', .80))
        return dict(col=grey, edge=(br, .6))
    wings(b, (.032, .1180, .030), (.044, .056, .046), (-38, 24, -6), (6, .084, .0200, -72, -8), (6, .060, .0180, -84, -96), (3, .062, .0200, -104, -94), .0135, col)
    legs(b, (.0220, .0560, -.006), (.0225, .0300, -.016), (.0225, .0075, -.004), .0034, '#ec8a2c', lambda f, s, r: web(f, s, r)); b.done(name)
duck('drake', True); duck('dame', False)

# ---------- duckling ---------- all head and down
def duckling():
    b = Bird(); NK = [(0, .050, .020), (0, .059, .026)]; spine(b, (0, .040, -.018), (0, .041, -.004), (0, .042, .008), NK, (0, .067, .029), (0, .085, .036), [(0, .043, -.032), (0, .050, -.050)], .026); c = Clay().ell((0, .038, -.006), (.0270, .0255, .0330)).ell((0, .038, .012), (.0240, .0240, .0230)).tube([(0, .043, -.030), (0, .049, -.046)], [.014, .005], 10, 5); c.tube([(0, .045, .014), (0, .066, .028)], [.0200, .0185], 12, 7).ell((0, .0760, .0330), (.0222, .0212, .0230)); [c.ell((.0098 * s, .0705, .0410), (.0110, .0098, .0120)) for s in (-1, 1)]; [c.tube([(.0220 * s, .0480, .006), (.0300 * s, .0420, -.006), (.0265 * s, .0385, -.022)], [.0070, .0078, .0030], 9, 7, flat=.6) for s in (-1, 1)]
    m = c.fuse(.0022, 640, 3); V = m.V; x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; C = np.tile(srgb('#f7d65c'), (len(V), 1)); brown = np.maximum(ss(.046, .056, y) * ss(.012, -.006, z), ss(.0835, .0915, y + (.033 - z) * .25) * ss(.016, .010, x * .7)); brown = np.maximum(brown, ss(.0036, .0014, np.abs(y - .0765)) * ss(.012, .017, x) * ss(.022, .034, z)); C = over(C, '#7a5a34', .85 * brown); C = over(C, '#fff0a6', .6 * ss(.040, .020, y)); m.C = C; m.ao(dist=.02, rays=22, lo=.76, sky=.14); b.soft(m, BODY(b, 2), .42 - .16 * ss(.045, .056, z))
    b.hard(Clay().tube([(0, .0705, .0520), (0, .0685, .0610), (0, .0685, .0680)], [.0078, .0074, .0062], 7, 5, flat=.45, up=(0, 1, 0)).raw('#8a7350'), 'head'); b.bone('jaw', 'head', (0, .0665, .0500), (0, .0650, .066)); b.hard(Clay().tube([(0, .0668, .0500), (0, .0656, .0650)], [.0060, .0058], 6, 3, flat=.35, up=(0, 1, 0)).raw('#a5865a'), 'jaw'); eyes(b, .0188, .0790, .0410, .0046, '#8a6a38'); legs(b, (.0110, .0200, -.002), (.0112, .0120, -.006), (.0112, .0042, -.001), .0019, '#8a6a40', lambda f, s, r: web(f, s, r, .55)); b.done('duckling')
duckling()

# ---------- gull ---------- built for gliding: a long arm, a long hand, narrow feathers
def gull():
    b = Bird(); NK = [(0, .124, .040), (0, .140, .054)]; spine(b, (0, .104, -.040), (0, .108, -.010), (0, .112, .018), NK, (0, .156, .064), (0, .176, .076), [(0, .104, -.072), (0, .104, -.110)], .034); c = Clay().ell((0, .104, -.014), (.0370, .0350, .0680)).ell((0, .106, .024), (.0345, .0355, .0370)).tube([(0, .104, -.050), (0, .105, -.090), (0, .105, -.124)], [.026, .0165, .011], 12, 10, flat=.60, up=(0, 1, 0)); c.tube([(0, .116, .028), (0, .140, .052), (0, .162, .066)], [.0300, .0222, .0200], 14, 11).ell((0, .1690, .0740), (.0222, .0212, .0262)).ell((0, .1645, .0880), (.0140, .0125, .0150))
    m = c.fuse(.0030, 900, 4); V = m.V; x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; N = m.normals(); C = np.tile(srgb('#fdfdfb'), (len(V), 1)); C = over(C, '#9fb0bc', .95 * ss(.118, .128, y + x * .25) * ss(.040, .024, z) * ss(-.084, -.070, z)); m.C = C; m.ao(dist=.035, rays=24, lo=.74, sky=.18); b.soft(m, BODY(b, 2), np.clip(.28 - .14 * ss(.05, .07, z), .05, 1))
    for i in range(5): a = (i - 2) * 13; b.hard(feather((0, .1055 + .0008 * (2 - abs(i - 2)), -.106), -90 + a, .050, .0170, '#fdfdfb'), 'tail')
    u = Clay().tube([(0, .1665, .0960), (0, .1655, .1120), (0, .1640, .1240), (0, .1595, .1300)], [.0082, .0072, .0062, .0016], 7, 8, flat=.95).raw('#f2b632'); b.hard(u, 'head'); b.bone('jaw', 'head', (0, .1615, .0930), (0, .1590, .12)); j = Clay().tube([(0, .1612, .0950), (0, .1590, .1120), (0, .1590, .1230)], [.0062, .0056, .0022], 6, 5).raw('#eeb02c'); j.blend('#d8452f', near(j.V, (0, .157, .1150), .003, .007)); b.hard(j, 'jaw'); eyes(b, .0188, .1745, .0840, .0044, '#e8e6df', ring='#f4d46a')
    grey = '#9fb0bc'
    def col(k, i, n):
        if k == 'c': return dict(col=grey)
        if k == 'p': return dict(col=grey if i < n - 1 else '#3a424a', edge=('#23292f', .62 - .07 * i), tip=('#ffffff', .93, .99))
        return dict(col=grey, edge=('#fdfdfb', .78))
    wings(b, (.0220, .1240, .022), (.056, .092, .072), (-32, 26, -14), (6, .100, .0185, -70, -16), (7, .054, .0200, -86, -96), (3, .050, .0200, -100, -92), .0125, col, .08); legs(b, (.0165, .0760, -.006), (.0168, .0420, -.018), (.0168, .0070, -.004), .0026, '#e9a08c', lambda f, s, r: web(f, s, r, .78)); b.done('gull')
gull()

# ---------- songbirds ---------- a robin and a blue tit
def small(name, robin):
    b = Bird(); NK = [(0, .050, .014)]; spine(b, (0, .040, -.014), (0, .042, -.002), (0, .044, .008), NK, (0, .058, .018), (0, .073, .022), [(0, .041, -.026), (0, .046, -.050)], .0200); c = Clay().ell((0, .040, -.002), (.0215, .0205, .0270), (-.25, 0, 0)).ell((0, .043, .010), (.0200, .0200, .0175)).tube([(0, .044, .008), (0, .060, .018)], [.0190, .0170], 12, 6).ell((0, .0645, .0200), (.0180, .0170, .0185)).tube([(0, .040, -.018), (0, .042, -.034)], [.0120, .0060], 9, 5, flat=.7, up=(0, 1, 0)); m = c.fuse(.0019, 560, 3); V = m.V; x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; front = ss(.004, .012, z - (y - .045) * .12)
    if robin: C = np.tile(srgb('#8a6a48'), (len(V), 1)); C = over(C, '#f1e6d2', ss(.040, .030, y + z * .25)); red = ss(.014, .020, z + (.052 - y) * .10) * ss(.030, .036, y) * ss(.0785, .0745, y + .2 * (z - .02)) * ss(.0185, .0155, x * ss(.09, .02, z)); C = over(C, '#9aa0a6', ss(.008, .013, z) * (1 - red) * ss(.040, .050, y) * ss(.074, .066, y) * .8); C = over(C, '#e2632b', red)
    else: C = np.tile(srgb('#7d9a58'), (len(V), 1)); C = over(C, '#f6d750', front * ss(.056, .050, y) + ss(.036, .028, y)); hd = ss(.0535, .0565, y); C = over(C, '#ffffff', hd); C = over(C, '#3f7fd0', ss(.0735, .0760, y + (z - .02) * .1)); C = over(C, '#1f2c4a', hd * (ss(.0022, .0010, np.abs(y - .0672 - (.02 - z) * .05)) * ss(.0, .004, x) + ss(.0595, .0575, y) * ss(.026, .032, z) + ss(.0590, .0572, y) * ss(.010, .002, z)))
    m.C = np.clip(C, 0, 1); m.ao(dist=.016, rays=20, lo=.76, sky=.15); b.soft(m, BODY(b, 1), .24 - .08 * ss(.05, .06, y)); tl = '#7a5c3e' if robin else '#4e86c6'
    for i in range(3): b.hard(feather((0, .0425 + .0006 * i, -.030), -90 + (i - 1) * 9, .034, .0095, tl, n=5), 'tail')
    bill = '#3b3230'; b.hard(Clay().tube([(0, .0640, .0365), (0, .0632, .0430), (0, .0622, .0480)], [.0034, .0023, .0005], 5, 4).raw(bill), 'head'); b.bone('jaw', 'head', (0, .0622, .0350), (0, .0615, .046)); b.hard(Clay().tube([(0, .0618, .0355), (0, .0612, .0465)], [.0025, .0005], 4, 3).raw(bill), 'jaw'); eyes(b, .0138, .0668, .0290, .0036, '#7a5a3c' if robin else '#dfe6ee'); w1, w2 = ('#80623f', '#5f4831') if robin else ('#4e86c6', '#2f4f80')
    def col(k, i, n): return dict(col=w1) if k == 'c' else dict(col=w2 if k == 'p' else w1, edge=(('#c9b48f' if robin else '#f2f5f8'), .84) if k == 's' else None)
    wings(b, (.0140, .0520, .010), (.0160, .0200, .0190), (-36, 22, -8), (4, .038, .0120, -66, -10), (4, .027, .0115, -84, -96), (2, .025, .0110, -102, -94), .0068, col, .08); legs(b, (.0085, .0240, .000), (.0088, .0150, -.005), (.0088, .0040, .001), .0011, '#8a5a48' if robin else '#5d6f86', lambda f, s, r: claws(f, s, r)); b.done(name)
small('robin', True); small('tit', False)

if __name__ == '__main__':
    out = '/* Deedholm birds, sculpted with tools/art/birds.py. Made by a script: edit the sculptures, not this file. */\n' + ''.join(pack_rigged(k, O[k], RIG[k]) for k in O) + 'Object.assign(window.RIGS = window.RIGS || {}, ' + json.dumps(RIG, separators=(',', ':')) + ');\n'; open('../../models/birds.js', 'w').write(out); print(len(out) // 1024, 'KB')
