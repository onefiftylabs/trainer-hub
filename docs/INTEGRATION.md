# Trainer Hub integration guide

Connect another dashboard and Trainer Hub, both ways:

- **Your dashboard → inside the hub** : as a **plugin tile**.
- **The hub → inside your dashboard:** with **embed links** and a small **local API**.

| File | What it is |
|---|---|
| `START-HERE.md` | This guide |
| `API.md` | Every hub endpoint with example responses |
| `plugin-template/hello-hub/` | A working example plugin: reads the hub's data, follows its skin, launches a game. Copy it to start. |
| `plugin-template/hosted-dashboard/` | A plugin that just points at a dashboard you host somewhere (one JSON file) |

## 0. Run the hub locally

1. Download Trainer Hub (link in the README), unzip it and double-click **START-TRAINER-HUB** (Mac: `start.command`). You need Node.js 18+.
2. It opens at **http://localhost:7777**. Go through Setup if you want games in it; plugins work without any.

(The source is on GitHub: https://github.com/onefiftylabs/trainer-hub. Plugin support ships in v1.1.0.)

## 1. Put your dashboard inside the hub (plugin)

A plugin is a folder inside the hub's `plugins/` folder:

```
Trainer Hub/plugins/my-dashboard/
  plugin.json
  index.html  (+ your js/css/images…)
```

`plugin.json`:

```json
{
  "name": "My Dashboard",
  "desc": "One line shown on the tile",
  "sprite": "a:rotom",
  "color": "#ffd9a0",
  "entry": "index.html",
  "version": "1.0.0"
}
```

- **Folder name = plugin id.** Use letters, numbers, `-` and `_` only.
- **`sprite`:** any Pokémon as `a:<name>` (lowercase, no spaces or punctuation: `a:mrmime`, `a:hooh`), or an item like `poke-ball`.
- **`entry`:** the page to open, relative to the folder. Default: `index.html`.
- Restart the hub. A new tile appears on the home screen, and clicking it shows your dashboard inside the hub, full width.

### Two kinds of plugin

1. **Local files (recommended).** The hub serves your folder at `/plugins/<id>/`. That's the **same origin as the hub**, so your code can call the hub API with plain `fetch('/api/...')`, including actions such as launching a game. Build your dashboard as static files (any framework that builds to plain HTML/JS/CSS works: Vite, React, Svelte…). Use **relative paths** for assets (`./app.js`, or set Vite `base: './'`).
2. **Hosted elsewhere.** Instead of `entry`, set `"url": "https://your-dashboard…"` (see `plugin-template/hosted-dashboard`). The hub shows it in a frame. Your site must allow being framed (no `X-Frame-Options: DENY` and no `frame-ancestors` that blocks localhost). If it can't be framed, set `"openInNewTab": true` and the tile opens it in a new tab instead. A hosted dashboard can **read** the hub API from the browser only when it runs on `http://localhost:<port>` (see section 2B); actions are same-origin only.

### Match the hub's look (optional but nice)

After your page loads, the hub sends it a message with its current skin colors and the trainer's name:

```js
addEventListener('message', e => {
  if (e.data?.type !== 'trainerhub:hello') return;
  // e.data = { appName, trainer, skin, api, theme: { btn, btn3, accent, screen, ink, white, muted, red, blue, sans, pix, logo, … } }
  for (const [k, v] of Object.entries(e.data.theme)) document.documentElement.style.setProperty('--' + k, v);
});
parent.postMessage({ type: 'trainerhub:ready' }, '*'); // ask for it again any time
```

It's sent again whenever the user changes skin (Team Rocket, Cynthia…). `hello-hub/index.html` shows the full pattern.

## 2. Put the hub inside your dashboard

### A. Embed any section (no code)

Frame these URLs. `embed=1` hides the title screen and the Pokédex frame and shows just that section:

| What | URL |
|---|---|
| Live streamers + live Pokémon browsing | `http://localhost:7777/?embed=1&view=watch` |
| Games (Play buttons) | `http://localhost:7777/?embed=1&view=games` |
| Run builder | `http://localhost:7777/?embed=1&view=games&sub=runs` |
| Challenge wheel | `http://localhost:7777/?embed=1&view=games&sub=wheel` |
| Card prices + collection | `http://localhost:7777/?embed=1&view=cards` |
| Tools / guides | `http://localhost:7777/?embed=1&view=tools` |
| The whole hub home | `http://localhost:7777/?embed=1` |

```html
<iframe src="http://localhost:7777/?embed=1&view=watch" style="width:100%;height:800px;border:0"></iframe>
```

### B. Read the hub's data (your own widgets)

From a page served on **`http://localhost` or `http://127.0.0.1` (any port)**, these GET requests work cross-origin (the hub sends CORS headers for local origins):

```js
const hub = 'http://localhost:7777';
const games = await fetch(hub + '/api/games').then(r => r.json());   // the user's games
const runs  = await fetch(hub + '/api/runs').then(r => r.json());    // randomizer / challenge runs
const data  = await fetch(hub + '/api/data').then(r => r.json());    // trainer, skin, cards, streamers, notes
```

From a Node backend (server to server), every endpoint works, including POSTs. Send the header `X-PokeHub: 1`. See `API.md`.

**Not possible by design:** pages on other domains can't read the hub, and only same-origin pages or local programs can trigger actions (launching games, creating runs). That's what keeps random websites from controlling someone's PC.

## 3. Installing a plugin

Zip the plugin folder (the folder with `plugin.json` in it) and share it. To install it, unzip it into the hub's `plugins` folder (`Trainer Hub\plugins\`) and restart the hub. A hosted plugin only needs its `plugin.json` with the `url`.

## Checklist

- [ ] `plugin.json` has `name` plus `entry` or `url`
- [ ] Asset paths are relative (works under `/plugins/<id>/`)
- [ ] Looks right at roughly 900–1100 px wide (the hub frame) and on a phone
- [ ] Optional: listens for `trainerhub:hello` to match the hub's skin
- [ ] No secrets or personal tokens in the folder (it runs on other people's PCs)

