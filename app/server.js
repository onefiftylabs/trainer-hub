// Trainer Hub (white-label kit) — local launcher. Serves the hub page and starts emulators on click.
// Listens only on this computer (127.0.0.1) and only launches games the owner added in Setup.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync, exec } = require('child_process');

// ---------- Folders (everything stays inside the kit folder) ----------
const APP = __dirname;
const KIT = path.dirname(APP);
const DATA_DIR = path.join(KIT, 'data');
const CONFIG = path.join(DATA_DIR, 'config.json');   // emulator/tool paths + the owner's games
const DATA = path.join(DATA_DIR, 'data.json');        // trainer name, skin, notes, cards…
const RUNS = path.join(DATA_DIR, 'runs.json');
const GAMES_DIR = path.join(KIT, 'games');
const TOOLS_DIR = path.join(KIT, 'tools');
const RUNS_DIR = path.join(KIT, 'runs');
const BACKUP_ROOT = path.join(KIT, 'backups');
const BRAND_FILE = path.join(KIT, 'brand.json');
for (const d of [DATA_DIR, GAMES_DIR, TOOLS_DIR]) fs.mkdirSync(d, { recursive: true });

const readJSON = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));
const brand = () => readJSON(BRAND_FILE, {});
const PORT = Number(process.env.POKEHUB_PORT) || Number(brand().port) || 7777;
const URL_ = `http://localhost:${PORT}`;
const IS_WIN = process.platform === 'win32', IS_MAC = process.platform === 'darwin';
const { build: buildSettings } = require('./rando-settings');
const online = require('./online');
let creating = false;

// ---------- Finding emulators and tools ----------
const exists = p => !!p && fs.existsSync(p);
function globDir(dir, test, depth = 2) { // small recursive search, no dependencies
  const out = [];
  const walk = (d, n) => { let items = []; try { items = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const it of items) { const p = path.join(d, it.name); if (it.isFile() && test(it.name)) out.push(p); else if (it.isDirectory() && n > 0) walk(p, n - 1); } };
  walk(dir, depth); return out;
}
const LOCAL = process.env.LOCALAPPDATA || '', PF = process.env.ProgramFiles || 'C:\\Program Files', PF86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
const CANDIDATES = {
  mgba: () => IS_WIN ? [path.join(PF, 'mGBA', 'mGBA.exe'), path.join(PF86, 'mGBA', 'mGBA.exe'), path.join(LOCAL, 'Programs', 'mGBA', 'mGBA.exe'), ...globDir(TOOLS_DIR, n => n.toLowerCase() === 'mgba.exe')]
    : IS_MAC ? ['/Applications/mGBA.app/Contents/MacOS/mGBA', path.join(os.homedir(), 'Applications/mGBA.app/Contents/MacOS/mGBA')]
    : ['/usr/bin/mgba-qt', '/usr/local/bin/mgba-qt', '/usr/bin/mgba'],
  melonds: () => IS_WIN ? [...globDir(path.join(LOCAL, 'Microsoft', 'WinGet', 'Packages'), n => n.toLowerCase() === 'melonds.exe', 2), path.join(PF, 'melonDS', 'melonDS.exe'), ...globDir(TOOLS_DIR, n => n.toLowerCase() === 'melonds.exe')]
    : IS_MAC ? ['/Applications/melonDS.app/Contents/MacOS/melonDS', path.join(os.homedir(), 'Applications/melonDS.app/Contents/MacOS/melonDS')]
    : ['/usr/bin/melonDS', '/usr/local/bin/melonDS'],
  java: () => IS_WIN ? [...['Eclipse Adoptium', 'Java', 'Microsoft', 'Zulu'].flatMap(v => globDir(path.join(PF, v), n => n.toLowerCase() === 'java.exe', 3)), ...globDir(TOOLS_DIR, n => n.toLowerCase() === 'java.exe', 4)]
    : ['/usr/bin/java', '/usr/local/bin/java', '/opt/homebrew/opt/openjdk/bin/java'],
  randomizer: () => globDir(TOOLS_DIR, n => /^PokeRandoZX.*\.jar$/i.test(n), 3),
};
function javaOnPath() { try { return spawnSync(IS_WIN ? 'java.exe' : 'java', ['-version']).status === 0 ? (IS_WIN ? 'java.exe' : 'java') : null; } catch { return null; } }
function resolveTool(key, cfg = readJSON(CONFIG, {})) {
  const set = cfg.paths?.[key];
  if (exists(set)) return set;
  const hit = CANDIDATES[key]().find(exists);
  if (hit) return hit;
  return key === 'java' ? javaOnPath() : null;
}
const emulatorFor = (name, cfg) => resolveTool(name, cfg);

