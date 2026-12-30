// The console, its controller cable and the way to the stream page.
import { LiveFeeder } from "./live.js";
import { Stage } from "./stage.js";
import { cast } from "./puppets.js";
import { bootstrap } from "./monitor.js";
import { Flappy } from "./effects.js";
import { recall, remember } from "./store.js";
const FRAME = 655171 / 39375;
let size, e, rom, route, stage, feed, scratch, playing = false, skip = false, ready = false, clock = 0, last = 0, stuck = 0, sent = 0, packet = [], moment, crashes = 0, late = 0, music = true, recent = [], crowd = { on: false }, best = 0;
const onBird = (b) => { best = Math.max(best, b.score); postMessage({ type: "bird", score: b.score, flaps: b.flaps }); };
// Only the game that was started last reaches the stream. An older one in another tab is told to stop.
let out, started = 0, wire = () => { const w = out = new WebSocket(`ws://${location.host}/out?${started}`); w.binaryType = "arraybuffer"; w.onclose = () => { if (w === out) setTimeout(() => { if (w === out) wire(); }, 1000); }; w.onmessage = () => { if (w !== out) return; playing = false; out = null; w.close(); postMessage({ type: "old" }); }; };
const get = async (f) => { const r = await fetch(f); if (!r.ok) throw new Error(`Could not load ${f}.`); return new Uint8Array(await r.arrayBuffer()); };
const put = (b) => { const p = e.alloc(b.length); new Uint8Array(e.memory.buffer, p, b.length).set(b); return p; };
const push = (b) => { new Uint8Array(e.memory.buffer, scratch, b.length).set(b); e.push(scratch, b.length); sent += b.length; };
async function boot() {
  started = Date.now(); const was = out; wire(); was?.close();
  route ||= await get("route.rnm");
  const code = await get("ace.wasm");
  e = (await WebAssembly.instantiate(code)).instance.exports; scratch = e.alloc(1024);
  const r = put(rom), m = put(route);
  if (!e.boot(r, rom.length, m, route.length)) throw new Error("The emulator could not start this ROM.");
  push(bootstrap());
  moment ||= await recall("mic-moment"); size = code.length + route.length; if (moment && moment.size !== size) moment = null;
  const old = stage; stage = new Stage(cast(rom.slice(-8192)), best); if (old) stage.score = old.score; stage.chat = crowd.on; stage.stats = crowd.stats;
  feed = new LiveFeeder(stage, onBird); feed.band.on = music; ready = false; skip = false; stuck = 0; last = 0; sent = 0; clock = performance.now(); playing = true;
}
function resume() { // the emulator's whole memory, just after the glitch
  const more = moment.memory.length - e.memory.buffer.byteLength; if (more > 0) e.memory.grow(more / 65536);
  new Uint8Array(e.memory.buffer).set(moment.memory); scratch = moment.scratch;
  feed = new LiveFeeder(stage, onBird); feed.band.on = music; feed.begin(); ready = true; skip = false; stuck = 0; last = e.reads();
}
function step() {
  while (e.live() && e.waiting() <= feed.ahead) {
    if (!ready) { ready = true; if (!moment) { moment = { scratch, size, memory: new Uint8Array(e.memory.buffer).slice() }; remember("mic-moment", moment); } feed.begin(); postMessage({ type: "live" }); }
    packet = feed.packet(); push(packet); if (!feed.ahead) break;
  }
  e.frame();
  if (ready) { const r = e.reads(); stuck = r === last ? stuck + 1 : 0; last = r; if (stuck > 40 && moment) { crashes++; resume(); } }
}
function show(audio) {
  for (const c of stage.cues.splice(0)) { if (c.order === "music") { feed.band.change(); music = feed.band.on = true; } else if (c.order) feed.band.pace(c.order === "fast" ? 1.8 : 0.5, 14); if (c.sound) feed.band.play(c.sound); }
  const px = new Uint8Array(e.memory.buffer, e.pixels(), 61440), n = audio.length, info = new TextEncoder().encode(JSON.stringify({ live: ready, sent, frame: e.frames(), name: stage.puppet.name, chat: crowd.on, drawing: crowd.drawing, stats: crowd.stats, recent, pc: e.pc(), ram: ready ? [...new Uint8Array(e.memory.buffer, e.ram() + (e.pc() & 0x7f8), 8)] : [], active: ready ? stage.active() : [], rpg: crowd.rpg && { ...crowd.rpg, heroes: crowd.rpg.heroes.slice(0, 6) }, bird: stage.bird?.score,  bytes: ready ? [...packet.slice(0, 24)] : [], gaps: late, crashes }));
  const b = new Uint8Array(4 + info.length + (4 - info.length % 4) % 4 + 61440 + n * 2), pad = b.length - 61440 - n * 2;
  new DataView(b.buffer).setUint32(0, info.length, true); b.set(info, 4); b.set(px, pad); b.set(new Uint8Array(audio.buffer, audio.byteOffset, n * 2), pad + 61440);
  if (out?.readyState === 1 && out.bufferedAmount < 400000) out.send(b);
  postMessage({ type: "frame", b }, [b.buffer]);
}
setInterval(() => {
  if (!playing) return;
  try {
    const now = performance.now();
    if (skip) { while (skip && performance.now() < now + 40) { step(); if (ready) skip = false; } clock = performance.now(); return show(new Int16Array(0)); }
    if (now - clock > 250) { late++; clock = now - 50; } // the computer was too busy
    while (clock <= now) { step(); clock += FRAME; show(new Int16Array(e.memory.buffer, e.audio(), e.audio_len())); }
  } catch (x) { playing = false; postMessage({ type: "error", text: x.message }); }
}, 4);
onmessage = async ({ data: d }) => {
  try {
    if (d.type === "boot") { rom = d.rom; await boot(); if (d.skip) moment ? resume() : skip = true; postMessage({ type: "ready" }); if (ready) postMessage({ type: "live" }); }
    if (d.type === "music") { music = d.on; if (feed) feed.band.on = d.on; }
    if (d.type === "chat") { crowd = d; if (stage) { stage.chat = d.on; stage.vote = d.vote; stage.rpg = d.rpg; stage.noRpg = !d.rpg; stage.drawing = d.drawing; stage.stats = d.stats; best = Math.max(best, d.stats?.best || 0); stage.best = best; } }
    if (!stage) return;
    if (d.type === "skip" && !ready) moment ? (resume(), postMessage({ type: "live" })) : skip = true;
    const did = (what) => { stage.score++; recent = [`${d.user} - ${what}`.toUpperCase(), ...recent].slice(0, 3); };
    const play = (name) => { if (name) feed.band.play(name); }, sent = (what, secs = 4) => { stage.sent = { text: `${d.user} SENT ${what}`.toUpperCase(), until: stage.n + secs * 60 }; };
    if (d.type === "effect") {
      if (d.order === "music") { feed.band.change(); music = feed.band.on = true; } if (d.order === "fast") feed.band.pace(1.8, 14); if (d.order === "slow") feed.band.pace(0.5, 14);
      const sound = stage.do(d.order, d.user); if (!d.quiet) { did(d.order); sent(d.order); } play(sound);
    }
    if (d.type === "dream") { const x = d.dream; stage.dream = { d: x, at: stage.n }; for (const k of [x.body, x.camera, x.tint]) if (k) stage.do(k, d.user); if (x.big) stage.big = { text: x.big, until: stage.n + 90 }; if (x.say) stage.say(x.say); did(x.title); sent(x.title); play(x.sound); }
    if (d.type === "scene") { stage.play(d.scene, d.user); if (d.scene) { did(d.scene.title); sent(d.scene.title); } }
    if (d.type === "nope") { stage.nope = { user: d.user, text: d.text, tip: d.tip, until: stage.n + 330 }; if (!d.soft) { stage.big = { text: "NOPE", until: stage.n + 80 }; play("sad"); } }
    if (d.type === "rpgsound") play({ level: "coin", boss: "power", lost: "sad" }[d.what]);
    if (d.type === "say") { stage.say(d.text); did(d.what); sent(d.what); play("bell"); }
    if (d.type === "slots") { stage.slots = { at: stage.n, reels: d.reels, win: d.win }; did("slots"); play("coin"); if (d.win) setTimeout(() => play("power"), 3000); }
    if (d.type === "boss") { if (d.boss && !stage.boss) play("alarm"); if (d.boss?.dmg && d.boss.hits !== stage.boss?.hits) { d.boss.hitAt = stage.n; play(d.boss.dmg > 4 ? "boom" : "drum"); } else if (d.boss) d.boss.hitAt = stage.boss?.hitAt ?? -99; if (d.boss?.over && !stage.boss?.over) play(d.boss.hp <= 0 ? "power" : "sad"); stage.boss = d.boss; }
    if (d.type === "fight") { const was = stage.fight, f = d.fight; if (f && !was) { stage.on.clear(); stage.scene = stage.dream = null; stage.big = { text: "FIGHT!", until: stage.n + 150 }; play("alarm"); d.user = f.user; did("fight"); }
      if (f) { f.born = was?.born ?? stage.n; f.hitAt = was?.hitAt ?? -99; f.side = f.side ?? was?.side; f.overAt = was?.overAt; if (f.dmg) { f.hitAt = stage.n; play(f.dmg > 4 ? "boom" : "drum"); if (f.dmg > 4) stage.shake(); } if (f.over && !was?.over) { f.overAt = stage.n; stage.big = { text: "K.O.".replaceAll(".", ""), until: stage.n + 110 }; play("power"); } } stage.fight = f; }
    if (d.type === "thanks") { stage.big = { text: d.big, until: stage.n + 150 }; stage.say(d.text); stage.nope = null; did(d.big); play("power"); }
    if (d.type === "murmur") { stage.say(d.text); play("bell"); }
    if (d.type === "clipped") { stage.sent = { text: d.user ? `CLIP BY ${d.user}` : "CLIP SAVED", until: stage.n + 200 }; }
    if (d.type === "bird") { stage.bird = new Flappy(stage.n, best); play("power"); did("flappy"); }
    if (d.type === "flap" && stage.bird) { stage.bird.flap(d.user); if (d.mvp) stage.bird.mvp = d.mvp; play("jump"); stage.score++; }
    if (d.type === "melt") { stage.big = { text: "CHAOS!", until: stage.n + 100 }; play("alarm"); feed.band.pace(1.6, 20); }
    if (d.type === "stopbird") { if (!d.score) stage.bird = null; else if (stage.bird && !stage.bird.dead) stage.bird.dead = 1; }
    if (d.type === "puppet") { stage.swap(d.puppet); if (d.user) { stage.by = d.user; did(d.puppet.name); } feed.band.play("power"); }
  } catch (x) { postMessage({ type: "error", text: x.message }); }
};
