# Switching on accounts and rankings

> The live game at https://kamranmef.github.io/deedholm/ is already set up. You only need these steps if you host your own copy.

The game works without this: each village is saved in its own browser. To give players accounts, the same village on every device, and rankings, it needs a small online database. This uses Firebase (by Google) on its free plan. Allow about ten minutes. No code, and no payment card.

## 1. Make the project

1. Go to https://console.firebase.google.com and sign in with a Google account.
2. Press **Create a project** (or **Add project**), call it `deedholm`, and turn Google Analytics off when it asks.

## 2. Let people sign in

1. In the left menu open **Security**, then **Authentication**, then **Get started**.
2. On the **Sign-in method** tab choose **Email/Password**, switch it on, and save. Leave "Email link" off.
3. On the **Settings** tab, open **Authorised domains** and add your site, for example `kamranmef.github.io` (no `https://`, nothing after it).
4. Still on **Settings**, open **Password policy** and set the minimum length to 8.

## 3. Make the database

1. In the left menu open **Databases & Storage**, then **Firestore**, then **Create database**.
2. Choose a location near your players (for the UK, `europe-west2` is London). It cannot be changed later.
3. Choose **Production mode** and create it.
4. Open the **Rules** tab. Delete what is there, paste in everything from `server/firestore.rules`, and press **Publish**. This step is what keeps villages private and scores honest, so do not skip it.

## 4. Connect the game

1. In the Firebase console, press the gear at the top of the left menu, then **Project settings**. Under **Your apps** press the `</>` icon, give it any name, and register it. You do not need Firebase Hosting.
2. It shows a block that starts `const firebaseConfig = {`. Copy the values into `js/config.js`, between the quotes that are already there.
3. Open `sw.js` and change the version, for example to `deedholm-3.1`, so installed copies pick it up.
4. Upload both files to GitHub. After a minute or two a cup appears next to the settings gear in the game.

The values in `js/config.js` are safe to publish. They only say which project to talk to; the rules decide what anyone may do. GitHub may still email you a warning about a "Google API key". For this file you can close it.

## What is stored

| Where | What | Who can read it |
| --- | --- | --- |
| Authentication | Email, and a scrambled password that nobody can read back | You, in the console (email only) |
| `packs` | The village and the journal, squeezed into one small document for each player | Only that player. You could open it from the console, so do that only if they ask |
| `saves` | How version 3.6 and older kept the village. The game moves it into `packs` and deletes it | Only that player, and you in the console |
| `sessions` | The clock that is running now, on the server's time | Only that player |
| `names` | Which village names are taken | Anyone can check one name |
| `ranks` | Village name, picture, age, points, streak, and best bench press, squat and deadlift | Signed-in players |
| `board` | The same numbers for everybody in one list, so that the rankings cost one read | Signed-in players |
| `people` | Age group (13 to 17, or 18 and over) and which terms were agreed to | Only that player |
| `pals` | Two friends and their last forty messages | Only those two, and you in the console |
| `blocks` | Who a player has blocked | Only that player |
| `reports` | What players have reported, with up to twenty messages | Only you, in the game or the console |
| `bans`, `cases` | What was decided about a player, and why | That player (what is in force), and you |
| `mail` | "Somebody raided you" notes: a village name and whether they won | Only the player who was raided |

You are holding other people's email addresses, journals and messages. `privacy.html` and `terms.html` say so; change them if you host your own copy, and put an address people can write to in `js/config.js` (`DEEDHOLM_CONTACT`). Delete an account if someone asks. They can also do it themselves in the game, under **Your account**.

## Look after the game

Players can report a chat or a village, and the word filter reports somebody who keeps typing swear words or slurs. To see that inside the game you have to be on the staff list, which can only be changed here:

1. In the Firebase console open **Firestore**, **Data**, `names`, and then the document with the name of your own village in small letters. Copy the value of `uid`.
2. Press **Start collection**, name it `staff`, and paste the `uid` as the **Document ID**. It needs no fields: remove the empty one, or leave any name and value. Save.
3. Open the game again. **Your account** now has a **Reports** button, and a badge appears when there is something new.

The messages in a report are sent by the player who reports. The page compares them with the conversation itself and marks what it cannot find there, so that nobody gets into trouble over words that were made up. A player can send five reports a day.

From that page you can close a report, warn, shut the chat or suspend for any number of days or for good, give a village a plain name, or close an account. The player is told what, why and for how long, and everything except closing an account can be taken back. `cases` keeps the history of each player, `bans` what is in force.

Closing an account deletes everything in the database. The email address stays under **Authentication** until you delete it there, which is best done once the time for an appeal is over. The steps and the red lines are in `terms.html`. Keep to them, so that everybody is treated the same.

## Before you switch typing on

Friends can always send each other ready-made lines. Typing is built in but off, in two places: `DEEDHOLM_CHAT = { typing: false }` in `js/config.js`, which hides it, and `function typing() { return false; }` in `server/firestore.rules`, which makes the server refuse it, so that nobody can type with a changed copy of the game. To switch it on, change both and publish the rules again. Even then the server lets two friends type only if both said they are 18 or over.

In the UK, a service where people can write to each other falls under the Online Safety Act, however small it is. Before you do that:

1. Answer the questions of Ofcom's [regulation checker](https://www.ofcom.org.uk/os-toolkit/regulation-checker/regulation-checker).
2. Write down an illegal content risk assessment and a children's access assessment, with the date, and keep them. Look at them again every year and whenever the chat changes.
3. Make sure somebody reads the reports and acts on them, and that `DEEDHOLM_CONTACT` is filled in.

This is a summary, not legal advice.

## How the scores stay honest

- A session's start and every check-in carry the server's own time. The rules refuse to pay for more time than really passed.
- Points can only go up in the same step that closes a running session, once, at a fixed rate, up to 900 a day.
- The game never trusts the clock of a phone or a computer. It asks the web server for the time (`js/clock.js`), so changing the time or the date gives nothing, with or without an account.
- What a player did on the clock before making an account counts once, up to 1,000 points. The server did not see that time, so this part runs on trust, and the limit keeps it fair.
- Names that look the same are the same name: "Oak Moor", "oakmoor" and "оakmoor" with a Cyrillic first letter cannot belong to three players.
- Nobody can prove that a player with the clock running is really studying. The clock asks "Still going?" on long sessions, and stops if nobody answers.
- A streak is worked out on the player's own device, so it runs on trust. It gives no ranking points.
- While somebody is suspended, other players cannot look them up.
- Lifts are typed in by each player, so that board runs on trust. The rules only refuse numbers beyond the world records. Players can switch theirs off.

## Coming from an older version

If you had already set this up, open **Firestore**, **Rules**, paste in the new `server/firestore.rules` and publish it again. Keep your own `js/config.js` when you upload the new files.

## If something goes wrong

- "Email sign-in is not switched on": step 2, part 2.
- "The server said no": the rules are not published yet. Step 3, part 4.
- Nothing changes after an upload: open the game, leave it open for a minute, then close it and open it again.
- "Friends open in a little while": the new rules are not published yet. Step 3, part 4.
- The free plan has daily limits on reads and writes. By our count of a typical day it is enough for about 600 active players. If you reach them, accounts stop until the next day; villages keep working on each device and catch up afterwards.
