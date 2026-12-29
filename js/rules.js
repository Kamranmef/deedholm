/* Deedholm rules: all game data and logic, with no drawing and no storage.
   Everything is a plain function of (state, logs, now), so it also runs in Node (see tools/simulate.js). */
(function (root) {
'use strict';
const H = 3600e3, DAY = 24 * H;

/* ---------- Deeds and their currencies ---------- */
const KINDS = {
  workout: { cur: 'brawn', name: 'Workout', verb: 'Train', target: 300, acts: ['Push day', 'Pull day', 'Leg day', 'Full body', 'Upper body', 'Wrestling', 'Running', 'Cycling', 'Swimming', 'Conditioning', 'Stretching', 'Walk', 'Sport'], fx: ['Easy', 'Solid', 'Hard'] },
  study: { cur: 'insight', name: 'Study', verb: 'Study', target: 480, acts: ['Reading', 'Lecture', 'Revision', 'Problem set', 'Past paper', 'Flashcards', 'Coursework', 'Course video', 'Language'], fx: ['Light', 'Focused', 'Deep'] },
  project: { cur: 'craft', name: 'Project', verb: 'Build', target: 300, acts: ['New feature', 'Bug fixing', 'Design', 'Refactor', 'Write-up', 'Tests', 'Release', 'Learning a tool', 'Portfolio page'], fx: ['Tinkering', 'Steady', 'In the zone'] },
  work: { cur: 'coin', name: 'Work', verb: 'Work', target: 1200, acts: ['Shift', 'Client work', 'Tutoring', 'Freelance', 'Admin', 'Applications', 'Overtime'], fx: ['Quiet', 'Normal', 'Full on'] }
};
const KIND = Object.keys(KINDS), CURS = KIND.map(k => KINDS[k].cur);
const CUR = { brawn: { name: 'Brawn', kind: 'workout' }, insight: { name: 'Insight', kind: 'study' }, craft: { name: 'Craft', kind: 'project' }, coin: { name: 'Coin', kind: 'work' } };
const GOODS = { food: { name: 'Food', age: 1 }, timber: { name: 'Timber', age: 1 }, stone: { name: 'Stone', age: 3 }, iron: { name: 'Iron', age: 4 }, coal: { name: 'Coal', age: 5 }, power: { name: 'Power', age: 6 } };
const GOOD = Object.keys(GOODS);

const AGES = [null,
  { name: 'Ember', line: 'A fire, a few tents, and a great many plans.' },
  { name: 'Timber', line: 'Log walls, ploughed strips and the smell of sawdust.' },
  { name: 'Stone', line: 'Masonry, a mill on the stream, and the first schoolbook.' },
  { name: 'Iron', line: 'Hammers from dawn, sails on the hill, a light on the point.' },
  { name: 'Steam', line: 'Rails, brick and a timetable that is nearly accurate.' },
  { name: 'Volt', line: 'The lamps came on all at once and nobody slept.' },
  { name: 'Aurora', line: 'Quiet machines, glass gardens and a road into the sky.' }];

/* ---------- Buildings ----------
   n: how many you may own in each age. out: [good, base per hour]. cur: earning bonus per level.
   Odd levels are extended with Brawn, even levels are fitted out with Craft. */
const B = {
  hearth: { name: 'The Hearth', age: 1, size: 2, n: [1, 1, 1, 1, 1, 1, 1], fixed: 1, blurb: 'The middle of everything. While it burns, the village works.' },
  home: { name: 'Home', age: 1, size: 1, n: [3, 5, 7, 9, 11, 13, 14], likes: ['home', 'circle', 'market', 'bath', 'theatre'], role: 'Room for settlers', blurb: 'Somewhere to hang a coat. Each level makes room for more settlers.' },
  forager: { name: 'Foragers\u2019 hut', age: 1, size: 1, n: [1, 1, 2, 2, 2, 2, 2], w: 1, out: ['food', 3], likes: ['home', 'woodlot'], blurb: 'Berries, roots and strong opinions about mushrooms.' },
  woodlot: { name: 'Woodcutters', age: 1, size: 1, n: [1, 2, 2, 3, 3, 3, 3], w: 1, out: ['timber', 4], likes: ['workshop', 'store'], blurb: 'Fells, splits and stacks. Replants, too.' },
  store: { name: 'Storehouse', age: 1, tech: 'e2', size: 1, n: [1, 1, 2, 2, 3, 3, 3], role: 'Holds more goods', blurb: 'Dry, raised off the ground, and guarded by one serious cat.' },
  circle: { name: 'Story circle', age: 1, tech: 'e5', size: 1, n: [1, 1, 1, 1, 1, 1, 1], cur: { insight: .01 }, blurb: 'Where people work out what they know. Study earns more.' },
  farm: { name: 'Farm', age: 2, tech: 't1', size: 2, n: [0, 2, 3, 4, 4, 5, 5], w: 1, out: ['food', 7], likes: ['watermill', 'windmill', 'farm'], blurb: 'Strips of barley and one scarecrow who has seen things.' },
  paddock: { name: 'Paddock', age: 2, tech: 't2', size: 2, n: [0, 1, 2, 2, 3, 3, 3], w: 1, role: 'Room for livestock', blurb: 'Fenced grass. Buy animals for it with Coin.' },
  workshop: { name: 'Workshop', age: 2, tech: 't3', size: 1, n: [0, 1, 1, 1, 1, 1, 1], cur: { craft: .01 }, likes: ['woodlot', 'smithy'], blurb: 'Benches, jigs and half-finished things. Projects earn more.' },
  market: { name: 'Market', age: 2, tech: 't8', size: 1, n: [0, 1, 1, 1, 1, 1, 1], cur: { coin: .01 }, blurb: 'Awnings and haggling. Work earns more, and currencies can be bartered.' },
  jetty: { name: 'Fishing jetty', age: 2, tech: 't9', size: 1, n: [0, 1, 1, 2, 2, 2, 2], w: 1, out: ['food', 5], place: 'shore', blurb: 'Needs the shore. The fish are free; the patience is not.' },
  quarry: { name: 'Quarry', age: 3, tech: 's1', size: 1, n: [0, 0, 1, 2, 2, 2, 2], w: 2, out: ['stone', 4], likes: ['smithy', 'mine'], blurb: 'A hole that pays its way.' },
  watermill: { name: 'Watermill', age: 3, tech: 's2', size: 1, n: [0, 0, 1, 1, 1, 1, 1], w: 1, out: ['timber', 6], boost: { food: .03 }, place: 'stream', likes: ['farm', 'woodlot'], blurb: 'Needs the stream. Saws planks and lifts every farm on the island.' },
  school: { name: 'Schoolhouse', age: 3, tech: 's3', size: 1, n: [0, 0, 1, 1, 1, 1, 1], cur: { insight: .01 }, likes: ['home', 'circle'], blurb: 'One bell, two rooms, thirty questions a minute.' },
  yard: { name: 'Training yard', age: 3, tech: 's4', size: 1, n: [0, 0, 1, 1, 1, 1, 1], cur: { brawn: .01 }, likes: ['bath'], blurb: 'Sandbags, posts and a very worn mat. Workouts earn more.' },
  mine: { name: 'Mine', age: 4, tech: 'i1', size: 1, n: [0, 0, 0, 1, 1, 2, 2], w: 2, out: ['iron', 4], likes: ['smithy', 'quarry'], blurb: 'Goes down further than anyone admits.' },
  smithy: { name: 'Smithy', age: 4, tech: 'i2', size: 1, n: [0, 0, 0, 1, 1, 1, 1], w: 1, boost: { stone: .03, iron: .03 }, likes: ['mine', 'quarry'], blurb: 'Better picks, better hinges. Stone and iron come faster.' },
  windmill: { name: 'Windmill', age: 4, tech: 'i3', size: 1, n: [0, 0, 0, 1, 1, 2, 2], w: 1, out: ['food', 14], likes: ['farm'], blurb: 'Turns weather into bread.' },
  bath: { name: 'Bath house', age: 4, tech: 'i4', size: 1, n: [0, 0, 0, 1, 1, 1, 1], cur: { brawn: .01 }, likes: ['home', 'yard'], blurb: 'Hot water and an honest rest. Workouts earn more, and rest days pay a little.' },
  lighthouse: { name: 'Lighthouse', age: 4, tech: 'i7', size: 1, n: [0, 0, 0, 1, 1, 1, 1], place: 'shore', luck: .01, blurb: 'Needs the shore. Inspired deeds happen more often.' },
  colliery: { name: 'Colliery', age: 5, tech: 'c1', size: 1, n: [0, 0, 0, 0, 1, 2, 2], w: 2, out: ['coal', 5], likes: ['works', 'station'], blurb: 'Wheel at the top, dark at the bottom, tea in between.' },
  works: { name: 'Steam works', age: 5, tech: 'c2', size: 2, n: [0, 0, 0, 0, 1, 1, 1], w: 2, cur: { craft: .01 }, boost: { all: .02 }, likes: ['colliery', 'station'], blurb: 'Belts, boilers, big ideas. Projects earn more and all goods flow faster.' },
  station: { name: 'Railway station', age: 5, tech: 'c3', size: 2, n: [0, 0, 0, 0, 1, 1, 1], w: 1, cur: { coin: .01 }, likes: ['market', 'works'], blurb: 'The 8.14 has left on time once. Work earns more.' },
  uni: { name: 'University', age: 5, tech: 'c4', size: 2, n: [0, 0, 0, 0, 1, 1, 1], w: 1, cur: { insight: .01 }, likes: ['school'], blurb: 'A quad, a clock tower and an argument about the clock tower.' },
  dynamo: { name: 'Power house', age: 6, tech: 'v1', size: 1, n: [0, 0, 0, 0, 0, 1, 2], w: 2, out: ['power', 6], likes: ['colliery', 'works'], blurb: 'Hums in B flat.' },
  theatre: { name: 'Picture house', age: 6, tech: 'v2', size: 1, n: [0, 0, 0, 0, 0, 1, 1], w: 1, cur: { brawn: .005, insight: .005, craft: .005, coin: .005 }, likes: ['home', 'station'], blurb: 'Two showings a night. Everything earns a little more.' },
  greenhouse: { name: 'Glasshouse', age: 6, tech: 'v3', size: 1, n: [0, 0, 0, 0, 0, 1, 2], w: 1, out: ['food', 26], likes: ['farm', 'uni'], blurb: 'Lemons in January, and smugness all year.' },
  radio: { name: 'Radio mast', age: 6, tech: 'v4', size: 1, n: [0, 0, 0, 0, 0, 1, 1], w: 1, role: 'One more notice a day', blurb: 'The noticeboard now reads itself out. One extra notice each day.' },
  solar: { name: 'Solar grove', age: 7, tech: 'a1', size: 1, n: [0, 0, 0, 0, 0, 0, 2], w: 1, out: ['power', 12], likes: ['solar', 'greenhouse'], blurb: 'Panels that follow the sun like sunflowers, only punctual.' },
  obs: { name: 'Observatory', age: 7, tech: 'a2', size: 1, n: [0, 0, 0, 0, 0, 0, 1], w: 1, cur: { insight: .005, craft: .005 }, luck: .005, likes: ['uni'], blurb: 'For looking up. Study and projects earn more.' },
  skydock: { name: 'Sky dock', age: 7, tech: 'a3', size: 2, n: [0, 0, 0, 0, 0, 0, 1], w: 2, cur: { coin: .005, brawn: .005 }, likes: ['station'], blurb: 'Somewhere to tie up an airship. Work and workouts earn more.' },
  evertree: { name: 'The Evertree', age: 7, tech: 'a4', size: 2, n: [0, 0, 0, 0, 0, 0, 1], role: 'The last great work', blurb: 'Ten growings, each asking for all four currencies. Nobody has seen the tenth.' }
};
const BT = Object.keys(B);

const ANIMALS = {
  hen: { name: 'Hen', age: 2, n: 8, food: .5 }, sheep: { name: 'Sheep', age: 3, n: 8, food: .8 }, cow: { name: 'Cow', age: 4, n: 7, food: 1.4 },
  pony: { name: 'Pony', age: 5, n: 6, food: 1.6 }, alpaca: { name: 'Alpaca', age: 6, n: 5, food: 2.2 }, deer: { name: 'Moon deer', age: 7, n: 5, food: 3 }
};
/* Purely decorative; Coin only. */
const DECO = {
  flowers: { name: 'Flower bed', age: 1, cost: 15 }, lantern: { name: 'Lantern', age: 1, cost: 20 }, bench: { name: 'Bench', age: 2, cost: 20 }, well: { name: 'Well', age: 2, cost: 45 },
  blossom: { name: 'Blossom tree', age: 2, cost: 35 }, banner: { name: 'Banner', age: 3, cost: 40 }, fountain: { name: 'Fountain', age: 4, cost: 120 }, statue: { name: 'Statue', age: 4, cost: 160 },
  topiary: { name: 'Topiary', age: 5, cost: 90 }, kiosk: { name: 'Tea kiosk', age: 5, cost: 150 }, neon: { name: 'Neon sign', age: 6, cost: 180 }, balloon: { name: 'Tethered balloon', age: 7, cost: 400 }
};

/* ---------- Research ---------- lanes: 0 land, 1 works, 2 learning, 3 folk; c: column inside the age */
const T = {
  e1: { a: 1, l: 0, c: 0, n: 'Drying racks', fx: { good: 'food', p: .2 }, w: 1, d: 'Food comes in 20% faster.' },
  e6: { a: 1, l: 1, c: 0, n: 'Stone axes', fx: { good: 'timber', p: .2 }, w: 1, d: 'Timber comes in 20% faster.' },
  e3: { a: 1, l: 3, c: 0, n: 'Fire-keeping', fx: { hearth: 24 }, w: 1, d: 'The Hearth stays lit a day longer after each deed.' },
  e2: { a: 1, l: 1, c: 1, n: 'Storage pits', fx: { un: 'store' }, w: 1.2, r: ['e6'], d: 'Unlocks the Storehouse.' },
  e5: { a: 1, l: 2, c: 1, n: 'Storytelling', fx: { un: 'circle' }, w: 1.4, r: ['e3'], d: 'Unlocks the Story circle, which makes study earn more.' },
  e4: { a: 1, l: 0, c: 1, n: 'First clearing', fx: { ring: 1 }, w: 1.2, r: ['e1'], d: 'You can clear a wider ring of land.' },

  t1: { a: 2, l: 0, c: 0, n: 'Ploughing', fx: { un: 'farm' }, w: .7, d: 'Unlocks Farms.' },
  t9: { a: 2, l: 3, c: 0, n: 'Jetties', fx: { un: 'jetty' }, w: .8, d: 'Unlocks the Fishing jetty.' },
  t3: { a: 2, l: 1, c: 0, n: 'Joinery', fx: { un: 'workshop' }, w: .9, d: 'Unlocks the Workshop, which makes projects earn more.' },
  t2: { a: 2, l: 0, c: 1, n: 'Husbandry', fx: { un: 'paddock' }, w: 1, r: ['t1'], d: 'Unlocks Paddocks and hens.' },
  t4: { a: 2, l: 1, c: 1, n: 'Sawpits', fx: { good: 'timber', p: .25 }, w: 1, r: ['t3'], d: 'Timber comes in 25% faster.' },
  t6: { a: 2, l: 2, c: 1, n: 'Tally marks', fx: { cur: 'insight', p: .03 }, w: 1, r: ['t3'], d: 'Study earns 3% more.' },
  t8: { a: 2, l: 3, c: 1, n: 'Barter', fx: { un: 'market' }, w: 1.1, r: ['t9'], d: 'Unlocks the Market, where currencies can be swapped.' },
  t7: { a: 2, l: 0, c: 2, n: 'Second clearing', fx: { ring: 1 }, w: 1.2, r: ['t2'], d: 'You can clear a wider ring of land.' },
  t5: { a: 2, l: 3, c: 2, n: 'Longhouses', fx: { room: 1 }, w: 1.3, r: ['t8'], d: 'Every home has room for one more settler.' },

  s1: { a: 3, l: 1, c: 0, n: 'Quarrying', fx: { un: 'quarry' }, w: .5, d: 'Unlocks the Quarry. Stone-age building needs stone.' },
  s3: { a: 3, l: 2, c: 0, n: 'Letters', fx: { un: 'school' }, w: .9, d: 'Unlocks the Schoolhouse, which makes study earn more.' },
  s4: { a: 3, l: 3, c: 0, n: 'Drill', fx: { un: 'yard' }, w: .9, d: 'Unlocks the Training yard, which makes workouts earn more.' },
  s6: { a: 3, l: 0, c: 0, n: 'Sheep walks', fx: { animal: 'sheep' }, w: .9, d: 'You can buy sheep.' },
  s2: { a: 3, l: 1, c: 1, n: 'Water power', fx: { un: 'watermill' }, w: 1.1, r: ['s1'], d: 'Unlocks the Watermill for the stream.' },
  s9: { a: 3, l: 2, c: 1, n: 'Numbers', fx: { all: .1 }, w: 1.1, r: ['s3'], d: 'All goods come in 10% faster.' },
  s7: { a: 3, l: 0, c: 1, n: 'Third clearing', fx: { ring: 1 }, w: 1.1, r: ['s6'], d: 'You can clear a wider ring of land.' },
  s5: { a: 3, l: 1, c: 2, n: 'Masonry', fx: { cap: .25 }, w: 1.2, r: ['s2'], d: 'Storage holds 25% more.' },
  s8: { a: 3, l: 3, c: 2, n: 'Guilds', fx: { variety: .02 }, w: 1.4, r: ['s4', 's9'], d: 'Mixing different deeds in one day pays an extra 2% for each kind.' },

  i1: { a: 4, l: 1, c: 0, n: 'Deep digging', fx: { un: 'mine' }, w: .5, d: 'Unlocks the Mine. Iron-age building needs iron.' },
  i3: { a: 4, l: 0, c: 0, n: 'Wind power', fx: { un: 'windmill' }, w: .9, d: 'Unlocks the Windmill.' },
  i5: { a: 4, l: 2, c: 0, n: 'Star charts', fx: { cur: 'insight', p: .04 }, w: 1, d: 'Study earns 4% more.' },
  i4: { a: 4, l: 3, c: 0, n: 'Hot springs', fx: { un: 'bath' }, w: 1, d: 'Unlocks the Bath house: better workouts and better rest.' },
  i2: { a: 4, l: 1, c: 1, n: 'Smithing', fx: { un: 'smithy' }, w: 1, r: ['i1'], d: 'Unlocks the Smithy.' },
  i6: { a: 4, l: 0, c: 1, n: 'Cattle', fx: { animal: 'cow' }, w: 1, r: ['i3'], d: 'You can buy cows.' },
  i9: { a: 4, l: 2, c: 1, n: 'Printing', fx: { chest: 1 }, w: 1.2, r: ['i5'], d: 'Keepsake chests fill one deed sooner.' },
  i7: { a: 4, l: 3, c: 1, n: 'Harbour lights', fx: { un: 'lighthouse' }, w: 1.1, r: ['i4'], d: 'Unlocks the Lighthouse: inspired deeds more often.' },
  i8: { a: 4, l: 0, c: 2, n: 'Fourth clearing', fx: { ring: 1 }, w: 1.2, r: ['i6'], d: 'You can clear a wider ring of land.' },
  i10: { a: 4, l: 1, c: 2, n: 'Fine tools', fx: { cur: 'craft', p: .04 }, w: 1.3, r: ['i2'], d: 'Projects earn 4% more.' },

  c1: { a: 5, l: 1, c: 0, n: 'Coal seams', fx: { un: 'colliery' }, w: .5, d: 'Unlocks the Colliery. Steam-age building needs coal.' },
  c5: { a: 5, l: 0, c: 0, n: 'Crop rotation', fx: { good: 'food', p: .3 }, w: 1, d: 'Food comes in 30% faster.' },
  c4: { a: 5, l: 2, c: 0, n: 'Universities', fx: { un: 'uni' }, w: 1, d: 'Unlocks the University.' },
  c7: { a: 5, l: 3, c: 0, n: 'Terraces', fx: { room: 1 }, w: 1, d: 'Every home has room for one more settler.' },
  c2: { a: 5, l: 1, c: 1, n: 'Steam engines', fx: { un: 'works' }, w: 1.1, r: ['c1'], d: 'Unlocks the Steam works.' },
  c10: { a: 5, l: 0, c: 1, n: 'Pony traps', fx: { animal: 'pony' }, w: 1, r: ['c5'], d: 'You can buy ponies.' },
  c3: { a: 5, l: 3, c: 1, n: 'Railways', fx: { un: 'station' }, w: 1.1, r: ['c7', 'c2'], d: 'Unlocks the Railway station.' },
  c8: { a: 5, l: 0, c: 2, n: 'Last clearing', fx: { ring: 1 }, w: 1.2, r: ['c10'], d: 'You can clear the whole island.' },
  c6: { a: 5, l: 1, c: 2, n: 'Rolling mills', fx: { good: 'iron', p: .3 }, w: 1.1, r: ['c2'], d: 'Iron comes in 30% faster.' },
  c9: { a: 5, l: 2, c: 2, n: 'Newspapers', fx: { variety: .02 }, w: 1.3, r: ['c4'], d: 'Mixed days pay an extra 2% for each kind of deed.' },
  c11: { a: 5, l: 3, c: 2, n: 'Sports clubs', fx: { cur: 'brawn', p: .04 }, w: 1.3, r: ['c3'], d: 'Workouts earn 4% more.' },

  v1: { a: 6, l: 1, c: 0, n: 'The dynamo', fx: { un: 'dynamo' }, w: .5, d: 'Unlocks the Power house. Volt-age building needs power.' },
  v3: { a: 6, l: 0, c: 0, n: 'Glass and steel', fx: { un: 'greenhouse' }, w: 1, d: 'Unlocks the Glasshouse.' },
  v8: { a: 6, l: 2, c: 0, n: 'Laboratories', fx: { cur: 'insight', p: .05 }, w: 1.1, d: 'Study earns 5% more.' },
  v2: { a: 6, l: 3, c: 0, n: 'Moving pictures', fx: { un: 'theatre' }, w: 1.1, d: 'Unlocks the Picture house.' },
  v5: { a: 6, l: 1, c: 1, n: 'Electric tools', fx: { cur: 'craft', p: .05 }, w: 1.1, r: ['v1'], d: 'Projects earn 5% more.' },
  v9: { a: 6, l: 0, c: 1, n: 'Highland herds', fx: { animal: 'alpaca' }, w: 1, r: ['v3'], d: 'You can buy alpacas.' },
  v4: { a: 6, l: 2, c: 1, n: 'Radio', fx: { un: 'radio' }, w: 1.1, r: ['v8', 'v1'], d: 'Unlocks the Radio mast: one more notice a day.' },
  v6: { a: 6, l: 3, c: 1, n: 'Tramlines', fx: { cur: 'coin', p: .05 }, w: 1.1, r: ['v2'], d: 'Work earns 5% more.' },
  v7: { a: 6, l: 0, c: 2, n: 'Cold stores', fx: { cap: .25 }, w: 1.1, r: ['v9'], d: 'Storage holds 25% more.' },
  v10: { a: 6, l: 1, c: 2, n: 'Power grid', fx: { all: .15 }, w: 1.3, r: ['v5'], d: 'All goods come in 15% faster.' },
  v11: { a: 6, l: 3, c: 2, n: 'Leisure centre', fx: { cur: 'brawn', p: .05 }, w: 1.3, r: ['v6'], d: 'Workouts earn 5% more.' },

  a1: { a: 7, l: 0, c: 0, n: 'Solar groves', fx: { un: 'solar' }, w: .6, d: 'Unlocks Solar groves.' },
  a2: { a: 7, l: 2, c: 0, n: 'Great lenses', fx: { un: 'obs' }, w: 1, d: 'Unlocks the Observatory.' },
  a3: { a: 7, l: 3, c: 0, n: 'Lighter than air', fx: { un: 'skydock' }, w: 1, d: 'Unlocks the Sky dock.' },
  a5: { a: 7, l: 1, c: 0, n: 'Living concrete', fx: { cap: .25 }, w: 1, d: 'Storage holds 25% more.' },
  a4: { a: 7, l: 1, c: 1, n: 'The old seed', fx: { un: 'evertree' }, w: 1.6, r: ['a5', 'a1'], d: 'Unlocks the Evertree, the last great work.' },
  a6: { a: 7, l: 0, c: 1, n: 'Moonlit meadows', fx: { animal: 'deer' }, w: 1, r: ['a1'], d: 'You can buy moon deer.' },
  a7: { a: 7, l: 3, c: 2, n: 'Better footing', fx: { cur: 'brawn', p: .01 }, w: 1.1, ranks: 5, r: ['a3'], d: 'Workouts earn 1% more with each rank.' },
  a8: { a: 7, l: 2, c: 2, n: 'Longer memory', fx: { cur: 'insight', p: .01 }, w: 1.1, ranks: 5, r: ['a2'], d: 'Study earns 1% more with each rank.' },
  a9: { a: 7, l: 1, c: 2, n: 'Cleaner lines', fx: { cur: 'craft', p: .01 }, w: 1.1, ranks: 5, r: ['a4'], d: 'Projects earn 1% more with each rank.' },
  a10: { a: 7, l: 0, c: 2, n: 'Fairer prices', fx: { cur: 'coin', p: .01 }, w: 1.1, ranks: 5, r: ['a6'], d: 'Work earns 1% more with each rank.' }
};
const TT = Object.keys(T);

/* ---------- The island grid ---------- */
const N = 16, HX = 7, HY = 7;
const STREAM = [12, 12, 11, 11, 11, 11, 12, 12, 12, 12, 12, 11, 11, 12, 12, 13];
const inGrid = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
function tile(x, y) { // 'land' | 'stream' | 'sea'
  if (!inGrid(x, y)) return 'sea';
  const cx = Math.min(x, N - 1 - x), cy = Math.min(y, N - 1 - y);
  if (cx + cy < 3) return 'sea';
  if (y >= 11 && Math.abs(x - 6.5) <= 1.5 + (y - 11) * .5) return 'sea';
  if (STREAM[y] === x || (y > 0 && STREAM[y - 1] === x)) return 'stream';
  return 'land';
}
const ringOf = (x, y) => Math.max(0, Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) - 2.5); // 0..5
const near = (x, y, what) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tile(x + a, y + b) === what);