// ---------- Opening files, folders and the browser on any OS ----------
const run = (exe, args, cwd) => { const p = spawn(exe, args, { cwd, detached: true, stdio: 'ignore' }); p.on('error', e => console.error('launch failed:', e.message)); p.unref(); };
const openPath = p => IS_WIN ? run('explorer.exe', [p], path.dirname(p)) : run(IS_MAC ? 'open' : 'xdg-open', [p], path.dirname(p));
const openUrl = u => exec(IS_WIN ? `start "" ${u}` : `${IS_MAC ? 'open' : 'xdg-open'} ${u}`);

// ---------- Reading a game file's header (to name it and spot originals vs ROM hacks) ----------
const KNOWN = { BPR: ['FireRed', 'charizard'], BPG: ['LeafGreen', 'venusaur'], BPE: ['Emerald', 'rayquaza'], AXV: ['Ruby', 'groudon'], AXP: ['Sapphire', 'kyogre'],
  IPK: ['HeartGold', 'hooh'], IPG: ['SoulSilver', 'lugia'], CPU: ['Platinum', 'giratina'], ADA: ['Diamond', 'dialga'], APA: ['Pearl', 'palkia'],
  IRB: ['Black', 'zekrom'], IRA: ['White', 'reshiram'], IRE: ['Black 2', 'kyuremblack'], IRD: ['White 2', 'kyuremwhite'] };
const HACK_WORDS = [[/radical/i, 'Radical Red', 'radical-red', 'hydreigon'], [/unbound/i, 'Pokémon Unbound', 'unbound', 'lucario'], [/gamma/i, 'Gamma Emerald', 'hack', 'rayquaza'],
  [/inclement/i, 'Inclement Emerald', 'hack', 'rayquaza'], [/sacred/i, 'Sacred Gold', 'hack', 'typhlosion'], [/storm/i, 'Storm Silver', 'hack', 'lugia'], [/renegade/i, 'Renegade Platinum', 'hack', 'giratina'],
  [/volt/i, 'Volt White', 'hack', 'zekrom'], [/blaze/i, 'Blaze Black', 'hack', 'reshiram'], [/crystal\s*clear/i, 'Crystal Clear', 'hack', 'suicune'], [/emerald\s*rogue/i, 'Emerald Rogue', 'hack', 'rayquaza']];
// Game Boy headers have no game code, so originals are recognised by their internal title.
const KNOWN_GB = [[/^POKEMON RED/, 'Red', 'charizard'], [/^POKEMON BLUE/, 'Blue', 'blastoise'], [/^POKEMON YELLOW/, 'Yellow', 'pikachu'],
  [/^POKEMON GREEN/, 'Green', 'venusaur'], [/^POKEMON_GLD/, 'Gold', 'hooh'], [/^POKEMON_SLV/, 'Silver', 'lugia'], [/^PM_CRYSTAL/, 'Crystal', 'suicune']];
