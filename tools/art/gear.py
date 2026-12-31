"""Things people hold. Each is made round the place where it is held, and the game's js/folk.js knows where the hands go (GRIPS).
Long handles run along z or y; round things stand on y."""
from clay import *
A = lambda v: np.array(v, float); O = {}; TAU = math.pi * 2
def wood(m, a='#8d5f3a'): m.colour(a); g = np.sin(m.V[:, 0] * 900 + m.V[:, 1] * 300 + m.V[:, 2] * 40) * .05; m.C *= (1 + g)[:, None]; return m
def rod(a, b, r, col, seg=8, cr=60): return Clay().tube([a, (A(a) + A(b)) / 2, b], r, seg, 5).raw(col, crease=cr)
def out(name, ms, cap): O[name] = join(ms, cap)
# hammer: the handle along z, the head strikes towards -y
h = wood(Clay().tube([(0, 0, -.05), (0, .002, .05), (0, 0, .14)], [.0088, .0078, .008], 9, 10).raw()); hd = Clay().block((0, 0, .148), (.032, .078, .034), .22).block((0, -.044, .148), (.040, .022, .042), .3).raw('#8f9aa1', crease=60); out('hammer', [h, hd.ao([h], dist=.04)], 280)
# saw: the grip upright, the blade along z with teeth down
gp = wood(Clay().tube([(0, -.030, -.006), (0, 0, 0), (0, .028, -.006), (0, .036, .022), (0, .010, .036), (0, -.026, .030), (0, -.030, -.006)], .0082, 8, 30, caps=False).raw(), '#a5673a'); n = 22; V = []; F = []
for i in range(n + 1): z = .03 + i / n * .2; V += [(0, .026 - i / n * .012, z), (0, -.026 + i / n * .014 - (.006 if i % 2 else 0), z)]
for i in range(n): a = i * 2; F += [[a, a + 1, a + 3], [a, a + 3, a + 2]]
bl = Mesh(V, F, '#cbd4d8'); b2 = bl.copy(); b2.F = b2.F[:, ::-1]; b2.V[:, 0] -= .0008; bl.V[:, 0] += .0008; out('saw', [gp.ao(dist=.03), bl.hold(), b2.hold()], 400)
# a closed book, the long side along y, and an open one with its pages towards +z
def page(m): m.C *= (1 - .06 * (np.sin(m.V[:, 1] * 1200) > .6))[:, None]; return m
bk = Clay().block((0, 0, 0), (.088, .118, .032), .12).raw(tint=1., crease=60); pg = Clay().block((.004, 0, 0), (.0885, .111, .024), .08).raw('#fbf3e0', crease=60); cl = Clay().block((0, 0, .0165), (.044, .03, .003), .3).raw('#e6b84a'); out('book', [bk, pg, cl], 240)
P = []
for s in (-1, 1):
    c = Clay().block((s * .046, 0, -.004), (.094, .124, .006), .3, (0, -s * .16, 0)).raw(tint=1., crease=60); q = Clay()
    W = 8; V = []; F = []; Zp = lambda u: .012 * math.sin(min(1, u * 1.6) * math.pi * .8) + u * .012 + .004
    for i in range(W + 1): u = i / W; V += [(s * u * .086, .057, Zp(u)), (s * u * .086, -.057, Zp(u))]
    for i in range(W): a = i * 2; F += [[a, a + 1, a + 3], [a, a + 3, a + 2]] if s > 0 else [[a, a + 3, a + 1], [a, a + 2, a + 3]]
    P += [c, Mesh(V, F, '#fff8e8').hold()]
    for r in range(6):
        y = .042 - r * .0155; e = .86 - .3 * (r == 3); V = []; F = []; K = 5
        for i in range(K + 1): u = .2 + (e - .2) * i / K; V += [(s * u * .086, y + .0021, Zp(u) + .0011), (s * u * .086, y - .0021, Zp(u) + .0011)]
        for i in range(K): a = i * 2; F += [[a, a + 1, a + 3], [a, a + 3, a + 2]] if s > 0 else [[a, a + 3, a + 1], [a, a + 2, a + 3]]
        P.append(Mesh(V, F, '#a99c86').hold())