/* ---------- Budgets: one place to tune how long the game lasts ----------
   WEEKS = how many weeks each age takes someone who meets all four weekly targets (700 points each). */
const WEEKLY = 700;
const WEEKS = [0, .75, 2.6, 6.5, 12, 19, 28, 44];
const MULT = [0, 1.25, 1.35, 1.45, 1.55, 1.62, 1.7, 1.8];
const budget = a => WEEKS[a] * WEEKLY * MULT[a];
const SHARE = { brawn: { raise: .27, level: .35, ring: .1, gate: .28 }, craft: { level: .72, gate: .28 }, insight: { tech: .74, gate: .26 }, coin: { folk: .44, herd: .26, gate: .3 } };
const nice = v => { v = Math.max(5, v); const s = v < 100 ? 5 : v < 1000 ? 10 : v < 5000 ? 50 : 100; return Math.round(v / s) * s; };

const cap = (t, a) => t === 'hearth' ? a : a < B[t].age ? 0 : a >= 7 ? 10 : Math.min(10, 2 + 2 * (a - B[t].age));
const levelAge = (t, l) => { for (let a = B[t].age; a <= 7; a++) if (cap(t, a) >= l) return a; return 7; };
const nthAge = (t, n) => { for (let a = 1; a <= 7; a++) if (B[t].n[a - 1] >= n) return a; return 7; };
const homeRoom = l => 2 + Math.floor(l / 2);
const popMax = a => B.home.n[a - 1] * (homeRoom(cap('home', a)) + (a >= 2 ? 1 : 0) + (a >= 5 ? 1 : 0));
const popAge = n => { for (let a = 1; a <= 7; a++) if (popMax(a) >= n) return a; return 7; };
const herdMax = () => 3 * 13;

