# Guide for AI coding assistants

Trainer Hub is a local web app: a Node server (`app/server.js`, no npm dependencies) plus one page (`app/index.html`). It launches Pokémon games in emulators, builds runs, tracks live streamers and cards, and can show **other dashboards as plugins**. Read `docs/INTEGRATION.md` and `docs/API.md` before changing anything.

## Run it
```bash
node app/server.js --no-open          # http://localhost:7777
POKEHUB_PORT=7790 node app/server.js  # another port (PowerShell: $env:POKEHUB_PORT='7790')
```
Needs Node.js 18+. It creates `data/` (settings, cards, runs), `runs/` and `backups/` on first start. The title screen needs a key press, and a first run asks for a trainer name. To skip all that while testing, open `http://localhost:7777/?embed=1&view=home`.

## The most common task: integrate an existing dashboard

Make the dashboard a **plugin**. Don't edit `app/` to do it.

1. **Choose the type.**
   - **Static dashboard** (plain HTML/JS, or a framework that builds to static files): make a local plugin. Copy `examples/hello-hub` to `plugins/<id>/`, set `plugin.json` (`name`, `desc`, `sprite` like `"a:rotom"`, `color`, `entry`), and put the built files in that folder. Every asset path must be **relative** (Vite: `base: './'`; CRA: `"homepage": "."`), because the plugin is served at `/plugins/<id>/`.
   - **Dashboard that needs its own server or a login:** make a hosted plugin. Use a `plugin.json` with `"url"` (see `examples/hosted-dashboard`). It must allow being framed from `http://localhost:7777` (no `X-Frame-Options: DENY`, and a `frame-ancestors` that allows it). Otherwise set `"openInNewTab": true`.
2. **Follow the hub's skin.** Listen for `message` events with `data.type === 'trainerhub:hello'` and apply `data.theme` as CSS variables. Post `{type:'trainerhub:ready'}` to `parent` on load. The pattern is in `examples/hello-hub/index.html`.
3. **Use hub data only through the API in `docs/API.md`.** A local plugin is same-origin: `fetch('/api/games')`, and POSTs need the header `X-PokeHub: 1`. Store the plugin's own data under `data.plugins['<id>']` (read `/api/data`, change only that key, write the whole object back).
4. **Keep it inside the frame.** It should work at roughly 900–1100 px wide and on a phone, without its own full-page chrome when inside the hub.

The `<id>` is the folder name: letters, numbers, `-` and `_` only.

## Test checklist (do all of these and report the results)
1. Copy the plugin folder into `plugins/`, then start or restart the server.
2. `GET http://localhost:7777/api/plugins` lists the plugin, and `http://localhost:7777/plugins/<id>/` returns 200.
3. Open `http://localhost:7777/?embed=1&view=plug:<id>` (no title screen; good for automated checks) and also the normal hub at `http://localhost:7777` (press a key, then press the plugin's tile). The dashboard renders inside the hub with no console errors and no 404s from the plugin's own files. (A 404 for `/fonts/PokemonSolid.ttf` is expected: that optional logo font isn't shipped, and the hub falls back to another font.)
4. Change the skin (Trainer tile → Skins, e.g. Team Rocket) and confirm the plugin's colors follow.
5. If it uses the API, confirm the data matches what the hub shows (Play tile → games and runs).
6. Hub inside the dashboard (if wanted): frame `http://localhost:7777/?embed=1&view=watch` (or `games`, `cards`, `tools`). A dashboard served from `http://localhost:<port>` can also `fetch('http://localhost:7777/api/games')` cross-origin; POSTs only work same-origin.
7. Deliver the plugin as a zip of `plugins/<id>/` (the folder that contains `plugin.json`). To install it, someone unzips it into their hub's `plugins` folder and restarts.

## Rules
- **Never add game files** (`.gb`, `.gbc`, `.gba`, `.nds`, ROMs), Nintendo/Pokémon images, fonts, API keys or personal data to the repo or a plugin. Sprites are downloaded at runtime from public sources.
- **Don't commit** `data/`, `runs/`, `backups/`, `plugins/<id>/` (user installs), `app/sprites/` or zips; `.gitignore` already covers them.
- **Changes to the hub itself** (`app/`): keep the zero-dependency Node server; keep POST endpoints behind the `X-PokeHub` header; don't use `confirm()`/`alert()` (embedded browsers block them). Use the existing `armed(button)` click-twice pattern.
- **Packaging a release:** `powershell -File build/make-zip.ps1` (bump `version` in `brand.json` first).
