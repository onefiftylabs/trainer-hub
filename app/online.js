// Online helpers for Trainer Hub: on-demand Pokémon sprites, Pokédex names, card prices (TCGdex) and PriceCharting.
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ANI = path.join(DIR, 'sprites', 'ani');
const DEX_FILE = path.join(DIR, 'pokedex.json');
const SECRETS = path.join(path.dirname(DIR), 'data', 'secrets.json'); // stays on this computer; never sent to the page
const SPRITES = path.join(DIR, 'sprites');
const POKEAPI = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
const UA = { 'User-Agent': 'TrainerHub/1.0 (personal use)' };

const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const getJSON = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`); return r.json(); };

// ---------- Sprites: download any Pokémon's 3D animated sprite the first time it's used ----------
const pending = new Map();
async function ensureSprite(name) {
  const file = path.join(ANI, name + '.gif');
  if (fs.existsSync(file)) return file;
  if (!pending.has(name)) pending.set(name, (async () => {
    for (const url of [`https://play.pokemonshowdown.com/sprites/ani/${name}.gif`, `https://play.pokemonshowdown.com/sprites/dex/${name}.png`]) {
      const r = await fetch(url, { headers: UA });
      if (r.ok) { fs.mkdirSync(ANI, { recursive: true }); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return file; }
    }
    return null;
  })().finally(() => pending.delete(name)));
  return pending.get(name);
}

// ---------- Pokédex names (for the "pick a Pokémon" boxes) ----------
async function pokedex() {
  const cached = readJSON(DEX_FILE, null);
  if (cached) return cached;
  const j = await getJSON('https://pokeapi.co/api/v2/pokemon-species?limit=2000');
  const list = j.results.map(s => ({ id: s.name.replace(/[^a-z0-9]/g, ''), name: s.name.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') }));
  fs.writeFileSync(DEX_FILE, JSON.stringify(list));
  return list;
}

// ---------- Card prices from TCGdex (free; TCGplayer USD + Cardmarket EUR, English & Japanese) ----------
const cache = new Map();
const cached = async (key, ms, fn) => { const c = cache.get(key); if (c && Date.now() - c.t < ms) return c.v; const v = await fn(); cache.set(key, { t: Date.now(), v }); return v; };

function summarizeCard(c, lang) {
  const tp = c.pricing?.tcgplayer || {}, cm = c.pricing?.cardmarket || {};
  const variants = Object.entries(tp).filter(([k, v]) => v && typeof v === 'object' && 'marketPrice' in v)
    .map(([k, v]) => ({ variant: k, market: v.marketPrice, low: v.lowPrice, high: v.highPrice })).filter(v => v.market != null);
  const best = variants.sort((a, b) => (b.market || 0) - (a.market || 0))[0];
  return {
    id: c.id, lang, name: c.name, number: c.localId, set: c.set?.name, setTotal: c.set?.cardCount?.official, rarity: c.rarity,
    image: c.image ? c.image + '/high.webp' : null, small: c.image ? c.image + '/low.webp' : null,
    tcgplayer: variants, market: best?.market ?? null, marketVariant: best?.variant ?? null,
    cardmarket: cm.trend != null ? { trend: cm.trend, avg30: cm.avg30, unit: cm.unit || 'EUR' } : null,
    tcgplayerId: Object.values(tp).find(v => v && v.productId)?.productId || null, updated: tp.updated || cm.updated || null,
  };
}

async function cardDetail(id, lang) {
  return cached(`d:${lang}:${id}`, 6 * 3600e3, async () => summarizeCard(await getJSON(`https://api.tcgdex.net/v2/${lang}/cards/${encodeURIComponent(id)}`), lang));
}

async function searchCards(q, lang) {
  return cached(`s:${lang}:${q.toLowerCase()}`, 3600e3, async () => {
    const list = await getJSON(`https://api.tcgdex.net/v2/${lang}/cards?name=${encodeURIComponent(q)}&pagination:itemsPerPage=24&sort:field=id&sort:order=DESC`);
    const out = []; let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) { const k = i++; try { out[k] = await cardDetail(list[k].id, lang); } catch { out[k] = { id: list[k].id, lang, name: list[k].name, image: list[k].image ? list[k].image + '/high.webp' : null }; } } }));
    return out.filter(Boolean);
  });
}

// ---------- PriceCharting (needs the user's own subscription API token) ----------
const pcToken = () => readJSON(SECRETS, {}).pricechartingToken || '';
async function priceCharting(q) {
  const t = pcToken(); if (!t) throw new Error('No PriceCharting token saved');
  const j = await getJSON(`https://www.pricecharting.com/api/products?t=${encodeURIComponent(t)}&q=${encodeURIComponent(q)}`);
  const c = v => (typeof v === 'number' ? v / 100 : null); // PriceCharting prices are in pennies
  return (j.products || []).slice(0, 10).map(p => ({ id: p.id, name: p['product-name'], set: p['console-name'],
    ungraded: c(p['loose-price']), grade7: c(p['cib-price']), grade8: c(p['new-price']), grade9: c(p['graded-price']), grade95: c(p['box-only-price']), psa10: c(p['manual-only-price']),
    url: `https://www.pricecharting.com/game/${p.id}` }));
}