const U = {}; // unit prices per weight, solved once from the budgets
for (let a = 1; a <= 7; a++) {
  let raise = 0, odd = 0, even = 0, tech = 0;
  for (const t of BT) {
    if (B[t].fixed || t === 'evertree') continue;
    const have = B[t].n[a - 1], before = a > 1 ? B[t].n[a - 2] : 0;
    raise += (have - before) * (B[t].size === 2 ? 1.6 : 1);
    for (let l = 2; l <= 10; l++) if (levelAge(t, l) === a) { const w = have * (1 + .08 * l) * (B[t].size === 2 ? 1.4 : 1); l % 2 ? odd += w : even += w; }
  }
  for (const k of TT) if (T[k].a === a) for (let r = 1; r <= (T[k].ranks || 1); r++) tech += T[k].w * (1 + .3 * (r - 1));
  const folk = popMax(a) - (a > 1 ? popMax(a - 1) : 0), herd = Object.values(ANIMALS).filter(x => x.age === a).reduce((s, x) => s + x.n, 0);
  const b = budget(a), noOdd = odd === 0;
  U[a] = {
    raise: b * (SHARE.brawn.raise + (noOdd ? SHARE.brawn.level : 0) + (a > 5 ? SHARE.brawn.ring : 0)) / raise,
    odd: noOdd ? 0 : b * SHARE.brawn.level / odd, even: b * SHARE.craft.level / even, tech: b * SHARE.insight.tech / tech,
    ring: a <= 5 ? b * SHARE.brawn.ring : 0, folk: b * (SHARE.coin.folk + (herd ? 0 : SHARE.coin.herd)) / folk, herd: herd ? b * SHARE.coin.herd / herd : 0
  };
}
const lvMul = l => 1 + .35 * (l - 1);
/* Reference output of a well-run village in each age. Goods prices and storage are set in "hours" of this. */
const REF = [null];
for (let a = 1; a <= 7; a++) {
  const r = {};
  for (const g of GOOD) r[g] = 0;
  for (const t of BT) if (B[t].out && B[t].n[a - 1]) r[B[t].out[0]] += B[t].n[a - 1] * B[t].out[1] * lvMul(Math.max(1, Math.round(cap(t, a) * .6)));
  REF.push(r);
}
/* halfway between the last age's output and this one's, so a new age never opens with a wait */
const mid = (a, g) => a > 1 && REF[a - 1][g] ? Math.sqrt(REF[a][g] * REF[a - 1][g]) : REF[a][g] * .8;
const goodsFor = (a, hrs) => { const pick = [null, ['timber'], ['timber', 'food'], ['timber', 'stone'], ['stone', 'iron'], ['iron', 'coal'], ['stone', 'power'], ['iron', 'power']][a], o = {}; for (const g of pick) o[g] = nice(mid(a, g) * hrs / (pick.length > 1 ? 1.4 : 1)); return o; };
/* the first building of a new good must not itself need that good */
const starter = { woodlot: 'timber', quarry: 'stone', mine: 'iron', colliery: 'coal', dynamo: 'power' };

