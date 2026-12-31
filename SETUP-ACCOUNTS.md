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
| `saves` | The village and the journal | Only that player, and you in the console |
| `sessions` | The clock that is running now, on the server's time | Only that player |
| `names` | Which village names are taken | Anyone can check one name |
| `ranks` | Village name, picture, age, points, and best bench press, squat and deadlift | Signed-in players |
| `mail` | "Somebody raided you" notes: a village name and whether they won | Only the player who was raided |

You are holding other people's email addresses, so tell players that, and delete an account if someone asks. They can also do it themselves in the game, under **Your account**.

## How the scores stay honest

- A session's start and every check-in carry the server's own time. The rules refuse to pay for more time than really passed.
- Points can only go up in the same step that closes a running session, once, at a fixed rate, up to 900 a day.
- The game never trusts the clock of a phone or a computer. It asks the web server for the time (`js/clock.js`), so changing the time or the date gives nothing, with or without an account.
- What a player did on the clock before making an account counts once, up to 1,000 points. The server did not see that time, so this part runs on trust, and the limit keeps it fair.
- A name is stored in lower case without spaces, so "Oak Moor" and "oakmoor" count as the same name.
- Nobody can prove that a player with the clock running is really studying. The clock asks "Still going?" on long sessions, and stops if nobody answers.
- Lifts are typed in by each player, so that board runs on trust. The rules only refuse numbers beyond the world records. Players can switch theirs off.

## Coming from an older version

If you had already set this up, open **Firestore**, **Rules**, paste in the new `server/firestore.rules` and publish it again. Keep your own `js/config.js` when you upload the new files.

## If something goes wrong

- "Email sign-in is not switched on": step 2, part 2.
- "The server said no": the rules are not published yet. Step 3, part 4.
- Nothing changes after an upload: open the game, leave it open for a minute, then close it and open it again.
- The free plan has daily limits on reads and writes. If a lot of people play and you reach them, accounts stop until the next day; villages keep working on each device and catch up afterwards.