// ---------- Live check for followed streamers (no accounts or API keys needed) ----------
// Twitch: decapi.me (free public helper). YouTube: the channel's /live page. Kick: its public channel data.
const BROWSER = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Accept-Language': 'en-US' };
const unhtml = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
async function liveStatus(platform, handle) {
  const h = String(handle || '').trim().replace(/^@/, '');
  if (!/^[\w.-]{2,60}$/.test(h)) return { live: false, error: 'bad handle' };
  return cached(`live:${platform}:${h.toLowerCase()}`, 120e3, async () => {
    try {
      if (platform === 'twitch') {
        const [up, title] = await Promise.all([`https://decapi.me/twitch/uptime/${h}`, `https://decapi.me/twitch/title/${h}`].map(u => fetch(u, { headers: UA }).then(r => r.text())));
        const live = !/offline|not found|error/i.test(up);
        return { live, title: live ? title.trim() : null, url: `https://www.twitch.tv/${h}`, since: live ? up.trim() : null };
      }
      if (platform === 'youtube') {
        const html = await fetch(`https://www.youtube.com/@${h}/live`, { headers: BROWSER }).then(r => r.text());
        const live = html.includes('"isLiveNow":true');
        const id = (html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)"/) || [])[1];
        const title = (html.match(/<meta name="title" content="([^"]*)"/) || [])[1];
        return { live: live && !!id, title: live && title ? unhtml(title) : null, url: live && id ? `https://www.youtube.com/watch?v=${id}` : `https://www.youtube.com/@${h}` };
      }
      if (platform === 'kick') {
        const j = await fetch(`https://kick.com/api/v2/channels/${h}`, { headers: BROWSER }).then(r => r.ok ? r.json() : null);
        const ls = j?.livestream;
        return { live: !!ls, title: ls?.session_title || null, url: `https://kick.com/${h}`, viewers: ls?.viewer_count ?? null };
      }
      return { live: false, error: 'unknown platform' };
    } catch (e) { return { live: false, error: 'could not check' }; }
  });
}

// ---------- Router ----------
async function handle(req, res, send, readBody) {
  const u = new URL(req.rawUrl || req.url, 'http://x'), p = u.pathname;
  const ani = req.method === 'GET' && p.match(/^\/sprites\/ani\/([a-z0-9]+(?:-[a-z0-9]+)?)\.gif$/);
  if (ani) {
    const f = await ensureSprite(ani[1]).catch(() => null);
    if (!f) { res.writeHead(404); res.end(); return true; }
    const buf = fs.readFileSync(f), isPng = buf[0] === 0x89;
    res.writeHead(200, { 'Content-Type': isPng ? 'image/png' : 'image/gif', 'Cache-Control': 'max-age=86400' }); res.end(buf); return true;
  }
  // Small pixel sprites (Gen 5 animated) and item icons: downloaded the first time they're used, then cached.
  const px = req.method === 'GET' && (p.match(/^\/sprites\/(\d{1,4})\.gif$/) || p.match(/^\/sprites\/([a-z-]+)\.png$/));
  if (px) {
    const isMon = /^\d+$/.test(px[1]), file = path.join(SPRITES, px[1] + (isMon ? '.gif' : '.png'));
    if (!fs.existsSync(file)) {
      const url = isMon ? `${POKEAPI}/pokemon/versions/generation-v/black-white/animated/${px[1]}.gif` : `${POKEAPI}/items/${px[1]}.png`;
      const r = await fetch(url, { headers: UA }).catch(() => null);
      if (!r || !r.ok) { res.writeHead(404); res.end(); return true; }
      fs.mkdirSync(SPRITES, { recursive: true }); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    }
    res.writeHead(200, { 'Content-Type': isMon ? 'image/gif' : 'image/png', 'Cache-Control': 'max-age=86400' }); res.end(fs.readFileSync(file)); return true;
  }
  if (req.method === 'POST' && p === '/api/live') {
    const { streamers = [] } = await readBody(req);
    const out = await Promise.all(streamers.slice(0, 40).map(async s => ({ ...s, ...(await liveStatus(s.platform, s.handle)) })));
    send(res, 200, out); return true;
  }
  if (req.method === 'GET' && p === '/api/pokedex') { send(res, 200, await pokedex()); return true; }
  if (req.method === 'GET' && p === '/api/cards/search') {
    const q = (u.searchParams.get('q') || '').trim().slice(0, 60), lang = u.searchParams.get('lang') === 'ja' ? 'ja' : 'en';
    if (q.length < 2) { send(res, 400, { error: 'Type at least 2 letters' }); return true; }
    send(res, 200, await searchCards(q, lang)); return true;
  }
  if (req.method === 'GET' && p === '/api/cards/price') {
    const id = (u.searchParams.get('id') || '').slice(0, 40), lang = u.searchParams.get('lang') === 'ja' ? 'ja' : 'en';
    send(res, 200, await cardDetail(id, lang)); return true;
  }
  if (req.method === 'GET' && p === '/api/pricecharting') { send(res, 200, await priceCharting((u.searchParams.get('q') || '').slice(0, 80))); return true; }
  if (req.method === 'GET' && p === '/api/settings') { send(res, 200, { pricecharting: !!pcToken() }); return true; }
  if (req.method === 'POST' && p === '/api/settings') {
    const b = await readBody(req), s = readJSON(SECRETS, {});
    if ('pricechartingToken' in b) s.pricechartingToken = String(b.pricechartingToken || '').trim().slice(0, 80);
    fs.writeFileSync(SECRETS, JSON.stringify(s, null, 2)); send(res, 200, { pricecharting: !!s.pricechartingToken }); return true;
  }
  return false;
}

module.exports = { handle };
