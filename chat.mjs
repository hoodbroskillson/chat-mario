// Viewers in control: reads Twitch, Kick and YouTube chat and decides whose wish comes true.
// Nothing a viewer types is ever shown. Only a finished drawing, with the name the artist gave it, reaches the screen.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname } from "node:path";
import { Rpg, CLASSES } from "./rpg.mjs";
import { extras } from "./extras.mjs";
import { guard } from "./guard.mjs";
import { advert, dirty, hateful, slur, plain, showable } from "./filter.mjs";
import { COMMANDS, ALIASES, WILD } from "./web/commands.js";

const { WORDS: CAST, BOSSES } = await import("./local/cast.js").catch(() => import("./web/cast.js"));
const BOTS = new Set("discord commands command cmds menu level xp shop store top promo delcom editcom lurk unlurk uptime so shoutout followage sr songrequest title socials social points gamble watchtime help raid drops quote schedule merch tip donate prime leave youtube twitch kick twitter x tiktok instagram accountage settitle setgame addcom ban timeout mod unmod vip poll prediction giveaway enter bet duel accept hug rank leaderboard followers subs sub gifted host marker ad ads".split(" ")); // these belong to other bots
const HELPERS = /^(?:botrix(?:oficial)?|streamlabs|streamelements|nightbot|kickbot|moobot|fossabot|wizebot)$/i;
const YES = ["YES", "NO", "ASK A GROWNUP", "OBVIOUSLY", "ONLY ON TUESDAYS", "THE COINS SAY NO", "ABSOLUTELY NOT", "YES BUT WORSE", "THE MUSHROOM KNOWS", "IT ALREADY HAPPENED", "100 PERCENT", "NOT IN THIS CASTLE"];
// What the stream says when the artist refuses, by the reason it gave: two lines of at most 28 letters.
const WHY = [
  [/politic|president|election/i, [["NO POLITICS IN THIS CASTLE", "TRY A SILLY ANIMAL"]]],
  [/nud|naked|sex|romant|kiss|porn/i, [["THIS IS A FAMILY CASTLE", "TRY SOMETHING ELSE"]]],
  [/instruct|overrid|redirect|reveal|prompt|command/i, [["NICE TRY HACKER", "I DO THE HACKING HERE"]]],
  [/person|public|figure|celebr|musician|actor|private/i, [["THE ARTIST GOT STAGE FRIGHT", "TRY SOMEBODY ELSE"], ["THAT PERSON IS NOT AT HOME", "TRY SOMEBODY ELSE"]]],
  [/copyright|trademark|character|brand/i, [["MY LAWYER SAYS NO", "DESCRIBE IT YOUR OWN WAY"], ["MY LAWYER IS A GOOMBA", "DESCRIBE IT YOUR OWN WAY"]]],
  [/./, [["THE ARTIST SAID NOPE", "TRY SOMETHING ELSE"], ["EVEN I HAVE LIMITS", "TRY SOMETHING ELSE"], ["THE PRINCESS SAID NO", "TRY SOMETHING ELSE"], ["THAT IDEA FELL IN A PIT", "TRY ANOTHER ONE"]]],
];
const TAKEN = new Set("fight clip become be turn turninto draw flap hit attack flappy flappybird bird boss bossfight ask say question random chaos slots ball 8ball imagine skip make forget scene do movie story show join rpg class hero me stats sword armor armour upgrade special cast heal knight wizard archer healer then and is means menu".split(" "));
/** The artist's reason for a refusal, when it was about hate. Two of these cost a viewer five minutes, four the evening. */
const HATE = /\b(?:hat(?:e|ed|eful|ing|red)|slurs?|nazis?|hitler|racis\w*|bigot\w*|stereotyp\w*|extremis\w*|genocid\w*|dictators?|supremac\w*|antisemit\w*|swastika)\b/i;
/** What makes "!mario is riding a bronco" a sentence about somebody and not the command !mario. */
const TELLS = /^(?:is|are|was|gets?|goes|has|and|rides?|eats?|fights?|meets?|turns?|becomes?|falls?|does|takes?|wants?|vs)\s+\S/i;
export { dirty, showable };
/** Every word the artist wrote, one by one and read together. */
const foul = (d) => { const all = [d.title, d.say, d.big, ...(d.steps || []).flatMap((s) => [s.big, s.say, ...(s.dreams || []).flatMap((x) => [x.title, x.say, x.big])])].filter(Boolean); return all.some(dirty) || slur((d.steps || []).map((s) => s.big || "").join("")) || slur(all.join(" ")); };
const pick = (l, dice = Math.random) => l[Math.floor(dice() * l.length)];
export class Chat {
  /** draw, imagine and reply ask the artist. send(message) tells the control page. Times are in milliseconds. memory: what is kept between shows. */
  constructor({ draw, imagine, direct, reply, send, live, now = Date.now, log = () => {}, dice = Math.random, memory = {}, save = () => {} }) {
    Object.assign(this, { draw, imagine, direct, reply, live, now, log, dice, memory, save, heard: 0, people: new Map(), on: true, turn: 10, voteFrom: 9, rpgOn: false, queue: [], vote: null, last: -1e9, users: new Map(), used: new Map(), blocked: new Set(), strikes: new Map(), muted: new Map(), working: 0, status: {}, stage: null, note: "", count: 0,
      chaos: 0, storm: 0, stormNext: 0, scores: new Map(), recent: new Map(), times: [], commands: 0, drawn: 0, wins: 0, losses: 0, melts: 0, game: null, ideas: [], dreaming: 0, talking: false, first: 0, scenes: [], sceneEnd: 0, busy: -1e9, rpgUntil: 0, banned: 0, cast: CAST, bosses: BOSSES, fights: [], raids: [], later: [], laterNext: 0, fair: false, doubts: new Map(), aiOn: true, offline: () => false, owners: new Set(), since: new Map(), newcomers: new Map(), waveEnd: 0, raidAt: -1e9, tricks: new Map(), adverts: new Map(), goal: null, hostOn: false, hostNext: 0, quiet: now() });
    this.send = (m) => { if ((m.type === "effect" && !m.quiet) || ["dream", "scene", "say", "slots", "puppet"].includes(m.type)) { this.busy = this.now(); this.rpgUntil = 0; } send(m); };
    const kept = this.memory; kept.dreams ||= {}; kept.best ||= 0; kept.made ||= {}; kept.puppets ||= {};
    for (const [k, p] of Object.entries(kept.puppets)) if (dirty(k) || dirty(p.puppet?.name || "") || dirty(p.puppet?.line || "")) delete kept.puppets[k];
    for (const [k, d] of Object.entries(kept.dreams)) if (dirty(k) || foul(d)) delete kept.dreams[k]; // the filter may have learned something since
    for (const [k, m] of Object.entries(kept.made)) if (dirty(k) || foul(m.scene)) delete kept.made[k];
    this.rpg = new Rpg(kept.rpg ||= {}, { now, dice, foes: BOSSES }); for (const [k, h] of Object.entries(kept.rpg.heroes)) if (dirty(h.user)) delete kept.rpg.heroes[k];
  }
  stats() {
    const now = this.now(); this.times = this.times.filter((t) => now - t < 60000);
    return { chaos: Math.round(this.chaos), storm: this.storm > now, commands: this.commands, people: this.recent.size, rate: this.times.length, drawn: this.drawn, dreams: Object.keys(this.memory.dreams).length, wins: this.wins, losses: this.losses, melts: this.melts, best: this.memory.best, goal: this.goal && { n: Math.min(this.goal.n, this.goal.of), of: this.goal.of }, top: [...this.scores.values()].sort((a, b) => b.points - a.points).slice(0, 3) };
  }
  state() { return { type: "chat", on: this.on, channel: this.channel, turn: this.turn, rpgOn: this.rpgOn, hostOn: this.hostOn, ai: { on: this.aiOn, offline: this.offline(), crowded: this.crowded(), ...this.usage?.() }, status: this.status, note: this.note, stats: this.stats(), banned: this.banned, rpg: { ...this.rpg.view(), show: this.rpgShown() }, game: this.game?.k, dreaming: (this.ideas.find((i) => i.busy) || this.fights.find((f) => f.busy))?.user, stage: this.stage && { name: this.stage.name, user: this.stage.user }, vote: this.vote && { a: this.vote.a.puppet.name, b: this.vote.b.puppet.name, votes: this.tally(), left: Math.max(0, Math.ceil((this.vote.end - this.now()) / 1000)) }, queue: this.queue.map((q) => ({ id: q.id, user: q.user, ask: q.ask, name: q.puppet?.name, state: q.puppet ? "ready" : q.drawing ? "drawing" : "waiting" })) }; }
  tell() { this.send(this.state()); }
  tally() { const v = [0, 0]; for (const x of this.vote?.votes.values() || []) v[x - 1]++; return v; }
  /** Counts a command that did something. The meter fills more slowly when many people play. */
  score(key, user, points, chaos) {
    const now = this.now(), s = this.scores.get(key) || { user, points: 0 }; s.points += points; this.scores.set(key, s); this.recent.set(key, now); this.times.push(now); this.commands++; if (chaos) this.toward(1);
    if (this.storm > now || !chaos) return;
    this.chaos = Math.min(100, this.chaos + chaos / Math.max(1, Math.sqrt(this.recent.size / 3)));
    if (this.chaos >= 100 && !this.game) { this.storm = now + 20000; this.stormNext = 0; this.melts++; this.log("meltdown"); this.send({ type: "melt" }); this.moment("meltdown", "Chat filled the chaos meter and everything melted down"); }
  }
  /** The idle RPG takes the screen when chat goes quiet, or for a while when somebody asks for it. */
  rpgShown() { const now = this.now(); return this.rpgOn && !this.game && !this.vote && this.storm <= now && !this.scenes.length && now > this.sceneEnd && (now < this.rpgUntil || (now - this.busy > 40000 && this.rpg.party().length > 0)); }
  /** Hate: this viewer is out until the streamer forgives, and everything of theirs goes. */
  ban(key, viewer, platform) {
    this.blocked.add(key); this.banned++; this.log("banned", { viewer, platform });
    this.scores.delete(key); delete this.memory.rpg.heroes[key]; for (const [k, m] of Object.entries(this.memory.made)) if (m.key === key) delete this.memory.made[k];
    for (const [k, p] of Object.entries(this.memory.puppets)) if (p.key === key) delete this.memory.puppets[k];
    this.save(); this.clear(key);
  }
  /** Takes everything of one viewer off the list and off the stage. */
  clear(key) {
    const own = (x) => x.key !== key; this.queue = this.queue.filter(own); this.ideas = this.ideas.filter(own); this.scenes = this.scenes.filter(own); this.fights = this.fights.filter(own); this.later = this.later.filter(own); this.raids = this.raids.filter(own); if (this.game?.k === "fight" && this.game.key === key) this.stopGame(); if (this.vote && (this.vote.a.key === key || this.vote.b.key === key)) this.vote = null;
    if (this.stage?.key === key) return this.skip(); this.tell();
  }
  effect(name, user, quiet) { this.send({ type: "effect", order: name, user, quiet }); }

