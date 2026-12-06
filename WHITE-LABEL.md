# White-label guide (for whoever shares the hub)

Everything you can rebrand lives in **`brand.json`** in the top folder. Edit it with any text editor, restart the hub, and refresh the page.

| Setting | What it changes | Example |
|---|---|---|
| `appName` | Name on the title screen, header, browser tab and Setup | `"Trainer Base"` |
| `tagline` | Line under the logo, for the Classic skin (each user can override it in Trainer → Customize) | `"GOTTA PLAY 'EM ALL"` |
| `titleSubheader` | Small text under the logo on the title screen | `"NATIONAL HUB SYSTEM"` |
| `creatorName`, `creatorUrl` | "Made by …" credit under the hub and in Setup | `"Your Name"`, `"https://twitch.tv/yourname"` |
| `supportUrl` | "Get help" link (Discord, email form…) | `"https://discord.gg/…"` |
| `version` | Shown in the credit line, so people know which version they have | `"1.0.0"` |
| `port` | Local web address port (only change it if 7777 is taken) | `7777` |
| `defaultSkin` | Starting skin: `classic`, `rocket`, `aqua`, `magma`, `galactic`, `plasma`, `skull`, `cynthia`, `lance`, `leon`, `ash`, `red`, `blue`, `misty`, `brock`, `steven`, `giovanni`, `n`, `diantha`, `raihan` | `"rocket"` |
| `featuredPokemon.titleScreen` | Exactly 5 Pokémon for the title screen (lowercase, no spaces or punctuation: `mrmime`, `hooh`) | `["mewtwo","dragonite","arcanine","ninetales","mimikyu"]` |
| `featuredPokemon.header` | Exactly 3 Pokémon for the header | `["charizard","pikachu","gengar"]` |
| `cardSheetTemplateUrl` | "Copy the template" button (a Google Sheet link ending in `/copy`, shared view-only by link) | |
| `streamers` | Channels everyone starts with in Watch → Live now. Put your own channel first. `platform` is `twitch`, `youtube` or `kick`; `handle` is the name in the channel's link. | `[{"name":"Me","platform":"twitch","handle":"myname"}]` |
| `extraLinks` | Extra link cards for `cards`, `tools`, `shop` or `shows`: each is `{"name","desc","url","sprite"}` (`sprite` like `"a:pikachu"`) | |

### Branded editions (1.2.0+)

All optional. Leave them out and the hub looks and works as before.

| Setting | What it changes | Example |
|---|---|---|
| `modules` | Which main tiles show: any of `play`, `cards`, `tools`, `watch`, `trainer`, `setup`. Leaving out `play` also hides game-only parts. | `["cards","trainer"]` |
| `startView` | The tile that opens after PRESS START | `"cards"` |
| `customSkin` | Your own skin, made the default with `defaultSkin`: `{"id","name","desc","mascot","emblem","tag","lead","sub","c":{colors}}`. Copy the color keys from an example below. | |
| `tileSprites` | Pokémon on each main tile | `{"cards":"blastoise"}` |
| `parade` | National Dex numbers for the walking parade on the title screen | `[7,8,9]` |
| `titleHero` | `{"sunglasses":true,"shades":{"x":0.17,"y":0.17,"w":0.56,"rotate":-6}}` puts pixel shades on the first title Pokémon. `x`, `y`, `w` are fractions of the sprite's width and height. With shades on, the sprite holds one frame and bobs together with them so they stay on its face; add `"freeze":false` to keep it animated. | |
| `introMusic` | Music after the opening click: `{"youtube":"<video id>","file":"intro.mp3","title","start","volume"}`. If `app/media/<file>` exists it plays with no video. Otherwise a small YouTube player shows; YouTube requires it to stay visible. Only use audio you have the rights to. | |
| `introGateText` | Text on the "click to enter" screen (shown when there's intro music or a splash) | `"CLICK TO ENTER"` |
| `introSplash` | A splash before the title: `{"text","sprite","seconds"}`. The Pokémon drops in, the shades slam on, and the words slam in one at a time. | `{"text":"BIG MAN BLASTOISE","sprite":"blastoise","seconds":5}` |

Pokémon names can include forms with a hyphen, like `blastoise-mega`.

Users' own choices (name, skin, custom Pokémon, streamers) are saved in their `data` folder and override these defaults after first start.

## Sending it to someone

1. Edit `brand.json`.
2. Make the zip: run `pwsh -File build\make-zip.ps1` (PowerShell 7, so the zip opens cleanly on Macs). Add `-BrandPath other\brand.json -OutDir somewhere` to build a different edition. It leaves out personal folders (`data`, `runs`, `backups`, downloaded sprites) and any game or tool files, and writes `TrainerHub-<version>.zip` next to the kit folder.
3. Send the zip. They unzip it and double-click **START-TRAINER-HUB**; the README and the in-app Setup tile walk them through the rest.

## Before you share widely

- **Don't add games, game images or fonts to the zip.** The hub downloads sprites from public sources when needed. The Pokémon-style logo font isn't included (it falls back to a similar free font); people can add their own `PokemonSolid.ttf` to `app\fonts`.
- **Naming:** for wide public sharing, a name without "Pokémon"/"Poké" (e.g. "Trainer Hub") is safer.
- **Test on a Mac** before announcing Mac support. The kit is built for Mac, but only Windows has been tested.
- **New versions:** bump `version` and send a new zip. Tell people to replace only the `app` folder and the start files, so their data stays put.
