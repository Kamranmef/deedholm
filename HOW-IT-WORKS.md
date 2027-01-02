# How Deedholm works, and what it cannot do

Written for anybody who wants to read, check or break the code. Everything here can be tried out: the tests are in `tools/`, and GitHub runs them after every change.

## Why the rules are kept apart from the drawing

`js/rules.js` decides everything that matters: what a session pays, what a house costs, when a building is finished, who wins a raid, and how two copies of a village become one. It draws nothing and saves nothing. `js/world.js` and the files around it only show what the rules decided. That way the rules can be tested without a screen: `tools/simulate.js` plays nearly two years in a minute, with a bot that studies, trains and builds by a street plan.

## What happens when two devices change the same village

Each device keeps its own full copy and works without the internet. When two copies meet they are joined, always by the same function (`G.join`) and with the same outcome, whatever the order:

- **Sessions are never thrown away.** The journals are added together. If the same entry was changed twice, the later change stays.
- **A running clock goes on,** even if the village was changed on another device meanwhile. A clock that was stopped anywhere does not come back.
- **Subjects, companies and rest days** are added together.
- **Buildings cannot be added together.** The village that was *changed* last stays. If both were changed at the same time, the other one goes to *Settings, Earlier versions*, and the player is told.

Saving to the account is one single step for the server: look at what is there, and write only if nobody else has written since. Otherwise the second device joins the two first. Two tabs of one browser, or a tab and the installed app, listen to each other and do the same.

`tools/check/devices.js` plays thousands of random histories of a phone, a computer and a tablet, and fails if a session, a clock, a subject or a building is missing at the end.

Up to version 3.9 this was weaker. Looking and writing were two steps, the village that was *saved* more often won (and a running clock saves often), and a clock could vanish when another device had been busy.

### The plan on two devices

Every planned thing has its own id. When two devices changed the same thing, the later change stays, and ticks are joined day by day, so a tick made on the phone is not lost because the computer renamed the thing. Something crossed out stays crossed out. `tools/check/devices.js` plays this in 4000 histories.

A plan never pays. A session started from the plan carries the id of the plan in the journal, and that is how it gets crossed off. Milestones are counted from the journal each time, so there is nothing extra to save or to lose.

## What happens when saving is interrupted

- The device saves first and the account follows, so a lost connection loses nothing. Signing out warns when something has not been sent yet.
- The game keeps earlier versions: one a day for five days, one whenever a new release arrives, one whenever two devices clash, and one before you go back to an older one. They give way when the device runs out of room: the village itself comes first.
- If a saved village cannot be read, the game never starts a new one on top of it. It offers the earlier versions and a download of the broken copy.

## How a new release is kept from breaking old villages

- `tools/check/saves.json` holds villages saved by older versions. `tools/check/saves.js` opens them and fails if a building, a session or a number is different afterwards. It also damages 5,000 villages at random and checks that each of them still opens.
- The server's rules are tested twice: by our own small engine, which runs anywhere, and by Google's own emulator, which runs on GitHub ([.github/workflows/check.yml](.github/workflows/check.yml)).
- The server's rules are published before the game that needs them.
- Every village carries the number of its format. An old copy of the game that is still open somewhere cannot save over a village that a newer one has changed: it asks to be loaded again.
- The island became bigger in version 3.10. Every old building, road and square kept its place, because the new land was added around the old. Only harbours and mills that lost their water were moved to the new shore.

## How somebody might cheat or cause trouble

The game runs in the player's browser, so players can change anything on their own screen: unlimited goods, a finished village. That is their village, and it harms nobody. What others see is decided by the server's rules ([server/firestore.rules](server/firestore.rules)):

| Attempt | What happens |
| --- | --- |
| Changing the device's clock | The time of a session is the server's time |
| Points without a session, or more than the time allows | Refused |
| Writing on somebody else's line | Refused |
| A name that only looks like somebody else's, with letters of another alphabet | Refused: names that look the same are the same name |
| Collecting names | Refused: one village, one name |
| Typing a message from the browser's console | Refused: while typing is off, the server takes only ready-made lines |
| Getting somebody banned with made-up messages | The page for reports compares them with the real conversation |
| Flooding the reports | Five a day from each player |
| Under 18, and answering the age question again | Refused for thirty days |
| Code hidden in a name or a backup file | It is shown as text, and the browser is told to run nothing but the game's own files |
| Starting the clock and walking away | **Works**, up to 900 points a day. Nobody can see whether you are really studying. Long sessions ask whether you are still there |
| Typing in a bench press you never did | **Works**, up to the world record. Lifts run on trust |
| Claiming time from before you had an account | **Works once**, up to 1,000 points |
| Showing visitors a finished village after one week | **Works.** It is worth no points |
| Making many accounts | **Works.** Each needs its own email address |

