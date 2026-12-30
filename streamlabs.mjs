// Talks to Streamlabs Desktop on this computer.
//   node streamlabs.mjs setup : adds a "Mic Mario" scene, once. Nothing that exists is changed.
// While the server runs it reloads the stream pages if they were opened too early. Your microphone is left alone (old-voice-version mutes it).
import { connect } from "node:net";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
const NOTE = new URL("muted.json", import.meta.url); // what this program muted, in case it is closed the hard way
export const SCENE = "Mic Mario", WIDE = "Mic Mario game", TALL = "Mic Mario vertical", BASE = "http://localhost:8795/stage";

export async function streamlabs() {
  const s = connect("\\\\.\\pipe\\slobs"), waiting = new Map(); let id = 0, buf = "";
  s.setEncoding("utf8");
  await new Promise((ok, bad) => { s.once("connect", ok); s.once("error", bad); });
  const api = { open: true, close: () => s.destroy(), call: (resource, method, ...args) => new Promise((ok, bad) => {
    const n = ++id, t = setTimeout(() => { waiting.delete(n); bad(new Error(`Streamlabs did not answer ${method}`)); }, 8000);
    waiting.set(n, (m) => { clearTimeout(t); m.error ? bad(new Error(`${method}: ${JSON.stringify(m.error).slice(0, 300)}`)) : ok(m.result); });
    s.write(JSON.stringify({ jsonrpc: "2.0", id: n, method, params: { resource, args } }) + "\n");
  }) };
  s.on("error", () => {}); s.on("close", () => { api.open = false; for (const f of waiting.values()) f({ error: "Streamlabs closed" }); waiting.clear(); });
  s.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (!l.trim()) continue; const m = JSON.parse(l), f = waiting.get(m.id); waiting.delete(m.id); f?.(m); } });
  return api;
}

/** Follows Streamlabs: is the stream on, and do the stream pages need a reload? */
export function watch(viewers, onStream = () => {}) {
  let sl = null, muted = (() => { try { return JSON.parse(readFileSync(NOTE, "utf8")); } catch { return []; } })(), busy = false, told = false, refreshed = 0, asked = 0;
  const restore = async () => { const l = muted; muted = []; for (const m of l) { try { await sl.call(m.resourceId, "setMuted", false); console.log(`Streamlabs: ${m.name} is on again.`); } catch (x) { muted.push(m); throw x; } } rmSync(NOTE, { force: true }); };
  const tick = async () => {
    if (busy) return; busy = true;
    try {
      if (!sl?.open) { sl = await streamlabs(); console.log("Streamlabs: connected."); told = true; }
      if (muted.length) await restore(); // left over from the version with a voice
      if (Date.now() - asked > 5000) { asked = Date.now(); onStream((await sl.call("StreamingService", "getModel")).streamingStatus); }
      if (viewers() === 0 && Date.now() - refreshed > 8000) { refreshed = Date.now(); for (const s of await sl.call("SourcesService", "getSources")) if (s.type === "browser_source" && [WIDE, TALL].includes(s.name)) await sl.call(s.resourceId, "refresh"); } // it was opened before this program ran
    } catch (x) { if (!told) { console.log("Streamlabs is not open. That is fine; this connects when it is."); told = true; } if (sl?.open) console.log("Streamlabs:", x.message); }
    busy = false;
  };
  const timer = setInterval(tick, 300);
  return Object.assign(async () => { clearInterval(timer); while (busy) await new Promise((r) => setTimeout(r, 20)); if (muted.length && sl?.open) await restore().catch(() => {}); }, { api: () => sl });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === "setup") {
  const sl = await streamlabs(), scenes = await sl.call("ScenesService", "getScenes");
  if (scenes.some((s) => s.name === SCENE)) { console.log("The Mic Mario scene is already there."); process.exit(); }
  const st = await sl.call("StreamingService", "getModel"); if (st.streamingStatus !== "offline") { console.log("You are live. Run this when the stream is off."); process.exit(1); }
  const scene = await sl.call("ScenesService", "createScene", SCENE), item = await sl.call(scene.resourceId, "createAndAddSource", WIDE, "browser_source", { url: `${BASE}?chat`, width: 1920, height: 1080, fps_custom: true, fps: 60, reroute_audio: true, shutdown: false, restart_when_active: false });
  await sl.call(item.resourceId, "setTransform", { position: { x: 0, y: 0 }, scale: { x: 1, y: 1 } });
  const all = await sl.call("SourcesService", "getSources"), add = async (sourceId, display, x, y, scale) => { const i = await sl.call(scene.resourceId, "addSource", sourceId, { display }); await sl.call(i.resourceId, "setTransform", { position: { x, y }, scale: { x: scale, y: scale } }); console.log("added", i.name, i.display); return i; };
  const tall = await sl.call("SourcesService", "createSource", TALL, "browser_source", { url: `${BASE}?chat&silent`, width: 1080, height: 1920, fps_custom: true, fps: 60, reroute_audio: true, shutdown: false, restart_when_active: false });
  await add(tall.sourceId ?? tall.id, "vertical", 0, 0, 1);
  // Your own chat and alerts, the same ones as in the Live Overlay scene.
  const old = scenes.find((s) => s.name === "Live Overlay"), find = (name) => old?.nodes.find((n) => n.name === name && n.sourceId)?.sourceId, chat = find("Lazy Chill Multichat"), alerts = find("Alert Box");
  if (chat) { const c = await add(chat, "horizontal", 1324, 580, 1.2); await sl.call(c.resourceId, "setTransform", { crop: { top: 283, bottom: 0, left: 0, right: 0 } }); await add(chat, "vertical", 40, 1200, 1); }
  if (alerts) { await add(alerts, "horizontal", 320, 0, 1); await add(alerts, "vertical", 140, 60, 1); }
  // Straight into the stream, not through the speakers: Streamlabs starts browser sources as "monitor only", which viewers do not hear and which can loop back into the microphone.
  for (const a of await sl.call("AudioService", "getSources")) if ([WIDE, TALL].includes(a.name)) await sl.call(a.resourceId, "setSettings", { monitoringType: 0 });
  for (const i of await sl.call(scene.resourceId, "getItems")) console.log(i.name, i.display, i.visible, JSON.stringify(i.transform.position), i.transform.scale.x);
  process.exit();
}
