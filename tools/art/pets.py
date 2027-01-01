"""The cats and the rabbits that live in the village. Each is one soft skin over a skeleton, so that it can bend, stretch, roll and curl up.
They stand on y = 0 and look along +z. Where tint is 1 the coat colour of the animal goes over the paint, so one sculpture gives every cat its own fur.
Baby proportions on purpose: a big round head, eyes low and far apart, a small muzzle, short legs and a round belly."""
from clay import *
import clay
O, RIG = {}, {}
spread = lambda r, n: list(np.interp(np.linspace(0, len(r) - 1, n), range(len(r)), r))
PINK, DARK, LINE, BLUSH = '#f2a59c', '#1d171b', '#5d423e', '#f7b4a6'
def ball(c, r, col, rot=(0, 0, 0), seg=16): return Clay().ell(c, r, rot, seg=seg).raw(col).hold()
def near(V, c, r0, r1): return ss(r1, r0, np.linalg.norm(V - np.array(c), axis=1))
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
# ---------- cat ----------
Hx = np.array((0, .134, .058))                     # where the head sits on the neck
c = Clay(); B0 = (0, .092, -.052)
def b(p): return (p[0], p[1] + B0[1], p[2] + B0[2])
c.ell(b((0, .0, -.004)), (.055, .051, .058)).ell(b((0, .001, .05)), (.051, .050, .062)).ell(b((0, .006, .098)), (.048, .052, .046)); [c.ell(b((.035 * s, -.012, -.006)), (.027, .040, .040)) for s in (-1, 1)]; c.tube([b((0, .010, .095)), b((0, .045, .115)), tuple(Hx + (0, .030, .010))], [.046, .043, .046], 18, 10)
h = lambda p: tuple(Hx + p)
c.ell(h((0, .054, .022)), (.080, .067, .064)).ell(h((0, .036, .046)), (.066, .044, .046)); [c.ell(h((.05 * s, .032, .034)), (.034, .028, .034)) for s in (-1, 1)]; [c.ell(h((.0125 * s, .0255, .083)), (.0195, .0155, .0155)) for s in (-1, 1)]; c.ell(h((0, .0145, .074)), (.014, .011, .013))
for s in (-1, 1):
    c.tube([h((.042 * s, .086, .016)), h((.0475 * s, .112, .014)), h((.0535 * s, .134, .012)), h((.0565 * s, .150, .012))], [.0300, .0255, .0140, .0045], 16, 14, flat=.52)
    c.tube([(.031 * s, .086, .050), (.031 * s, .052, .046), (.031 * s, .020, .050)], [.0265, .0215, .0190], 14, 12).ell((.031 * s, .0155, .0575), (.0230, .0155, .0270), seg=18)
    c.tube([(.036 * s, .086, -.060), (.037 * s, .052, -.046), (.036 * s, .026, -.060)], [.0330, .0250, .0190], 14, 12).ell((.036 * s, .0155, -.0500), (.0230, .0155, .0290), seg=18)