const cost = {
  raise(t, n) { const a = Math.max(B[t].age, nthAge(t, n)); if (t === 'evertree') return cost.tree(1); const c = { brawn: nice(U[a].raise * (B[t].size === 2 ? 1.6 : 1)) }, g = goodsFor(a, a === 1 ? 3 : 9); if (starter[t] && n === 1) { delete g[starter[t]]; if (!Object.keys(g).length && t !== 'woodlot') g.timber = nice(REF[a].timber * 4); } return { ...c, ...g }; },
  level(t, l) { if (t === 'evertree') return cost.tree(l); const a = levelAge(t, l), w = (1 + .08 * l) * (B[t].size === 2 ? 1.4 : 1); const g = goodsFor(a, a === 1 ? 2.5 : 8); if (starter[t] && a === B[t].age) delete g[starter[t]]; return l % 2 ? { brawn: nice(U[a].odd * w), ...g } : { craft: nice(U[a].even * w), ...g }; },
  tree(l) { const c = {}, w = l / 55; for (const k of CURS) c[k] = nice(budget(7) * SHARE[k].gate * w); return c; },
  ring(r) { return { brawn: nice(U[Math.min(5, r)].ring), timber: nice(mid(Math.min(5, r), 'timber') * 5) }; },
  folk(n) { const a = popAge(n); return { coin: nice(U[a].folk), food: nice(mid(a, 'food') * (a > 1 ? 4 : 2)) }; },
  herd(k) { const a = ANIMALS[k].age; return { coin: nice(U[a].herd), food: nice(mid(a, 'food') * 6) }; },
  tech(id, rank) { const t = T[id]; return nice(U[t.a].tech * t.w * (1 + .3 * ((rank || 1) - 1))); },
  gate(a) { const c = {}; for (const k of CURS) c[k] = nice(budget(a) * SHARE[k].gate); return c; },
  feast(a) { return { food: nice(REF[a].food * 6) }; }
};

