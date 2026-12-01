# Trainer Hub / Poke Hub local API

Base URL: `http://localhost:7777` (the port is set by `port` in `brand.json`). It's served only on this computer (127.0.0.1); nothing is exposed to the network.

**Access rules:**
- **GET:** any same-origin page (plugins) or local program. Also cross-origin from pages on `http://localhost:*` / `http://127.0.0.1:*` (CORS).
- **POST:** same-origin pages and local programs only. Every POST must send the header `X-PokeHub: 1` and a JSON body.

## Read

### `GET /api/games`: the user's games
```json
[{ "id": "firered", "name": "FireRed", "platform": "GBA", "emulator": "mgba", "rom": "E:\\...\\FireRed.gba",
   "tag": "Clean US v1.0 · randomizer base", "color": "#f08030", "sprite": "a:charizard",
   "randomizable": true, "runnable": false, "hackProfile": null, "links": [], "ready": true }]
```
- `ready`: the game file and its emulator were both found.
- `randomizable`: an original game (randomizer runs possible).
- `runnable` + `hackProfile` (`radical-red`, `unbound` or `hack`): a ROM hack (challenge runs).
- `sprite`: use it as an image with `/sprites/ani/<name>.gif` (drop the `a:` prefix).

### `GET /api/runs`: runs made in the Run Builder
```json
[{ "id": "run-mwjsfon0", "name": "Random Evo FireRed", "base": "firered", "baseName": "FireRed", "platform": "GBA",
   "created": "2026-11-16T21:02:11.000Z", "options": { "evolutions": "RANDOM" }, "rules": ["nuzlocke", "dupes"],
   "hack": false, "ready": true }]
```
For ROM-hack runs, `options` is `{ "inGame": { ... } }` and `hack` is `true`. Notes and Nuzlocke encounters for each run live in `GET /api/data` → `runs[<run id>]`.

### `GET /api/data`: the user's saved hub data
```json
{ "trainer": "HUNTER", "skin": "classic",
  "custom": { "title": ["mewtwo", "..."], "header": ["charizard", "pikachu", "gengar"], "tiles": {}, "tagline": "" },
  "cards": [{ "uid": "…", "name": "Umbreon EX", "set": "Fates Collide", "number": "119", "lang": "English", "variant": "holofoil",
              "format": "Raw", "condition": "NM", "cost": "120", "market": 150.81, "asking": "", "status": "In PC", "photo": "https://…" }],
  "streamers": [{ "name": "Playa", "platform": "twitch", "handle": "the_poke_playa" }],
  "runs": { "run-mwjsfon0": { "notes": "…", "nuzlocke": [{ "route": "Route 1", "mon": "Pidgey", "status": "Dead" }] } },
  "notes": { "firered": "Badge 3, team: …" }, "sheets": { "mine": "", "template": "…/copy" } }
```
Card `status` is one of `In PC`, `For Sale`, `Want` or `Sold`.

### `GET /api/plugins`: installed plugins
```json
[{ "id": "hello-hub", "name": "Hello Hub", "desc": "Example dashboard plugin", "sprite": "a:porygon2", "color": "#cfe3ff",
   "src": "/plugins/hello-hub/index.html", "external": false, "newTab": false, "version": "1.0.0" }]
```

### Other GETs
| Endpoint | Returns |
|---|---|
| `/api/backup` | `{ last, folders, tracked: [...], keep }`: save-backup status |
| `/api/pokedex` | `[{ id: "mrmime", name: "Mr Mime" }, …]`: all 1,025 species |
| `/api/cards/search?q=umbreon&lang=en` | Up to 24 cards with `image`, `set`, `number`, `market` (TCGplayer USD), `cardmarket.trend` (EUR). `lang=ja` for Japanese. |
| `/api/cards/price?id=<tcgdex id>&lang=en` | One card's latest prices |
| `/api/brand` | `brand.json` (app name, version, …). Trainer Hub only. |
| `/api/setup/status` | Emulators/Java/randomizer found or not, OS, folders. Trainer Hub only. |
| `/sprites/ani/<name>.gif` | 3D animated Pokémon sprite (downloaded on first use) |
| `/sprites/<dex number>.gif`, `/sprites/<item-name>.png` | Pixel sprite, item icon |

## Actions (POST, header `X-PokeHub: 1`)

| Endpoint | Body | Does |
|---|---|---|
| `/api/launch` | `{ "id": "<game id or run id>" }` | Opens it in the emulator. Also `games`, `tools`, `backups`, `folder` (open folders) and `randomizer`. |
| `/api/live` | `{ "streamers": [{ "platform": "twitch", "handle": "the_poke_playa" }] }` | Live status: `[{ platform, handle, live, title, url, viewers? }]` (cached 2 minutes; Twitch/YouTube/Kick, no keys) |
| `/api/runs/create` | `{ "name", "base": "<game id>", "options": {…}, "rules": [] }` | Makes a run (randomized copy or hack copy) |
| `/api/runs/archive` | `{ "id": "<run id>" }` | Moves a run's files to an Archive folder |
| `/api/backup` | `{}` | Backs up changed saves now |
| `/api/data` | the whole data object | **Replaces** the saved data. Read it first, change your part, write it all back. |

Example from Node:
```js
await fetch('http://localhost:7777/api/launch', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PokeHub': '1' }, body: JSON.stringify({ id: 'firered' }) });
```

**Writing `/api/data` from a plugin:** keep your own data under one key (for example `data.plugins['zach-dashboard']`), so you never overwrite the hub's fields.