TAIL = [(0, .110, -.100), (0, .116, -.132), (0, .122, -.166), (0, .127, -.200), (0, .131, -.234), (0, .134, -.268), (0, .136, -.302), (0, .137, -.332)]
c.tube(TAIL, spread([.0190, .0185, .0180, .0178, .0172, .0160, .0140], 8), 14, 40)
m = c.fuse(.0040, 4600, 4); V = m.V; L = V - Hx; BL = V - np.array(B0); head = ss(1.34, 1.12, np.linalg.norm((L - (0, .050, .026)) / (.090, .075, .074), axis=1)); ear = ss(.090, .100, L[:, 1]) * ss(.018, .026, np.abs(L[:, 0])); tail = ss(-.104, -.112, V[:, 2]); leg = ss(.050, .040, V[:, 1]) * (1 - tail)
st = ss(.25, .9, np.sin(BL[:, 2] * 84 + .8 + np.sin(V[:, 0] * 26) * .8)) * ss(.0, .034, BL[:, 1]) * (1 - tail) + tail * ss(.2, .9, np.sin(V[:, 2] * 118 + 1.))
fore = ss(.094, .108, L[:, 1]) * ss(.0, .035, L[:, 2]) * ss(.25, .8, np.cos(V[:, 0] * 205)) * ss(.042, .03, np.abs(V[:, 0])) + ss(.05, .062, np.abs(V[:, 0])) * ss(.2, .9, np.sin(L[:, 1] * 190)) * ss(.06, .03, L[:, 2]) * ss(.09, .08, L[:, 1]) * .8
wb = ss(-.008, -.034, BL[:, 1]) * ss(-.03, .03, BL[:, 2]) * (1 - tail) + ss(.108, .134, BL[:, 2]) * ss(.045, .012, BL[:, 1]) + ss(.036, .024, V[:, 1]) * (1 - tail); wh = ss(.066, .084, L[:, 2]) * ss(.050, .036, L[:, 1]) + ss(.062, .078, L[:, 2]) * ss(.011, .005, np.abs(L[:, 0])) * ss(.085, .060, L[:, 1]) + ss(.028, .012, L[:, 1]) * ss(.02, .05, L[:, 2])
white = np.clip(wb * (1 - head) + wh * head, 0, 1); marks = np.clip(st * (1 - head) + fore * head * (1 - ear), 0, 1); m.C[:] = (1 - .26 * marks)[:, None]; m.C = m.C * (1 - white)[:, None] + srgb('#fffaf1') * white[:, None]; m.T = 1 - white
N = m.normals(); pink = ear * ss(.25, .65, N[:, 2]) * ss(.046, .036, L[:, 2]) * ss(.146, .136, L[:, 1]) * ss(.0155, .010, np.abs(np.abs(L[:, 0]) - .0475 - (L[:, 1] - .112) * .24)); m.C = m.C * (1 - pink)[:, None] + srgb('#f6b6ab') * pink[:, None]; m.T *= 1 - pink
for s in (-1, 1): w = near(L, (.056 * s, .030, .066), .006, .021) * .40; m.C = m.C * (1 - w)[:, None] + srgb(BLUSH) * w[:, None]; m.T *= 1 - w
m.fur = np.clip(.78 - .50 * head * ss(.035, .068, L[:, 2]) - .46 * ear - .30 * leg + .30 * tail + .22 * ss(.05, .07, np.abs(L[:, 0])) * ss(.05, .03, L[:, 1]) * head + .20 * ss(.10, .13, BL[:, 2]) * ss(.05, .0, BL[:, 1]) * (1 - head), .10, 1) * (1 - .8 * pink)
m.ao(dist=.05, rays=30, lo=.70, sky=.14)
S = [(-1, 'l'), (1, 'r')]; CB = [('root', -1, (0, 0, 0), (0, 0, 0), 0, 0), ('hips', 0, (0, .092, -.052), (0, .094, -.016), .046, 0), ('sp1', 1, (0, .094, -.016), (0, .096, .018), .046, 0), ('sp2', 2, (0, .096, .018), (0, .098, .046), .046, 0), ('chest', 3, (0, .098, .046), (0, .112, .056), .044, 0), ('neck', 4, (0, .114, .052), (0, .134, .058), .038, 0), ('head', 5, tuple(Hx), h((0, .060, .030)), .060, 0)]
for s, q in S: n = len(CB); CB += [('ear1' + q, 6, h((.0440 * s, .096, .015)), h((.0485 * s, .118, .013)), .015, s), ('ear2' + q, n, h((.0485 * s, .118, .013)), h((.0560 * s, .149, .012)), .010, s)]
for i in range(7): CB.append((f'tail{i + 1}', 1 if i == 0 else len(CB) - 1, TAIL[i], TAIL[i + 1], .0155, 0))
for s, q in S: n = len(CB); CB += [('fu' + q, 4, (.031 * s, .084, .050), (.031 * s, .052, .046), .019, s), ('fl' + q, n, (.031 * s, .052, .046), (.031 * s, .019, .050), .018, s), ('fp' + q, n + 1, (.031 * s, .019, .050), (.031 * s, .014, .066), .015, s)]
for s, q in S: n = len(CB); CB += [('hu' + q, 1, (.036 * s, .086, -.060), (.037 * s, .052, -.046), .024, s), ('hl' + q, n, (.037 * s, .052, -.046), (.036 * s, .023, -.060), .018, s), ('hp' + q, n + 1, (.036 * s, .023, -.060), (.036 * s, .014, -.040), .015, s)]
m.skin = skin(m, CB); O['cat'] = m; RIG['cat'] = [[n, p, *[round(float(v), 4) for v in a]] for n, p, a, e, r, sd in CB]
# ---------- rabbit ----------
Rx = np.array((0, .100, .056)); h = lambda p: tuple(Rx + p); c = Clay().ell((0, .070, -.018), (.064, .063, .074)).ell((0, .076, .036), (.050, .053, .046)); [c.ell((.043 * s, .046, -.040), (.031, .042, .050)) for s in (-1, 1)]; c.tube([(0, .078, .036), h((0, .030, .012))], [.046, .046], 18, 8)
c.ell(h((0, .044, .020)), (.060, .053, .056)).ell(h((0, .030, .044)), (.047, .035, .038)); [c.ell(h((.034 * s, .026, .036)), (.026, .023, .027)) for s in (-1, 1)]; [c.ell(h((.0105 * s, .0235, .071)), (.0150, .0125, .0125)) for s in (-1, 1)]
EARS = lambda s: [h((.0230 * s, .082, .006)), h((.0265 * s, .116, .000)), h((.0300 * s, .152, -.002)), h((.0325 * s, .186, .002))]
for s in (-1, 1):
    c.tube(EARS(s), [.0165, .0228, .0215, .0070], 16, 18, flat=.50); c.tube([(.024 * s, .054, .050), (.024 * s, .026, .056)], [.0200, .0155], 12, 7).ell((.024 * s, .0125, .0620), (.0165, .0125, .0200), seg=16); c.ell((.042 * s, .0145, -.012), (.0205, .0145, .0400), seg=18)
