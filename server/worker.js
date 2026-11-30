// Gedeeld scorebord voor SuperTony. Cloudflare Worker met één KV-namespace, gebonden als SCORES.
//   GET  /scores            -> de beste 50 scores
//   POST /scores {n,s,m}    -> score toevoegen, antwoordt met de nieuwe lijst en het id van de inzending
//   DELETE /scores?id=…     -> score wissen; vereist de header x-admin-key gelijk aan het geheim ADMIN_KEY
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS', 'access-control-allow-headers': 'content-type,x-admin-key' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS } });
const MODES = ['std', 'easy', 'one'], MAX_SCORE = 25000, KEEP = 200;

async function load(env) { try { const a = JSON.parse(await env.SCORES.get('top')); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
// De beste 50 per level: elk level heeft zijn eigen lijst.
const top = a => { const n = {}; return a.slice().sort((x, y) => y.s - x.s).filter(r => (n[r.l || 1] = (n[r.l || 1] || 0) + 1) <= 50); };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname !== '/scores') return json({ error: 'not found' }, 404);

    if (req.method === 'GET') return json({ scores: top(await load(env)) });

    if (req.method === 'POST') {
      let b; try { b = await req.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
      const n = String(b && b.n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || 'Anoniem';
      const s = Math.round(Number(b && b.s));
      if (!Number.isFinite(s) || s <= 0 || s > MAX_SCORE) return json({ error: 'bad score' }, 400);
      const m = MODES.includes(b.m) ? b.m : 'std';
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const all = await load(env);
      all.push({ id, n, s, m, l: Number(b.l) === 2 ? 2 : 1, t: Date.now() });
      all.sort((x, y) => y.s - x.s);
      await env.SCORES.put('top', JSON.stringify(all.slice(0, KEEP * 2)));
      return json({ id, scores: top(all) });
    }

    if (req.method === 'DELETE') {
      if (!env.ADMIN_KEY || req.headers.get('x-admin-key') !== env.ADMIN_KEY) return json({ error: 'forbidden' }, 403);
      const id = url.searchParams.get('id'), all = (await load(env)).filter(r => r.id !== id);
      await env.SCORES.put('top', JSON.stringify(all));
      return json({ scores: top(all) });
    }
    return json({ error: 'method not allowed' }, 405);
  }
};
