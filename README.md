# Deedholm

Log real deeds, build a village. Deedholm is a workout, study, project and work tracker that plays as a 3D village-builder. It runs in the browser, installs on a phone or computer, works offline, and has no build step.

![A late-game village in summer](docs/village.png)

## How it plays

| You do | You earn | It pays for |
| --- | --- | --- |
| Workouts | Brawn | Raising buildings, extending them, clearing forest |
| Study | Insight | The tech tree (66 studies over seven ages) |
| Side projects | Craft | Fitting buildings out: every even level |
| Paid work | Coin | Settlers, animals, decoration |

- **Goods** (food, timber, stone, iron, coal, power) arrive by themselves, but only while the Hearth is lit, only up to the storage limit, and nothing can be bought with goods alone. No deeds, no progress.
- **Ages** need offerings of all four currencies, finished studies and enough settlers.
- **Pay is measured against your own weekly targets.** Meeting a target earns 700 points of that currency before bonuses, whether the target is 3 hours or 30.
- **Pacing:** someone who meets all four targets every week finishes in about 96 weeks; someone doing double takes about 64. Check with `node tools/simulate.js`.
- **Rest is fine.** Rest days keep the Hearth lit, a quiet week only halves the steady-weeks bonus, and workout time past three hours in a day earns a quarter.

## Put it on your phone

1. Push this folder to a GitHub repository.
2. In the repository, open Settings, then Pages, and deploy from the `main` branch, root folder.
3. Open the Pages address on your phone. In Chrome on Android, use the menu and choose Install app or Add to Home screen. In Safari on iPhone, use Share, then Add to Home Screen. Chrome and Edge on a computer show an install button in the address bar.

This version keeps its data in the browser on that device. Settings has a backup you can download and restore elsewhere.

To run it locally: `python3 -m http.server`, then open `http://localhost:8000`.

## Code

| File | Job |
| --- | --- |
| `js/rules.js` | All data, prices and logic. No drawing, no storage; runs in Node |
| `js/models.js` | Every building, animal and ornament, made from simple shapes in code |
| `js/world.js` | The island: terrain, sea, paths, people, weather, time of day, camera |
| `js/ui.js` | The logger, menus and rewards |
| `js/store.js` | Saving, and account sync when it runs as a Claude artifact |
| `js/content.js` | Names, villager lines, visitors, keepsakes |
| `tools/simulate.js` | A bot that plays the game to check the pacing |

To change how long the game lasts, edit `WEEKS` in `js/rules.js`: every price is worked out from it. After changing any file, bump `VERSION` in `sw.js` so installed copies update.

To feed it from another tracker, call `G.addLog(state, logs, { k: 'workout', a: 'Push day', m: 60, f: 1, d: '2026-12-29' }, Date.now())`.

## Credits

[three.js](https://threejs.org) (MIT), [Figtree](https://github.com/erikdkennedy/figtree) and [Grenze Gotisch](https://github.com/Omnibus-Type/Grenze-Gotisch) (SIL Open Font License). Licence texts are in `licences/`.