/* ---------- Dates ---------- */
const pad = n => String(n).padStart(2, '0');
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const weekKey = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayKey(d); };
const addDays = (k, n) => { const d = new Date(fromKey(k)); d.setDate(d.getDate() + n); return dayKey(d); };

/* seeded random, so a day's notices are the same on every device */
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => { let a = typeof seed === 'string' ? hash(seed) : seed; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* ---------- State ---------- */
function fresh(now) {
  return {
    v: 1, rev: 0, name: '', born: now, targets: Object.fromEntries(KIND.map(k => [k, KINDS[k].target])),
    spent: { brawn: 0, insight: 0, craft: 0, coin: 0 }, bonus: { brawn: 130, insight: 60, craft: 80, coin: 110 },
    goods: { food: 30, timber: 40, stone: 0, iron: 0, coal: 0, power: 0 }, goodsAt: now,
    age: 1, gate: { brawn: 0, insight: 0, craft: 0, coin: 0 }, land: 0,
    b: [{ i: 1, t: 'hearth', x: HX, y: HY, l: 1, r: 0 }], next: 2, deco: [], pop: 0, herd: {}, tech: {}, pour: {}, focus: null,
    ks: {}, marks: 0, chests: 0, pity: 0, chestN: 0, lit: now + 3 * DAY, boost: {}, rest: {}, notices: null, week: null, visit: null, today: null, custom: {}, flags: {}, best: {}
  };
}

function mods(S) { // every permanent bonus, summed once
  const m = { cur: { brawn: 0, insight: 0, craft: 0, coin: 0 }, good: { food: 0, timber: 0, stone: 0, iron: 0, coal: 0, power: 0 }, all: 0, cap: 0, room: 0, ring: 0, hearth: 72, luck: .1, variety: .05, chest: 8, notice: 3, animals: { hen: 1 } };
  for (const id in S.tech) {
    const r = S.tech[id], f = T[id] && T[id].fx; if (!f || !r) continue;
    if (f.cur) m.cur[f.cur] += f.p * r; else if (f.good) m.good[f.good] += f.p; else if (f.all) m.all += f.all;
    if (f.cap) m.cap += f.cap; if (f.room) m.room += f.room; if (f.ring) m.ring += f.ring; if (f.hearth) m.hearth += f.hearth;
    if (f.variety) m.variety += f.variety; if (f.chest) m.chest -= f.chest; if (f.animal) m.animals[f.animal] = 1;
  }
  for (const b of S.b) {
    const d = B[b.t]; if (!d) continue;
    for (const c in d.cur || {}) m.cur[c] += d.cur[c] * b.l;
    for (const g in d.boost || {}) g === 'all' ? m.all += d.boost[g] * b.l : m.good[g] += d.boost[g] * b.l;
    if (d.luck) m.luck += d.luck * b.l; if (b.t === 'radio') m.notice = 4;
  }
  const C = root.CONTENT; if (C) for (const k of C.keepsakes) {
    const s = S.ks[k.id]; if (!s) continue; const p = { common: .004, uncommon: .006, rare: .01, epic: .02 }[k.rarity] * (1 + .5 * (s - 1));
    if (m.cur[k.set] !== undefined) m.cur[k.set] += p; else if (k.set === 'goods') m.all += p * 2; else if (k.set === 'store') m.cap += p * 3; else if (k.set === 'luck') m.luck += p * .6; else if (k.set === 'hearth') m.hearth += p * 400;
  }
  return m;
}
const tilesOf = b => { const s = B[b.t] ? B[b.t].size : 1, o = []; for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) o.push([b.x + i, b.y + j]); return o; };
function occupancy(S, skip) { const m = {}; for (const b of S.b) if (b.i !== skip) for (const [x, y] of tilesOf(b)) m[x + ',' + y] = b; for (const d of S.deco) if (d.i !== skip) m[d.x + ',' + d.y] = d; return m; }
function neighbours(S, b, occ) {
  occ = occ || occupancy(S); const own = new Set(tilesOf(b).map(String)), seen = new Set(), o = [];
  for (const [x, y] of tilesOf(b)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = [x + dx, y + dy]; if (own.has(String(k))) continue; const q = occ[k[0] + ',' + k[1]]; if (q && q.i !== b.i && !seen.has(q.i)) { seen.add(q.i); o.push(q); } }
  return o;
}
const liked = (S, b, occ) => Math.min(3, neighbours(S, b, occ).filter(q => (B[b.t].likes || []).includes(q.t)).length);
const workers = b => { const w = B[b.t] && B[b.t].w; return w ? w + (b.l >= 5 ? 1 : 0) + (b.l >= 9 ? 1 : 0) : 0; };
const popCap = (S, m) => { m = m || mods(S); return S.b.filter(b => b.t === 'home').reduce((s, b) => s + homeRoom(b.l) + m.room, 0); };
const herdCap = S => S.b.filter(b => b.t === 'paddock').reduce((s, b) => s + 3 + b.l, 0);
const herdSize = S => Object.values(S.herd).reduce((a, b) => a + b, 0);

function rates(S) { // goods per hour while the Hearth is lit
  const m = mods(S), occ = occupancy(S), need = S.b.reduce((s, b) => s + workers(b), 0), staff = need ? Math.min(1, S.pop / need) : 1;
  const per = {}, by = {}; for (const g of GOOD) per[g] = 0;
  for (const g of GOOD) if (GOODS[g].age <= S.age) per[g] += REF[S.age][g] * .12; // the Hearth folk always gather a little, so nobody can get stuck
  for (const b of S.b) { const d = B[b.t]; if (!d || !d.out) continue; const [g, base] = d.out, v = base * lvMul(b.l) * (.25 + .75 * staff) * (1 + .1 * liked(S, b, occ)) * (1 + m.good[g] + m.all); per[g] += v; by[b.i] = { g, v }; }
  for (const k in S.herd) per.food += S.herd[k] * ANIMALS[k].food * (1 + m.good.food + m.all) * (1 + .15 * S.age);
  return { per, by, staff, need };
}
function caps(S) { const m = mods(S), hrs = (10 + 1.2 * S.b.filter(b => b.t === 'store').reduce((s, b) => s + b.l, 0)) * (1 + m.cap), o = {}; for (const g of GOOD) o[g] = GOODS[g].age > S.age ? 0 : Math.round(REF[S.age][g] * hrs); return o; }
function tick(S, now) { // goods are only made while the Hearth is lit, and only up to storage
  const end = Math.min(now, S.lit), hrs = Math.max(0, (end - S.goodsAt) / H), got = {};
  if (hrs > 0) { const r = rates(S).per, c = caps(S); for (const g of GOOD) { const was = S.goods[g], v = Math.max(was, Math.min(c[g], was + r[g] * hrs)); got[g] = v - was; S.goods[g] = v; } }
  S.goodsAt = Math.max(S.goodsAt, now); return got;
}
const live = logs => logs.filter(l => !l.del);
function balance(S, logs) { const o = {}; for (const c of CURS) o[c] = S.bonus[c] - S.spent[c]; for (const l of logs) if (!l.del) o[KINDS[l.k].cur] += l.e; for (const c of CURS) o[c] = Math.round(o[c]); return o; }
const wallet = (S, logs) => ({ ...S.goods, ...balance(S, logs) });
const canPay = (S, logs, c) => { const w = wallet(S, logs); return Object.keys(c).every(k => w[k] + 1e-6 >= c[k]); };
const lacking = (S, logs, c) => { const w = wallet(S, logs); return Object.keys(c).filter(k => w[k] + 1e-6 < c[k]); };
function pay(S, c) { for (const k in c) if (k in S.spent) S.spent[k] += c[k]; else S.goods[k] -= c[k]; }

