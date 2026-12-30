// The control page: runs the console, shows the picture, and lets the streamer skip, block and pause. Chat does the rest.
import { makeScreen } from "./screen.js";
import { cast } from "./puppets.js";
import { COMMANDS } from "./commands.js";
const $ = (id) => document.getElementById(id), say = (t, bad) => { $("status").textContent = t; $("status").classList.toggle("bad", !!bad); };
let audio, screen, worker, rom, puppets, live = false, chatNow = {};
const post = (m) => worker?.postMessage(m), tell = (m) => fetch("chat", { method: "POST", body: JSON.stringify(m) }).catch(() => {});
const WAIT = "Playing the run to the glitch in World 1-2. It takes 58 seconds.";
async function start() {
  $("go").disabled = true;
  try {
    navigator.locks?.request("mic-mario", () => new Promise(() => {})); // asks Chrome not to put this tab to sleep
    audio = new AudioContext({ sampleRate: 48000 }); await audio.resume();
    const r = await fetch("rom"); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "The game file could not be read."); rom = new Uint8Array(await r.arrayBuffer()); puppets = cast(rom.slice(-8192));
    screen = await makeScreen($("screen"), audio, (i) => Object.assign(document.body.dataset, { stutters: i.gaps, crashes: i.crashes, frame: i.frame })); screen.gain.gain.value = $("hear").checked ? 1.8 : 0;
    worker = new Worker("worker.js", { type: "module" }); worker.onerror = (x) => say(`The emulator stopped. ${x.message || ""}`, true);
    worker.onmessage = ({ data: d }) => {
      if (d.type === "frame") screen.take(d.b);
      if (d.type === "error") say(d.text, true);
      if (d.type === "old") { live = false; $("go").textContent = "START"; $("go").disabled = false; $("skip").disabled = $("again").disabled = true; worker.terminate(); worker = null; audio.close(); say("The game was started in another tab, so this one stopped. Press Start to bring it back here.", true); }
      if (d.type === "bird") tell({ do: "bird", score: d.score });
      if (d.type === "live") { live = true; toStage(); $("skip").disabled = true; say("Chat is in control."); }
    };
    post({ type: "music", on: $("music").checked }); post({ type: "boot", rom }); toStage();
    say(WAIT); $("go").textContent = "RUNNING"; $("skip").disabled = $("again").disabled = false;
  } catch (x) { $("go").disabled = false; say(x.message, true); }
}
function toStage() { post({ type: "chat", on: !!chatNow.on && Object.values(chatNow.status || {}).includes("connected"), vote: chatNow.vote, stats: chatNow.stats, rpg: chatNow.rpgOn ? chatNow.rpg : null, drawing: chatNow.dreaming || chatNow.queue?.find((q) => q.state === "drawing")?.user }); }
const real = (p) => p.who ? puppets[p.who] : p;
const crowd = new EventSource("chat");
crowd.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (["effect", "dream", "scene", "rpgsound", "nope", "say", "slots", "boss", "bird", "flap", "stopbird", "melt", "thanks", "murmur", "clipped"].includes(m.type) && live) post(m);
  if (m.type === "fight" && live) post(m.fight ? { type: "fight", fight: { ...m.fight, sides: m.fight.sides.map((s) => ({ ...s, puppet: real(s.puppet) })) } } : m);
  if (m.type === "clips") showClips(m);
  if (m.type === "back" && live) post({ type: "puppet", puppet: puppets.mario });
  if (m.type === "puppet" && live) { const p = real(m.puppet); post({ type: "puppet", puppet: p, user: m.user }); say(m.user ? `${p.name}, sent by ${m.user}.` : `${p.name} is back.`); }
  if (m.type !== "chat") return;
  chatNow = m; if (document.activeElement !== $("channel")) $("channel").value = m.channel || ""; toStage(); $("rpg").textContent = `Idle RPG: ${m.rpgOn ? "ON" : "OFF"}`; $("rpg").setAttribute("aria-pressed", !!m.rpgOn); $("host").textContent = `Quiet-time fun: ${m.hostOn ? "ON" : "OFF"}`; $("host").setAttribute("aria-pressed", !!m.hostOn); $("chaton").textContent = m.on ? "Pause chat" : "Resume chat"; $("chatskip").disabled = $("chatblock").disabled = !m.stage; if (document.activeElement !== $("turn")) $("turn").value = m.turn;
  $("links").textContent = Object.entries(m.status).map(([k, v]) => `${{ twitch: "Twitch", kick: "Kick", youtube: "YouTube" }[k]}: ${v}`).join(" · ") + (m.stage ? `. On stage: ${m.stage.name}${m.stage.user ? ` from ${m.stage.user}` : ""}` : "") + (m.note ? `. ${m.note}` : "");
  const a = m.ai || {}, big = (n) => n > 999999 ? `${(n / 1e6).toFixed(1)} million` : n > 999 ? `${Math.round(n / 1000)} thousand` : n; $("ai").textContent = `AI: ${a.on ? "ON" : "OFF"}`; $("ai").setAttribute("aria-pressed", !!a.on); $("aioffline").checked = !!a.always;
  $("usage").textContent = `${!a.on ? "The AI is off. Built-in commands, games and saved characters still work." : a.offline ? "You are offline, so only you can use the AI." : a.crowded ? "A wave of new viewers: for a few minutes the AI is only for people who have been here for three." : "Chat can use the AI."} Requests: ${a.hour || 0} in the last hour, ${a.total || 0} since the start${a.tokens ? `, about ${big(a.tokens)} tokens` : ""}.`;
  $("queue").replaceChildren(...m.queue.map((q) => { const li = document.createElement("li"), s = document.createElement("span"); s.textContent = `${q.name || q.ask}, from ${q.user} (${q.state})`; li.append(s, ...[["Remove", "drop"], ["Block", "block"]].map(([t, d]) => Object.assign(document.createElement("button"), { textContent: t, onclick: () => tell({ do: d, id: q.id }) }))); return li; }));
  $("pardon").hidden = !m.banned; $("pardon").textContent = `Let ${m.banned} blocked for hate back in`;
  $("none").hidden = m.queue.length > 0;
};
crowd.onerror = () => { $("links").textContent = "Chat is not connected. Is Mic Mario still running?"; };
$("go").onclick = start; $("skip").onclick = () => { say("Skipping to the glitch. The first time takes up to half a minute, later it is instant."); post({ type: "skip" }); };
$("again").onclick = () => { live = false; $("skip").disabled = false; post({ type: "boot", rom }); say(WAIT); };
$("hear").onchange = () => { if (screen) screen.gain.gain.value = $("hear").checked ? 1.8 : 0; };
$("host").onclick = () => tell({ do: "host", value: !chatNow.hostOn }); $("clip").onclick = () => tell({ do: "clip" }); $("autoclips").onchange = () => tell({ do: "autoclips", value: $("autoclips").checked });
for (const b of document.querySelectorAll("[data-try]")) b.onclick = () => tell({ do: "try", value: b.dataset.try });
/** The newest clips. Share opens a new post on X with the text written; the video is on the clipboard. You press Post. */
let clipsNow = "";
function showClips(m) {
  $("autoclips").checked = m.auto; $("clip").textContent = m.saving ? "SAVING…" : "CLIP THAT!"; $("clipnote").textContent = m.note || (m.recording ? "Recording the whole stream." : "") || (m.list.length ? "" : "No clips yet. Highlights appear here by themselves, or press the button.");
  const k = m.list.map((c) => c.id).join(); if (k === clipsNow) return; clipsNow = k; const make = (t, p, ...kids) => { const e = Object.assign(document.createElement(t), p); e.append(...kids); return e; };
  $("clips").replaceChildren(...m.list.map((c) => { const url = `clip?id=${encodeURIComponent(c.id)}`, help = make("small", {});
    const share = make("button", { textContent: "Share to X", onclick: async () => { const at = chatNow.channel ? `\n\nJoin in: https://twitch.tv/${chatNow.channel}` : ""; open(`https://x.com/intent/post?text=${encodeURIComponent(`${c.text}.\n\nMy chat is hacking Super Mario Bros. live.${at}`)}`, "_blank", "noopener"); const r = await tell({ do: "copyclip", id: c.id }), j = r?.ok && await r.json(); help.textContent = j?.copied ? "The video is copied. Press Ctrl+V in the post on X, or drag it in with Show file." : "Drag the video into the post: press Show file."; } });
    return make("li", {}, make("video", { src: url, controls: true, preload: "metadata" }), make("div", {}, make("p", { textContent: c.text }), make("small", { textContent: `${new Date(c.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}, ${c.kind === "stream" ? "whole stream" : "game only"}` }), make("div", { className: "row" }, share, make("button", { textContent: "Show file", onclick: () => tell({ do: "showclip", id: c.id }) })), help)); }));
}
$("ai").onclick = () => tell({ do: "ai", value: !chatNow.ai?.on }); $("aioffline").onchange = () => tell({ do: "aioffline", value: $("aioffline").checked });
$("rpg").onclick = () => tell({ do: "rpg", value: !chatNow.rpgOn });
$("music").onchange = () => post({ type: "music", on: $("music").checked });
$("chaton").onclick = () => tell({ do: "on", value: !chatNow.on }); $("chatskip").onclick = () => tell({ do: "skip" }); $("calm").onclick = () => tell({ do: "calm" }); $("chatblock").onclick = () => tell({ do: "blockstage" });
$("channel").onchange = async () => { const r = await tell({ do: "channel", value: $("channel").value }); if (r) say(r.ok ? `Listening to ${$("channel").value.replace(/^.*\//, "")}.` : (await r.json()).error, !r.ok); };
$("pardon").onclick = () => tell({ do: "pardon" });
$("turn").onchange = () => tell({ do: "turn", value: +$("turn").value });
$("all").textContent = Object.keys(COMMANDS).map((c) => `!${c}`).join(" "); $("go").disabled = false;