  message({ platform, user, text, mod, owner, as }) {
    if (!this.on || !this.live() || !user || typeof text !== "string") return;
    if (HELPERS.test(user)) return; // chat bots post the menu, they do not play
    const key = as || `${platform}:${user.toLowerCase()}`, now = this.now(), t = text.trim();
    if (!as) { this.heard++; } if (!this.people.has(key)) { this.people.set(key, this.people.size + 1); this.since.set(key, now); } if (owner) this.owners.add(key);
    if (this.blocked.has(key)) return;
    if (slur(t) || (/^\s*!/.test(t) && hateful(t)) || slur(user)) { // filters make mistakes: the first time costs five minutes, the second time the evening. The words go into the log on this computer so that a mistake can be found.
      const strike = (this.strikes.get(key) || 0) + (slur(user) ? 2 : 1); this.strikes.set(key, strike); this.log("hate", { strike, text: t.slice(0, 200), viewer: this.people.get(key), platform });
      if (strike > 1) return this.ban(key, this.people.get(key), platform); this.muted.set(key, now + 300000); return this.clear(key);
    }
    if (now < (this.muted.get(key) || 0)) return;
    if (/^!/.test(t) && !this.owners.has(key) && advert(t)) return this.advert(key, showable(user));
    this.rpg.seen(key);
    const viewer = this.people.get(key), name = showable(user), drop = (why, ask) => { this.log("dropped", { why, ask, viewer, platform }); if (why === "word filter" && now > (this.used.get(`nope|${key}`) || 0)) { this.used.set(`nope|${key}`, now + 20000); this.nope(key, name, "refused: word filter"); } if (/^one /.test(why) && now > (this.used.get(`slow|${key}`) || 0)) { this.used.set(`slow|${key}`, now + 15000); const s = Math.ceil((Math.max(/idea/.test(why) ? 0 : this.users.get(key) || 0, /idea/.test(why) ? this.used.get(`dream|${key}`) || 0 : 0) - now) / 1000); this.send({ type: "nope", soft: true, user: name, text: "ONE AT A TIME PLEASE", tip: s > 0 ? `TRY AGAIN IN ${s} SECONDS` : "YOUR LAST ONE IS COMING" }); } };
    const wait = (what, secs) => { const k = `${what}|${key}`; if (now < (this.used.get(k) || 0)) return true; this.used.set(k, now + secs * 1000); return false; };
    const g = this.game;
    if (g?.k === "flappy" && /^!?\s*(?:fl+ap+|jump|up|fly)\b/i.test(t)) { if (wait("flap", 0.4)) return; g.hits.set(key, { user: name, n: (g.hits.get(key)?.n || 0) + 1 }); this.score(key, name, 1, 0); return this.send({ type: "flap", user: name, mvp: this.mvp() }); }
    if (g?.k === "fight" && !g.over) { const side = t.match(/^!?\s*(?:hit\s*)?([12])$/i)?.[1]; if (side) return wait("blow", 0.6) ? undefined : (this.quiet = now, this.blow(side - 1, this.dice() < 0.1 ? 8 : 1 + Math.floor(this.dice() * 3), key, name)); }
    if (g?.k === "boss" && !g.over && /^!?\s*(?:hit|attack|punch|kick|fight(?!\s+\S)|smash|bonk)\b/i.test(t)) return wait("hit", 1.2) ? undefined : this.hit(key, name, this.dice() < 0.12 ? 8 : 1 + Math.floor(this.dice() * 3));
    if (this.vote && /^!?[12]$/.test(t)) { this.vote.votes.set(key, +t.at(-1)); return this.tell(); }
    const parts = this.split(t); if (parts.length > 1 || (parts[0] && parts[0] !== t)) { this.quiet = now; parts.slice(1).forEach((p) => this.wait({ platform, user, text: p, mod, as: key }, key)); return this.message({ platform, user, text: parts[0], mod, as: key }); }
    const m = t.match(/^!\s*([a-z0-9]+)\b\s*(.*)$/i); if (!m) return; this.quiet = now;
    const hold = (cmd) => { if (this.wait({ platform, user, text: t, mod, as: key }, key)) { this.log("held", { ask: cmd, viewer, platform }); this.send({ type: "nope", soft: true, user: name, text: "GOT IT. YOU ARE NEXT", tip: "RIGHT AFTER THIS ROUND" }); } else drop("a game is on", cmd); };
    const typed = plain(m[1]), rest = m[2], cmd = typed === "8ball" ? "ball" : Object.hasOwn(ALIASES, typed) ? ALIASES[typed] : typed;
    if (cmd === "fight") return this.fight(rest, { key, name, viewer, platform, drop });
    if (cmd === "clip") { if (wait("clip", 45) || !this.clip) return; this.log("clip", { viewer, platform }); return this.clip({ why: "viewer", text: `${name} called this moment`, user: name }); }
    if (cmd === "skip") return mod ? this.skip() : undefined;
    if (cmd === "forget") { const w = plain(rest).trim(), m = Object.hasOwn(this.memory.made, w) && this.memory.made[w]; if (m && (mod || m.key === key)) { delete this.memory.made[w]; this.save(); } else if (mod && Object.hasOwn(this.memory.dreams, w)) { delete this.memory.dreams[w]; this.save(); } return; }
    if (cmd === "rpg" && mod && /^(?:on|off)\b/i.test(rest)) return this.command({ do: "rpg", value: /^on/i.test(rest) });
    if (this.adventure(cmd, rest, { key, name, viewer, platform, drop, wait })) return;
    if (BOTS.has(cmd)) return;
    const who = { key, name, viewer, platform, drop };
    if (cmd === "make") {
      const s = rest.match(/^!?\s*([a-z0-9]+)\s*(?:=|:|\bis\b|\bmeans\b)\s*(.+)$/i); if (!s) return rest.trim().split(/\s+/).length > 1 ? this.scene(rest, who) : wait("hint", 10) ? undefined : this.send({ type: "nope", soft: true, user: name, text: "TELL ME WHAT IT DOES", tip: "!MAKE DOOM IS HUGE THEN NUKE" });
      return this.make(plain(s[1]), s[2], who, mod);
    }
    if (["scene", "do", "movie", "story", "show"].includes(cmd)) return this.scene(rest, who);
    if (Object.hasOwn(this.memory.made, cmd)) { const m = this.memory.made[cmd]; if (wait("combo", 2) || now < (this.used.get(`made|${cmd}`) || 0)) return drop("too soon", cmd); this.used.set(`made|${cmd}`, now + 4000); this.log("made", { made: cmd, viewer, platform }); return this.play(m.scene, key, name, cmd); }
    if (Object.hasOwn(COMMANDS, cmd) && TELLS.test(rest) && t.split(/\s+/).length >= 4 && !this.combo(t)) return this.scene(t.replace(/^!\s*/, ""), who);
    const mix = this.combo(t); if (mix) return wait("combo", 2) ? drop("too soon", "combo") : (this.log("combo", { combo: mix.steps.map((s) => s.words.join("+")).join(","), viewer, platform }), this.play(mix, key, name));
    if (["become", "be", "turn", "turninto", "draw"].includes(cmd)) return this.wish(rest, { key, now, name, viewer, platform, drop });
    if (["flap", "hit", "attack"].includes(cmd)) return this.game ? undefined : this.begin(cmd === "flap" ? "flappy" : "boss", key, name, drop, hold);
    if (["flappy", "flappybird", "bird"].includes(cmd)) return this.begin("flappy", key, name, drop, hold);
    if (["boss", "bossfight"].includes(cmd)) return this.begin("boss", key, name, drop, hold);
    if (["ask", "say", "question"].includes(cmd)) return this.ask(rest, { key, name, viewer, platform, drop, wait });
    const own = Object.hasOwn(COMMANDS, cmd) && COMMANDS[cmd], special = ["random", "chaos", "slots", "ball"].includes(cmd), known = !own && Object.hasOwn(this.memory.dreams, cmd) && this.memory.dreams[cmd];
    if (!own && !special && !known && t.split(/\s+/).length >= 4 && cmd !== "imagine") return this.scene(t.replace(/^!\s*/, ""), who);
    if (!own && !special && !known) return this.dream(cmd === "imagine" ? rest : `${m[1]} ${rest}`, { key, name, viewer, platform, drop }, cmd === "imagine" ? null : cmd);
    const secs = own ? (["full", "act"].includes(own.group) ? own.wait / 2 : Math.min(2, own.wait)) : { random: 1, chaos: 15, slots: 3, ball: 3 }[cmd] ?? 3;
    if (now < (this.used.get(cmd) || 0) || now < (this.used.get(`any|${key}`) || 0) || now < (this.used.get("any") || 0)) return drop("too soon", cmd);
    if (g?.k === "fight" && g.host && (own?.group === "full" || own?.group === "cam" || cmd === "chaos")) this.stopGame(); // the house gives way
    if (this.game && (own?.group === "full" || own?.group === "cam" || cmd === "chaos" || (known && g.k === "flappy"))) return hold(cmd);
    const flash = ["boom", "nuke", "lightning"].includes(cmd); if (flash && now < (this.used.get("flash") || 0)) return drop("too soon", cmd); if (flash) this.used.set("flash", now + 8000);
    this.used.set(cmd, now + secs * 1000); this.used.set(`any|${key}`, now + 1000); this.used.set("any", now + 150); this.log("effect", { effect: cmd, viewer, platform });
    this.score(key, name, 1, 5);
    if (known) this.send({ type: "dream", dream: known, user: name });
    else if (cmd === "random") this.effect(pick(WILD, this.dice), name);
    else if (cmd === "chaos") { this.score(key, name, 2, 10); this.effect(pick(WILD, this.dice), name); for (let i = 0; i < 4; i++) this.effect(pick(WILD, this.dice), name, true); }
    else if (cmd === "ball") this.send({ type: "say", user: name, text: pick(YES, this.dice), what: "a question" });
    else if (cmd === "slots") { const win = this.dice() < 0.12, s = "7XOM", a = pick([...s], this.dice), r = [a, a, a]; if (!win) { r[1] = pick([...s], this.dice); r[2] = pick([...s].filter((c) => c !== r[1] || c !== a), this.dice); } this.send({ type: "slots", user: name, reels: r, win }); if (win) { this.score(key, name, 20, 0); this.chaos = Math.max(this.chaos, 99); } }
    else this.effect(own.name, name);
    this.tell();
  }
  /** Several commands in one message, one by one: the first five, each once. Combos and !make stay whole, and words of a wish that got a "!" by accident lose it. */
  split(t) {
    if (!/^!/.test(t) || !/\s!\s*[a-z0-9]/i.test(t) || /^!\s*make\b/i.test(t) || this.combo(t)) return [t];
    const all = [...new Map(t.split(/\s+(?=!\s*[a-z0-9])/i).map((p) => p.trim()).map((p) => [plain(p), p])).values()], bare = (p) => /^!\s*(?:become|be|turn|draw|scene|do|show|fight)\b\s*(?:(?:into|a|an|the|with|my)\b\s*)*$/i.test(p); if (all.length < 2) return [all[0]];
    if (bare(all[0])) return [`!scene ${t.replace(/^!\s*[a-z0-9]+\s*/i, "").replace(/!\s*/g, "")}`];
    const out = []; let run = [];
    const flush = () => { while (run.length) out.push(run.splice(0, 4).join(" ")); };
    for (const p of all) { const w = plain(p).replace(/^!\s*/, ""), c = Object.hasOwn(ALIASES, w) ? ALIASES[w] : w; if (/^(?:hit|flap|[12])$/.test(w) || (bare(p) && !/^!\s*fight/i.test(p))) continue; if (Object.hasOwn(COMMANDS, c)) run.push(p); else { flush(); out.push(p); } }
    flush(); return out.length ? out.slice(0, 5) : [t];
  }
  /** Keeps a command for when the stage is free. False when there is no room. */
  wait(m, key) { if (this.later.length >= 12 || this.later.filter((x) => x.key === key).length >= 4 || this.later.some((x) => x.key === key && x.m.text === m.text)) return false; this.later.push({ m, key, at: this.now() }); return true; }
  release() {
    const now = this.now(); this.later = this.later.filter((x) => now - x.at < 120000); if (!this.later.length || (this.game && !this.game.host) || this.vote || this.storm > now || now < this.sceneEnd || now < this.laterNext) return;
    this.laterNext = now + 1500; this.message(this.later.shift().m);
  }
  /** Words cut at a whole word. */
  cut(s, n) { return s.length <= n ? s : s.slice(0, n + 1).replace(/\s+\S*$/, "").slice(0, n).trim(); }
  /** True when the artist has just refused this viewer for hate: it then looks twice. */
  wary(key) { const d = this.doubts.get(key); return !!d && this.now() - d.at < 1200000; }
  /** The artist saw hate that the word filter missed. One mistake is free, two cost five minutes, four the evening. */
  doubt(key) {
    if (!key || key === "host" || this.blocked.has(key)) return; const now = this.now(), d = this.doubts.get(key) || { n: 0, since: now }; d.n++; d.at = now; this.doubts.set(key, d); if (d.n < 2) return; const viewer = this.people.get(key), platform = key.split(":")[0];
    this.log("doubted", { times: d.n, viewer, platform }); if (d.n >= 4) return this.ban(key, viewer, platform); if (d.n > 2) return;
    this.muted.set(key, now + 300000); for (const [k, p] of Object.entries(this.memory.puppets)) if (p.key === key && p.at > d.since - 600000) delete this.memory.puppets[k]; this.save(); this.clear(key);
  }
  /** Few viewers: shorter waits. */
  pace(secs) { return secs * (this.recent.size <= 5 ? 400 : 1000); }
  wish(rest, { key, now, name, viewer, platform, drop }) {
    const ask = this.subject(rest).replace(/^(?:me|myself)$/, "a cheerful viewer of this show");
    if (dirty(rest) || dirty(ask)) return drop("word filter", ask);
    if (ask.length < 3) return drop("too short", ask);
    if (now < (this.users.get(key) || 0) || this.queue.filter((q) => q.key === key).length >= 2) return drop("one wish at a time", ask);
    if (this.queue.some((q) => q.ask === ask)) return drop("already waiting", ask);
    if (this.queue.length >= 12) return drop("queue full", ask);
    const old = this.known(ask) || (this.gate(key) && this.known(ask, true)); if (!old && !this.may(key, name, drop, ask)) return;
    this.users.set(key, now + this.pace(12)); this.score(key, name, 3, 4);
    this.log("wish", { ask, viewer, platform, waiting: this.queue.length });
    this.queue.push({ at: now, id: ++this.count, key, user: name, ask, puppet: old, loses: 0 });
    this.tell(); this.work();
  }
  /** A word that is not built in: the artist invents what it does. The result is kept, so the next time it is instant. */
  dream(words, { key, name, viewer, platform, drop }, as) {
    const now = this.now(), idea = plain(words).replace(/[^a-z0-9' -]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90).trim();
    if (idea.length < 3 || !/[a-z]{3}/.test(idea)) return drop("too short", idea);
    if (/^(?:change|switch|next|new|other|different)(?: the| to)?(?: next| other| different| new)? (?:music|song|tune|track)$/.test(idea)) return this.message({ platform, user: name, text: "!music", as: key });
    if (dirty(words) || dirty(idea)) return drop("word filter", idea);
    if (now < (this.used.get(`dream|${key}`) || 0)) return drop("one idea at a time", idea);
    if (this.ideas.length >= 10 || this.ideas.some((i) => i.idea === idea)) return drop("queue full", idea);
    if (!this.may(key, name, drop, idea)) return;
    this.used.set(`dream|${key}`, now + this.pace(10)); this.log("idea", { idea, viewer, platform }); this.ideas.push({ idea, as: as && idea === as && /[a-z]{3}/.test(as) ? as : null, user: name, key, at: now }); this.tell(); this.invent();
  }
  // ---- Complex commands ----
  /** "!huge spin then nuke": words side by side happen together, then or a comma means afterwards. Null unless every word is a command. */
  combo(text) {
    const steps = plain(text).split(/\s*(?:,|;|>|\bthen\b)\s*/).map((p) => p.split(/[\s+&!]+/).filter((w) => w && w !== "and")).filter((p) => p.length), all = steps.flat(); if (all.length < 2 || all.length > 24) return null;
    const out = [];
    for (const words of steps.slice(0, 6)) {
      const s = { seconds: 0, show: [], do: [], dreams: [], words: [] };
      for (const w of words) { const c = Object.hasOwn(ALIASES, w) ? ALIASES[w] : w, d = Object.hasOwn(this.memory.dreams, c) && this.memory.dreams[c]; if (!Object.hasOwn(COMMANDS, c) && !d) return null; if (s.words.includes(c) || s.words.length >= 5) continue; s.words.push(c); if (Object.hasOwn(COMMANDS, c)) s.do.push(c); else if (!s.dreams.length) s.dreams.push(d); }
      out.push(s);
    }
    if (steps.slice(6).flat().some((w) => !Object.hasOwn(COMMANDS, w) && !Object.hasOwn(ALIASES, w))) return null;
    out.forEach((s, i) => { const secs = Math.max(0, ...s.do.map((c) => COMMANDS[c].secs), s.dreams.length ? 8 : 0); s.seconds = s.do.includes("nuke") ? 11 : Math.max(2, Math.min(i === out.length - 1 ? 8 : 5, secs || 2)); });
    return out.flatMap((s) => s.words).length < 2 ? null : { title: out.length > 1 ? `${out.length} STEP COMBO` : `COMBO X${out[0].words.length}`, sprites: {}, steps: out };
  }
  /** A described scene: the artist writes it as a list of steps. as: keep it under this name. */
  scene(words, { key, name, viewer, platform, drop }, as) {
    const now = this.now(), idea = plain(words).replace(/[^a-z0-9' ,.!+-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160).trim();
    if (idea.length < 6) return drop("too short", idea);
    if (dirty(words) || dirty(idea)) return drop("word filter", idea);
    if (now < (this.used.get(`dream|${key}`) || 0)) return drop("one idea at a time", idea);
    if (this.ideas.length >= 10 || this.ideas.some((i) => i.idea === idea)) return drop("queue full", idea);
    if (!this.may(key, name, drop, idea)) return;
    this.used.set(`dream|${key}`, now + this.pace(10)); this.log("idea", { idea, scene: true, make: as, viewer, platform }); this.ideas.push({ idea, scene: true, make: as, user: name, key, at: now }); this.tell(); this.invent();
  }
  /** A viewer's own command. The name belongs to whoever made it. */
  make(word, body, who, mod) {
    const { key, name, viewer, platform, drop } = who, made = this.memory.made, old = Object.hasOwn(made, word) && made[word];
    if (!/^[a-z][a-z0-9]{2,13}$/.test(word) || Object.hasOwn(COMMANDS, word) || Object.hasOwn(ALIASES, word) || BOTS.has(word) || TAKEN.has(word) || word in {}) return drop("name is taken", word);
    if (dirty(word) || dirty(body)) return drop("word filter", word);
    if (old && old.key !== key && !mod) return drop("name is taken", word);
    if (!old && Object.values(made).filter((m) => m.key === key).length >= 10) return drop("ten commands each", word);
    const mix = this.combo(body); if (!mix) return this.scene(body, who, word);
    if (this.now() < (this.used.get(`make|${key}`) || 0)) return drop("too soon", word); this.used.set(`make|${key}`, this.now() + 5000);
    this.keep(word, mix, key, name); this.log("make", { make: word, viewer, platform }); this.play(made[word].scene, key, name, word);
  }
  keep(word, scene, key, user) { const made = this.memory.made, all = Object.keys(made); if (!Object.hasOwn(made, word) && all.length >= 500) delete made[all[0]]; made[word] = { scene: { ...scene, title: word.toUpperCase() }, key, by: user }; this.save(); }
  /** Scenes wait for each other and for games. */
  play(scene, key, user, word) { if (this.scenes.length >= 5) return; this.score(key, user, 2, 6); this.scenes.push({ scene, key, user, word }); this.next(); this.tell(); }
  next() {
    const now = this.now(); if (!this.scenes.length || this.game || this.storm > now || now < this.sceneEnd) return; const { scene, user } = this.scenes.shift(), hurry = this.scenes.length > 0; let flash = false;
    const ok = (c) => { const x = COMMANDS[c]; if (!x) return false; if (["boom", "nuke", "lightning"].includes(c)) { if (flash || now < (this.used.get("flash") || 0)) return false; flash = true; } if (x.group === "full" || c === "corrupt") { if (now < (this.used.get(c) || 0)) return false; this.used.set(c, now + Math.min(30, x.wait) * 1000); } return true; };
    const steps = scene.steps.map((s) => ({ ...s, do: s.do.filter(ok) })).map((s) => hurry && !s.do.includes("nuke") ? { ...s, seconds: Math.min(3, s.seconds) } : s), secs = steps.reduce((n, s) => n + s.seconds, 0); if (flash) this.used.set("flash", now + 8000 + secs * 1000);
    this.sceneEnd = now + secs * 1000 + 250; this.send({ type: "scene", scene: { ...scene, steps }, user });
  }
  // ---- The idle RPG ----
  adventure(cmd, rest, { key, name, viewer, platform, drop, wait }) {
    const HERO = ["hero", "me", "stats", "sword", "armor", "armour", "upgrade", "special", "cast", "heal"], r = this.rpg; if (!["join", "rpg", "class", ...HERO].includes(cmd) && !Object.hasOwn(CLASSES, cmd)) return false;
    if (!this.rpgOn) return ["join", "rpg", "class", "hero", "me", "stats", "upgrade"].includes(cmd); // switched off: "!knight" and "!sword" are words like any other
    const now = this.now(), shown = () => { this.rpgUntil = Math.max(this.rpgUntil, now + 20000); this.tell(); return true; };
    if (cmd === "rpg") return shown();
    if (wait("rpg", 2)) return true;
    if (cmd === "join" || cmd === "class" || Object.hasOwn(CLASSES, cmd)) { const wish = Object.hasOwn(CLASSES, cmd) ? cmd : plain(rest).trim().split(/\s+/)[0]; if (!r.has(key)) this.log("hero", { viewer, platform, class: wish || "any" }); r.join(key, name, wish); this.score(key, name, 1, 1); this.save(); return shown(); }
    if (!r.has(key)) { r.last = `${name}, TYPE !JOIN FIRST`; return shown(); }
    if (cmd === "special" || cmd === "cast" || cmd === "heal") { if (wait("special", 10)) return drop("too soon", cmd), true; r.special(key); this.score(key, name, 1, 1); }
    else if (["sword", "armor", "armour", "upgrade"].includes(cmd)) { const h = this.memory.rpg.heroes[key]; r.buy(key, cmd === "sword" ? "sword" : cmd === "upgrade" ? (h.sword <= h.armor ? "sword" : "armor") : "armor"); }
    else r.last = r.card(key);
    return shown();
  }
  /** Tells the stream that a wish did not work out, without showing what was asked. Hate gets no attention at all. A new try is allowed after 3 seconds. */
  nope(key, user, error) {
    if (/^refused/.test(error) && HATE.test(error)) return this.doubt(key);
    if (/^refused/.test(error)) this.trick(key, error);
    const soon = this.now() + 3000, k = `dream|${key}`; if (this.users.get(key) > soon) this.users.set(key, soon); if (this.used.get(k) > soon) this.used.set(k, soon);
    if (this.blocked.has(key) || /suicid|self.?harm/i.test(error)) return;
    const [, list] = !/^refused/.test(error) ? [0, [["THE ARTIST DROPPED THE PEN", "PLEASE ASK AGAIN"], ["THE PAINT EXPLODED", "PLEASE ASK AGAIN"]]] : WHY.find(([r]) => r.test(error));
    const [text, tip] = pick(list, this.dice); this.send({ type: "nope", user, text, tip });
  }
  async invent() {
    const i = this.ideas.find((x) => !x.busy); if (this.dreaming >= 3 || !i || !this.on) return; this.dreaming++; i.busy = true; this.tell(); this.invent(); const began = this.now();
    try {
      const d = await (i.scene ? this.direct : this.imagine)(i.idea, this.wary(i.key)); if (foul(d)) throw new Error("refused");
      this.log("invented", { idea: i.idea, title: d.title, seconds: +((this.now() - began) / 1000).toFixed(1) });
      if (i.as) { this.memory.dreams[i.as] = d; const all = Object.keys(this.memory.dreams); if (all.length > 400) delete this.memory.dreams[all[0]]; this.save(); }
      if (i.scene) { if (!this.blocked.has(i.key) && this.ideas.includes(i)) { if (i.make) this.keep(i.make, d, i.key, i.user); this.play(i.make ? this.memory.made[i.make].scene : d, i.key, i.user, i.make); } }
      else if (!this.blocked.has(i.key) && this.ideas.includes(i) && this.game?.k !== "flappy") { this.score(i.key, i.user, 3, 6); this.send({ type: "dream", dream: d, user: i.user }); } this.note = "";
    } catch (x) { const no = /refused/.test(x.message); this.log(no ? "refused" : "failed", { ask: i.idea, error: x.message.slice(0, 160) }); this.note = no ? `The artist refused "${i.idea}".` : `Could not invent "${i.idea}": ${x.message.slice(0, 120)}`; this.nope(i.key, i.user, x.message); if (!no) await new Promise((r) => setTimeout(r, 3000)); }
    this.ideas = this.ideas.filter((y) => y !== i); this.dreaming--; this.tell(); this.invent();
  }
  async ask(rest, { key, name, viewer, platform, drop, wait }) {
    const q = plain(rest).replace(/[^a-z0-9' ?-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90); if (q.length < 3) return drop("too short", q); if (dirty(rest) || dirty(q)) return drop("word filter", q);
    if (!this.may(key, name, drop, q)) return;
    if (this.talking || this.now() < (this.used.get("ask") || 0) || wait("ask", 8)) return drop("too soon", "ask");
    this.talking = true; this.used.set("ask", this.now() + 3000); this.log("ask", { question: q, viewer, platform });
    try { const { say } = await this.reply(q, this.stage?.name || "MARIO"); if (dirty(say)) throw new Error("refused"); if (!this.blocked.has(key)) { this.score(key, name, 2, 3); this.send({ type: "say", user: name, text: say, what: "a question" }); } }
    catch (x) { this.log(/refused/.test(x.message) ? "refused" : "failed", { ask: q, error: x.message.slice(0, 160) }); this.nope(key, name, x.message); }
    this.talking = false; this.tell();
  }
  // ---- Games for the whole chat ----
  mvp() { return [...(this.game?.hits.values() || [])].sort((a, b) => b.n - a.n)[0]?.user; }
  begin(k, key, name, drop, hold = (x) => drop("a game is on", x)) {
    const now = this.now(); if (this.game?.k === "fight" && this.game.host) this.stopGame(); if (this.game || this.storm > now) return hold(k);
    if (now < (this.used.get(`game|${k}`) || 0)) return drop("too soon", k);
    this.vote = null; this.score(key, name, 2, 0); this.log("game", { game: k });
    if (k === "flappy") { this.game = { k, hits: new Map(), end: now + 240000 }; this.effect("home", name, true); this.send({ type: "bird", user: name }); }
    else { const max = Math.min(600, 24 + 14 * this.recent.size); this.game = { k, hits: new Map(), who: pick(BOSSES, this.dice), hp: max, max, end: now + 75000, count: 0 }; this.boss(); }
    this.tell();
  }
  boss(extra = {}) { const g = this.game; this.send({ type: "boss", boss: { who: g.who, title: g.title, hp: g.hp, max: g.max, left: Math.max(0, Math.ceil((g.end - this.now()) / 1000)), last: g.last, hits: g.count, over: g.over, mvp: g.over && this.mvp(), ...extra } }); }
  hit(key, user, dmg) {
    const g = this.game; g.hp -= dmg; g.count++; g.last = user; g.dmg = dmg; g.hits.set(key, { user, n: (g.hits.get(key)?.n || 0) + dmg }); this.score(key, user, dmg, 0);
    if (g.hp <= 0) { g.over = "CHAT WINS!"; g.end = this.now() + 7000; this.wins++; this.log("boss", { won: true, hits: g.count }); this.moment("boss", `Chat beat ${g.title ? `the ${g.title} boss` : "the boss"} together`); this.boss({ dmg }); this.effect("fireworks", user, true); this.effect("coins", user, true); this.effect("explode", user, true); return this.tell(); }
    this.boss({ dmg });
  }
  bird(score) { if (this.game?.k !== "flappy") return; this.log("flappy", { score, flaps: [...this.game.hits.values()].reduce((n, h) => n + h.n, 0), players: this.game.hits.size }); if (score > this.memory.best) { this.memory.best = Math.min(50, score); this.save(); if (score > 4) this.moment("flappy", `Chat set a new Flappy Mario record: ${score}`); } this.finish("flappy", 5); }
  finish(k, secs) { this.game = null; this.used.set(`game|${k}`, this.now() + secs * 1000); this.last = Math.max(this.last, this.now() - this.turn * 1000 + 2000); this.tell(); }
  /** Draws ahead, two at a time and never more than three in stock, so that a change is instant and the AI allowance is not wasted. */
  async work() {
    if (this.working >= 2 || !this.on) return;
    const q = this.queue.filter((x) => x.puppet || x.drawing).length < 3 && this.queue.find((x) => !x.puppet && !x.drawing); if (!q) return;
    this.working++; q.drawing = true; this.tell(); this.work(); const began = this.now();
    try { const p = await this.draw(q.ask, this.wary(q.key)); if (dirty(p.name) || dirty(p.line)) throw new Error("refused"); q.puppet = p; this.drawn++; if (!this.blocked.has(q.key) && this.queue.includes(q)) this.keepPuppet(q.ask, p, q.key); this.note = ""; this.log("drawn", { ask: q.ask, name: p.name, seconds: +((this.now() - began) / 1000).toFixed(1) }); }
    catch (x) { this.log(/refused/.test(x.message) ? "refused" : "failed", { ask: q.ask, error: x.message.slice(0, 160) }); this.queue = this.queue.filter((y) => y !== q); this.nope(q.key, q.user, x.message); this.note = /refused/.test(x.message) ? `The artist refused "${q.ask}".` : `Could not draw "${q.ask}": ${x.message.slice(0, 120)}`; if (!/refused/.test(x.message)) await new Promise((r) => setTimeout(r, 3000)); }
    q.drawing = false; this.working--; this.tell(); this.work();
  }
  tick() {
    const now = this.now(), gone = Math.min(1, (now - (this.ticked || now)) / 1000); this.ticked = now;
    if (!this.on || !this.live()) { if (this.vote || this.game) { this.stopGame(); this.vote = null; this.tell(); } return; }
    for (const [k, t] of this.recent) if (now - t > 300000) this.recent.delete(k);
    if (this.storm > now) { this.chaos = 100 * (this.storm - now) / 20000; if (now > this.stormNext) { this.stormNext = now + 1600; this.effect(pick(WILD.filter((c) => c !== "lightning"), this.dice), "CHAOS", true); } } else this.chaos = Math.max(0, this.chaos - 0.35 * gone);
    if (Math.floor(now / 1000) !== this.second) { this.second = Math.floor(now / 1000); if (this.used.size > 5000) for (const [k, t] of this.used) if (t < now) this.used.delete(k); this.tell(); if (this.game?.k === "boss" && !this.game.over) this.boss(); const w = this.rpgOn && this.rpg.tick(); if (w && w !== "win" && this.rpgShown()) this.send({ type: "rpgsound", what: w }); if (w === "boss") this.log("floor", { floor: this.memory.rpg.floor, party: this.rpg.party().length }); if (this.second % 60 === 0 && this.rpg.party().length) this.save(); }
    this.storming(); this.unlock(); this.release(); this.next(); if (this.fights.length) this.bell(); this.alone(); const g = this.game;
    if (g?.k === "fight") return this.round(g, now);
    if (g) {
      if (now < g.end) return;
      if (g.k === "flappy") { if (g.late) return this.finish("flappy", 5); g.late = true; g.end = now + 15000; return this.send({ type: "stopbird", score: true }); } // the page ends the game and reports the score
      if (!g.over) { g.over = "BOSS WINS"; g.end = now + 6000; this.losses++; this.log("boss", { won: false, hits: g.count }); return this.boss(); }
      this.send({ type: "boss", boss: null }); return this.finish("boss", 10);
    }
    if (this.vote) {
      if (now < this.vote.end) { const left = Math.ceil((this.vote.end - now) / 1000); if (left !== this.left) { this.left = left; this.tell(); } return; }
      const [a, b] = this.tally(), win = b > a ? this.vote.b : this.vote.a, lose = win === this.vote.a ? this.vote.b : this.vote.a; this.log("vote", { a: this.vote.a.ask, b: this.vote.b.ask, votes: [a, b] }); this.vote = null;
      if (++lose.loses >= 2) this.queue = this.queue.filter((q) => q !== lose);
      return this.show(win);
    }
    if (now - this.last < this.turn * 1000) return;
    const ready = this.queue.filter((q) => q.puppet);
    if (ready.length >= 2 && this.recent.size >= this.voteFrom) { this.vote = { a: ready[0], b: ready[1], votes: new Map(), end: now + 10000 }; this.tell(); }
    else if (ready.length) this.show(ready[0]);
  }
  show(q) { this.fair = false; this.shownAt = this.now(); this.log("stage", { ask: q.ask, name: q.puppet.name, waited: +((this.now() - q.at) / 1000).toFixed(1) }); this.queue = this.queue.filter((x) => x !== q); this.last = this.now(); this.stage = { name: q.puppet.name, user: q.user, key: q.key, ask: q.ask, puppet: q.puppet }; this.send({ type: "puppet", puppet: q.puppet, user: q.user }); this.tell(); this.work(); }
  /** A skipped drawing is forgotten, so it cannot come back by itself. */
  skip() { const a = this.stage?.ask; if (a && Object.hasOwn(this.memory.puppets, a)) { delete this.memory.puppets[a]; this.save(); } if (this.game?.k === "fight") this.stopGame(); this.log("skip", { name: this.stage?.name }); this.last = this.now() - (this.turn - 2) * 1000; if (this.stage) { this.stage = null; this.send({ type: "back" }); } this.tell(); }
  command(c) {
    if (c.do === "bird") return this.bird(Math.max(0, Math.floor(+c.score) || 0));
    if (c.do === "calm") { this.storm = 0; this.chaos = 0; this.ideas = []; this.scenes = []; this.later = []; this.sceneEnd = 0; this.send({ type: "scene", scene: null }); this.stopGame(); this.fights = []; this.raids = []; this.effect("home", "", true); return this.tell(); }
    if (["on", "turn", "rpg", "drop", "block", "blockstage"].includes(c.do)) this.log("control", { do: c.do, value: c.value });
    if (c.do === "on") { this.on = !!c.value; if (!this.on) this.vote = null; else this.work(); }
    if (c.do === "turn") this.turn = Math.max(5, Math.min(300, +c.value || 10));
    if (c.do === "host") { this.hostOn = !!c.value; this.hostNext = 0; this.keepHost?.(this.hostOn); }
    if (c.do === "try") return this.happening({ platform: "test", kind: c.value, user: "TEST VIEWER", count: { raid: 12, gift: 5, cheer: 100 }[c.value] });
    if (c.do === "rpg") { this.rpgOn = !!c.value; this.rpgUntil = this.rpgOn ? this.now() + 15000 : 0; this.keepRpg?.(this.rpgOn); }
    if (c.do === "ai") { this.log("control", { do: "ai", value: !!c.value }); this.switchAi(!!c.value); }
    if (c.do === "aioffline") { this.keepAiOffline?.(!!c.value); }
    if (c.do === "skip") return this.skip();
    if (c.do === "pardon") { this.blocked.clear(); this.strikes.clear(); this.doubts.clear(); this.tricks.clear(); this.adverts.clear(); this.muted.clear(); this.banned = 0; this.log("control", { do: "pardon" }); }
    const q = this.queue.find((x) => x.id === c.id);
    if (q && (c.do === "drop" || c.do === "block")) { if (c.do === "block") this.blocked.add(q.key); delete this.memory.puppets[q.ask]; this.queue = this.queue.filter((x) => x !== q && (c.do !== "block" || x.key !== q.key)); if (this.vote && (this.vote.a === q || this.vote.b === q)) this.vote = null; }
    if (c.do === "blockstage" && this.stage) { this.blocked.add(this.stage.key); return this.skip(); }
    this.tell(); this.work();
  }
}

// ---- Where the messages come from ----
Object.assign(Chat.prototype, extras, guard);
/** Subs, gifts and raids, which Twitch itself announces in chat. */
export function parseNotice(line) {
  const m = line.match(/^@(\S+) :tmi\.twitch\.tv USERNOTICE #\w+/); if (!m) return null;
  const tags = Object.fromEntries(m[1].split(";").map((t) => { const i = t.indexOf("="); return [t.slice(0, i), t.slice(i + 1).replace(/\\s/g, " ")]; })), user = tags["display-name"] || tags.login, id = tags["msg-id"];
  if (id === "sub" || id === "resub") return { platform: "twitch", kind: "sub", user };
  if (id === "submysterygift") return { platform: "twitch", kind: "gift", user, count: +tags["msg-param-mass-gift-count"] || 1 };
  if (id === "subgift" && !tags["msg-param-community-gift-id"]) return { platform: "twitch", kind: "gift", user, count: 1 };
  if (id === "raid") return { platform: "twitch", kind: "raid", user: tags["msg-param-displayName"] || user, count: +tags["msg-param-viewerCount"] || 1 };
  return null;
}
/** The same for Kick. Other events are ignored. */
export function parseKickEvent(e) {
  let d; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return null; } if (!d || typeof d !== "object") return null; const is = (r) => r.test(e.event || ""), who = (...l) => l.find((x) => typeof x === "string" && x);
  if (is(/GiftedSubscriptionsEvent$/)) return { platform: "kick", kind: "gift", user: who(d.gifter_username, d.username), count: Array.isArray(d.gifted_usernames) ? d.gifted_usernames.length : 1 };
  if (is(/ChatroomSubscriptionEvent$|\\SubscriptionEvent$/)) { const user = who(d.username, d.user?.username); return user ? { platform: "kick", kind: "sub", user } : null; }
  if (is(/StreamHostEvent$/)) return { platform: "kick", kind: "raid", user: who(d.host_username, d.username), count: +d.number_viewers || 1 };
  if (is(/FollowersUpdated$/)) { const user = who(d.username, d.user?.username); return user && d.followed !== false ? { platform: "kick", kind: "follow", user } : null; }
  return null;
}
export function parseTwitch(line) {
  const m = line.match(/^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\w+ :(.*)$/); if (!m) return null;
  const tags = Object.fromEntries((m[1] || "").split(";").map((t) => t.split("="))), name = tags["display-name"] || m[2];
  return { platform: "twitch", user: name, text: m[3], mod: tags.mod === "1" || /broadcaster/.test(tags.badges || ""), owner: /(?:^|,)broadcaster\//.test(tags.badges || ""), ...(+tags.bits > 0 ? { bits: +tags.bits } : {}) };
}
/** A YouTube chat message, as YouTube's own chat page gets it. */
function parseYouTube(d) {
  const r = d?.addChatItemAction?.item, m = r?.liveChatTextMessageRenderer || r?.liveChatPaidMessageRenderer; if (!m) return null;
  const text = (m.message?.runs || []).map((x) => typeof x.text === "string" ? x.text : typeof x.emoji?.shortcuts?.[0] === "string" ? " " : typeof x.emoji?.emojiId === "string" ? x.emoji.emojiId : "").join("");
  return { platform: "youtube", user: String(m.authorName?.simpleText || "").replace(/^@/, ""), text, mod: (m.authorBadges || []).some((b) => ["OWNER", "MODERATOR"].includes(b.liveChatAuthorBadgeRenderer?.icon?.iconType)), owner: (m.authorBadges || []).some((b) => b.liveChatAuthorBadgeRenderer?.icon?.iconType === "OWNER"), id: m.id, at: Math.floor(+m.timestampUsec / 1000) || 0 };
}
export function parseRelay(e) { // from the helper program
  let d; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return null; }
  if (e.event === "yt.action") return parseYouTube(d);
  if (/ChatMessageEvent$/.test(e.event)) return { platform: "kick", user: d.sender?.username, text: String(d.content || ""), mod: (d.sender?.identity?.badges || []).some((b) => ["broadcaster", "moderator"].includes(b.type)), owner: (d.sender?.identity?.badges || []).some((b) => b.type === "broadcaster") };
  return null;
}
/** Twitch needs only a channel name. Kick needs a small helper program that offers its messages at /kick?since=N (see README). */
export function listen(chat, { twitch: channel, kickRelay: relay, kickRelayStart: helper, youtube } = {}) {
  channel = process.env.MIC_TWITCH || channel || ""; if (process.env.MIC_RELAY) { relay = process.env.MIC_RELAY; helper = null; }
  const set = (k, v) => { if (chat.status[k] !== v) { chat.status[k] = v; console.log(`Chat: ${k} ${v}`); chat.tell(); } };
  let socket = null;
  const twitch = (wait = 1000) => { // reading needs no login
    chat.channel = channel; if (!channel) return set("twitch", "no channel yet, type yours below");
    const w = socket = new WebSocket("wss://irc-ws.chat.twitch.tv:443"); let heard = Date.now();
    const pulse = setInterval(() => { if (Date.now() - heard > 400000) w.close(); }, 30000);
    w.onopen = () => { w.send("CAP REQ :twitch.tv/tags twitch.tv/commands"); w.send(`NICK justinfan${10000 + Math.floor(Math.random() * 80000)}`); w.send(`JOIN #${channel}`); };
    w.onmessage = (e) => { if (w !== socket) return; heard = Date.now(); for (const l of String(e.data).split("\r\n")) { if (l.startsWith("PING")) w.send("PONG :tmi.twitch.tv"); else if (/ 366 /.test(l)) { set("twitch", "connected"); wait = 1000; } else { const m = parseTwitch(l); if (m) { chat.message(m); if (m.bits) chat.happening({ platform: "twitch", kind: "cheer", user: m.user, count: m.bits }); } else { const h = parseNotice(l); if (h) chat.happening(h); } } } };
    w.onerror = () => {}; w.onclose = () => { clearInterval(pulse); if (w !== socket) return; set("twitch", "reconnecting"); setTimeout(() => { if (w === socket) twitch(Math.min(30000, wait * 2)); }, wait); };
  };
  twitch();
  let since = -1, tried = false; const seen = new Set(); // YouTube repeats its last messages when the helper reconnects
  const fresh = (m) => { if (m.platform !== "youtube") return true; if (youtube === false || (m.at && Date.now() - m.at > 120000) || seen.has(m.id)) return false; if (m.id) seen.add(m.id); if (seen.size > 2000) seen.delete(seen.values().next().value); return true; };
  const poll = async () => {
    try {
      const j = await (await fetch(`${relay}/kick?since=${since}`, { signal: AbortSignal.timeout(4000) })).json();
      set("kick", j.status === "live" ? "connected" : j.status);
      if (since >= 0) for (const e of j.events) { const m = parseRelay(e); if (m) { if (fresh(m)) chat.message(m); } else { const h = parseKickEvent(e); if (h) chat.happening(h); } }
      if (youtube !== false && j.youtube) set("youtube", j.youtube === "live" ? "connected" : j.youtube);
      since = j.seq;
    } catch {
      set("kick", "off"); if (chat.status.youtube) set("youtube", "off");
      if (!tried && helper && existsSync(helper)) { tried = true; console.log("Chat: starting your Kick relay."); spawn("cmd", ["/c", helper], { cwd: dirname(helper), stdio: "ignore", detached: true, windowsHide: true }).unref(); }
    }
    setTimeout(poll, 250);
  };
  if (relay) poll();
  return { join(name) { const old = socket; socket = null; old?.close(); channel = name; delete chat.status.twitch; twitch(); } };
}
