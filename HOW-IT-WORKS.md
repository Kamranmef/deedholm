# How Deedholm works, and what it cannot do

Written for anybody who wants to read, check or break the code. Everything here can be tried out: the tests are in `tools/`, and GitHub runs them after every change.

## Why the rules are kept apart from the drawing

`js/rules.js` decides everything that matters: what a session pays, what a house costs, when a building is finished, who wins a raid, and how two copies of a village become one. It draws nothing and saves nothing. `js/world.js` and the files around it only show what the rules decided. That way the rules can be tested without a screen: `tools/simulate.js` plays nearly two years in a minute, with a bot that studies, trains and builds by a street plan.

## What happens when two devices change the same village

Each device keeps its own full copy and works without the internet. When two copies meet they are joined, always by the same function (`G.join`) and with the same outcome, whatever the order:

- **Sessions are never thrown away.** The journals are added together. If the same entry was changed twice, the later change stays.
- **A running clock goes on,** even if the village was changed on another device meanwhile. A clock that was stopped anywhere does not come back.
- **Subjects, companies and rest days** are added together.
- **Flashcards and the steps of a project** are added together too. If the same one was changed twice, the later change stays. One that was removed leaves its number behind, so that it does not come back from a device that has not heard yet.
- **The day of an exam, the savings jar and the share for tax** follow the later change.
- **Buildings cannot be added together.** The village that was *changed* last stays. If both were changed at the same time, the other one goes to *Settings, Earlier versions*, and the player is told.

Saving to the account is one single step for the server: look at what is there, and write only if nobody else has written since. Otherwise the second device joins the two first. Two tabs of one browser, or a tab and the installed app, listen to each other and do the same.

`tools/check/devices.js` plays thousands of random histories of a phone, a computer and a tablet, and fails if a session, a clock, a subject or a building is missing at the end. `tools/check/gym.js` does the same in small for flashcards, steps, exams, the jar and the tax.

Up to version 3.9 this was weaker. Looking and writing were two steps, the village that was *saved* more often won (and a running clock saves often), and a clock could vanish when another device had been busy.

## What happens when saving is interrupted

- The device saves first and the account follows, so a lost connection loses nothing. Signing out warns when something has not been sent yet.
- The game keeps earlier versions: one a day for five days, one whenever a new release arrives, one whenever two devices clash, and one before you go back to an older one. They give way when the device runs out of room: the village itself comes first.
- If a saved village cannot be read, the game never starts a new one on top of it. It offers the earlier versions and a download of the broken copy.

## How a new release is kept from breaking old villages

- `tools/check/saves.json` holds villages saved by older versions. `tools/check/saves.js` opens them and fails if a building, a session or a number is different afterwards. It also damages 5,000 villages at random and checks that each of them still opens.
- The server's rules are tested twice: by our own small engine, which runs anywhere, and by Google's own emulator, which runs on GitHub ([.github/workflows/check.yml](.github/workflows/check.yml)).
- The server's rules are published before the game that needs them.
- Every village carries the number of its format. An old copy of the game that is still open somewhere cannot save over a village that a newer one has changed: it asks to be loaded again.
- `tools/check/gym.js` checks the exercise library: every exercise has its muscles, its kit and its three steps, is measured the way the journal has always measured it, and has a villager who can show it. It works the calorie sums out again from the published formulas, and it damages flashcards, steps and scores and checks that they are put right.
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

## What never leaves the device

Weight, height, age, sex and activity are only needed to estimate calories. They are kept in the browser of the device they were typed on (`Store.keep('body')`), and so are the name, address and bank details for an invoice. They are not part of the village, so they are not in the account, in a backup or in anything a friend can see. Signing out wipes them, and so does *Forget these details* in the form.

Nobody under 18 is shown calories. Where the account says 13 to 17 the game does not ask at all, and where somebody types an age under 18 none of the five numbers is kept. The muscle map, the effort of each exercise and the steps for doing it stay for everybody. The formulas and where they come from are in the comments of `js/gym.js`.

## Slow phones

The game watches its own speed. When pictures come too slowly it mows the lawn thinner, refreshes some things less often and halves the frame rate, and later tries again. The characters who talk do the same: fewer hairs first, then a smaller picture, then fewer pictures a second. *Settings, Movement, Nothing* calms it further. To find the cause on a real phone, connect it to a computer, open the browser's tools, record a few seconds under Performance and look at what takes longest.

## How many players it can take

The ranking is one shared list, read once and kept for a few minutes. It has room for about 7,000 villages. The free plan of Firebase ends earlier, at several hundred people playing on the same day. When its daily allowance is used up, accounts pause until the next day, and the villages carry on without them. Beyond that the list should be split and the project moved to a paid plan.

## Not done yet

- Tests on real cheap phones and on iPhones. So far: a laptop, and phones imitated on a computer.
- The word filter has not been checked by native speakers of every language in it.
- Much of the code is written in very long lines. Tools check it, but it is harder to read than it should be.
