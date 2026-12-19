// Server voor Zeist Rush (achtervolging met vrienden). Cloudflare Worker met één Durable Object per kamer
// (binding ROOMS, klasse Room, SQLite-opslag).
//   wss://…/r/ABCD?n=Naam   -> websocket naar kamer ABCD (vier hoofdletters)
// De server kiest per ronde de vluchter, bepaalt het startmoment, houdt de stand bij en geeft posities door.
// De positie van de vluchter gaat alleen naar de jagers als de vluchter zichtbaar is (veld v). Er wordt niets
// bewaard behalve de stand van de lopende kamer. Alles komt uit de browser en is dus niet tegen valsspelen beschermd.
import { DurableObject } from "cloudflare:workers";

const COLORS = ["#3df2ff", "#8dff6a", "#ffd84d", "#b48cff", "#ff8a3d", "#ffffff", "#4d7cff", "#7dffd0"];
const MAX_PLAYERS = 8, ROUND = 180;
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n || 14);
const num = (v, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; };

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  players(except) {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const a = ws.deserializeAttachment();
      if (a) out.push({ ws, a });
    }
    return out;
  }
  async state() { return (await this.ctx.storage.get("st")) || { phase: "lobby", fug: "", seed: 0, startAt: 0 }; }
  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch (e) {} }
  cast(obj, except) { const m = JSON.stringify(obj); for (const p of this.players(except)) { try { p.ws.send(m); } catch (e) {} } }
  roomMsg(st, t, except) {
    return { t: t || "room", phase: st.phase, fug: st.fug, seed: st.seed, startAt: st.startAt, dur: ROUND, now: Date.now(), players: this.players(except).map(p => p.a) };
  }

  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket only", { status: 426 });
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    const ps = this.players(), st = await this.state();
    this.ctx.acceptWebSocket(server);
    if (ps.length >= MAX_PLAYERS) {
      this.send(server, { t: "full" });
      server.close(1000, "full");
      return new Response(null, { status: 101, webSocket: client });
    }
    const used = new Set(ps.map(p => p.a.c));
    // s = punten in deze kamer, f = aantal keer vluchter geweest, w = wacht op de volgende ronde
    const a = { id: crypto.randomUUID().slice(0, 8), n: clean(new URL(req.url).searchParams.get("n")) || "Speler", c: COLORS.find(c => !used.has(c)) || COLORS[0], s: 0, f: 0, w: st.phase === "run" ? 1 : 0 };
    server.serializeAttachment(a);
    this.send(server, { t: "you", id: a.id, now: Date.now() });
    this.cast(this.roomMsg(st));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 400) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const a = ws.deserializeAttachment();
    if (!a || !m) return;

    if (m.t === "p") {
      if (a.w || (a.fug && !m.v)) return;
      this.cast({ t: "p", id: a.id, x: Math.round(num(m.x, -3e4, 3e4)), y: Math.round(num(m.y, -3e4, 3e4)), h: Math.round(num(m.h, 0, 360)), b: m.b ? 1 : 0, bus: m.bus ? 1 : 0 }, ws);
      return;
    }
    if (m.t === "ev") {
      if (a.w) return;
      this.cast({ t: "ev", id: a.id, k: clean(m.k, 8), n: clean(m.n, 40), x: Math.round(num(m.x, -3e4, 3e4)), y: Math.round(num(m.y, -3e4, 3e4)) }, ws);
      return;
    }
    const st = await this.state();
    if (m.t === "go") {
      const ps = this.players();
      if (st.phase === "run" || ps.length < 2) return;
      const least = Math.min.apply(null, ps.map(p => p.a.f)), cand = ps.filter(p => p.a.f === least);
      const fug = cand[Math.floor(Math.random() * cand.length)];
      st.phase = "run"; st.fug = fug.a.id; st.seed = 1 + Math.floor(Math.random() * 2e9); st.startAt = Date.now() + 5000;
      await this.ctx.storage.put("st", st);
      await this.ctx.storage.setAlarm(st.startAt + ROUND * 1000);
      for (const p of ps) { p.a.w = 0; p.a.fug = p === fug ? 1 : 0; if (p === fug) p.a.f++; p.ws.serializeAttachment(p.a); }
      this.cast(this.roomMsg(st, "start"));
      return;
    }
    if (m.t === "caught") {
      if (st.phase !== "run" || !a.fug || Date.now() < st.startAt) return;
      await this.finish(st, "h", clean(m.by, 8));
    }
  }

  // Einde van de ronde: punten uitdelen en terug naar de lobby.
  async finish(st, win, by, except) {
    const ps = this.players(except), sec = Math.max(0, Math.min(ROUND, Math.round((Date.now() - st.startAt) / 1000)));
    for (const p of ps) {
      if (p.a.w) continue;
      if (p.a.fug) p.a.s += sec * 5 + (win === "f" ? 500 : 0);
      else if (win === "h") p.a.s += p.a.id === by ? 400 : 150;
      p.a.fug = 0; p.ws.serializeAttachment(p.a);
    }
    st.phase = "lobby";
    await this.ctx.storage.put("st", st);
    await this.ctx.storage.deleteAlarm();
    this.cast(Object.assign(this.roomMsg(st, "over", except), { win, by: by || "", sec }), except);
  }
  async alarm() {
    const st = await this.state();
    if (st.phase === "run") await this.finish(st, "f", "");
  }
  async leave(ws) {
    const st = await this.state(), a = ws.deserializeAttachment(), ps = this.players(ws);
    if (!ps.length) { await this.ctx.storage.deleteAll(); return; }
    if (st.phase === "run" && a && !a.w) {
      if (a.fug) return this.finish(st, "x", "", ws);                       // vluchter weg: ronde vervalt
      if (!ps.some(p => !p.a.w && !p.a.fug)) return this.finish(st, "f", "", ws); // geen jagers meer
    }
    this.cast(this.roomMsg(st, "room", ws), ws);
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) {} await this.leave(ws); }
  async webSocketError(ws) { await this.leave(ws); }
}

export default {
  async fetch(req, env) {
    const m = new URL(req.url).pathname.match(/^\/r\/([A-Z]{4})$/);
    if (!m) return new Response("Zeist Rush server", { headers: { "content-type": "text/plain; charset=utf-8" } });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  }
};