out('obook', P, 420)
# mug: a chunky one whose handle has room for a whole fist
mg = Clay().lathe([(0, -.031), (.0245, -.031), (.0275, -.028), (.0285, -.02), (.0275, .02), (.0285, .031), (.0262, .0325), (.0242, .030), (.0236, .016), (0, .016)], 24).tube([(.024, .021, 0), (.043, .024, 0), (.0545, .016, 0), (.0555, 0, 0), (.0545, -.014, 0), (.043, -.021, 0), (.024, -.018, 0)], .0062, 8, 22).raw('#f7efdf', crease=60); cf = Clay().lathe([(.0242, .0165), (0, .0165)], 20).raw('#7a4a2c'); sr = Clay().lathe([(.0276, -.009), (.0300, -.0065), (.0300, .0065), (.0276, .009)], 24).raw(tint=1.); out('mug', [mg.ao(dist=.03), cf.hold(), sr], 460)
# basket: hangs from its hoop, which runs along z
r = Clay().lathe([(0, -.115), (.044, -.115), (.048, -.109), (.0525, -.093), (.056, -.077), (.0595, -.059), (.064, -.043), (.0635, -.038), (.057, -.041), (.054, -.052), (0, -.052)], 30).raw('#bd8a4e', crease=180); an = np.arctan2(r.V[:, 0], r.V[:, 2]); r.C *= (1 + .16 * np.sign(np.sin(an * 8 + .1)) * np.sign(np.sin(r.V[:, 1] * 200)) * (r.V[:, 1] < -.042))[:, None]; rm = Clay()
for y, q in ((-.041, .0615), (-.076, .0575), (-.109, .0495)): rm.tube([(math.sin(a) * q, y, math.cos(a) * q) for a in np.linspace(0, TAU, 17)], .005, 5, 20, caps=False)
r = join([r, rm.raw('#a87436')]); hn = Clay().tube([(0, -.045, -.063), (0, -.012, -.050), (0, 0, -.022), (0, 0, .022), (0, -.012, .050), (0, -.045, .063)], .0062, 7, 22).raw('#9c6b38'); ap = []
for x, z, c in ((-.02, -.015, '#d0433f'), (.02, -.01, '#d9573f'), (0, .02, '#e59a3c'), (-.026, .02, '#7fb04a'), (.024, .023, '#d0433f')): ap.append(Clay().ell((x, -.044, z), (.0195, .018, .0195), seg=10).raw(c))
out('basket', [r, hn, *[q.ao([r], dist=.03, lo=.6) for q in ap]], 1000)
# one good log to carry on a shoulder, along z
lg = Clay().tube([(0, 0, -.19), (.003, .001, 0), (0, 0, .19)], [.029, .031, .028], 11, 6, caps=False).raw('#7d5637'); lg.C *= (1 + .12 * np.sin(np.arctan2(lg.V[:, 1], lg.V[:, 0]) * 7 + lg.V[:, 2] * 30))[:, None]; cp = Clay().lathe([(.0285, 0), (0, 0)], 11, (0, 0, .19), rot=(math.pi / 2, 0, 0)).lathe([(.0295, 0), (0, 0)], 11, (0, 0, -.19), rot=(-math.pi / 2, 0, 0)); tw = Clay().tube([(.02, .015, .07), (.045, .035, .085)], [.009, .006], 7, 4); out('log', [lg, cp.raw('#d9ad74'), tw.raw('#7d5637')], 170)
# spear, lantern pole and bow: held at 0, upright
sp = wood(Clay().tube([(0, -.24, 0), (0, .1, .001), (0, .44, 0)], [.0085, .008, .0075], 8, 10).raw()); bl = Clay().lathe([(.004, 0), (.02, .02), (.0235, .036), (.014, .075), (0, .108)], 8, (0, .445, 0), (1, 1, .32)).raw('#cbd4d8', crease=25); bn = Clay().tube([(0, .42, 0), (0, .452, 0)], .0125, 8, 6).raw('#b0483a'); out('spear', [sp, bl, bn], 280)
b = wood(Clay().tube([(0, .21, -.075), (0, .14, .008), (0, .065, .022), (0, 0, 0), (0, -.065, .022), (0, -.14, .008), (0, -.21, -.075)], [.004, .0085, .0098, .0100, .0098, .0085, .004], 8, 30).raw(), '#8a5733'); out('bow', [b, Clay().tube([(0, -.03, .004), (0, .03, .004)], .0112, 8, 5).raw('#5a3b28')], 400)
lp = Clay().tube([(0, -.24, 0), (0, .34, 0)], .008, 8, 6).tube([(0, .335, 0), (0, .365, .018), (0, .355, .05)], .006, 7, 10).raw('#3f464d'); gl = Clay().ell((0, .285, .052), (.036, .042, .036), seg=14).raw('#ffe28a'); ca = Clay().lathe([(.012, .052), (.044, .034), (.047, .028), (.03, .028)], 14, (0, .285, .052)).lathe([(.03, -.036), (.036, -.044), (0, -.05)], 14, (0, .285, .052)).raw('#3f464d', crease=50); out('lampI', [lp, gl, ca], 420)
# shield: faces +z, the strap is behind it
s = Clay().lathe([(0, .026), (.05, .022), (.1, .01), (.128, -.002), (.13, -.008), (.1, 0), (0, .012)], 30, (0, 0, .022), rot=(math.pi / 2, 0, 0)).raw(tint=1., crease=60); rm = Clay().tube([(math.sin(a) * .13, math.cos(a) * .13, .020) for a in np.linspace(0, TAU, 25)], .0095, 7, 32, caps=False).raw('#aeb9bf'); bs = Clay().ell((0, 0, .05), (.032, .032, .018), seg=14).raw('#e6b84a'); pl = Clay().tube([(-.115, 0, .034), (0, 0, .049), (.115, 0, .034)], .0085, 6, 12).tube([(0, -.115, .034), (0, 0, .049), (0, .115, .034)], .0085, 6, 12); st = Clay().tube([(0, -.05, .026), (0, -.03, .002), (0, .03, .002), (0, .05, .026)], .006, 6, 14).raw('#5a3b28'); out('shieldI', [s, rm, bs, pl.raw('#f4ead4'), st], 640)
# cannon: along z, a grip hangs under the back and a hand goes under the front
cn = Clay().lathe([(0, -.13), (.03, -.128), (.05, -.11), (.052, -.08), (.047, -.01), (.043, .11), (.048, .15), (.055, .165), (.055, .185), (.04, .188), (.032, .175), (.03, .09), (0, .09)], 22, (0, .062, .02), rot=(math.pi / 2, 0, 0)).raw('#59626a', crease=50); rg = Clay()
for z in (-.07, .01, .1): rg.lathe([(.047, -.007), (.0545, -.005), (.0545, .005), (.047, .007)], 22, (0, .062, .02 + z), rot=(math.pi / 2, 0, 0))
gp = Clay().tube([(0, .03, 0), (0, 0, 0), (0, -.028, -.006)], .0098, 9, 7).raw('#5a3b28'); out('cannonI', [cn.ao(dist=.05), rg.raw('#e6b84a', crease=50), gp], 500)
# sack: its neck is at 0, the load hangs behind
sk = Clay().ell((0, -.105, -.135), (.095, .1, .085)).ell((.006, -.15, -.13), (.098, .066, .085)).tube([(0, -.03, -.085), (0, .004, -.03), (0, .004, .012)], [.05, .019, .0115], 14, 12).lathe([(.009, .012), (.026, .034), (.021, .036), (.005, .018)], 14, (0, .004, 0), rot=(math.pi / 2, 0, 0)).fuse(.008, 460, 4, '#c99f68', bump=lambda V: .004 * np.sin(np.arctan2(V[:, 0], V[:, 2] + .12) * 9 + V[:, 1] * 20)); out('sack', [sk.ao(dist=.06, lo=.5)], 420)
# club, like the hammer
c = Clay().tube([(0, 0, -.05), (0, 0, .05), (0, .006, .14), (0, .008, .19)], [.0105, .0112, .032, .03], 12, 22).fuse(.006, 300, 3, '#7d5435', bump=lambda V: .003 * np.sin(np.arctan2(V[:, 0], V[:, 1]) * 5 + V[:, 2] * 30)); sp = Clay()
for i in range(9): a = i * 2.4; z = .09 + (i % 5) * .026; q = Vector((0, .006, z)); d = Vector((math.cos(a), math.sin(a), 0)); rr = np.interp(z, [.05, .14, .19], [.0112, .032, .03]); sp.tube([q + d * rr * .8, q + d * (rr + .026)], [.0075, .001], 6, 4)
out('club', [c.ao(dist=.04), sp.raw('#4b3a2c')], 480)
# barbell along x, and a dumbbell along z
ba = Clay().tube([(-.39, 0, 0), (.39, 0, 0)], .0098, 9, 4, smooth=False).raw('#cbd4d8'); kn = Clay(); p1, p2, p3 = Clay(), Clay(), Clay()
for q in (1, -1):
    kn.tube([(q * .09, 0, 0), (q * .185, 0, 0)], .0104, 9, 3, smooth=False)
    for R, o, t, P in ((.118, .262, .013, p1), (.092, .292, .012, p2)): P.lathe([(.012, -t), (R - .024, -t), (R - .02, -t * .55), (R - .012, -t), (R, -t * .5), (R, t * .5), (R - .012, t), (R - .02, t * .55), (R - .024, t), (.012, t)], 28, (q * o, 0, 0), rot=(0, 0, math.pi / 2))
    p3.lathe([(.0095, -.01), (.02, -.008), (.02, .008), (.0095, .01)], 14, (q * .316, 0, 0), rot=(0, 0, math.pi / 2)); p3.lathe([(.0095, -.006), (.017, -.005), (.017, .005), (.0095, .006)], 14, (q * .240, 0, 0), rot=(0, 0, math.pi / 2))