R = random.Random(4); c.ell((0, .066, -.098), (.026, .026, .024)); [c.ell((R.uniform(-.012, .012), .066 + R.uniform(-.012, .012), -.103 + R.uniform(-.01, .004)), .017, seg=10) for _ in range(8)]
m = c.fuse(.0040, 4000, 4); V = m.V; L = V - Rx; head = ss(1.30, 1.08, np.linalg.norm((L - (0, .042, .026)) / (.066, .058, .062), axis=1)); ear = ss(.084, .096, L[:, 1]); tl = near(V, (0, .066, -.102), .026, .034); ft = ss(.030, .020, V[:, 1])
white = np.clip((ss(.055, .082, V[:, 2]) * ss(.085, .055, V[:, 1]) + ss(.024, .010, V[:, 1]) * .7 + tl) * (1 - head) + head * (ss(.056, .074, L[:, 2]) * ss(.046, .030, L[:, 1]) + ss(.018, .004, L[:, 1]) * .7), 0, 1); m.C[:] = 1.; m.C = m.C * (1 - white)[:, None] + srgb('#fffaf1') * white[:, None]; m.T = 1 - white
N = m.normals(); pink = ss(.088, .100, L[:, 1]) * ss(.180, .168, L[:, 1]) * ss(.25, .65, N[:, 2]) * ss(.0150, .0095, np.abs(np.abs(L[:, 0]) - .0265 - (L[:, 1] - .116) * .09)); m.C = m.C * (1 - pink)[:, None] + srgb('#f6bdb2') * pink[:, None]; m.T *= 1 - pink
for s in (-1, 1): w = near(L, (.046 * s, .026, .054), .005, .018) * .5; m.C = m.C * (1 - w)[:, None] + srgb(BLUSH) * w[:, None]; m.T *= 1 - w
m.fur = np.clip(.92 - .60 * head * ss(.030, .060, L[:, 2]) - .62 * ear - .40 * ft + .1 * tl, .10, 1) * (1 - .8 * pink); m.ao(dist=.05, rays=30, lo=.70, sky=.14)
RB = [('root', -1, (0, 0, 0), (0, 0, 0), 0, 0), ('hips', 0, (0, .060, -.046), (0, .070, -.014), .056, 0), ('sp1', 1, (0, .070, -.014), (0, .074, .018), .052, 0), ('chest', 2, (0, .074, .018), (0, .080, .040), .046, 0), ('neck', 3, (0, .086, .044), tuple(Rx), .040, 0), ('head', 4, tuple(Rx), h((0, .048, .024)), .046, 0)]
for s, q in S: n = len(RB); E = EARS(s); RB += [('ear1' + q, 5, E[0], E[1], .014, s), ('ear2' + q, n, E[1], E[2], .013, s), ('ear3' + q, n + 1, E[2], E[3], .010, s)]
for s, q in S: n = len(RB); RB += [('fu' + q, 3, (.024 * s, .054, .048), (.024 * s, .030, .054), .016, s), ('fp' + q, n, (.024 * s, .030, .054), (.024 * s, .012, .066), .013, s)]
for s, q in S: n = len(RB); RB += [('hu' + q, 1, (.042 * s, .054, -.036), (.042 * s, .024, -.050), .026, s), ('hp' + q, n, (.042 * s, .018, -.046), (.042 * s, .013, .016), .013, s)]
RB.append(('tail', 1, (0, .066, -.082), (0, .066, -.104), .022, 0)); m.skin = skin(m, RB); O['bun'] = m; RIG['bun'] = [[n, p, *[round(float(v), 4) for v in a]] for n, p, a, e, r, sd in RB]
# ---------- faces ---------- hard little things that ride on the head
P = [Clay().ell((0, .0385, .0975), (.0092, .0064, .0052), f=lambda v: Vector((v.x * (1 + .35 * v.y), v.y, v.z)), seg=14).raw(PINK).hold(), Clay().tube([(-.0165, .0225, .0925), (-.0085, .0172, .0975), (0, .0235, .0985), (.0085, .0172, .0975), (.0165, .0225, .0925)], .00155, 6, 22).raw(LINE).hold(), Clay().tube([(0, .0335, .0995), (0, .0235, .0985)], .0013, 5, 4).raw(LINE).hold()]
for s in (-1, 1):
    for k, y in enumerate((.0305, .0255, .0205)): P.append(Clay().tube([(.024 * s, y, .088), (.055 * s, y + .004 - k * .004, .087), (.082 * s, y + .003 - k * .008, .074)], spread([.0011, .0009, .0004], 3), 4, 8).raw('#ffffff').hold())
