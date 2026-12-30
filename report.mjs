// node report.mjs [file] : what happened in a session. Default: the newest evening. Restarts make several files; those less than 15 minutes apart are read together.
import { readFileSync, readdirSync } from "node:fs";
const dir = new URL("logs/", import.meta.url), read = (f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)), parts = [];
if (process.argv[2]) parts.push(read(process.argv[2])); else for (const f of readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort().reverse()) { const p = read(new URL(f, dir)); if (!p.length) continue; if (parts.length && parts[0][0].t - p.at(-1).t > 900000) break; parts.unshift(p); }
if (!parts.length) { console.log("No session has been recorded yet."); process.exit(); }
const all = parts.flatMap((p, i) => p.map((e) => e.viewer ? { ...e, viewer: `${i}.${e.viewer}` } : e)), of = (w) => all.filter((e) => e.what === w);
const count = (l) => Object.entries(l.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]), list = (l, n = 15) => count(l).slice(0, n).map(([k, v]) => v > 1 ? `${k} (${v})` : k).join(", ") || "none";
const mid = (l) => l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : null, health = of("health"), last = health.at(-1) || {}, rise = (k) => { let sum = 0, was = 0; for (const h of health) { const v = h[k] || 0; sum += v >= was ? v - was : v; was = v; } return sum; }; // the counters restart when the page is reloaded
const drawn = of("drawn"), wish = of("wish"), stage = of("stage"), votes = of("vote");
console.log(`Session: ${new Date(all[0].t).toLocaleString("sv")}, ${((all.at(-1).t - all[0].t) / 60000).toFixed(1)} minutes. In the glitch: about ${(health.length / 4).toFixed(1)} minutes, on stream: about ${(health.filter((h) => h.streaming === "live").length / 4).toFixed(1)} minutes.`);
const most = (f) => Math.max(...parts.map(f)); // viewers get new numbers after a restart, so the busiest part counts
console.log(`Chat: ${rise("messages")} messages from at least ${most((p) => Math.max(0, ...p.map((e) => e.people || 0)))} people. At least ${most((p) => new Set(p.filter((e) => e.viewer).map((e) => e.viewer)).size)} of them used a command.${parts.length > 1 ? ` The show was restarted ${parts.length - 1} times.` : ""}`);
console.log(`Wishes: ${wish.length} accepted (${list(wish.map((w) => w.platform))}). ${drawn.length} drawn, ${of("refused").length} refused, ${of("failed").length} failed, ${stage.length} on stage.`);
console.log(`Middle drawing time ${mid(drawn.map((d) => d.seconds)) ?? "-"} s, middle wait until the stage ${mid(stage.map((d) => d.waited)) ?? "-"} s, longest ${Math.max(0, ...stage.map((d) => d.waited))} s.`);
console.log(`Asked for: ${list(wish.map((w) => w.ask), 40)}`);
console.log(`Refused by the artist: ${list(of("refused").map((w) => w.ask))}`);
console.log(`Not accepted: ${list(of("dropped").map((d) => d.why))}`);
console.log(`Stopped by the word filter: ${of("dropped").filter((d) => d.why === "word filter").length}. Unknown commands: ${list(of("dropped").filter((d) => d.why === "unknown command").map((d) => "!" + d.ask))}`);
console.log(`Votes: ${votes.length}, with ${votes.reduce((n, v) => n + v.votes[0] + v.votes[1], 0)} ballots. Nobody voted in ${votes.filter((v) => !v.votes[0] && !v.votes[1]).length}.`);
console.log(`Effects: ${list(of("effect").map((e) => e.effect))}`);
const inv = of("invented"), games = of("game"), birds = of("flappy"), fights = of("boss");
console.log(`Invented: ${inv.length} (${list(inv.map((i) => i.idea), 40)}), middle time ${mid(inv.map((i) => i.seconds)) ?? "-"} s. Questions: ${of("ask").length}. Meltdowns: ${of("meltdown").length}.`);
console.log(`Games: ${list(games.map((g) => g.game))}. Flappy scores: ${birds.map((b) => `${b.score} with ${b.players} players`).join(", ") || "none"}. Boss: ${fights.filter((f) => f.won).length} won, ${fights.filter((f) => !f.won).length} lost.`);
console.log(`Fights: ${of("fight").length} asked for (${list(of("fight").map((f) => f.fight), 12)}), ${of("knockout").length} finished. Goals reached: ${of("goal").length}. Clips: ${of("clipped").length} (${list(of("clipped").map((c) => c.why))}), ${of("clipfailed").length} failed. Stream events: ${list(of("event").filter((e) => e.platform !== "test").map((e) => `${e.platform} ${e.kind}`))}. Quiet-time acts: ${of("host").length}.`);
const floors = of("floor");
console.log(`Idle RPG: ${of("hero").length} heroes, highest boss beaten was before floor ${Math.max(0, ...floors.map((f) => f.floor)) || "-"}. Combos: ${of("combo").length} (${list(of("combo").map((c) => c.combo), 10)}). New commands: ${of("make").length + of("idea").filter((i) => i.make).length}, used ${of("made").length} times. Scenes asked for: ${of("idea").filter((i) => i.scene).length}. Locked out for hate: ${of("banned").length}.`);
for (const h of of("hate")) console.log(`Stopped as hate, please check: "${h.text}" (${h.strike > 1 ? "locked out" : "five minutes"})`);
console.log(`Skips: ${of("skip").length}. Blocks: ${of("control").filter((c) => /block/.test(c.do)).length}.`);
console.log(`Technical: ${rise("gaps")} stutters, ${rise("crashes")} crashes.${of("failed").length ? ` Drawing errors: ${list(of("failed").map((f) => f.error), 5)}` : ""}`);