/* ---------- Logging ---------- */
function weekStats(S, logs, wk) { const o = {}; for (const k of KIND) o[k] = { min: 0, base: 0, days: new Set() }; for (const l of logs) if (!l.del && weekKey(fromKey(l.d)) === wk) { o[l.k].min += l.m; o[l.k].base += l.b; o[l.k].days.add(l.d); } return o; }
function rhythm(logs, now) { // consecutive steady weeks; a quiet week halves it instead of wiping it
  const days = {}; for (const l of logs) if (!l.del) { const w = weekKey(fromKey(l.d)); (days[w] = days[w] || new Set()).add(l.d); }
  const ws = Object.keys(days).sort(); if (!ws.length) return 0; let r = 0; const cur = weekKey(now);
  for (let w = ws[0]; w < cur; w = addDays(w, 7)) r = days[w] && days[w].size >= 3 ? Math.min(10, r + 1) : Math.floor(r / 2);
  if (days[cur] && days[cur].size >= 3) r = Math.min(10, r + 1); return r;
}
const FOCUS = [.85, 1, 1.15];
function baseFor(S, logs, d) { // points before bonuses, with gentle tapers
  const rate = WEEKLY / S.targets[d.k], wk = weekKey(fromKey(d.d)), others = live(logs).filter(l => l.k === d.k && l.id !== d.id);
  let mins = d.m; if (d.k === 'workout') { const done = others.filter(l => l.d === d.d).reduce((s, l) => s + l.m, 0), full = Math.max(0, Math.min(mins, 180 - done)); mins = full + (mins - full) * .25; }
  const raw = mins * rate * FOCUS[d.f], sofar = others.filter(l => weekKey(fromKey(l.d)) === wk).reduce((s, l) => s + l.b, 0), room = Math.max(0, WEEKLY * 1.5 - sofar), full = Math.min(raw, room);
  return full + (raw - full) * .4;
}
function bonuses(S, logs, d, now) {
  const m = mods(S), cur = KINDS[d.k].cur, kinds = new Set(live(logs).filter(l => l.d === d.d && l.id !== d.id).map(l => l.k)); kinds.add(d.k);
  const p = []; if (m.cur[cur] > 0) p.push(['Village', m.cur[cur]]); if (kinds.size > 1) p.push([kinds.size + ' kinds today', m.variety * (kinds.size - 1)]);
  const r = rhythm(logs, now); if (r) p.push(['Steady weeks', r * .01]); if (S.boost.feast) p.push(['Feast', .1]); if (S.boost[d.k]) p.push(['Visitor\u2019s tip', .15]);
  return p;
}
const oneRM = (r, kg) => kg > 0 ? kg * (1 + Math.min(r, 20) / 30) : r;
function bests(logs, before) { const o = {}; for (const l of logs) if (!l.del && l.x && l.id !== before) for (const e of l.x) { const k = e.e.trim().toLowerCase(); for (const [r, kg] of e.s) if (r > 0) { const v = oneRM(r, kg); if (!o[k] || v > o[k].v) o[k] = { v, r, kg, d: l.d, e: e.e }; } } return o; }
function addLog(S, logs, d, now, rand) {
  rand = rand || Math.random; tick(S, now); roll(S, now);
  const log = { id: d.id || now.toString(36) + Math.floor(rand() * 1296).toString(36), k: d.k, a: d.a, m: Math.max(1, Math.round(d.m)), f: d.f, d: d.d, t: d.t || now, n: d.n || '', x: d.x || null, amt: d.amt || 0 };
  const parts = bonuses(S, logs, log, now), m = mods(S), inspired = rand() < m.luck, wasCold = now > S.lit;
  const old = bests(logs), fresh = bests([log]), prs = Object.keys(fresh).filter(k => old[k] && fresh[k].v > old[k].v + 1e-6).map(k => ({ e: fresh[k].e, was: old[k], now: fresh[k] }));
  log.b = Math.round(baseFor(S, logs, log)); log.q = 1 + parts.reduce((s, p) => s + p[1], 0); if (inspired) log.q *= 1.5; if (prs.length) { log.q += Math.min(.2, .1 * prs.length); parts.push(['Personal best', Math.min(.2, .1 * prs.length)]); }
  log.e = Math.max(1, Math.round(log.b * log.q)); logs.push(log);
  delete S.boost.feast; delete S.boost[d.k];
  S.lit = Math.max(S.lit, now + m.hearth * H); S.goodsAt = now;
  let chest = false; S.marks++; if (S.marks >= m.chest) { S.marks = 0; S.chests++; chest = true; }
  S.today.kinds = 1; return { log, parts, inspired, prs, chest, wasCold };
}
function editLog(S, logs, id, ch) { const l = logs.find(x => x.id === id); if (!l) return null; Object.assign(l, ch); l.b = Math.round(baseFor(S, logs, l)); l.e = Math.max(1, Math.round(l.b * l.q)); return l; }
function restDay(S, now) { roll(S, now); const k = dayKey(now); if (S.rest[k]) return 0; const wk = weekKey(now), n = Object.keys(S.rest).filter(d => weekKey(fromKey(d)) === wk).length; if (n >= 3) return -1; tick(S, now); S.rest[k] = 1; S.lit = Math.max(S.lit, now + 48 * H); S.goodsAt = now; const bath = S.b.find(b => b.t === 'bath'), v = 10 + (bath ? 2 * bath.l : 0); S.bonus.brawn += v; return v; }