O['catFace'] = join(P)
def eyes(x, yaw, k=1.):
    """the iris takes the colour of the animal's eyes"""
    P = []
    for s in (-1, 1):
        R = (0, yaw * s, 0); q = Euler(R, 'XYZ').to_matrix(); at = lambda a, b, c: tuple(Vector((x * s, 0, 0)) + q @ Vector((a, b, c)))
        P += [ball(at(0, 0, 0), (.0205 * k, .0232 * k, .0072), DARK, R, 16), Clay().ell(at(0, -.0012 * k, .0022), (.0180 * k, .0202 * k, .0064), R, seg=16).raw('#ffffff', 1.).hold(), ball(at(0, .0006 * k, .0046), (.0142 * k, .0172 * k, .0052), DARK, R, 16), ball(at(.0060 * k, .0080 * k, .0084), (.0054 * k, .0060 * k, .0026), '#ffffff', R, 8), ball(at(-.0058 * k, -.0078 * k, .0084), (.0028 * k, .0031 * k, .0016), '#dff1f5', R, 6)]
    return join(P)
O['catEyes'] = eyes(.0365, .36)
def happy(x, yaw, k=1.):
    P = []
    for s in (-1, 1): q = Euler((0, yaw * s, 0), 'XYZ').to_matrix(); P.append(Clay().tube([tuple(Vector((x * s, 0, 0)) + q @ Vector((.0165 * k * math.cos(a), -.004 + .0130 * k * math.sin(a), .0052))) for a in [math.pi * i / 8 for i in range(9)]], .0023, 7, 12).raw(DARK).hold())
    return join(P)