function inspectGameBoy(file, buf) {
  const size = fs.statSync(file).size, title = buf.toString('latin1', 0x134, 0x144).replace(/[\0\x80-\xff]/g, '').trim();
  const k = KNOWN_GB.find(([re]) => re.test(title)), hackWord = HACK_WORDS.find(([re]) => re.test(path.basename(file)));
  const looksHack = !!hackWord || /patched|hack/i.test(path.basename(file)) || (k && size > 2 * 1024 * 1024);
  return { rom: file, file: path.basename(file), platform: /\.gbc$/i.test(file) ? 'GBC' : 'GB', title, code: k ? 'GB-' + k[1].toUpperCase() : 'GB', sizeMB: Math.round(size / 1048576),
    suggestedName: hackWord ? hackWord[1] : k ? k[1] : path.basename(file).replace(/\.gbc?$/i, ''), type: hackWord ? hackWord[2] : looksHack || !k ? 'hack' : 'original',
    sprite: hackWord ? hackWord[3] : k ? k[2] : 'pikachu', canRandomize: !!k && !looksHack, knownName: k?.[1] };
}
function inspectRom(file) {
  const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(0x150); fs.readSync(fd, buf, 0, 0x150, 0); fs.closeSync(fd);
  if (/\.gbc?$/i.test(file)) return inspectGameBoy(file, buf);
  const isGba = /\.gba$/i.test(file), size = fs.statSync(file).size;
  const title = buf.toString('latin1', isGba ? 0xA0 : 0x00, isGba ? 0xAC : 0x0C).replace(/\0/g, '').trim();
  const code = buf.toString('latin1', isGba ? 0xAC : 0x0C, isGba ? 0xB0 : 0x10).replace(/\0/g, '');
  const known = KNOWN[code.slice(0, 3)];
  const hackWord = HACK_WORDS.find(([re]) => re.test(path.basename(file)));
  // Hacks keep the original code, so also look at the size (GBA originals are 16 MB; most GBA hacks are 32 MB) and the file name.
  const looksHack = !!hackWord || /patched|hack/i.test(path.basename(file)) || (isGba && size > 16 * 1024 * 1024);
  const type = hackWord ? hackWord[2] : looksHack ? 'hack' : known ? 'original' : 'hack';
  return { rom: file, file: path.basename(file), platform: isGba ? 'GBA' : 'DS', title, code, sizeMB: Math.round(size / 1048576),
    suggestedName: hackWord ? hackWord[1] : known ? known[0] : path.basename(file).replace(/\.(gba|gbc?|nds)$/i, ''), type,
    sprite: hackWord ? hackWord[3] : known ? known[1] : 'pikachu', canRandomize: !!known && !looksHack };
}
function scanFolder(folder) {
  if (!exists(folder) || !fs.statSync(folder).isDirectory()) throw new Error('Folder not found: ' + folder);
  const cfg = readJSON(CONFIG, {}), added = new Set((cfg.games || []).map(g => path.resolve(g.rom)));
  return globDir(folder, n => /\.(gba|gbc?|nds)$/i.test(n), 4).slice(0, 200).map(f => { try { return { ...inspectRom(f), alreadyAdded: added.has(path.resolve(f)) }; } catch { return null; } }).filter(Boolean);
}
const COLORS = { GB: ['#c2b84a', '#8bac0f'], GBC: ['#f4c430', '#e3350d', '#3c8d3a'], GBA: ['#e3350d', '#f08030', '#5b3fa8', '#3c8d3a', '#1f5fbf'], DS: ['#d4a017', '#6e8bd6', '#7b5ea7', '#2a9d9a'] };
function addGame({ rom, name, type }) {
  if (!exists(rom)) throw new Error('Game file not found: ' + rom);
  const info = inspectRom(rom), cfg = readJSON(CONFIG, {}); cfg.games = cfg.games || [];
  if (cfg.games.some(g => path.resolve(g.rom) === path.resolve(rom))) throw new Error('That game is already added');
  const t = ['original', 'radical-red', 'unbound', 'hack'].includes(type) ? type : info.type;
  const nm = String(name || info.suggestedName).trim().slice(0, 40);
  let id = nm.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'game'; while (cfg.games.some(g => g.id === id)) id += '-2';
  const pal = COLORS[info.platform]; const g = { id, name: nm, platform: info.platform, emulator: info.platform === 'DS' ? 'melonds' : 'mgba', rom: path.resolve(rom),
    tag: t === 'original' ? `${info.knownName || KNOWN[info.code.slice(0, 3)]?.[0] || 'Original game'} · ${info.code}` : t === 'hack' ? 'ROM hack' : `ROM hack · ${info.suggestedName}`,
    color: pal[cfg.games.length % pal.length], sprite: 'a:' + info.sprite, links: [],
    randomizable: t === 'original' && info.canRandomize, runnable: !(t === 'original' && info.canRandomize), hackProfile: t === 'original' ? null : t };
  cfg.games.push(g); writeJSON(CONFIG, cfg); return g;
}