Closing the last five properly needs a server that plays the game itself, which costs money every month. For a game among friends that is not worth it, so they are written down here instead.

## Keeping players safe

- Typed messages are off on the live site. Friends can only send ready-made lines. Age is what the player says it is, and a question like that is not proof. That is why the chat stays off and does not rely on it.
- Names go through a word filter. It knows disguised spellings, but no filter knows everything. Players can report and block.

## The first visit, and visits after it

The first visit fetches about 1.7 MB before the title shows, and about 3.3 MB in all: the rest is the four who talk, the sounds, and what is needed to play with no connection. `sw.js` keeps a copy of every file. It asks the server about each one, so nothing stale gets in, but a file the browser already holds is not fetched a second time. Up to version 3.10 every file came over the line twice on a first visit, 5 MB in all. After the first visit the game opens from the copy on the device, and a new version only fetches the files that changed.

Most of the 1.7 MB is the people, the animals and the library that draws in 3D. They are needed to draw the village, so they were left alone.

## Keyboards and screen readers

`js/keys.js` holds all of it. The village is a drawing, so every building also gets a real button inside the `canvas` element, where screen readers and the Tab key find it. The buttons are one stop for the Tab key, and the arrow keys move between them by where the buildings are on the screen. A key never does anything by itself: it ends in the same call as a tap, so the rules cannot differ.

## When something outside the game goes wrong

`js/care.js` holds it. A phone may take the 3D picture away from a page that has waited in the background. three.js asks for it back, and normally the village is drawn again within a second. If the picture has not come back after four seconds of the player looking at it, a note says so and offers to load the game again. Loading again is always safe, because the village and a running clock are saved all the time. The same note appears, once, when the same error comes back twelve times in half a minute, which means something is stuck. A single error is left alone. The note has a second button, "Not now", which puts it away: on a small phone the note lies over the top of an open page, and the player must be able to get it out of the way. If the picture is still missing the next time the player comes back to the page, the note returns.

A new version is announced by `js/play.js` to a player who is looking. `js/care.js` takes it without asking at the first moment when the page is hidden and only the plain village is showing: never over a running clock, an open page, a window, a story or a visit.

A note from the game, such as a rest that is over, is shown through the worker in `sw.js` when the page is in the background. The worker also answers a tap on it: the game comes to the front, or opens if it was closed.

The game also asks the browser to keep the village when the device runs short of room. Chrome decides that by itself, Safari grants it to games on the Home Screen, and Firefox would ask the player with a window of its own, so it is not asked there.

## Slow phones

The game watches its own speed. When pictures come too slowly it mows the lawn thinner, refreshes some things less often and halves the frame rate, and later tries again. The characters who talk do the same: fewer hairs first, then a smaller picture, then fewer pictures a second. *Settings, Movement, Nothing* calms it further. To find the cause on a real phone, connect it to a computer, open the browser's tools, record a few seconds under Performance and look at what takes longest.

## How many players it can take

The ranking is one shared list, read once and kept for a few minutes. It has room for about 7,000 villages. The free plan of Firebase ends earlier, at several hundred people playing on the same day. When its daily allowance is used up, accounts pause until the next day, and the villages carry on without them. Beyond that the list should be split and the project moved to a paid plan.

## Not done yet

- The keys were tried in a browser driven by a script, not by somebody who uses a screen reader every day. Villagers and animals cannot be reached with the keyboard yet.
- Taking the 3D picture away was imitated with the browser's own test switch. What a real iPhone does after an hour in the background has not been seen.
- The tap on a note was tried by a script, which cannot press a real notification. On a real phone it has not been tapped yet.
- Tests on real cheap phones and on iPhones. So far: a laptop, and phones imitated on a computer.
- The word filter has not been checked by native speakers of every language in it.
- Much of the code is written in very long lines. Tools check it, but it is harder to read than it should be.
