// node server.mjs : the control page for your browser, the stream page for OBS, and the artist. Only reachable from this computer.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { draw, imagine, direct, reply, artists, usage } from "./artist.mjs";
import { watch } from "./streamlabs.mjs";
import { Chat, listen } from "./chat.mjs";
import { Log } from "./log.mjs";
import { config, keep, channelName } from "./config.mjs";
import { rom } from "./rom.mjs";
import { Clips } from "./clips.mjs";
const PORT = +(process.env.PORT || 8795), HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", wasm: "application/wasm", ttf: "font/ttf", txt: "text/plain; charset=utf-8" };
const viewers = new Set();
let liveAt = 0; // when the glitch was last running
const ours = (req) => HOSTS.includes(req.headers.host) && (!req.headers.origin || HOSTS.some((h) => req.headers.origin === `http://${h}`)) && ![undefined, "same-origin", "none"].every((s) => s !== req.headers["sec-fetch-site"]);
const games = new Map(); // running games and when each was started: only the newest one reaches the stream
const pages = new Set(); // control pages that follow the chat
const log = new Log(process.env.MIC_LOGS); let streaming = "unknown", health = {};
const KEPT = process.env.MIC_KEPT || fileURLToPath(new URL("kept.json", import.meta.url)); let memory = {}; try { memory = JSON.parse(readFileSync(KEPT, "utf8")); } catch {} // inventions and the flappy record
const timed = (what, f) => async (ask, wary) => { const t = Date.now(); try { const p = await f(ask, wary); console.log(`${what}: ${p.name || p.title}, ${((Date.now() - t) / 1000).toFixed(1)} s`); return p; } catch (x) { console.log(`${what} failed:`, x.message.slice(0, 160)); throw x; } };
const chat = new Chat({ log: (what, d) => log.add(what, d), live: () => Date.now() - liveAt < 1500, send: (m) => { for (const p of pages) p.write(`data: ${JSON.stringify(m)}\n\n`); }, draw: timed("drawing", draw), imagine: timed("inventing", imagine), direct: timed("directing", direct), reply, memory, save: () => { try { writeFileSync(KEPT, JSON.stringify(memory)); } catch (x) { console.log("Could not keep the inventions:", x.message); } } });
chat.aiOn = config.ai !== false; chat.keepAi = (on) => keep({ ai: on }); chat.keepAiOffline = (on) => keep({ aiOffline: on }); chat.usage = () => ({ hour: usage.times.filter((t) => Date.now() - t < 3600000).length, total: usage.total, tokens: usage.tokens, always: !!config.aiOffline });
let closed = Date.now(), slobs = () => null; // since when Streamlabs has not answered. Without Streamlabs nobody can tell whether the stream is on, so the AI stays open then.
chat.offline = () => { if (config.aiOffline) return false; if (slobs()?.open) { closed = 0; if (!config.streamlabs) keep({ streamlabs: true }); return streaming === "offline"; } closed ||= Date.now(); return !!config.streamlabs && Date.now() - closed > 30000; };
chat.rpgOn = !!config.rpg; chat.keepRpg = (on) => keep({ rpg: on });
chat.hostOn = config.host !== false; chat.keepHost = (on) => keep({ host: on }); chat.goal = { n: 0, of: 50, k: 0 };
const tellAll = (m) => { for (const p of pages) p.write(`data: ${JSON.stringify(m)}\n\n`); };
const clips = new Clips({ dir: process.env.MIC_CLIPS || config.clips, streamlabs: () => leave.api?.(), log: (w, d) => log.add(w, d), changed: () => tellAll(clips.state()), saved: (c) => tellAll({ type: "clipped", user: c.user }), palette: readFileSync(new URL("web/palette.bin", import.meta.url)) }); clips.auto = config.autoClips !== false; clips.record = config.record === true;
chat.clip = (c) => clips.want(c);
setInterval(() => chat.tick(), 250);
setInterval(() => { if (Date.now() - liveAt < 1500) log.add("health", { ...health, streaming, chat: chat.status, messages: chat.heard, people: chat.people.size, waiting: chat.queue.length, screens: viewers.size, ai: usage.total, tokens: usage.tokens }); }, 15000);
const server = createServer(async (req, res) => {
  const send = (c, d, t = "application/json") => { res.writeHead(c, { "content-type": t, "cache-control": "no-cache", "x-content-type-options": "nosniff", "x-frame-options": "DENY" }); res.end(d); };
  try {
    const path = new URL(req.url, "http://x").pathname;
    const visit = req.method === "GET" && ["/", "/stage"].includes(path) && HOSTS.includes(req.headers.host) && req.headers["sec-fetch-mode"] === "navigate" && req.headers["sec-fetch-dest"] === "document"; // opening a page in a tab is fine from anywhere
    if (!visit && !ours(req)) return send(403, "{}");
    if (path === "/chat" && req.method === "GET") { res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" }); res.write(`data: ${JSON.stringify(chat.state())}\n\n`); res.write(`data: ${JSON.stringify(clips.state())}\n\n`); pages.add(res); return void req.on("close", () => pages.delete(res)); }
    if (path === "/chat" && req.method === "POST") { let b = ""; for await (const c of req) { b += c; if (b.length > 500) return send(413, "{}"); } const m = JSON.parse(b); if (m.do === "channel") { const n = channelName(m.value); if (!n) return send(400, JSON.stringify({ error: "That does not look like a Twitch channel name." })); keep({ twitch: n }); ears?.join(n); return send(200, "{}"); } if (m.do === "clip") { const ok = clips.want({ why: "you", text: chat.stage?.name ? `${chat.stage.name} took over the game` : "Chat took over the game" }); return send(200, JSON.stringify({ ok })); } if (m.do === "autoclips") { clips.auto = !!m.value; keep({ autoClips: clips.auto }); tellAll(clips.state()); return send(200, "{}"); } if (m.do === "copyclip") return send(200, JSON.stringify({ copied: await clips.copy(m.id) })); if (m.do === "showclip") { clips.show(m.id); return send(200, "{}"); }
      chat.command(m); return send(200, "{}"); }
    if (path === "/clip" && req.method === "GET") return clips.serve(new URL(req.url, "http://x").searchParams.get("id"), req, res);
    if (path === "/rom") return await rom().then((b) => send(200, b, "application/octet-stream"), (x) => send(404, JSON.stringify({ error: x.message })));
    const name = path === "/" ? "index.html" : path === "/stage" ? "stage.html" : path.slice(1);
    if (!/^[\w-]+\.[\w.-]+$/.test(name)) return send(404, "Not found", TYPES.txt);
    send(200, await (name === "cast.js" ? readFile(new URL("local/cast.js", import.meta.url)).catch(() => readFile(new URL("web/cast.js", import.meta.url))) : readFile(new URL(`web/${name}`, import.meta.url))), TYPES[name.split(".").pop()] || "application/octet-stream");
  } catch (x) { send(x.code === "ENOENT" ? 404 : 500, JSON.stringify({ error: x.message })); }
});
const head = (n) => { if (n < 126) return Buffer.from([0x82, n]); if (n < 65536) return Buffer.from([0x82, 126, n >> 8, n & 255]); const b = Buffer.alloc(10); b[0] = 0x82; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; };
server.on("upgrade", (req, s) => { // just enough WebSocket: /out sends frames in, /in gets them
  const [way, started] = req.url.split("?"); if (!ours(req) || !["/out", "/in"].includes(way)) return s.destroy();
  s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64")}\r\n\r\n`);
  s.setNoDelay(true); s.on("error", () => {});
  if (way === "/in") { viewers.add(s); s.on("close", () => viewers.delete(s)); s.on("data", (d) => { if ((d[0] & 15) === 8) s.end(); }); return; }
  const me = +started || 0; games.set(s, me); s.on("close", () => { games.delete(s); });
  let q = Buffer.alloc(0), parts = [], told = false;
  s.on("data", (d) => {
    q = Buffer.concat([q, d]);
    for (;;) {
      if (q.length < 2) return;
      let n = q[1] & 127, at = 2; if (n === 126) { if (q.length < 4) return; n = q.readUInt16BE(2); at = 4; } else if (n === 127) { if (q.length < 10) return; n = Number(q.readBigUInt64BE(2)); at = 10; }
      if (n > 1e6 || !(q[1] & 128)) return s.destroy();
      if (q.length < at + 4 + n) return;
      const mask = q.subarray(at, at + 4), body = Buffer.from(q.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
      const op = q[0] & 15, fin = q[0] & 128; q = q.subarray(at + 4 + n);
      if (op === 8) return s.end();
      if (op > 2) continue;
      parts.push(body); if (!fin) continue;
      const all = Buffer.concat(parts); parts = [];
      if ([...games.values()].some((t) => t > me)) { if (!told) { told = true; console.log("A second game was running in another tab. Only the newest one is shown."); const m = Buffer.from("old"); s.write(Buffer.concat([Buffer.from([0x81, m.length]), m])); } continue; }
      try { const i = JSON.parse(all.subarray(4, 4 + all.readUInt32LE(0))); if (i.live) { if (!liveAt) log.add("glitch"); liveAt = Date.now(); } else liveAt = 0; health = { gaps: i.gaps, crashes: i.crashes }; clips.frame(all, i.live); } catch { continue; }
      for (const v of viewers) if (v.writableLength < 500000) { v.write(head(all.length)); v.write(all); }
    }
  });
});
const page = () => { if (process.argv[2] !== "open") return; const u = `http://localhost:${PORT}/`, [c, a] = { win32: ["cmd", ["/c", "start", "chrome", u]], darwin: ["open", ["-a", "Google Chrome", u]] }[process.platform] || ["xdg-open", [u]]; spawn(c, a, { stdio: "ignore" }).on("error", () => console.log(`Open ${u} in Chrome.`)); };
server.on("error", (x) => { if (x.code !== "EADDRINUSE") throw x; console.log("Mic Mario is already running."); page(); setTimeout(() => process.exit(), 500); });
server.listen(PORT, "127.0.0.1", () => { page(); console.log(`Control page (Chrome): http://localhost:${PORT}\nStream page (OBS):     http://localhost:${PORT}/stage`); });
const ears = process.env.MIC_NO_CHAT ? null : listen(chat, config);
console.log(artists.length ? `The artist is ${artists.join(" or ")}.` : "Neither Claude Code nor Codex was found, so chat cannot invent new things. The built-in commands and games work.");
const leave = process.env.MIC_NO_STREAMLABS ? async () => {} : watch(() => viewers.size, (s) => { if (s !== streaming) log.add("stream", { status: s }); streaming = s; clips.stream(s).then(() => clips.tape(s)); });
slobs = () => leave.api?.();
let leaving = false; for (const how of ["SIGINT", "SIGHUP", "SIGTERM", "SIGBREAK"]) process.on(how, async () => { if (leaving) return; leaving = true; if (clips.replaying) await Promise.race([clips.stream("offline"), new Promise((r) => setTimeout(r, 1500))]); await leave(); process.exit(); });
