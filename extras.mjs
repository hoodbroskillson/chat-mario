// Fights, chat goals, thanks for follows, subs and raids, and what happens when nobody types. These are methods of Chat (chat.mjs).
import { dirty, slur, plain, showable } from "./filter.mjs";
import { WILD } from "./web/commands.js";
const step = (seconds, list, more = {}) => ({ seconds, show: [], do: list.split(" ").filter(Boolean), dreams: [], words: [], ...more });
/** What a reached goal unlocks. Nothing that flashes. */
export const REWARDS = [
  { title: "GOLD RUSH", sprites: {}, steps: [step(4, "gold huge coins", { big: "GOLD", say: "CHAT DID IT! EVERYBODY IS RICH!" }), step(5, "gold clones coins fireworks", { big: "RICH" }), step(5, "party coins confetti")] },
  { title: "SPACE PARTY", sprites: {}, steps: [step(4, "float hearts", { place: "space", big: "LIFTOFF", say: "CHAT DID IT! WE ARE GOING TO SPACE!" }), step(5, "clones rainbow invaders"), step(5, "party fireworks", { big: "WOOO" })] },
  { title: "CANDY STORM", sprites: {}, steps: [step(4, "bounce confetti", { place: "candy", big: "SUGAR", say: "CHAT DID IT! CANDY FOR EVERYONE!" }), step(5, "wide rainbow bubbles tornado"), step(5, "party hearts", { place: "home" })] },
  { title: "GIANT INVASION", sprites: {}, steps: [step(4, "huge meteors", { place: "castle", big: "GIANT", say: "CHAT DID IT! NOW LOOK WHAT YOU WOKE UP!" }), step(5, "ufo invaders bees"), step(5, "party fireworks", { place: "home" })] },
];
const STYLE = new Set("the a an and of in on with his her one from by as this that original classic normal regular real old retro vintage plain basic standard default super bros brothers brother nintendo nes snes famicom game games video character sprite style look looks looking exact exactly 1983 1985 80s 8 16 8bit 16bit bit pixel pixels pixelated pixelart art css pure rendered drawn made like tiny small little big chunky blocky sharp square squares hard edges edged flat bright solid simple grid dozens method box shadow shadows element multiplied into red blue brown white black green peach olive yellow cap hat shirt overalls shoes boots gloves mustache moustache face hands circle m plumber hero italian colors colours color colour only no shading background standing".split(" "));
const TEASE = ["I CAN SEE YOU LURKING. TYPE SOMETHING!", "IS THIS THING ON", "I HAVE BEEN IN HERE SINCE 1985. SAY HI!", "PLEASE TURN ME INTO SOMETHING. I AM BORED.", "THE LAST PERSON WHO TYPED IS A LEGEND", "NOBODY TYPING? FINE. I WILL DANCE ALONE.", "TYPE ! AND ANY WORD. I DARE YOU.", "WHO WANTS TO SEE A FIGHT", "DO YOU HEAR THAT? THAT IS NOBODY TYPING.", "I PROMISE NOT TO BITE. TYPE !BECOME A CAT"];
export const extras = {
  /** What somebody wants to see, in small plain letters. */
  subject(t) { return this.cut(plain(t).replace(/^\s*(?:into|me|in to)\s+/, "").replace(/[^a-z0-9' -]/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:(?:and|a|an|the) )+/, ""), 90); },
  /** Good drawings are kept, so asking again is instant and quiet times have something to show. */
  known(ask, old) { ask = this.itself(ask); if (Object.hasOwn(this.cast, ask)) return { name: ask.toUpperCase(), who: this.cast[ask] }; return Object.hasOwn(this.memory.puppets, ask) && (old || this.memory.puppets[ask].at) ? this.memory.puppets[ask].puppet : null; }, // drawings from before the better artist have no date and are drawn again when somebody asks
  /** "the classic super mario bros plumber in a red cap" is simply Mario: when nothing but style words surround a name we have, it is that one. */
  itself(ask) {
    const words = ask.split(/[\s-]+/), at = words.findIndex((w) => Object.hasOwn(this.cast, w)); if (at < 0 || words.length < 2 || Object.hasOwn(this.memory.puppets, ask)) return ask; const name = words[at];
    return words.every((w, i) => w === name || STYLE.has(w) || (i === words.length - 1 && ask.length > 80)) ? name : ask;
  },
  keepPuppet(ask, puppet, key) { const all = Object.keys(this.memory.puppets); if (all.length >= 300) delete this.memory.puppets[all[0]]; this.memory.puppets[ask] = { puppet, key, at: this.now() }; this.save(); },
  anybody(not) { const kept = Object.keys(this.memory.puppets), good = kept.filter((a) => this.memory.puppets[a].at), all = [...(good.length >= 12 ? good : kept), ...Object.keys(this.cast)].filter((a) => a !== not), ask = all[Math.floor(this.dice() * all.length)]; return ask && { ask, puppet: Object.hasOwn(this.cast, ask) ? { name: ask.toUpperCase(), who: this.cast[ask] } : this.memory.puppets[ask].puppet }; },
  moment(why, text, user) { this.log("moment", { why }); this.clip?.({ why, text, user }); },

  // ---- Fights: "!fight shrek vs a sad toaster" ----
  fight(rest, { key, name, viewer, platform, drop }) {
    const now = this.now(), asks = plain(rest).replace(/^\s*(?:with|against|vs?\.?|versus|between)\s+/, "").replace(/,?\s+then\s+[12]\s*$/, "").replace(/\bvs\./g, "vs").split(/\s+(?:vs?|versus|against|fights?)\s+/).map((t) => this.subject(t)).filter(Boolean).slice(0, 2);
    if (dirty(rest) || asks.some(dirty) || dirty(asks.join(" "))) return drop("word filter", asks.join(" vs "));
    if (asks.some((a) => a.length < 2)) return drop("too short", asks.join(" vs "));
    if (now < (this.used.get(`fight|${key}`) || 0) || this.fights.some((f) => f.key === key)) return drop("one fight at a time", asks.join(" vs "));
    if (this.fights.length >= 4) return drop("queue full", asks.join(" vs "));
    const sides = asks.map((ask) => ({ ask, puppet: this.known(ask) })); if (sides.some((s) => !s.puppet)) { if (this.gate(key)) for (const s of sides) s.puppet ||= this.known(s.ask, true); if (sides.some((s) => !s.puppet) && !this.may(key, name, drop, asks.join(" vs "))) return; }
    this.used.set(`fight|${key}`, now + this.pace(20)); this.score(key, name, 3, 4); this.log("fight", { fight: asks.join(" vs "), viewer, platform });
    if (sides.length === 1 && this.stage?.puppet) sides.push({ ask: this.stage.ask, puppet: this.stage.puppet });
    while (sides.length < 2) sides.push(this.anybody(sides[0]?.ask));
    this.fights.push({ key, user: name, sides, at: now }); this.tell(); this.sketch(); this.tick();
  },
  /** Draws the missing fighters, both at once. */
  async sketch() {
    const f = this.fights.find((x) => !x.ready && !x.busy); if (!f || this.sketching || !this.on) return; this.sketching = f.busy = true; this.tell(); const began = this.now();
    try {
      await Promise.all(f.sides.map(async (s) => { if (s.puppet) return; const p = await this.draw(s.ask, this.wary(f.key)); if (dirty(p.name) || dirty(p.line)) throw new Error("refused"); s.puppet = p; this.drawn++; this.keepPuppet(s.ask, p, f.key); this.log("drawn", { ask: s.ask, name: p.name, seconds: +((this.now() - began) / 1000).toFixed(1) }); }));
      if (slur(f.sides.map((s) => s.puppet.name).join(" "))) throw new Error("refused"); f.ready = true;
    } catch (x) { this.log(/refused/.test(x.message) ? "refused" : "failed", { ask: f.sides.map((s) => s.ask).join(" vs "), error: x.message.slice(0, 160) }); this.fights = this.fights.filter((y) => y !== f); this.nope(f.key, f.user, x.message); }
    f.busy = this.sketching = false; this.tell(); this.sketch();
  },
  /** Starts the next fight when the stage is free. */
  bell(host) {
    const now = this.now(), f = this.fights.find((x) => x.ready || x.sides.every((s) => s.puppet)); if (!f || this.game || this.vote || this.storm > now || now < this.sceneEnd || (!host && ((this.fair && this.queue.some((q) => q.puppet)) || now - (this.shownAt || -1e9) < 5000))) return false; // fights and new characters take turns
    this.fights = this.fights.filter((x) => x !== f); const max = Math.min(120, 16 + 6 * this.recent.size);
    this.game = { k: "fight", host, hits: new Map(), user: f.user, key: f.key, sides: f.sides.map((s) => ({ ...s, name: s.puppet.name, hp: max })), max, start: now + 3000, end: now + (host ? 18000 : 24000), blow: now + 3600, count: 0 }; this.log("game", { game: "fight", host }); this.ring(); this.tell(); return true;
  },
  ring(extra) { const g = this.game; this.send({ type: "fight", fight: { sides: g.sides.map((s) => ({ name: s.name, puppet: s.puppet, hp: s.hp })), max: g.max, ready: this.now() >= g.start, left: Math.max(0, Math.ceil((g.end - this.now()) / 1000)), count: g.count, last: g.last, over: g.over, won: g.won, mvp: g.over && this.mvp(), user: g.user, ...extra } }); },
  /** side: who hits, 0 or 1. */
  blow(side, dmg, key, user) {
    const g = this.game; if (g.over || this.now() < g.start) return; g.sides[1 - side].hp -= dmg; g.count++; g.blow = this.now() + 1400;
    if (key) { g.last = user; const h = g.hits.get(key); g.hits.set(key, { user, side, n: (h?.side === side ? h.n : 0) + dmg }); this.score(key, user, 1, 0); }
    if (g.sides[1 - side].hp <= 0) return this.knockout(side); this.ring({ side, dmg });
  },
  knockout(side) { const g = this.game, [w, l] = [g.sides[side], g.sides[1 - side]]; l.hp = Math.max(0, Math.min(l.hp, w.hp - 1)); g.over = `${w.name} WINS!`; g.won = side; g.end = this.now() + 5000; for (const [k, h] of g.hits) if (h.side !== side) g.hits.delete(k); else this.score(k, h.user, 5, 0); this.log("knockout", { won: w.ask, lost: l.ask, players: g.hits.size }); this.ring({ side, dmg: 9 }); if (!g.host) this.moment("fight", `${w.name} just beat ${l.name} in a fight`, g.user); this.tell(); },
  /** Somebody wants something: a fight that the house started ends at once. */
  waiting() { return this.later.length > 0 || this.scenes.length > 0 || this.queue.some((q) => q.puppet) || this.fights.some((f) => f.ready || f.sides.every((s) => s.puppet)); },
  round(g, now) {
    if (g.host && this.waiting()) { this.stopGame(); this.last = Math.min(this.last, now - this.turn * 1000); return this.tell(); }
    if (g.over) { if (now < g.end) return; const w = g.sides[g.won]; this.send({ type: "fight", fight: null }); this.finish("fight", 0); this.fair = !g.host; if (!this.blocked.has(g.key)) { this.last = this.queue.some((q) => q.puppet) ? now - (this.turn - 4) * 1000 : now; this.stage = { name: w.name, user: g.user, key: g.key, ask: w.ask, puppet: w.puppet }; this.send({ type: "puppet", puppet: w.puppet, user: g.user }); } return this.tell(); }
    if (now >= g.end) return this.knockout(g.sides[0].hp === g.sides[1].hp ? +(this.dice() < 0.5) : +(g.sides[1].hp > g.sides[0].hp));
    if (now >= g.start && now >= g.blow) this.blow(+(this.dice() < 0.5), 1 + Math.floor(this.dice() * 4)); // they also fight by themselves
  },

  // ---- A goal that everybody fills together ----
  toward(n) { if (!this.goal) return; const g = this.goal; g.n += n; if (g.n < g.of || g.won) return; g.won = true; },
  unlock() {
    const g = this.goal, now = this.now(); if (!g?.won || this.game || this.vote || this.storm > now || now < this.sceneEnd) return;
    const scene = REWARDS[g.k % REWARDS.length]; this.log("goal", { of: g.of, unlocked: scene.title }); this.goal = { n: 0, of: Math.min(300, Math.round(g.of * 1.4 / 10) * 10), k: g.k + 1 }; this.goals = (this.goals || 0) + 1;
    this.scenes.unshift({ scene, user: "CHAT" }); this.next(); this.moment("goal", `Chat hit its goal and unlocked ${scene.title}`); this.tell();
  },

  // ---- Follows, subs, gifts, cheers and raids ----
  happening({ platform, kind, user, count = 1 }) {
    if (!this.on || !this.live()) return; count = Math.max(1, Math.min(100000, Math.floor(+count) || 1)); const name = showable(String(user || "")), key = `${platform}:${String(user || "").toLowerCase()}`, now = this.now(); if (this.blocked.has(key)) return;
    if (kind === "follow") { if (this.used.has(`follow|${key}`)) return; this.used.set(`follow|${key}`, now + 864e5); }
    this.log("event", { kind, platform, count }); const some = count > 1 ? `${count} ` : "", thanks = (big, text, list, goal) => { this.quiet = now; this.send({ type: "thanks", big, user: name, text }); list.forEach((e) => this.effect(e, name, true)); if (platform !== "test") this.toward(goal); };
    const points = (n) => { if (platform !== "test") this.score(key, name, n, 0); };
    if (kind === "follow") thanks("HELLO", `${name} FOLLOWED! WELCOME TO THE CASTLE`, ["hearts"], 5);
    if (kind === "sub") { thanks("SUB", `${name} SUBSCRIBED! ALL HAIL ${name}`, ["gold", "fireworks"], 15); points(25); }
    if (kind === "gift") { thanks("GIFTS", `${name} GAVE ${some || "A "}${count > 1 ? "SUBS" : "SUB"} TO CHAT!`, ["gold", "fireworks", "confetti"], 15 * Math.min(10, count)); points(25 * Math.min(20, count)); this.moment("gift", `${name} gifted ${some || "a "}${count > 1 ? "subs" : "sub"}`); }
    if (kind === "cheer") { thanks("WOW", `${name} CHEERED ${count}! THANK YOU`, ["coins"], 5); points(Math.min(50, Math.ceil(count / 10))); }
    if (kind === "raid") { this.raidAt = now; this.raids.push({ name, count, key, at: now + 4000 }); thanks("RAID", `${name} RAIDS WITH ${count}! TO ARMS!`, ["fireworks"], 20); }
    this.tell();
  },
  /** A raid brings its own boss, after the welcome and as soon as nothing else is on. */
  storming() {
    const now = this.now(); if (!this.raids.length || now < this.raids[0].at || this.storm > now || now < this.sceneEnd) return; if (this.game?.k === "fight" && this.game.host) this.stopGame(); if (this.game) return;
    const r = this.raids.shift(); this.vote = null; const max = Math.min(600, 24 + 14 * this.recent.size + 5 * Math.min(30, r.count)), who = this.bosses[Math.floor(this.dice() * this.bosses.length)];
    this.game = { k: "boss", hits: new Map(), who, title: r.name.slice(0, 13), hp: max, max, end: now + 75000, count: 0 }; this.log("game", { game: "raid boss", count: r.count }); this.boss(); this.moment("raid", `${r.name} raided and brought a boss`); this.tell();
  },
  stopGame() { const k = this.game?.k; if (k === "boss") this.send({ type: "boss", boss: null }); if (k === "flappy") this.send({ type: "stopbird" }); if (k === "fight") this.send({ type: "fight", fight: null }); this.game = null; },

  // ---- Never a dull moment: after 40 quiet seconds the show goes on by itself. Costs no AI. ----
  alone() {
    const now = this.now(); if (!this.hostOn || now - this.quiet < 40000 || now < this.hostNext || this.game || this.vote || this.storm > now || now < this.sceneEnd || this.queue.length || this.ideas.length || this.fights.length || (this.rpgOn && this.rpg.party().length)) return;
    this.hostNext = now + 28000 + this.dice() * 14000; const n = this.hosted = (this.hosted ?? -1) + 1, dreams = Object.values(this.memory.dreams), one = (l) => l[Math.floor(this.dice() * l.length)], top = [...this.scores.values()].sort((a, b) => b.points - a.points)[0], was = this.quiet;
    const acts = {
      tease: () => this.send({ type: "murmur", text: top && this.dice() < 0.35 ? `${top.user} LEADS WITH ${top.points} POINTS. BEAT THAT!` : one(TEASE) }),
      fight: () => { const a = this.anybody(), b = this.anybody(a.ask); this.fights.push({ key: "host", user: "THE HOUSE", sides: [a, b], at: now, ready: true }); this.bell(true); },
      friend: () => { const f = this.anybody(this.stage?.ask); this.stage = { name: f.puppet.name, user: "", key: "host", ask: f.ask, puppet: f.puppet }; this.send({ type: "puppet", puppet: f.puppet }); },
      dream: () => dreams.length ? this.send({ type: "dream", dream: one(dreams), user: "THE HOUSE" }) : acts.effect(),
      effect: () => { this.effect(one(WILD.filter((c) => c !== "lightning")), "THE HOUSE"); },
    };
    const next = ["tease", "friend", "effect", "fight", "tease", "dream"][n % 6], what = next === "fight" && now - was < 90000 ? "friend" : next; acts[what](); this.quiet = was; this.log("host", { act: what }); this.tell();
  },
};