/* ---------- Daily and weekly ---------- */
const NOTICES = [
  { id: 'w30', g: 0, c: 'brawn', t: 'Train for at least 30 minutes', k: (D) => D.min.workout >= 30 },
  { id: 'wset', g: 0, c: 'brawn', t: 'Log a workout with three or more exercises', k: D => D.logs.some(l => l.k === 'workout' && l.x && l.x.length >= 3) },
  { id: 'wflex', g: 0, c: 'brawn', t: 'Do some stretching or take a walk', k: D => D.logs.some(l => l.k === 'workout' && /stretch|mobility|walk|yoga/i.test(l.a)) },
  { id: 's25', g: 0, c: 'insight', t: 'One study sitting of 25 minutes or more', k: D => D.logs.some(l => l.k === 'study' && l.m >= 25) },
  { id: 's60', g: 0, c: 'insight', t: 'Study for an hour in total', k: D => D.min.study >= 60 },
  { id: 'snote', g: 0, c: 'insight', t: 'Log study with a note on what stuck', k: D => D.logs.some(l => l.k === 'study' && l.n.trim().length > 5) },
  { id: 'p30', g: 0, c: 'craft', t: 'Put 30 minutes into a project', k: D => D.min.project >= 30 },
  { id: 'pship', g: 0, c: 'craft', t: 'Log project time and note what you shipped', k: D => D.logs.some(l => l.k === 'project' && l.n.trim().length > 5) },
  { id: 'k1', g: 0, c: 'coin', t: 'Log any paid work, or an application', k: D => D.min.work > 0 },
  { id: 'any1', g: 1, c: null, t: 'Log any deed at all', k: D => D.logs.length >= 1 },
  { id: 'any2', g: 1, c: null, t: 'Log two different kinds of deed', k: D => D.kinds >= 2 },
  { id: 'any3', g: 1, c: null, t: 'Log three deeds of any kind', k: D => D.logs.length >= 3 },
  { id: 'long', g: 1, c: null, t: 'Log a deed of 45 minutes or more', k: D => D.logs.some(l => l.m >= 45) },
  { id: 'build', g: 2, c: 'brawn', t: 'Raise or improve a building', k: D => D.S.today.built > 0 },
  { id: 'settle', g: 2, c: 'coin', t: 'Welcome a settler or an animal', k: D => D.S.today.settled > 0 },
  { id: 'pour', g: 2, c: 'insight', t: 'Pour Insight into research', k: D => D.S.today.poured > 0 },
  { id: 'feast', g: 2, c: 'craft', t: 'Hold a feast at the Hearth', k: D => D.S.today.feast > 0 },
  { id: 'visit', g: 2, c: 'coin', t: 'Hear out today\u2019s visitor', k: D => D.S.visit && D.S.visit.done }
];
const NOTE = Object.fromEntries(NOTICES.map(n => [n.id, n]));
const NOTICE_PAY = 25;
function roll(S, now) { // new day, new week
  const day = dayKey(now), wk = weekKey(now); let changed = false;
  if (!S.today || S.today.day !== day) { S.today = { day, built: 0, settled: 0, poured: 0, feast: 0 }; changed = true; }
  if (!S.week || S.week.key !== wk) { S.week = { key: wk, got: {}, fest: 0 }; changed = true; }
  if (!S.notices || S.notices.day !== day) {
    const r = rng(day + '|' + S.born), pool = g => NOTICES.filter(n => n.g === g), pick = (a, not) => { const c = a.filter(n => !not.includes(n.id)); return c[Math.floor(r() * c.length)].id; };
    const l = [pick(pool(0), []), pick(pool(1), [])]; l.push(pick(pool(2), [])); if (mods(S).notice > 3) { const one = NOTE[l[0]].c; l.push(pick(pool(0).filter(n => n.c !== one), l)); }
    S.notices = { day, list: l.map(id => ({ id, got: 0 })), swap: 1, cur: CURS[Math.floor(r() * 4)] }; changed = true;
  }
  if (!S.visit || S.visit.day !== day) { const C = root.CONTENT; if (C) { const r = rng('v' + day + S.born), last = S.visit && S.visit.id, c = C.visitors.filter(v => v.minAge <= S.age && v.id !== last); S.visit = { day, id: c[Math.floor(r() * c.length)].id, done: 0 }; changed = true; } }
  return changed;
}
function dayInfo(S, logs, now) { const d = dayKey(now), ls = live(logs).filter(l => l.d === d), min = {}; for (const k of KIND) min[k] = ls.filter(l => l.k === k).reduce((s, l) => s + l.m, 0); return { S, logs: ls, min, kinds: new Set(ls.map(l => l.k)).size }; }
const noticeDone = (S, logs, now, n) => !!NOTE[n.id].k(dayInfo(S, logs, now));
const noticeCur = (S, n) => NOTE[n.id].c || S.notices.cur;
function claimNotice(S, logs, now, i) { const n = S.notices.list[i]; if (!n || n.got || !noticeDone(S, logs, now, n)) return null; n.got = 1; const c = noticeCur(S, n); S.bonus[c] += NOTICE_PAY; return { cur: c, v: NOTICE_PAY }; }
function swapNotice(S, i) { const l = S.notices.list, n = l[i]; if (!n || n.got || !S.notices.swap) return false; const g = NOTE[n.id].g, c = NOTICES.filter(x => x.g === g && !l.some(y => y.id === x.id)); l[i] = { id: c[Math.floor(Math.random() * c.length)].id, got: 0 }; S.notices.swap = 0; return true; }
const WEEK_PAY = 60, FEST_PAY = 100;
function claimWeek(S, logs, now, k) { roll(S, now); const w = weekStats(S, logs, S.week.key); if (S.week.got[k] || w[k].min < S.targets[k]) return null; S.week.got[k] = 1; const c = KINDS[k].cur; S.bonus[c] += WEEK_PAY; return { cur: c, v: WEEK_PAY }; }
function claimFestival(S, logs, now) { if (S.week.fest || !KIND.every(k => S.week.got[k])) return false; S.week.fest = 1; for (const c of CURS) S.bonus[c] += FEST_PAY; S.chests++; S.flags.fests = (S.flags.fests || 0) + 1; return true; }