out('bar', [ba, kn.raw('#8a949b'), p1.raw('#3b4147', crease=50).ao(dist=.05), p2.raw('#d2473f', crease=50).ao(dist=.05), p3.raw('#aeb9bf', crease=50)], 1000)
d = Clay().tube([(0, 0, -.034), (0, 0, .034)], .0098, 9, 4, smooth=False).raw('#aeb9bf'); e = Clay()
for q in (1, -1): e.lathe([(0, -.012), (.022, -.012), (.029, -.007), (.029, .007), (.022, .012), (0, .012)], 8, (0, 0, q * .045), rot=(math.pi / 2, 0, 0))
out('dumb', [d, e.raw('#3b4147', crease=30)], 260)
# pens and their cousins: the tip is at 0 and the end goes up y
out('pen', [Clay().lathe([(0, 0), (.0034, .012), (.0046, .014), (.0046, .092), (.0034, .097), (0, .098)], 8).raw(tint=1., crease=50), Clay().lathe([(0, -.0004), (.0035, .012)], 8).raw('#2b2320'), Clay().lathe([(.0047, .082), (.0051, .084), (.0051, .09), (.0047, .092)], 8).raw('#e6b84a')], 120)
out('chalk', [Clay().lathe([(0, 0), (.0046, .001), (.0052, .004), (.0052, .046), (.0042, .049), (0, .05)], 8).raw('#fdfbf3', crease=60)], 80)
out('brush', [Clay().lathe([(0, 0), (.0045, .008), (.0062, .018), (.0052, .028)], 9).raw(tint=1., crease=180), Clay().lathe([(.0052, .027), (.0058, .028), (.0050, .042), (.0044, .043)], 9).raw('#cbd4d8'), Clay().lathe([(.0044, .042), (.0052, .07), (.0032, .135), (0, .138)], 8).raw('#c98a4a', crease=180)], 170)
out('dropper', [Clay().lathe([(0, 0), (.0016, .002), (.0036, .022), (.0040, .058)], 8).raw('#dcecf2', crease=180), Clay().lathe([(.0036, .056), (.0068, .06), (.0084, .073), (.0062, .088), (0, .092)], 10).raw(tint=1., crease=180)], 130)
# glass: a flask held by its neck, and a test tube (tint is what is inside)
fg = Clay().lathe([(0, -.106), (.040, -.106), (.045, -.102), (.045, -.096), (.0385, -.075), (.0370, -.0735)], 22).raw(tint=1., crease=60); fk = Clay().lathe([(.0370, -.0735), (.0125, -.022), (.0098, -.014), (.0098, .022), (.0135, .026), (.0135, .030), (.0095, .031)], 22).raw('#e4f1f5', crease=80); fk.V *= 1; out('flask', [fg, fk, Clay().lathe([(.0365, -.0732), (0, -.0732)], 16).raw(tint=1.)], 330)
out('tube', [Clay().ell((0, -.052, 0), (.0088, .0088, .0088), seg=12).tube([(0, -.052, 0), (0, -.012, 0)], .0088, 10, 3).raw(tint=1.), Clay().tube([(0, -.012, 0), (0, .026, 0)], .0089, 10, 3).lathe([(.0088, .026), (.0112, .028), (.0112, .031), (.007, .031)], 10).raw('#e4f1f5')], 150)
# drumstick, wooden spoon, watering can, clipboard, tray, painter's palette, screwdriver, magnifying glass
out('stick', [wood(Clay().tube([(0, 0, -.04), (0, 0, .06), (0, 0, .15)], [.0068, .0062, .0042], 8, 7).raw(), '#d9ad74'), Clay().ell((0, 0, .155), (.007, .007, .009), seg=8).raw('#f4e3c4')], 110)
out('spoon', [wood(Clay().tube([(0, 0, -.045), (0, 0, .05), (0, 0, .12)], [.0085, .0075, .0065], 8, 7).raw(), '#c08a50'), wood(Clay().ell((0, 0, .145), (.017, .007, .025), seg=12).raw(), '#c08a50')], 170)
wc = Clay().lathe([(0, -.112), (.046, -.112), (.049, -.108), (.046, -.045), (.043, -.042), (.038, -.046), (0, -.05)], 22, (0, 0, .012)).tube([(0, -.095, .052), (0, -.075, .085), (0, -.035, .122)], [.012, .0095, .0085], 9, 10).lathe([(.0085, 0), (.021, .016), (.021, .02), (0, .022)], 12, (0, -.038, .120), rot=(.85, 0, 0)).raw(tint=1., crease=60); hn = Clay().tube([(0, -.045, .052), (0, -.008, .036), (0, 0, .008), (0, -.006, -.028), (0, -.04, -.052), (0, -.085, -.040)], .0078, 8, 22).raw('#5a6a70'); out('wcan', [wc.ao(dist=.04), hn], 480)
out('clip', [Clay().block((0, 0, 0), (.098, .132, .006), .3).raw('#a5673a', crease=50), Clay().block((0, -.006, .0035), (.086, .112, .003), .2).raw('#fff8e8', crease=50), Clay().block((0, .058, .006), (.036, .014, .009), .3).raw('#aeb9bf', crease=50), *[Clay().block((-.006 * (i % 2), .03 - i * .017, .0053), (.066 - .012 * (i % 2), .0038, .0006), 0).raw('#8a97a0') for i in range(5)]], 260)
out('tray', [Clay().lathe([(0, 0), (.078, 0), (.085, .008), (.082, .010), (.075, .0045), (0, .0045)], 26).raw('#7a5538', crease=60)], 220)
pa = Clay().lathe([(0, -.0035), (.066, -.0035), (.068, 0), (.066, .0035), (0, .0035)], 24, k=(1, 1, .76)).raw('#d9ad74', crease=60); dots = [Clay().ell((math.sin(a) * .045, .005, math.cos(a) * .033), (.0125, .0045, .0105), seg=8).raw(c) for a, c in zip((-2.2, -1.4, -.6, .2, 1., 1.8), ('#d2473f', '#e8a33a', '#fff6dc', '#5fa64a', '#3f6688', '#7a4bb0'))]; out('palette', [pa.hold(), *dots], 420)
out('driver', [Clay().lathe([(0, -.045), (.010, -.043), (.0115, -.035), (.0098, -.02), (.0098, .02), (.0112, .034), (.006, .04)], 10, rot=(math.pi / 2, 0, 0)).raw(tint=1., crease=60), Clay().tube([(0, 0, .038), (0, 0, .115)], [.0035, .003], 6, 3).raw('#cbd4d8')], 170)
out('lens', [Clay().tube([(0, 0, -.045), (0, 0, .045)], [.0098, .0085], 9, 4).raw('#7a5538'), Clay().tube([(math.sin(a) * .036, 0, .083 + math.cos(a) * .036) for a in np.linspace(0, TAU, 19)], .0055, 7, 22, caps=False).raw('#e6b84a'), Clay().lathe([(0, .002), (.034, .001), (.034, -.001), (0, -.002)], 16, (0, 0, .083)).raw('#cfe8ef')], 360)
