# Trainer Hub

Your Pokémon home base: launch your games, build randomizer and Nuzlocke runs, follow streamers, check card prices and track your collection. Everything runs on your own computer.

**Download:** [TrainerHub.zip](https://github.com/onefiftylabs/trainer-hub/releases/latest/download/TrainerHub.zip) (always the newest version)

## Quick start (about 10 minutes)

1. **Unzip** this folder somewhere you'll keep it, like your Documents folder.
2. **Start it:**
   - **Windows:** double-click **START-TRAINER-HUB**.
   - **Mac:** double-click **start.command** (the first time: right-click it, choose **Open**, then **Open** again).
   - **Linux:** run `./start.sh`.

   If it says you need **Node.js**, install the free "LTS" version from [nodejs.org](https://nodejs.org/en/download), then start it again.
3. Your browser opens the hub at **http://localhost:7777**. Press any key on the title screen and enter your trainer name.
4. Open the **Setup** tile and follow the steps:
   1. Install the emulators: **mGBA** (Game Boy, Game Boy Color and Game Boy Advance) and **melonDS** (DS).
   2. Put your game files in the **games** folder and click **Scan folder**, then **Add**.

That's it: press **▶ Play** on any game.

Keep the black START window open while you use the hub; closing it stops the hub. On Windows, **Setup → Start automatically** starts it silently whenever you sign in.

## What's in this folder

| Folder / file | What it's for |
|---|---|
| `START-TRAINER-HUB.cmd`, `start.command`, `start.sh` | Start the hub (Windows, Mac, Linux) |
| `games/` | Put your `.gb`, `.gbc`, `.gba` and `.nds` game files here |
| `tools/` | Optional extras, such as the Universal Pokémon Randomizer (Setup step 4) |
| `data/` | Your settings, cards, notes and runs (created on first start). **Back this up** if you move computers. |
| `runs/` | Game copies made for your runs, each with its own save |
| `backups/` | Automatic save backups, made every 30 minutes when a save changes (the newest 60 are kept) |
| `brand.json` | Name and branding (for whoever shared the hub with you) |
| `app/` | The hub's program files |

## Optional features

- **Randomizer runs** (random evolutions, random starters, Nuzlocke presets): install Java and the Universal Pokémon Randomizer ZX. Setup step 4 walks you through it.
- **ROM hacks** (Radical Red, Unbound…): apply the hack's patch to your own game, add the patched file in Setup, and pick its type. Runs then use the hack's own new-game options.
- **Card prices**: built in, with live TCGplayer and Cardmarket prices for English and Japanese cards. PriceCharting graded prices need your own PriceCharting subscription token (Cards → PriceCharting).
- **Card spreadsheet**: Setup step 5 links a Google Sheets collection template. Copy it, then paste your copy's link.
- **Live streams**: Watch → Live now. Add any Twitch, YouTube or Kick channel to see when it's live.

## Plugins and embedding

- **Add another dashboard as a tile:** put it in the `plugins` folder (each plugin is a folder with a `plugin.json`), then restart the hub.
- **Show part of the hub in another dashboard:** frame `http://localhost:7777/?embed=1&view=watch` (or `view=games`, `cards`, `tools`).
- Developer details: `docs/INTEGRATION.md`, `docs/API.md` and the examples in `examples/`. Using an AI coding assistant? Point it at this repo; `AGENTS.md` tells it how to build and test a plugin.

## Updating

When you get a new version, replace the `app` folder (and the start files) with the new ones. Keep your `data`, `games`, `runs`, `backups` and `tools` folders; they hold your stuff.

## Privacy

The hub only runs on your computer (`localhost`); nothing is uploaded. To show sprites, prices and live status, it fetches public data from: PokéAPI and Pokémon Showdown (sprites and Pokémon names), TCGdex (card prices), decapi.me, YouTube and Kick (live status), and PriceCharting (only if you add a token). Your PriceCharting token stays in `data/secrets.json` on your computer.

## Troubleshooting

- **"Play" does nothing or says emulator not found:** open Setup, press **Re-check**, or paste the emulator's path in step 1.
- **Port already in use:** another copy is already running. Open http://localhost:7777, or change `port` in `brand.json`.
- **Mac says the file can't be opened:** right-click `start.command`, choose **Open**, then **Open**.

## Legal

This is an unofficial fan project. It is not affiliated with or endorsed by Nintendo, Game Freak, Creatures or The Pokémon Company. Pokémon and all related names are trademarks of their owners. No games, game images or fonts are included. Only use game files you made from cartridges you own.