/* ---------- Village actions: each returns an error string, or '' when it worked ---------- */
const owned = (S, t) => S.b.filter(b => b.t === t).length;
const unlocked = (S, t) => S.age >= B[t].age && (!B[t].tech || S.tech[B[t].tech]);
function canPlace(S, t, x, y, skip) {
  const size = B[t] ? B[t].size : 1, occ = occupancy(S, skip), ts = []; for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) ts.push([x + i, y + j]);
  for (const [a, b] of ts) { if (tile(a, b) !== 'land') return 'That is water.'; if (ringOf(a, b) > S.land) return 'That land has not been cleared yet.'; if (occ[a + ',' + b]) return 'Something is already there.'; if (a >= HX - 1 && a <= HX + 2 && b >= HY - 1 && b <= HY + 2) return 'Keep the ring around the Hearth clear.'; }
  const p = B[t] && B[t].place; if (p === 'shore' && !ts.some(([a, b]) => near(a, b, 'sea'))) return 'This needs a spot by the sea.'; if (p === 'stream' && !ts.some(([a, b]) => near(a, b, 'stream'))) return 'This needs a spot beside the stream.';
  return '';
}
function spotFor(S, t) { // best free spot, preferring liked neighbours, then closeness to the Hearth
  let best = null; const occ = occupancy(S); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!canPlace(S, t, x, y)) {
    const d = Math.hypot(x - 7.5, y - 7.5), likes = B[t] ? liked(S, { i: -1, t, x, y }, occ) : 0, crowd = B[t] ? neighbours(S, { i: -1, t, x, y }, occ).length : 0, s = Math.min(2, likes) * 2.2 - d - crowd * 1.15 - (B[t] && !B[t].place && near(x, y, 'stream') ? 2 : 0); if (!best || s > best.s) best = { x, y, s };
  } return best;
}
function raise(S, logs, t, x, y, now) {
  tick(S, now); roll(S, now); if (!unlocked(S, t)) return 'Not unlocked yet.'; const n = owned(S, t); if (n >= B[t].n[S.age - 1]) return 'You have as many as this age allows.';
  const e = canPlace(S, t, x, y); if (e) return e; const c = cost.raise(t, n + 1); if (!canPay(S, logs, c)) return 'Not enough yet.';
  pay(S, c); S.b.push({ i: S.next++, t, x, y, l: 1, r: null }); S.today.built++; return '';
}
function improve(S, logs, i, now) { tick(S, now); roll(S, now); const b = S.b.find(q => q.i === i); if (!b || b.t === 'hearth') return 'Nothing to improve.'; if (b.l >= cap(b.t, S.age)) return S.age < 7 ? 'The next age unlocks more levels.' : 'Fully built.'; const c = cost.level(b.t, b.l + 1); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); b.l++; S.today.built++; return ''; }
function move(S, i, x, y) { const b = S.b.find(q => q.i === i) || S.deco.find(q => q.i === i); if (!b || b.t === 'hearth') return 'That stays put.'; const e = canPlace(S, b.t, x, y, i); if (e) return e; b.x = x; b.y = y; return ''; }
function buyDeco(S, logs, t, x, y, now) { const c = { coin: DECO[t].cost }; if (S.age < DECO[t].age) return 'Not unlocked yet.'; if (S.deco.length >= 60) return 'That is plenty of decoration.'; const e = canPlace(S, t, x, y); if (e) return e; if (!canPay(S, logs, c)) return 'Not enough Coin yet.'; pay(S, c); S.deco.push({ i: S.next++, t, x, y }); return ''; }
function removeDeco(S, i) { const d = S.deco.find(q => q.i === i); if (!d) return; S.deco = S.deco.filter(q => q.i !== i); S.bonus.coin += Math.round(DECO[d.t].cost / 2); }
function settle(S, logs, now) { tick(S, now); roll(S, now); if (S.pop >= popCap(S)) return 'No spare beds. Raise or improve a home first.'; const c = cost.folk(S.pop + 1); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.pop++; S.today.settled++; return ''; }
function buyAnimal(S, logs, k, now) { tick(S, now); roll(S, now); if (!mods(S).animals[k] || S.age < ANIMALS[k].age) return 'Not unlocked yet.'; if ((S.herd[k] || 0) >= ANIMALS[k].n) return 'The herd is full.'; if (herdSize(S) >= herdCap(S)) return 'No room. Raise or improve a paddock first.'; const c = cost.herd(k); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.herd[k] = (S.herd[k] || 0) + 1; S.today.settled++; return ''; }
function clearLand(S, logs, now) { tick(S, now); roll(S, now); if (S.land >= 5) return 'The whole island is yours.'; if (S.land >= mods(S).ring) return 'Research the next clearing first.'; const c = cost.ring(S.land + 1); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.land++; S.today.built++; return ''; }
const techRank = (S, id) => S.tech[id] || 0, techFull = (S, id) => techRank(S, id) >= (T[id].ranks || 1);
const techOpen = (S, id) => T[id].a <= S.age && (T[id].r || []).every(q => techRank(S, q) > 0) && !techFull(S, id);
function pourTech(S, logs, id, amt, now) { // Insight flows into a study a bit at a time; returns {done, put}
  roll(S, now); if (!techOpen(S, id)) return { err: 'Not open yet.' }; const need = cost.tech(id, techRank(S, id) + 1) - (S.pour[id] || 0), have = balance(S, logs).insight, put = Math.min(need, have, amt); if (put <= 0) return { err: 'No Insight to pour. Log some study first.' };
  tick(S, now); S.spent.insight += put; S.pour[id] = (S.pour[id] || 0) + put; S.today.poured++; if (put >= need - .01) { S.tech[id] = techRank(S, id) + 1; delete S.pour[id]; if (S.focus === id) S.focus = null; return { done: true, put }; } S.focus = id; return { put };
}
const ageTech = (S, a) => TT.filter(k => T[k].a === a), GATE_TECH = a => Math.ceil(TT.filter(k => T[k].a === a).length * .65), GATE_POP = a => Math.ceil(popMax(a) * .5);
function gateInfo(S) { const a = S.age; if (a >= 7) return null; const c = cost.gate(a), tech = ageTech(S, a).filter(k => techRank(S, k)).length; return { cost: c, got: S.gate, tech, techNeed: GATE_TECH(a), pop: S.pop, popNeed: GATE_POP(a), full: CURS.every(k => S.gate[k] >= c[k]), ready: CURS.every(k => S.gate[k] >= c[k]) && tech >= GATE_TECH(a) && S.pop >= GATE_POP(a) }; }
function pourGate(S, logs, cur, amt, now) { const g = gateInfo(S); if (!g) return 0; const put = Math.max(0, Math.min(g.cost[cur] - S.gate[cur], balance(S, logs)[cur], amt)); S.gate[cur] += put; S.spent[cur] += put; return put; }
function advance(S, now) { const g = gateInfo(S); if (!g || !g.ready) return false; tick(S, now); S.age++; S.gate = { brawn: 0, insight: 0, craft: 0, coin: 0 }; S.b[0].l = S.age; S.chests++; S.flags['age' + S.age] = now; return true; }
function feast(S, logs, now) { tick(S, now); roll(S, now); if (S.today.feast) return 'One feast a day is plenty.'; const c = cost.feast(S.age); if (!canPay(S, logs, c)) return 'Not enough food yet.'; pay(S, c); S.today.feast = 1; S.boost.feast = 1; return ''; }
const barterRate = S => { const b = S.b.find(q => q.t === 'market'); return b ? 3.05 - .05 * b.l : 0; };
function barter(S, logs, from, to, amt) { const r = barterRate(S); if (!r) return 'Raise a market first.'; if (from === to || amt <= 0) return 'Pick two different currencies.'; if (balance(S, logs)[from] < amt) return 'Not enough to swap.'; S.spent[from] += amt; S.bonus[to] += Math.floor(amt / r); return ''; }
function openChest(S, now, rand) {
  rand = rand || Math.random; if (S.chests < 1) return null; S.chests--; S.chestN++; S.pity++;
  const u = rand(), rar = S.pity >= 10 ? (rand() < .25 ? 'epic' : 'rare') : u < .04 ? 'epic' : u < .15 ? 'rare' : u < .43 ? 'uncommon' : 'common'; if (rar === 'rare' || rar === 'epic') S.pity = 0;
  const pool = root.CONTENT.keepsakes.filter(k => k.rarity === rar), left = pool.filter(k => !S.ks[k.id]), from = left.length && rand() < .3 ? left : pool, k = from[Math.floor(rand() * from.length)], had = S.ks[k.id] || 0;
  const cur = CURS[Math.floor(rand() * 4)], v = had >= 3 ? 60 : 15 + Math.floor(rand() * 4) * 5; if (had < 3) S.ks[k.id] = had + 1; S.bonus[cur] += v;
  return { k, stars: Math.min(3, had + 1), isNew: !had, max: had >= 3, cur, v };
}
function applyFx(S, fx, now) { tick(S, now); const o = []; if (fx.good && fx.hrs) { const g = GOODS[fx.good].age <= S.age ? fx.good : 'timber', v = nice(Math.max(3, REF[S.age][g] * Math.abs(fx.hrs))) * Math.sign(fx.hrs); S.goods[g] = Math.max(0, S.goods[g] + v); o.push({ good: g, v }); } if (fx.boost) { S.boost[fx.boost] = 1; o.push({ boost: fx.boost }); } if (fx.chest) { S.chests++; o.push({ chest: 1 }); } return o; }
function visitChoice(S, which, now) { const v = root.CONTENT.visitors.find(q => q.id === S.visit.id); if (!v || S.visit.done) return null; const c = v[which], fx = c.fx; if (fx.hrs < 0) { const need = nice(Math.max(3, REF[S.age][fx.good] * -fx.hrs)); if (S.goods[fx.good] < need) return { err: 'You need ' + need + ' ' + GOODS[fx.good].name.toLowerCase() + ' for that.' }; } S.visit.done = 1; return { out: c.out, got: applyFx(S, fx, now) }; }

/* What is left to pay before the Evertree is full grown: used for the "at this pace" estimate. */
function remaining(S) {
  const o = { brawn: 0, insight: 0, craft: 0, coin: 0 }, add = c => { for (const k of CURS) o[k] += c[k] || 0; };
  for (const t of BT) { if (B[t].fixed) continue; const have = S.b.filter(b => b.t === t), max = B[t].n[6]; for (let n = 1; n <= max; n++) { const b = have[n - 1]; if (!b) add(cost.raise(t, n)); for (let l = (b ? b.l : 1) + 1; l <= 10; l++) add(cost.level(t, l)); } }
  for (const k of TT) for (let r = techRank(S, k) + 1; r <= (T[k].ranks || 1); r++) o.insight += cost.tech(k, r) - (r === techRank(S, k) + 1 ? S.pour[k] || 0 : 0);
  for (let r = S.land + 1; r <= 5; r++) add(cost.ring(r)); for (let n = S.pop + 1; n <= popMax(7); n++) add(cost.folk(n));
  for (const k in ANIMALS) for (let n = (S.herd[k] || 0) + 1; n <= ANIMALS[k].n; n++) add(cost.herd(k));
  for (let a = S.age; a < 7; a++) { const c = cost.gate(a); for (const k of CURS) o[k] += c[k] - (a === S.age ? S.gate[k] : 0); } return o;
}
const TOTAL = (() => { const r = remaining(fresh(0)); return CURS.reduce((s, k) => s + r[k], 0); })();
const progress = S => { const r = remaining(S); return 1 - CURS.reduce((s, k) => s + r[k], 0) / TOTAL; };

root.G = { H, DAY, KINDS, KIND, CURS, CUR, GOODS, GOOD, AGES, B, BT, ANIMALS, DECO, T, TT, N, STREAM, WEEKLY, FOCUS, tile, near, ringOf, cap, levelAge, cost, REF, popMax, homeRoom, dayKey, fromKey, weekKey, addDays, rng, hash, fresh, mods, tilesOf, occupancy, neighbours, liked, workers, popCap, herdCap, herdSize, rates, caps, tick, live, balance, wallet, canPay, lacking, weekStats, rhythm, baseFor, bonuses, bests, oneRM, addLog, editLog, restDay, NOTICES, NOTE, NOTICE_PAY, WEEK_PAY, FEST_PAY, roll, dayInfo, noticeDone, noticeCur, claimNotice, swapNotice, claimWeek, claimFestival, owned, unlocked, canPlace, spotFor, raise, improve, move, buyDeco, removeDeco, settle, buyAnimal, clearLand, techRank, techFull, techOpen, pourTech, gateInfo, pourGate, advance, feast, barterRate, barter, openChest, visitChoice, applyFx, remaining, progress, TOTAL, lvMul };
})(typeof window !== 'undefined' ? window : globalThis);
