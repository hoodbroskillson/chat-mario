// node check.mjs "ROM" OUT : plays a made-up chat through the real engine for 30 seconds and saves pictures and sound.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { bootstrap } from "./web/monitor.js";
import { LiveFeeder } from "./web/live.js";
import { Stage } from "./web/stage.js";
import { cast } from "./web/puppets.js";
import { COMMANDS } from "./web/commands.js";
import { Flappy } from "./web/effects.js";
const [, , romFile, out] = process.argv, web = new URL("web/", import.meta.url), get = (f) => readFileSync(new URL(f, web));
mkdirSync(out, { recursive: true });
const e = (await WebAssembly.instantiate(get("ace.wasm"))).instance.exports, rom = readFileSync(romFile), route = get("route.rnm"), pal = get("palette.bin");
const put = (b) => { const p = e.alloc(b.length); new Uint8Array(e.memory.buffer, p, b.length).set(b); return p; };
const r = put(rom), m = put(route); if (!e.boot(r, rom.length, m, route.length)) throw new Error("boot");
const scratch = e.alloc(1024), push = (b) => { new Uint8Array(e.memory.buffer, scratch, b.length).set(b); e.push(scratch, b.length); };
push(bootstrap());
const stage = new Stage(cast(rom.slice(-8192))), feed = new LiveFeeder(stage); feed.band.on = true; stage.chat = true;
const toaster = { name: "SAD TOASTER", colors: [16, 48, 39], voice: "normal", mouth: [6, 12, 6], eyes: [[4, 9], [13, 9]], rows: "....3333..3333....,...322223322223...,...320023320023...,...330033330033...,..11111111111111..,.1220000000000221.,.1111111111111111.,.1122201111022211.,.1122221111222211.,.11202211112202113,.11202211112202113,.11321111111123113,.1111100000011111.,.1111111111111111.,.1111111111111311.,.1111111111111111.,..11111111111111..,...111......111...".split(",") };
const all = Object.values(COMMANDS).filter((c) => !["sound", "music"].includes(c.group)).map((c) => c.name), EACH = 200, script = {}; all.forEach((c, i) => { script[60 + i * EACH] = c; });
const dream = JSON.parse('{"title":"CHEDDAR FLOOD","sprites":[["......222.","....222112","..22211312","2221111112","1113113312","1311111112","1111331112","1111111112"]],"motion":"rain","count":8,"colors":[40,56,23]}');
const extra = 60 + all.length * EACH, MOVES = ["rain", "rise", "fly", "orbit", "bounce", "burst", "march", "swarm", "pile", "giant"], RPG = extra + 2500, END = RPG + 3200;
const shots = new Set([...all.map((_, i) => 60 + i * EACH + (["nuke"].includes(all[i]) ? 195 : 110)), ...MOVES.map((_, i) => extra + i * 100 + 85), extra + 1110, extra + 1400, extra + 1800, extra + 2300, ...[60, 200, 340, 440, 700, 770, 840, 1000, 1190, 1400, 1560, 1640, 1990, 2060, 2400].map((x) => RPG + x)]), sound = []; let start = -1, at = 0, reads = 0, stuck = 0, worst = 0, sheet = [], began = 0, flips = 0, lastInk;
for (let f = 0; ; f++) {
  while (e.live() && e.waiting() <= feed.ahead) { if (!began) { began = f; feed.begin(); } push(feed.packet()); if (!feed.ahead) break; }
  if (feed.film && start < 0) start = f;
  const n = start < 0 ? -1 : f - start;
  if (start >= 0 && script[n]) { stage.on.clear(); stage.party = false; stage.theme = "home"; stage.say(script[n]); if (script[n] === "nuke") stage.do("home"); feed.band.play(stage.do(script[n], "NIGHT OWL 88")); }
  const q = n - extra; if (q >= 0 && q < 1000 && q % 100 === 0) { stage.on.clear(); stage.dream = { d: { ...dream, motion: MOVES[q / 100] }, at: stage.n }; stage.say(MOVES[q / 100]); }
  if (q === 1000) { stage.dream = null; stage.boss = { who: "dragon", hp: 40, max: 80, left: 33, last: "VHS GHOST", dmg: 8, hits: 3, hitAt: -99 }; } if (q === 1150) { stage.boss = null; stage.slots = { at: stage.n, reels: ["7", "7", "7"], win: true }; }
  if (q === 1500) { stage.slots = null; stage.bird = new Flappy(stage.n, 4); } if (stage.bird && !stage.bird.dead && stage.bird.y > (stage.bird.pipes.find((p) => p.x > 1)?.gap ?? 7) + 6) { stage.bird.flap("COLD CASE"); }
  const z = n - RPG, foe = (who, name, hp, boss) => ({ who, name, hp, max: 100, boss }), H = (l) => l.map(([u, c, hp], i) => ({ u, c, hp, l: i + 1 }));
  if (z === 0) { stage.bird = null; stage.rpg = { show: true, floor: 7, best: 9, size: 3, last: "VHS GHOST REACHED LEVEL 4!", foe: foe("slime", "RUDE SLIME", 60), heroes: H([["VHS GHOST", "knight", 1], ["ANN", "wizard", 0.5], ["COLD CASE", "archer", 0.2], ["BOB", "healer", 0.7]]) }; }
  if (z === 300) stage.rpg = { show: true, floor: 15, best: 15, size: 40, last: "ANN HEALED EVERYBODY", foe: foe(Object.keys(stage.cast).at(-1), "FORBIDDEN BOSS", 25, true), heroes: H([["A", "healer", 1], ["B", "knight", 0], ["C", "archer", 0.8], ["D", "wizard", 0.6]]) }; if (z === 420) stage.rpg.foe = foe("dragon", "UNPAID DRAGON", 100, true);
  if (z === 600) { stage.rpg = null; const S = (motion, more) => ({ seconds: 3, place: "", show: [{ sprite: "A", motion, count: 3 }], do: [], colors: [48, 16, 39], sound: "", big: "", say: motion, ...more }); stage.play({ title: "TOAST", sprites: { A: ["..333..333..", ".1111111111.", "111111111111", "122222222221", "121111111121", "121111113121", "121111111121", "111111111111", ".22......22."] }, steps: [S("enter"), S("drop"), S("hat", { do: ["big", "wobble", "float"] }), S("leave", { place: "candy" }), S("chase"), S("grow", { do: ["quake", "drunk"], big: "BREAD" })] }, "ANN"); }
  if (z === 1900) stage.play({ title: "COMBO", sprites: {}, steps: [{ seconds: 3, show: [], do: ["huge", "spin", "laser", "rain", "rainbow"] }, { seconds: 11, show: [], do: ["nuke"] }] }, "ANN");
  for (const c of stage.cues.splice(0)) if (c.sound) feed.band.play(c.sound);
  const t = performance.now(); e.frame(); worst = Math.max(worst, n > 100 ? performance.now() - t : 0);
  if (start >= 0) { stuck = e.reads() === reads ? stuck + 1 : 0; reads = e.reads(); if (stuck > 30) throw new Error(`crashed at show frame ${n}`); sound.push(Buffer.from(new Int16Array(e.memory.buffer, e.audio(), e.audio_len()).slice().buffer)); }
  if (shots.has(n)) { const px = new Uint8Array(e.memory.buffer, e.pixels(), 61440), rgb = Buffer.alloc(184320); for (let i = 0; i < 61440; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = pal[px[i] * 3 + c]; sheet.push(rgb); }
  if (n > END) break;
}
const ram = Buffer.concat(sheet); writeFileSync(`${out}/s.rgb`, ram);
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "256x240", "-i", `${out}/s.rgb`, "-vf", "tile=10x12", "-frames:v", "1", `${out}/sheet.png`]);
writeFileSync(`${out}/s.pcm`, Buffer.concat(sound)); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "s16le", "-ar", "48000", "-ac", "1", "-i", `${out}/s.pcm`, `${out}/heard.wav`]);
console.log({ glitch: began, start, worstFrameMs: worst.toFixed(1), samples: sound.reduce((a, b) => a + b.length / 2, 0) / sound.length });
const o = Buffer.concat(sound); let sum = 0, top = 0, mean = 0; const N = o.length / 2; for (let i = 0; i < N; i++) mean += o.readInt16LE(i * 2) / N; for (let i = 0; i < N; i++) { const v = (o.readInt16LE(i * 2) - mean) / 32768; sum += v * v; top = Math.max(top, Math.abs(v)); }
console.log(`sound: ${(10 * Math.log10(sum / N)).toFixed(1)} dB on average, loudest ${top.toFixed(2)}`); if (sum / N < 1e-4) { console.log("too quiet"); process.exitCode = 1; }
