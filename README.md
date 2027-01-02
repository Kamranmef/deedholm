# Deedholm

**Do something useful in your world. A village gets built in theirs.**

## [▶ Play Deedholm](https://kamranmef.github.io/deedholm/)

Grizel Sloe, the Blackthorn Witch, could not stand how happy one small village was, so she dropped a star on it. The people can have it all back, she said, but only a piece at a time, and only when one particular human does something useful. She picked the laziest one she could find. That is you. Everybody left except a badger called Burdock, who has decided to believe in you.

Deedholm is a workout, study, project and work tracker that plays as a 3D village-builder. It runs in the browser, installs on a phone or computer, works offline, and has no build step.

[![The village](docs/village.svg)](https://kamranmef.github.io/deedholm/)

## How it plays

Press **Start**, do the thing, press **Finish**. While the clock runs you are in a room with villagers doing the same kind of thing, and it keeps running if you close the app. There are 18 rooms: write "Chemistry revision" and they are at the bench with flasks, write "Python" and they are at their screens. The game looks at every word you gave the session, and a button at the top lets you pick another room, which it remembers for that activity. Beside the room is a page for what you are doing:

- **Workout:** bench press, squat and deadlift are ready, and you can add any other exercise, measured by weight, bodyweight, time or distance. Drag them into the order you want. Ticking a set starts a rest timer, and somebody to rest with.
- **Study:** subjects with their own colours, topics covered, weak spots and things to come back to, which turn up again next time. A simple clock, or Pomodoro.
- **Project:** plain notes.
- **Paid work:** who it is for and the hourly rate.

| You do | You earn | It pays for |
| --- | --- | --- |
| Workouts | Brawn | Raising and extending buildings, watchtowers, clearing forest |
| Study | Insight | The book of studies: 72 of them over seven ages |
| Side projects | Craft | Fitting buildings out, walls |
| Paid work | Coin | Settlers, fighters, animals, decoration |

![A chemistry session](docs/session.svg)

It all goes into the **Journal**: a strength graph for every exercise (as a one-rep max, or reps, time or distance where that makes more sense), a study calendar in your subject colours, project notes, and what you earned each month from each company, with a spreadsheet to download.

![The Journal](docs/journal.svg)

- **Only time on the clock counts.** Hours cannot be typed in anywhere. Long sessions ask whether you are still going.
- **Building and research take time**, from seconds to hours. Hurry them with Brawn or Insight; your own sessions take the same time off.
- **Research is a book.** Every age is a page with five sections: farming, making, learning, trade and strength. The next page stays sealed: all you see of it is its emblem.

![The book of studies](docs/book.svg)

- **The Hearth** burns for three days after any session or rest day. While it is lit the village makes goods. If it goes out everyone sleeps until you are back, and nothing is lost.
- **Lanterns.** Every day with a session lights one, and lanterns in a row are your streak. A rest day never breaks it, and a jar of lamp oil, earned every seven days, saves a day you missed.
- **Raids.** From the second age the witch's Brambles row over once a day. They jump off the boats and swarm the beach, and your fighters meet them with spears, arrows, cannonballs and lightning. Build walls and watchtowers, hire fighters, tap raiders to throw sparks, and spend energy on three powers: a barrage, a rally and a blinding flash. They can take goods and damage buildings, never your currencies, levels or settlers.
- **Voyages.** From the Iron Age a port sends one ship a day to raid another village: real players' villages if accounts are on, made-up ones if not. The village you raid loses nothing.
- **Your plan.** Write down what you mean to do, today, on a day you pick, or every week. Starting it takes one tap, and finishing the session crosses it off. A plan pays nothing: only time on the clock does. Each thing can go into your own calendar, so the reminder still comes when the game is closed.
- **Start again.** The sessions you do most are one tap away on the Today page.
- **Swap at the Hearth.** From the first day four of one currency can be swapped for one of another, so nobody is stuck because they have no paid work or do not train. A market gives a better rate.
- **Milestones and postcards.** The journal counts what you have really done, from the first ten hours to the last age. A postcard of your village can be saved or sent to a friend.
- **You lay the roads.** They cost a little of what the village makes, never what you earned, and a building only works when a road joins it to the Hearth. Lay them square by square, or the shortest way in one go.
- **Without a mouse.** Every building is also a button for the keyboard and for screen readers. The arrow keys go from building to building and move what you are putting down, 1 to 5 open the pages, and ? lists the keys.
- **People with a life of their own.** They sit round the fire, dance when it gets dark, feed the ducks, throw snowballs, play tag, yawn, tie a boot, and tell each other things with their hands. Children run everywhere.
- **Cats, kittens and rabbits** live in the village. Each has its own corner and its own character. They wash, stretch, chase butterflies, sit on roofs, run for shelter when it rains, pounce into snow and leave paw prints in it, and purr when you tap them.

![Cats, kittens and rabbits](docs/pets.svg)

- **Birds.** A pair of ducks leads its ducklings down the brook and comes when somebody throws crumbs. Gulls sit on the rocks, robins and tits hop about the lawn and fly up when a cat comes near. Every flight feather folds on its own.

- **The island keeps your time.** Sunrise, sunset and seasons follow your device.
- **Music** changes with the age, the kind of session, and whoever is talking. You can make your own lists for the village and for the clock, including rain, brown noise and binaural focus tones. The tunes are all played by code.
- **The village has a sound.** From high up it is a soft murmur. Zoom in and you hear what is there: the fire, waves on the shore, hammers landing on a building site, birds, animals, people talking. Settings has a slider for it, and it stops while your clock runs.
- **Wind** rolls across the island in gusts: grass bends, boughs bounce, tent cloth ripples, leaves blow past.
- **Nobody walks through anything.** Everything that stands in the village is on one map of solid ground, doors open and close, and hands are placed on what they hold.
- **Pacing:** an hour pays the same in every village. About 38 useful hours a week finishes the game in roughly 96 weeks; twice that takes about 55.
- **Room to build.** The island grows with every age, and a finished village still has about 150 free squares for gardens and ideas of your own.

The ones who talk to you are drawn live: each is one soft skin over a skeleton with every finger joint, and their mouths follow the words.

![Grizel, Wren, Burdock and Gorm](docs/characters.svg)

![A raid](docs/raid.svg)

## Accounts and rankings

On the live site, press the cup at the top to make an account. You can also play without one: the village is then saved in your browser, with a backup in Settings. With an account players get the same village on every device, a unique village name, friends, weekly and all-time rankings scored from server-timed sessions, boards for bench press, squat and deadlift (these are typed in, so they run on trust), and can visit and raid each other's villages. Accounts run on Firebase. For your own copy of the game, make your own free project ([SETUP-ACCOUNTS.md](SETUP-ACCOUNTS.md)) or empty `js/config.js`.

- **Safety.** A word filter covers swear words, also disguised ones, and never sends slurs. Whoever runs the game has a page with the reports, and can warn, shut the chat or suspend for any number of days, give a village a plain name, or close an account. Players are told why and can appeal; the ladder is in the [terms](https://kamranmef.github.io/deedholm/terms.html).
- **Friends.** Find a village by its name and ask. Friends see each other's streaks, visit, and send each other lines. Anybody can be blocked or reported. Only friends can write to each other, and typing is for adults only (and off on the live site).
- **Phone first.** The village and the journal live on the player's device. The account holds one small compressed copy, sent after each session.
- **Who may do what** is decided by [server/firestore.rules](server/firestore.rules). `node tools/rules/test.js` checks it: more than 250 things a player may or may not do. GitHub runs all tests after every change, and a second set of these with Google's own emulator.
- [Privacy](https://kamranmef.github.io/deedholm/privacy.html) and [terms](https://kamranmef.github.io/deedholm/terms.html).

## Put it on your phone

Open the site. In Chrome on Android choose Install app or Add to Home screen from the menu. In Safari on iPhone use Share, then Add to Home Screen. Chrome and Edge on a computer show an install button in the address bar. Firefox on Windows (143 or newer) has a web apps button in the address bar: choose Add to taskbar.

To host your own copy, push this folder to a GitHub repository, open Settings, Pages, and deploy the `main` branch from the root folder. To run it locally: `python3 -m http.server`, then open `http://localhost:8000`.

## Code

[HOW-IT-WORKS.md](HOW-IT-WORKS.md) explains the ideas behind it: two devices at once, interrupted saves, old villages, cheating, and what the game cannot do.

| File | Job |
| --- | --- |
| `js/data.js`, `js/rules.js` | The tables (buildings, research, ages), and all prices and logic. No drawing, no storage; runs in Node |
| `js/models.js` | Every building, made from simple shapes in code, and the rule that keeps things from standing inside each other |
| `js/trees.js` | The trees: grown from a rule, with leaves drawn in code |
| `js/folk.js`, `js/habits.js` | The villagers: how their parts, clothes and tools fit together and how they move; what they do with their day |
| `js/clay.js`, `models/` | The sculpted things (people, hands, trees, grass, animals, fire logs), their soft material, the wind and the flames |
| `js/sound.js`, `sound/` | The sounds of the village, placed on the map |
| `js/world.js` | The island: terrain, sea, paths, people, weather, time of day, camera |
| `js/rooms.js` | The 18 session rooms, and how one is chosen from the words you use |
| `js/battle.js` | The raids: who fights whom, what flies, the health bars and your powers |
| `js/roads.js` | How roads are drawn, and how the player lays them |
| `js/lawn.js` | The grass: carpets of blades that follow the camera, flowers, fallen leaves, and the fine detail of the ground |
| `js/pets.js`, `js/birds.js`, `js/bones.js` | What the cats, rabbits and birds do all day; the skeletons, fur and soft skin they do it with |
| `js/marks.js` | Paw prints in snow, puddles and splashes |
| `js/scenes.js` | The camera and people in a session, the falling star |
| `js/cast.js`, `models/cast.js` | The four who talk, drawn live: skeletons, faces, hands, hair that swings, lips that follow the text |
| `js/music.js` | The tunes and the instruments that play them |
| `js/story.js` | The story, the guided tour and the help |
| `js/screens.js` | The building, journal and settings screens |
| `js/book.js` | The icons and sections of the book of studies |
| `js/fit.js` | Keeps text inside its box on every screen size |
| `js/ui.js`, `js/play.js` | Menus and rewards; the clock, defence, music lists, accounts and rankings |
| `js/panels.js` | The page beside the clock: sets, rest timer, study, Pomodoro, notes, pay |
| `js/plan.js` | The plan, starting again, milestones and postcards |
| `js/keys.js` | Keyboard and screen reader use: the keys, a button for every building, the gold frame |
| `js/care.js` | When something outside the game goes wrong: a 3D picture that is lost, an error that repeats, a new version taken quietly |
| `js/journal.js` | Strength graphs, study calendar, monthly pay and the Monday paper |
| `js/voyage.js` | The harbour and raids on other villages |
| `js/boot.js` | Starts the game, and offers earlier versions if the saved village is broken |
| `js/store.js`, `js/cloud.js` | Saving on the device, earlier versions, and the copy in the account; server-timed sessions, rankings, friends |
| `js/dev.js` | Dev Mode: tools for testers, opened in Settings with a code. Only fetched while it is on |
| `js/pals.js` | The friends page, messages, blocking and reporting |
| `js/words.js`, `js/mod.js` | The word filter; what players are told about decisions, and the page for whoever looks after the game |
| `server/firestore.rules` | What each player may read and write |
| `tools/rules/` | A small engine that runs the rules file in Node, and its tests; `official.mjs` tests it with Google's emulator |
| `tools/check/` | Opens villages of older versions and thousands of damaged ones, and plays random histories of three devices |
| `js/content.js` | Names, villager lines, visitors, keepsakes, the witch's letters |
| `tools/art/` | The Blender scripts that sculpt everything in `models/` (`pip install bpy numpy scikit-image`, then for example `python3 folk.py` in that folder) |
| `tools/sound/` | The script that cuts and packs the recordings |
| `tools/simulate.js` | A bot that plays the game to check the pacing |

To change how long the game lasts, edit `WEEKS` in `js/rules.js`: every price is worked out from it. After changing any file, bump `VERSION` in `sw.js` so installed copies update.

## Licence

Copyright (c) 2026-2027 Kamranmef, all rights reserved. Play it, read the code and learn from it; ask before you copy or publish any of it. The details are in [LICENSE](LICENSE).

## Credits

[three.js](https://threejs.org) (MIT), [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk) (Apache 2.0), [fflate](https://github.com/101arrowz/fflate) (MIT), [Figtree](https://github.com/erikdkennedy/figtree) and [Grenze Gotisch](https://github.com/Omnibus-Type/Grenze-Gotisch) (SIL Open Font License). Licence texts are in `licences/`. The recorded sounds are all public domain (CC0): who made each one is in [sound/CREDITS.md](sound/CREDITS.md).