O['catHappy'] = happy(.0365, .36)
O['catMouth'] = join([ball((0, 0, 0), (.0105, .0100, .0060), '#7a2f38', seg=14), ball((0, -.0045, .0022), (.0070, .0042, .0044), '#f08d90', seg=12)])
m = Clay().tube([(.047 * math.sin(a), .0035 * math.cos(a), .040 * math.cos(a)) for a in [i / 24 * 2 * math.pi for i in range(25)]], .0058, 7, 30, caps=False).raw('#ffffff', 1.); O['collar'] = join([m, ball((0, -.0105, .0455), (.0092, .0092, .0092), '#f0c040', seg=14), ball((0, -.0155, .0490), (.0024, .0034, .0022), '#6b4a1f', seg=8)])
O['bunNose'] = join([Clay().ell((0, .0, .0), (.0074, .0054, .0044), f=lambda v: Vector((v.x * (1 + .4 * v.y), v.y, v.z)), seg=12).raw(PINK).hold(), Clay().tube([(-.0095, -.0125, -.0035), (-.0045, -.0160, -.0005), (0, -.0108, .0008), (.0045, -.0160, -.0005), (.0095, -.0125, -.0035)], .0013, 6, 16).raw(LINE).hold(), Clay().tube([(0, -.004, .0022), (0, -.0108, .0010)], .0012, 5, 4).raw(LINE).hold()] + [Clay().tube([(.014 * s, -.007 - k * .004, -.004), (.040 * s, -.005 - k * .007, -.006), (.062 * s, -.004 - k * .011, -.016)], spread([.0009, .0007, .0003], 3), 4, 8).raw('#ffffff').hold() for s in (-1, 1) for k in (0, 1)])
O['bunEyes'] = eyes(.0450, .80, .90); O['bunHappy'] = happy(.0450, .80, .88)
# ---------- packing ----------
def pack_rigged(k):
    """like clay.pack, with the bones each point follows, how much, and how long the fur is there"""
    m = O.pop(k); idx, w = m.skin; tag = np.arange(len(m.V)); q = Mesh(m.V, m.F); q.C = np.column_stack([tag / len(m.V), tag * 0, tag * 0]); q.T = m.T; q.crease = 180; P, N, C, T, F = split(q); src = np.round(C[:, 0] * len(m.V)).astype(int); lo = P.min(0); sc = (P.max(0) - lo).max(); col = np.clip(np.round(m.C[src] * 255), 0, 255).astype(np.uint8); t = np.clip(np.round(m.T[src] * 255), 0, 255).astype(np.uint8); W = np.round(w[src] * 255).astype(int); W[:, 0] += 255 - W.sum(1)
    d = b''.join([np.round((P - lo) / sc * 65535).astype('<u2').tobytes(), octa(N).tobytes(), np.column_stack([col, t]).tobytes(), idx[src].astype(np.uint8).tobytes(), W.astype(np.uint8).tobytes(), np.column_stack([np.round(m.fur[src] * 255), src * 0, src * 0, src * 0]).astype(np.uint8).tobytes(), F.astype('<u2').tobytes()])
    print(k, len(P), 'points', len(F), 'triangles', len(RIG[k]), 'bones', len(d) // 1024, 'KB'); return f"(window.MESHES = window.MESHES || []).push([{json.dumps({k: [len(P), len(F), *[round(float(x), 6) for x in lo], round(float(sc), 6), 1]}, separators=(',', ':'))}, '{base64.b64encode(d).decode()}']);\n"
if __name__ == '__main__':
    R = [pack_rigged('cat'), pack_rigged('bun')]; pack(O, '../../models/pets', 'pets'); t = open('../../models/pets.js').read(); open('../../models/pets.js', 'w').write(t + ''.join(R) + 'window.RIGS = ' + json.dumps(RIG, separators=(',', ':')) + ';\n')
