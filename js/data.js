/* Deedholm data: activities, goods, ages, buildings, animals, fighters, decoration and the research tree. Only tables; the rules that use them are in rules.js. */
(function (root) {
'use strict';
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
  tower: { name: 'Watchtower', age: 2, size: 1, n: [0, 1, 2, 3, 4, 5, 6], def: 9, war: 1, blurb: 'Sees trouble coming, then throws things at it.' },
  port: { name: 'Port', age: 4, size: 1, n: [0, 0, 0, 1, 1, 1, 1], place: 'shore', role: 'Ships to other villages', blurb: 'A slipway, a ship and a very long rope. Sail out and try your fighters against other villages.' },
  barracks: { name: 'Barracks', age: 2, size: 1, n: [0, 1, 1, 2, 2, 3, 3], role: 'Room for fighters', war: 1, blurb: 'Bunks, spears and a rota nobody can read. Each level makes room for more fighters.' },
  evertree: { name: 'The Evertree', age: 7, tech: 'a4', size: 2, n: [0, 0, 0, 0, 0, 0, 1], role: 'The last great work', blurb: 'Ten growings, each asking for all four currencies. Nobody has seen the tenth.' }
};
const BT = Object.keys(B);

const ANIMALS = {
  hen: { name: 'Hen', age: 2, n: 8, food: .5 }, sheep: { name: 'Sheep', age: 3, n: 8, food: .8 }, cow: { name: 'Cow', age: 4, n: 7, food: 1.4 },
  pony: { name: 'Pony', age: 5, n: 6, food: 1.6 }, alpaca: { name: 'Alpaca', age: 6, n: 5, food: 2.2 }, deer: { name: 'Moon deer', age: 7, n: 5, food: 3 }
};
/* Fighters: hired with Coin, trained with Brawn. pow: how much each adds to the defence. */
const UNITS = {
  militia: { name: 'Militia', age: 2, n: 8, pow: 7, blurb: 'Farmers with spears and a point to make.' }, archer: { name: 'Archer', age: 3, n: 8, pow: 11, blurb: 'Hits an apple at sixty paces. Has gone off apples.' },
  shield: { name: 'Shieldbearer', age: 4, n: 7, pow: 17, blurb: 'Stands in the way, professionally.' }, cannon: { name: 'Cannoneer', age: 5, n: 6, pow: 26, blurb: 'Fires cabbages. Large ones.' },
  arc: { name: 'Arc guard', age: 6, n: 4, pow: 42, blurb: 'Carries a lamp that raiders do not care for.' }, golem: { name: 'Lantern golem', age: 7, n: 3, pow: 70, blurb: 'Nine feet of polite brass.' }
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
  d2: { a: 2, l: 2, c: 0, n: 'Watchfires', fx: { def: .1 }, w: .8, d: 'The whole defence is 10% stronger.' },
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
  d3: { a: 3, l: 2, c: 2, n: 'Tactics', fx: { def: .1 }, w: 1.1, r: ['s9'], d: 'The whole defence is 10% stronger.' },
  s8: { a: 3, l: 3, c: 2, n: 'Guilds', fx: { variety: .02 }, w: 1.4, r: ['s4', 's9'], d: 'Mixing different deeds in one day pays an extra 2% for each kind.' },

  i1: { a: 4, l: 1, c: 0, n: 'Deep digging', fx: { un: 'mine' }, w: .5, d: 'Unlocks the Mine. Iron-age building needs iron.' },
  i3: { a: 4, l: 0, c: 0, n: 'Wind power', fx: { un: 'windmill' }, w: .9, d: 'Unlocks the Windmill.' },
  i5: { a: 4, l: 2, c: 0, n: 'Star charts', fx: { cur: 'insight', p: .04 }, w: 1, d: 'Study earns 4% more.' },
  i4: { a: 4, l: 3, c: 0, n: 'Hot springs', fx: { un: 'bath' }, w: 1, d: 'Unlocks the Bath house: better workouts and better rest.' },
  i2: { a: 4, l: 1, c: 1, n: 'Smithing', fx: { un: 'smithy' }, w: 1, r: ['i1'], d: 'Unlocks the Smithy.' },
  i6: { a: 4, l: 0, c: 1, n: 'Cattle', fx: { animal: 'cow' }, w: 1, r: ['i3'], d: 'You can buy cows.' },
  i9: { a: 4, l: 2, c: 1, n: 'Printing', fx: { chest: 1 }, w: 1.2, r: ['i5'], d: 'Keepsake chests fill one deed sooner.' },
  i7: { a: 4, l: 3, c: 1, n: 'Harbour lights', fx: { un: 'lighthouse' }, w: 1.1, r: ['i4'], d: 'Unlocks the Lighthouse: inspired deeds more often.' },
  d4: { a: 4, l: 3, c: 2, n: 'Signal chains', fx: { def: .12 }, w: 1.2, r: ['i7'], d: 'The whole defence is 12% stronger.' },
  i8: { a: 4, l: 0, c: 2, n: 'Fourth clearing', fx: { ring: 1 }, w: 1.2, r: ['i6'], d: 'You can clear a wider ring of land.' },
  i10: { a: 4, l: 1, c: 2, n: 'Fine tools', fx: { cur: 'craft', p: .04 }, w: 1.3, r: ['i2'], d: 'Projects earn 4% more.' },

  c1: { a: 5, l: 1, c: 0, n: 'Coal seams', fx: { un: 'colliery' }, w: .5, d: 'Unlocks the Colliery. Steam-age building needs coal.' },
  c5: { a: 5, l: 0, c: 0, n: 'Crop rotation', fx: { good: 'food', p: .3 }, w: 1, d: 'Food comes in 30% faster.' },
  c4: { a: 5, l: 2, c: 0, n: 'Universities', fx: { un: 'uni' }, w: 1, d: 'Unlocks the University.' },
  c7: { a: 5, l: 3, c: 0, n: 'Terraces', fx: { room: 1 }, w: 1, d: 'Every home has room for one more settler.' },
  c2: { a: 5, l: 1, c: 1, n: 'Steam engines', fx: { un: 'works' }, w: 1.1, r: ['c1'], d: 'Unlocks the Steam works.' },
  d5: { a: 5, l: 2, c: 1, n: 'Ballistics', fx: { def: .12 }, w: 1.1, r: ['c4'], d: 'The whole defence is 12% stronger.' },
  c10: { a: 5, l: 0, c: 1, n: 'Pony traps', fx: { animal: 'pony' }, w: 1, r: ['c5'], d: 'You can buy ponies.' },
  c3: { a: 5, l: 3, c: 1, n: 'Railways', fx: { un: 'station' }, w: 1.1, r: ['c7', 'c2'], d: 'Unlocks the Railway station.' },
  c8: { a: 5, l: 0, c: 2, n: 'Fifth clearing', fx: { ring: 1 }, w: 1.2, r: ['c10'], d: 'You can clear a wider ring of land. The last two rings come with the ages after this one.' },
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
  d6: { a: 6, l: 2, c: 2, n: 'Searchlights', fx: { def: .14 }, w: 1.1, r: ['v4'], d: 'The whole defence is 14% stronger.' },
  v10: { a: 6, l: 1, c: 2, n: 'Power grid', fx: { all: .15 }, w: 1.3, r: ['v5'], d: 'All goods come in 15% faster.' },
  v11: { a: 6, l: 3, c: 2, n: 'Leisure centre', fx: { cur: 'brawn', p: .05 }, w: 1.3, r: ['v6'], d: 'Workouts earn 5% more.' },

  a1: { a: 7, l: 0, c: 0, n: 'Solar groves', fx: { un: 'solar' }, w: .6, d: 'Unlocks Solar groves.' },
  a2: { a: 7, l: 2, c: 0, n: 'Great lenses', fx: { un: 'obs' }, w: 1, d: 'Unlocks the Observatory.' },
  a3: { a: 7, l: 3, c: 0, n: 'Lighter than air', fx: { un: 'skydock' }, w: 1, d: 'Unlocks the Sky dock.' },
  a5: { a: 7, l: 1, c: 0, n: 'Living concrete', fx: { cap: .25 }, w: 1, d: 'Storage holds 25% more.' },
  d7: { a: 7, l: 3, c: 1, n: 'Blackthorn wards', fx: { def: .16 }, w: 1.2, r: ['a3'], d: 'The whole defence is 16% stronger.' },
  a4: { a: 7, l: 1, c: 1, n: 'The old seed', fx: { un: 'evertree' }, w: 1.6, r: ['a5', 'a1'], d: 'Unlocks the Evertree, the last great work.' },
  a6: { a: 7, l: 0, c: 1, n: 'Moonlit meadows', fx: { animal: 'deer' }, w: 1, r: ['a1'], d: 'You can buy moon deer.' },
  a7: { a: 7, l: 3, c: 2, n: 'Better footing', fx: { cur: 'brawn', p: .01 }, w: 1.1, ranks: 5, r: ['a3'], d: 'Workouts earn 1% more with each rank.' },
  a8: { a: 7, l: 2, c: 2, n: 'Longer memory', fx: { cur: 'insight', p: .01 }, w: 1.1, ranks: 5, r: ['a2'], d: 'Study earns 1% more with each rank.' },
  a9: { a: 7, l: 1, c: 2, n: 'Cleaner lines', fx: { cur: 'craft', p: .01 }, w: 1.1, ranks: 5, r: ['a4'], d: 'Projects earn 1% more with each rank.' },
  a10: { a: 7, l: 0, c: 2, n: 'Fairer prices', fx: { cur: 'coin', p: .01 }, w: 1.1, ranks: 5, r: ['a6'], d: 'Work earns 1% more with each rank.' }
};
const TT = Object.keys(T);

root.DATA = { KINDS, KIND, CURS, CUR, GOODS, GOOD, AGES, B, BT, ANIMALS, UNITS, DECO, T, TT };
/* The names and lines above are put into the player's language where they stand (js/lang.js). The activities are also
   kept in the journal, so they stay English inside and are only shown in the language. A new table or field needs a
   place here: node tools/lang/check.js says when one is missing. */
if (root.Lang) {
  root.Lang.table(root.DATA, 'KINDS.*.name KINDS.*.fx CUR.*.name GOODS.*.name AGES.*.name@age AGES.*.line B.*.name B.*.blurb B.*.role ANIMALS.*.name UNITS.*.name UNITS.*.blurb DECO.*.name T.*.n T.*.d');
  root.Lang.labels(KINDS, '*.acts');
}
})(typeof window !== 'undefined' ? window : globalThis);