// ---------- Save backups (copies only; real saves are never touched) ----------
const BACKUP_STATE = path.join(BACKUP_ROOT, 'last.json');
const KEEP_BACKUPS = 60;
const safeName = s => String(s).replace(/[<>:"/\\|?*]/g, '').trim();
function saveFiles() {
  const cfg = readJSON(CONFIG, { games: [] }), list = [];
  const addFor = (label, rom) => { const base = rom.replace(/\.(gba|gbc?|nds)$/i, ''); for (const ext of ['.sav', '.dsv']) if (fs.existsSync(base + ext)) list.push({ label, file: base + ext }); };
  for (const g of cfg.games || []) addFor(g.name, g.rom);
  for (const r of readJSON(RUNS, [])) addFor('Run - ' + r.name, r.rom);
  for (const dir of cfg.extraSaveDirs || []) { if (!fs.existsSync(dir)) continue; for (const f of fs.readdirSync(dir)) if (/\.(sav|dsv)$/i.test(f)) list.push({ label: 'Other', file: path.join(dir, f) }); }
  return list;
}
function backupSaves() {
  fs.mkdirSync(BACKUP_ROOT, { recursive: true });
  const state = readJSON(BACKUP_STATE, { hashes: {}, last: null }), files = saveFiles();
  const changed = files.filter(s => { const h = crypto.createHash('sha1').update(fs.readFileSync(s.file)).digest('hex'); s.hash = h; return state.hashes[s.file] !== h; });
  let folder = null;
  if (changed.length) {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    folder = path.join(BACKUP_ROOT, `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`);
    fs.mkdirSync(folder, { recursive: true });
    for (const s of changed) { fs.copyFileSync(s.file, path.join(folder, safeName(`${s.label} - ${path.basename(s.file)}`))); state.hashes[s.file] = s.hash; }
    state.last = new Date().toISOString(); writeJSON(BACKUP_STATE, state);
    const dirs = fs.readdirSync(BACKUP_ROOT).filter(n => /^\d{4}-\d\d-\d\d /.test(n)).sort();
    for (const old of dirs.slice(0, Math.max(0, dirs.length - KEEP_BACKUPS))) fs.rmSync(path.join(BACKUP_ROOT, old), { recursive: true, force: true });
  }
  return { copied: changed.length, tracked: files.length, folder, last: state.last };
}
function backupStatus() {
  const state = readJSON(BACKUP_STATE, { last: null });
  const folders = fs.existsSync(BACKUP_ROOT) ? fs.readdirSync(BACKUP_ROOT).filter(n => /^\d{4}-\d\d-\d\d /.test(n)).length : 0;
  return { last: state.last, folders, tracked: saveFiles().map(s => s.label + ' - ' + path.basename(s.file)), keep: KEEP_BACKUPS };
}
const autoBackup = why => { try { const r = backupSaves(); if (r.copied) console.log(`Backed up ${r.copied} save(s) (${why})`); } catch (e) { console.error('Backup failed:', e.message); } };

// ---------- Runs ----------
function createRun({ name, base, options, rules }) {
  return new Promise((resolve, reject) => {
    const cfg = readJSON(CONFIG, { games: [] });
    const g = (cfg.games || []).find(x => x.id === base && (x.randomizable || x.runnable));
    if (!g) return reject(new Error('That game can\'t be used for runs'));
    if (!fs.existsSync(g.rom)) return reject(new Error('Base game file not found'));
    const clean = String(name || 'Run').replace(/[^\w \-!]/g, '').trim().slice(0, 40) || 'Run';
    const id = 'run-' + Date.now().toString(36), ext = path.extname(g.rom).slice(1).toLowerCase() || 'gba';
    fs.mkdirSync(RUNS_DIR, { recursive: true });
    const rom = path.join(RUNS_DIR, `${clean} (${id.slice(4)}).${ext}`);
    const saveRun = (extra = {}) => {
      const r = { id, name: clean, base: g.id, baseName: g.name, platform: g.platform, emulator: g.emulator, rom, log: rom + '.log',
        created: new Date().toISOString(), options: options || {}, rules: rules || [], warnings: [], ...extra };
      const runs = readJSON(RUNS, []); runs.unshift(r); writeJSON(RUNS, runs); resolve(r);
    };
    // ROM hacks: the randomizer can't edit them, so a run is a fresh copy of the game with its own save.
    if (!g.randomizable) { fs.copyFile(g.rom, rom, err => err ? reject(err) : saveRun({ log: null, hack: true })); return; }
    const java = resolveTool('java', cfg), jar = resolveTool('randomizer', cfg);
    if (!java) return reject(new Error('Java not found: see Setup → Randomizer'));
    if (!jar) return reject(new Error('Randomizer not found: see Setup → Randomizer'));
    fs.mkdirSync(path.join(DATA_DIR, 'run-settings'), { recursive: true });
    const settingsFile = path.join(DATA_DIR, 'run-settings', id + '.rnqs');
    fs.writeFileSync(settingsFile, buildSettings(options || {}));
    const p = spawn(java, ['-Xmx4608M', '-jar', path.basename(jar), 'cli', '-s', settingsFile, '-i', g.rom, '-o', rom, '-l'], { cwd: path.dirname(jar) });
    let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('error', reject);
    p.on('close', code => {
      if (code !== 0 || !fs.existsSync(rom)) return reject(new Error('Randomizer failed: ' + (out.split('\n').filter(l => /ERROR|Exception/.test(l)).slice(0, 2).join(' ') || 'unknown error')));
      saveRun({ warnings: out.split('\n').filter(l => l.startsWith('WARNING')).map(l => l.trim()) });
    });
  });
}

// ---------- Start automatically with Windows ----------
const startupLnk = () => IS_WIN ? path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', `${safeName(brand().appName || 'Trainer Hub')}.lnk`) : null;
function setStartup(enable) {
  if (!IS_WIN) throw new Error('Automatic start is Windows-only; see the README for Mac/Linux');
  const lnk = startupLnk();
  if (!enable) { if (fs.existsSync(lnk)) fs.unlinkSync(lnk); return false; }
  const vbs = path.join(KIT, 'start-hidden.vbs');
  fs.writeFileSync(vbs, `Set sh = CreateObject("WScript.Shell")\r\nsh.CurrentDirectory = "${APP}"\r\nsh.Run """${process.execPath}"" ""${path.join(APP, 'server.js')}"" --no-open", 0, False\r\n`);
  const ps = `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk.replace(/'/g, "''")}'); $s.TargetPath='wscript.exe'; $s.Arguments='"${vbs.replace(/'/g, "''")}"'; $s.WorkingDirectory='${APP.replace(/'/g, "''")}'; $s.IconLocation='${path.join(APP, 'pokehub.ico').replace(/'/g, "''")},0'; $s.Save()`;
  const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', ps]); if (r.status !== 0) throw new Error('Could not create the startup shortcut');
  return true;
}

// ---------- HTTP ----------
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
const readBody = req => new Promise((ok, fail) => { let b = ''; req.on('data', c => { b += c; if (b.length > 2e6) req.destroy(); }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { fail(e); } }); });

const PLUGINS_DIR = path.join(KIT, 'plugins');
// ---------- Plugins: other dashboards shown as tiles ----------
// Each plugin is a folder in plugins/<id>/ with a plugin.json. It is either a local web app (served here, same origin,
// so it can call /api/*) or a link to a dashboard hosted elsewhere ("url").
const MIME = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8', map: 'application/json', txt: 'text/plain; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', mp3: 'audio/mpeg', mp4: 'video/mp4', wasm: 'application/wasm' };
function listPlugins() {
  fs.mkdirSync(PLUGINS_DIR, { recursive: true });
  return fs.readdirSync(PLUGINS_DIR, { withFileTypes: true }).filter(d => d.isDirectory() && /^[\w-]{1,40}$/.test(d.name)).map(d => {
    const m = readJSON(path.join(PLUGINS_DIR, d.name, 'plugin.json'), null); if (!m || !m.name) return null;
    const url = typeof m.url === 'string' && /^https?:\/\//i.test(m.url) ? m.url : null;
    return { id: d.name, name: String(m.name).slice(0, 30), desc: String(m.desc || '').slice(0, 60), sprite: String(m.sprite || 'a:porygon2'), color: String(m.color || '#cfe3ff'),
      src: url || `/plugins/${d.name}/${String(m.entry || 'index.html').replace(/^\/+/, '')}`, external: !!url, newTab: !!m.openInNewTab, version: m.version || '' };
  }).filter(Boolean);
}
function servePlugin(req, res) {
  const m = req.url.match(/^\/plugins\/([\w-]{1,40})(\/.*)?$/); if (!m) return false;
  const root = path.join(PLUGINS_DIR, m[1]);
  let rel = decodeURIComponent((m[2] || '/').split('?')[0]); if (rel.endsWith('/')) rel += (readJSON(path.join(root, 'plugin.json'), {}).entry || 'index.html');
  const file = path.resolve(root, '.' + rel);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { send(res, 404, { error: 'not found' }); return true; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(fs.readFileSync(file)); return true;
}

const server = http.createServer(async (req, res) => {
  req.rawUrl = req.url; req.url = req.url.split('?')[0];
  const host = (req.headers.host || '').split(':')[0];
  if (!['localhost', '127.0.0.1'].includes(host)) return send(res, 403, { error: 'forbidden' });
  // Write actions need a custom header, which other websites can't send cross-origin.
  const origin = req.headers.origin;
  if (origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) && req.method === 'GET' && req.url.startsWith('/api/')) res.setHeader('Access-Control-Allow-Origin', origin);
  if (req.method === 'POST' && req.headers['x-pokehub'] !== '1') return send(res, 403, { error: 'forbidden' });
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) return send(res, 200, fs.readFileSync(path.join(APP, 'index.html'), 'utf8'), 'text/html; charset=utf-8');
    if (req.method === 'GET' && req.url === '/api/plugins') return send(res, 200, listPlugins());
    if (req.method === 'GET' && servePlugin(req, res)) return;
    if (await online.handle(req, res, send, readBody)) return;
    const asset = req.method === 'GET' && req.url.match(/^\/((?:sprites(?:\/ani)?|fonts|media)\/[\w.-]+\.(gif|png|ttf|ico|mp3|ogg|m4a|wav))$/);
    if (asset) { const f = path.join(APP, asset[1]); if (!fs.existsSync(f)) return send(res, 404, { error: 'not found' });
      res.writeHead(200, { 'Content-Type': { gif: 'image/gif', png: 'image/png', ttf: 'font/ttf', ico: 'image/x-icon', mp3: 'audio/mpeg', ogg: 'audio/ogg', m4a: 'audio/mp4', wav: 'audio/wav' }[asset[2]], 'Cache-Control': 'max-age=86400' }); return res.end(fs.readFileSync(f)); }
    if (req.method === 'GET' && req.url === '/favicon.ico') { res.writeHead(200, { 'Content-Type': 'image/x-icon' }); return res.end(fs.readFileSync(path.join(APP, 'pokehub.ico'))); }

    if (req.method === 'GET' && req.url === '/api/brand') return send(res, 200, brand());
    if (req.method === 'GET' && req.url === '/api/games') {
      const cfg = readJSON(CONFIG, {});
      return send(res, 200, (cfg.games || []).map(g => ({ ...g, ready: exists(g.rom) && exists(emulatorFor(g.emulator, cfg)) })));
    }

    // Setup
    if (req.method === 'GET' && req.url === '/api/setup/status') {
      const cfg = readJSON(CONFIG, {}), t = k => { const p = resolveTool(k, cfg); return { path: p, found: !!p }; };
      return send(res, 200, { os: IS_WIN ? 'windows' : IS_MAC ? 'mac' : 'linux', kit: KIT, gamesDir: GAMES_DIR, toolsDir: TOOLS_DIR, node: process.version,
        mgba: t('mgba'), melonds: t('melonds'), java: t('java'), randomizer: t('randomizer'), games: (cfg.games || []).length,
        startup: { supported: IS_WIN, enabled: IS_WIN && fs.existsSync(startupLnk()) } });
    }
    if (req.method === 'POST' && req.url === '/api/setup/paths') {
      const b = await readBody(req), cfg = readJSON(CONFIG, {}); cfg.paths = cfg.paths || {};
      for (const k of ['mgba', 'melonds', 'java', 'randomizer']) if (k in b) { const v = String(b[k] || '').trim().replace(/^"|"$/g, ''); if (v && !exists(v)) return send(res, 400, { error: `Not found: ${v}` }); cfg.paths[k] = v; }
      writeJSON(CONFIG, cfg); return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && req.url === '/api/setup/scan') { const b = await readBody(req); return send(res, 200, scanFolder(String(b.folder || '').trim().replace(/^"|"$/g, '') || GAMES_DIR)); }
    if (req.method === 'POST' && req.url === '/api/setup/startup') { const b = await readBody(req); return send(res, 200, { enabled: setStartup(!!b.enable) }); }
    if (req.method === 'POST' && req.url === '/api/games/add') return send(res, 200, addGame(await readBody(req)));
    if (req.method === 'POST' && req.url === '/api/games/remove') {
      const { id } = await readBody(req), cfg = readJSON(CONFIG, {}); cfg.games = (cfg.games || []).filter(g => g.id !== id); writeJSON(CONFIG, cfg);
      return send(res, 200, { ok: true }); // only removes it from the hub; the game file itself is never deleted
    }

    if (req.method === 'POST' && req.url === '/api/launch') {
      const { id } = await readBody(req), cfg = readJSON(CONFIG, {});
      const g = (cfg.games || []).find(x => x.id === id);
      if (g) { const emu = emulatorFor(g.emulator, cfg);
        if (!exists(g.rom)) return send(res, 404, { error: `Game file not found: ${g.rom}` });
        if (!emu) return send(res, 404, { error: `${g.platform === 'DS' ? 'melonDS' : 'mGBA'} not found: see Setup` });
        run(emu, [g.rom], path.dirname(g.rom)); return send(res, 200, { ok: true, launched: g.name }); }
      const rn = readJSON(RUNS, []).find(x => x.id === id || 'log:' + x.id === id);
      if (rn) {
        if (id.startsWith('log:')) { if (!exists(rn.log)) return send(res, 404, { error: 'No spoiler log' }); openPath(rn.log); return send(res, 200, { ok: true, launched: 'spoiler log' }); }
        const emu = emulatorFor(rn.emulator, cfg); if (!exists(rn.rom)) return send(res, 404, { error: 'Run file not found' }); if (!emu) return send(res, 404, { error: 'Emulator not found: see Setup' });
        run(emu, [rn.rom], RUNS_DIR); return send(res, 200, { ok: true, launched: rn.name });
      }
      const folders = { folder: KIT, games: GAMES_DIR, tools: TOOLS_DIR, backups: BACKUP_ROOT };
      if (folders[id]) { fs.mkdirSync(folders[id], { recursive: true }); openPath(folders[id]); return send(res, 200, { ok: true, launched: 'folder' }); }
      if (id === 'randomizer') { const java = resolveTool('java', cfg), jar = resolveTool('randomizer', cfg);
        if (!java || !jar) return send(res, 404, { error: 'Randomizer or Java not found: see Setup' });
        run(java.replace(/java(\.exe)?$/i, IS_WIN ? 'javaw.exe' : 'java'), ['-Xmx4608M', '-jar', path.basename(jar), 'please-use-the-launcher'], path.dirname(jar)); return send(res, 200, { ok: true, launched: 'randomizer' }); }
      return send(res, 404, { error: 'Unknown game' });
    }

    if (req.method === 'GET' && req.url === '/api/backup') return send(res, 200, backupStatus());
    if (req.method === 'POST' && req.url === '/api/backup') return send(res, 200, backupSaves());
    if (req.method === 'GET' && req.url === '/api/runs') return send(res, 200, readJSON(RUNS, []).map(r => ({ ...r, ready: exists(r.rom) })));
    if (req.method === 'POST' && req.url === '/api/runs/create') {
      if (creating) return send(res, 409, { error: 'Already creating a run, hang on' });
      creating = true; try { return send(res, 200, await createRun(await readBody(req))); } catch (e) { return send(res, 500, { error: e.message }); } finally { creating = false; }
    }
    if (req.method === 'POST' && req.url === '/api/runs/archive') {
      const { id } = await readBody(req), runs = readJSON(RUNS, []), rn = runs.find(x => x.id === id);
      if (!rn) return send(res, 404, { error: 'Run not found' });
      const arch = path.join(RUNS_DIR, 'Archive'); fs.mkdirSync(arch, { recursive: true });
      const base = rn.rom.replace(/\.(gba|gbc?|nds)$/, '');
      try { for (const f of [rn.rom, rn.log, base + '.sav', base + '.dsv']) if (f && fs.existsSync(f)) fs.renameSync(f, path.join(arch, path.basename(f))); }
      catch (e) { if (['EBUSY', 'EPERM'].includes(e.code)) return send(res, 409, { error: 'That run is still open in the emulator. Close the game, then archive it.' }); throw e; }
      writeJSON(RUNS, runs.filter(x => x.id !== id)); return send(res, 200, { ok: true });
    }
    if (req.method === 'GET' && req.url === '/api/data') return send(res, 200, readJSON(DATA, {}));
    if (req.method === 'POST' && req.url === '/api/data') { writeJSON(DATA, await readBody(req)); return send(res, 200, { ok: true }); }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, 500, { error: e.message }); }
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') { openUrl(URL_); setTimeout(() => process.exit(0), 500); } // already running: just open it
  else { console.error(e); process.exit(1); }
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`${brand().appName || 'Trainer Hub'} running at ${URL_}  (close this window to stop it)`);
  autoBackup('startup'); setInterval(() => autoBackup('every 30 min'), 30 * 60 * 1000);
  if (!process.argv.includes('--no-open')) openUrl(URL_);
});
