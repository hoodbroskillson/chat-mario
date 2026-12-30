// Composes each picture from the cartridge's own tiles: solid blocks 36 to 39, letters, bricks, coins and question blocks.
import { font } from "./asm.js";
import { pose } from "./puppets.js";
import { COMMANDS, ALIASES } from "./commands.js";
import { E, W, FLOOR, rnd, BODY, OVER, TINT, CAMERA, ufo, dream, Flappy } from "./effects.js";
import { drawRpg } from "./quest.js";
const THEMES = { // ground colours, sky colours, backdrop
  home: [[0x27, 0x17, 0x07], [0x21, 0x30, 0x11]], castle: [[0x10, 0x16, 0x00], [0x16, 0x27, 0x06]], water: [[0x2a, 0x1a, 0x09], [0x21, 0x2c, 0x01], 0x01], space: [[0x10, 0x00, 0x13], [0x30, 0x13, 0x23]],
  lava: [[0x28, 0x16, 0x06], [0x27, 0x16, 0x28], 0x06], candy: [[0x24, 0x14, 0x30], [0x25, 0x30, 0x34], 0x03], void: [[0x04, 0x03, 0x01], [0x13, 0x03, 0x23]],
};
const RAINBOW = [0x16, 0x27, 0x28, 0x2a, 0x21, 0x13, 0x24];
const BIG = { A: "010101111101101", B: "110101110101110", C: "111100100100111", D: "110101101101110", E: "111100110100111", F: "111100110100100", G: "111100101101111", H: "101101111101101", I: "111010010010111", J: "001001001101111", K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "111101101101101", O: "111101101101111", P: "111101111100100", Q: "111101101111001", R: "110101110101101", S: "111100111001111", T: "111010010010010", U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010", Z: "111001010100111", "!": "010010010000010", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 7: "111001010010010" };
const CLOUD = ["..2222..", ".222222.", "22222222", "11111111"], HILL = ["....11....", "...1111...", "..111111..", ".11111111.", "1111111111"];
const short = (s) => { while (s.length > 13 && s.includes(" ")) s = s.slice(s.indexOf(" ") + 1); return s.slice(0, 13); };
const HINTS = [["TYPE !BECOME A SAD TOASTER", "OR ANYTHING ELSE"], ["TYPE ! AND ANY WORD", "ANYTHING IS POSSIBLE"], ["!JOIN THE IDLE RPG", "YOUR HERO FIGHTS FOR YOU"], ["!HUGE SPIN THEN NUKE", "MIX ANY COMMANDS"], ["!SCENE A COW FALLS ON MARIO", "DESCRIBE IT AND SEE IT"], ["!MAKE DOOM IS HUGE THEN NUKE", "NOW !DOOM IS YOUR COMMAND"], ["!FLAPPY  THEN  !FLAP", "THE WHOLE CHAT IS ONE BIRD"], ["!BOSS  THEN  !HIT", "CHAT AGAINST THE BOSS"], ["!FIGHT CAT VS TOASTER", "THEN TYPE 1 OR 2 TO HIT"], ["!CLIP SAVES THIS MOMENT", "THE BEST ONES GO ON X"], ["!UFO !MELT !HUGE !CLONES", "!NUKE !TORNADO !BLACKHOLE"], ["!ASK ME ANYTHING", "I MIGHT EVEN ANSWER"], ["!CHAOS !RANDOM !SLOTS", "THERE ARE NO LIMITS HERE"], ["!ROLL !DIZZY !CORRUPT", "BREAK THE WHOLE SCREEN"]];
const LINES = { MARIO: "CHAT! WHAT SHOULD I BECOME", LUIGI: "FINALLY. MY TURN.", DRAGON: "WHO LET CHAT IN HERE", SLIME: "PLEASE DO NOT STEP ON ME", GHOST: "DO NOT LOOK AT ME" };

export class Stage {
  constructor(cast, best = 0) { Object.assign(this, { cast, best, puppet: cast.mario, theme: "home", on: new Map(), line: { text: "", at: 0 }, big: null, flashAt: -99, born: 0, party: false, partyEnd: 0, hopAt: -99, score: 0, coins: 0, open: 0, n: 0, boss: null, bird: null, slots: null, dream: null, scene: null, rpg: null, cues: [], shook: -99, by: "" }); this.greet(); }
  greet() { this.line = { text: [...String(this.puppet.line || LINES[this.puppet.name] || "CHAT SENT ME").toUpperCase().replace(/[^A-Z0-9 !.-]/g, "").slice(0, 56)].join(""), at: this.n + 20 }; }
  /** The character talks in text. True when a new letter should sound. */
  speak(n) {
    const t = n - this.line.at, k = t >> 2, c = t >= 0 && this.line.text[k];
    if (t > 840) this.line.at = n; // now and then it says its line again
    this.open = !c ? 0 : "AEIOU".includes(c) ? 3 : /[A-Z0-9]/.test(c) ? 1 + (k & 1) : 0;
    const fresh = !!c && c !== " " && k >> 1 !== this.spoke; if (c) this.spoke = k >> 1; return fresh;
  }
  words(n) { // two lines of at most 28 letters: its line, then how to join in
    const t = n - this.line.at, all = this.line.text;
    if (this.nope?.until > n) return [`SORRY ${this.nope.user}`, this.nope.tip, this.nope.text];
    if (this.drawing && (t < 0 || t > all.length * 4 + 60)) return [`DRAWING FOR ${this.drawing}`, "", "", true];
    if (t > all.length * 4 + 200 && this.chat) { const h = HINTS.filter(([a]) => !this.noRpg || !a.includes("RPG")); return h[Math.floor(n / 220) % h.length]; }
    const cut = all.length <= 28 ? all.length : Math.max(1, all.lastIndexOf(" ", 28)), shown = Math.max(0, (t >> 2) + 1), pad = (x, from) => x.slice(0, Math.max(0, shown - from)).padEnd(x.length);
    return [pad(all.slice(0, cut), 0), pad(all.slice(cut).trim().slice(0, 28), cut + 1)];
  }
  say(text) { this.line = { text: String(text).toUpperCase().replace(/[^A-Z0-9 !.-]/g, "").slice(0, 56), at: this.n + 1 }; }
  swap(p) { this.by = ""; this.puppet = p; this.born = this.n; this.flashAt = this.n; this.greet(); }
  shake() { this.shook = this.n; }
  /** A command from chat. Returns the sound to play with it. */
  do(name, user, stack) {
    const c = COMMANDS[ALIASES[name] || name], n = this.n; if (!c) return null;
    if (c.group === "theme") { this.theme = c.name; this.flashAt = n; if (c.name === "home") { this.on.clear(); this.party = false; this.dream = null; } }
    if (["body", "over", "tint", "cam", "full"].includes(c.group)) { if (c.group !== "over" && !(stack && ["body", "cam"].includes(c.group))) for (const [k, v] of this.on) if (v.group === c.group) this.on.delete(k); this.on.delete(c.name); this.on.set(c.name, { group: c.group, at: n, T: c.secs * 60, user }); }
    if (c.name === "boom") { this.flashAt = n; this.shook = n; this.big = { text: "BOOM!", until: n + 80 }; }
    if (c.name === "jump") this.hopAt = n;
    if (c.name === "party") { this.party = true; this.partyEnd = n + 900; this.big = { text: "PARTY", until: n + 80 }; }
    return c.sound;
  }
  /** A scene: steps that follow each other. The worker plays the sounds in cues. */
  play(d, user) { if (!d) { this.scene = null; return; } this.scene = { d, user, i: -1, next: this.n + 1 }; this.dream = null; }
  direct(n) {
    const s = this.scene; if (!s || n < s.next) return; const step = s.d.steps[++s.i]; if (!step) { this.scene = null; return; }
    s.at = n; s.next = n + step.seconds * 60; for (const [k, v] of this.on) if (["body", "cam", "full"].includes(v.group)) this.on.delete(k); this.big = null;
    if (step.place) this.do(step.place, s.user); step.do.forEach((c, i) => { const sound = this.do(c, s.user, i > 0); if (["music", "fast", "slow"].includes(c)) this.cues.push({ order: c }); else if (!step.sound && i < 2) this.cues.push({ sound }); });
    const x = step.dreams?.[0]; if (x) this.dream = { d: x, at: n }; if (step.big || x?.big) this.big = { text: step.big || x.big, until: n + Math.min(100, step.seconds * 50) }; if (step.say || x?.say) this.say(step.say || x.say); if (step.sound || x?.sound) this.cues.push({ sound: step.sound || x.sound });
  }
  /** What is going on, for the meters on the stream page: name and how much is left. */
  active() { const l = [...this.on].map(([k, v]) => [k, 1 - (this.n - v.at) / v.T]); if (this.dream) l.push([this.dream.d.title, 1 - (this.n - this.dream.at) / 720]); if (this.scene?.at) l.push([this.scene.d.title, 1 - (this.scene.i + (this.n - this.scene.at) / (this.scene.next - this.scene.at)) / this.scene.d.steps.length]); if (this.party) l.push(["party", (this.partyEnd - this.n) / 900]); return l.slice(-5).map(([k, v]) => [String(k).toUpperCase(), +Math.max(0, Math.min(1, v)).toFixed(2)]); }
  camera() {
    let c = {}; for (const [k, v] of this.on) if (v.group === "cam") { const m = CAMERA[k](this.n - v.at, v.T); c = { ...c, ...m, x: (c.x || 0) + (m.x || 0), y: (c.y || 0) + (m.y || 0) }; }
    const s = this.n - this.shook; if (s < 18) c = { ...c, y: (c.y || 0) + (s >> 1 & 1) * (6 - s / 3 | 0) }; return c;
  }
  compose(n) {
    this.n = n; this.direct(n); for (const [k, v] of this.on) if (n - v.at >= v.T) this.on.delete(k); if (this.partyEnd && n > this.partyEnd) { this.party = false; this.partyEnd = 0; } if (this.dream && n - this.dream.at > 720) this.dream = null;
    const T = new Uint8Array(960).fill(E), A = new Uint8Array(240).fill(3), own = new Uint8Array(240), [ground, sky, back = 0x0f] = THEMES[this.theme], beat = n * 140 / 3600; // 140 bpm
    const cell = (x, y, t, pal, force) => { x = Math.floor(x); y = Math.floor(y); if (!(x >= 0 && x < W && y >= 0 && y < 28)) return; const a = (y >> 1) * 16 + (x >> 1); if (own[a] && !force) return; T[y * W + x] = t; A[a] = pal; if (force) own[a] = 1; };
    const text = (s, x, y) => font(s).forEach((t, i) => cell(x + i, y, t, 3, true)), mid = (s, y) => text(s, W - s.length >> 1, y);
    const put = (rows, x, y, k, force) => rows.forEach((r, j) => { if (y + j >= 4 && y + j < FLOOR) for (let i = 0; i < r.length; i++) if (r[i] !== ".") cell(x + i, y + j, E + +r[i], k, force); });
    const huge = (s, y) => { const x = W - s.length * 4 + 1 >> 1; for (let b = y; b < y + 8; b++) for (let i = x - 1 & 30; i < W - (x - 1 & 30); i++) cell(i, b, E, 3, true); [...s].forEach((c, i) => [...BIG[c] || ""].forEach((v, k) => { if (v === "1") cell(x + i * 4 + k % 3, y + 1 + (k / 3 | 0), E + (n >> 3 & 1 ? 1 : 2), 3, true); })); };
    const pal = [back, ...this.puppet.colors, back, ...ground, back, ...sky, back, 0x30, 0x27, 0x16];
    const full = [...this.on].find(([, v]) => v.group === "full"), ft = full ? n - full[1].at : 0, end = () => this.done(T, A, this.color(pal, n));
    if (full?.[0] === "crash") { // a joke, not a crash
      pal.fill(0x12); pal[13] = 0x30; const say = [["FATAL ERROR", 5], ["CHAT HAS BROKEN THE NES", 8], [`CAUSED BY ${full[1].user || "CHAT"}`.slice(0, 30), 11], [`AT ADDRESS ${(0x8000 + (full[1].at * 77 & 0x7fff)).toString(16)}`, 13], ["PLEASE BLOW INTO CARTRIDGE", 17]]; say.forEach(([t, y], i) => { if (ft > i * 40) mid(t, y); }); if (ft > 330) mid("JUST KIDDING. OR AM I", 22); return this.done(T, A, pal); }
    if (this.fight) return this.duel(cell, text, mid, huge, pal, end);
    if (this.bird) return this.flappy(cell, text, mid, huge, pal, end);
    if (this.rpg?.show && !this.drawing && !(this.nope?.until > n) && !this.boss && !this.scene && !full) { drawRpg({ cell, text, mid, put, pal, n }, this.rpg, this.cast, this); if (n - this.flashAt < 4) for (const i of [1, 2, 3, 5, 6, 7, 9, 10, 11]) pal[i] = 0x30; return end(); }

    // The status line: points for what chat does, and the chaos meter.
    text(short(this.boss?.title || this.puppet.name), 3, 2); text(String(this.score * 100).padStart(6, "0"), 3, 3); text("×" + String(this.coins % 100).padStart(2, "0"), 13, 3); text("WORLD", 17, 2); text("1-2", 18, 3); text("CHAOS", 24, 2);
    const chaos = Math.round((this.stats?.chaos || 0) / 100 * 6); for (let i = 0; i < 6; i++) cell(24 + i, 3, i < chaos ? E + (chaos > 4 && n >> 3 & 1 ? 1 : 1 + (i > 1) + (i > 3)) : 0x28, 3, true);

    // The character: talks, jumps, dances, and suffers whatever chat does to it.
    const p = this.boss ? this.cast[this.boss.who] : this.puppet, rows = pose(p, this.open, n % 210 < 8 || n % 730 > 722), H = Math.min(19, rows.length), w = rows[0].length;
    if (this.boss) pal.splice(1, 3, ...(n - (this.boss.hitAt ?? -99) < 5 ? [0x30, 0x30, 0x10] : p.colors)); if (full?.[0] === "nuke" && ft > 200) pal.splice(1, 3, 0x00, 0x10, 0x00);
    const j = n - this.hopAt, hop = j < 40 ? Math.round(6 * Math.sin(Math.PI * j / 40)) : 0, dance = (this.party ? [0, 2, 0, -2][Math.floor(beat) & 3] : 0) + (this.boss && n - this.boss.hitAt < 12 ? (n >> 1 & 1) * 2 - 1 : 0), jig = this.party ? Math.floor(beat * 2) & 1 : 0;
    const rise = Math.max(0, 8 - (n - this.born >> 1)) * 2, x0 = (W - w >> 1) + dance, y0 = FLOOR - H - hop - jig + rise, skip = rows.length - H;
    const at = (x, y) => { x = Math.floor(x + 1e-6) - x0; y = Math.floor(y + 1e-6) - y0; return x >= 0 && x < w && y >= 0 && y < H ? rows[y + skip][x] : "."; };
    const bodies = [...this.on].filter(([, v]) => v.group === "body"), body = bodies.find(([k]) => k === "explode") || bodies[0], bt = body ? n - body[1].at : 0, b = { at, t: bt, T: body?.[1].T, top: y0, H, eye: y0 + (p.eyes[0]?.[1] ?? 6) + 2 - skip };
    if (body?.[0] === "explode") { const k = Math.sin(Math.PI * Math.min(1, bt / b.T)); for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const c = rows[y + skip][x]; if (c === ".") continue; const a = rnd(x * 31 + y * 7) * 7, r = k * (5 + 14 * rnd(x + y * 53)), X = Math.round(x0 + x + r * Math.cos(a)), Y = Math.round(y0 + y + r * Math.sin(a) * 0.8); if (Y >= 4 && Y < FLOOR) cell(X, Y, E + +c, 0, true); } }
    else { const look = bodies.length < 2 ? BODY[body?.[0]] || at : bodies.reduce((f, [k, v]) => { const q = { ...b, t: n - v.at, T: v.T, at: f }; return (x, y) => BODY[k](x, y, q); }, at); for (let y = 4; y < FLOOR; y++) for (let x = 0; x < W; x++) { const c = look === at ? at(x, y) : look(x, y, b); if (c !== undefined && c !== ".") cell(x, y, E + +c, 0, true); } }
    if (bodies.some(([k]) => k === "laser")) for (const [ex, ey] of p.eyes) for (let k = 1; k < 34; k++) { const dir = p.eyes.length > 1 && ex < w / 2 ? -1 : 1, X = x0 + ex + dir * k, Y = y0 + ey - skip + Math.round(k * 0.6 * Math.sin(bt / 22)); if (Y >= 4 && Y < FLOOR) cell(X, Y, E + (n + k >> 2 & 1 ? 1 : 3), 3, true); }

    // Ground and scenery behind it.
    for (let x = 0; x < W; x++) for (let y = FLOOR; y < 24; y++) cell(x, y, this.theme === "castle" ? 0x47 : this.theme === "candy" ? E + 1 + (x >> 1 & 1) : this.theme === "void" ? ((x + (n >> 3)) % 5 ? E : E + 2) : [0xb4, 0xb5, 0xb6, 0xb7][(y & 1) * 2 + (x & 1)], 1, true);
    const stage = { cell: (x, y, t, k, f) => { if (y >= 4 && y < FLOOR) cell(x, y, t, k, f); }, put, n, top: y0, sky: (a, c, d) => pal.splice(9, 3, a, c, d), ground: (a, c, d) => pal.splice(5, 3, a, c, d), shake: () => this.shake(), flash: () => { this.flashAt = n; } };
    const block = (x, y, q) => { for (let i = 0; i < 4; i++) cell(x + (i & 1), y + (i >> 1), q[i], 1); }, on = (k) => this.on.has(k), Q = [0x53, 0x54, 0x55, 0x56], B = [0x45, 0x45, 0x47, 0x47], COIN = [0xa5, 0xa6, 0xa7, 0xa8];
    for (const [k, v] of this.on) if (OVER[k]) OVER[k]({ ...stage, t: n - v.at, T: v.T });
    if (on("ufo")) ufo({ ...stage, t: bt, T: b.T });
    if (this.dream) dream({ ...stage, t: n - this.dream.at, T: 720 }, this.dream.d);
    if (this.scene?.at) { const q = this.scene.d.steps[this.scene.i]; for (const x of q.show) dream({ ...stage, t: n - this.scene.at, T: q.seconds * 60 }, { sprites: [this.scene.d.sprites[x.sprite]], motion: x.motion, count: x.count, colors: q.colors }); }
    const busy = this.scene || this.dream || [...this.on.keys()].some((k) => OVER[k]);
    if (this.theme === "home") { if (!busy) { put(CLOUD, 0, 6, 2); put(CLOUD, 24, 8, 2); } block(2, 14, Q); block(0, 14, B); block(4, 14, B); block(28, 16, Q); }
    if (this.theme === "castle") for (const x of [0, 28]) for (let y = 6; y < 22; y++) for (let i = 0; i < 4; i++) cell(x + i, y, 0x47, 1);
    if (this.theme === "space" || this.theme === "water") for (let i = 0; i < 26; i++) { const x = Math.floor(rnd(i * 7 + 3) * 32), y = this.theme === "water" ? 21 - ((n >> 3) + Math.floor(rnd(i) * 200)) % 17 : 4 + Math.floor(rnd(i * 13 + 1) * 17); cell(x, y, this.theme === "water" ? (i & 3 ? 0xaf : E + 1) : i & 3 ? 0xaf : (n >> 5) + i & 1 ? 0x29 : 0xaf, 2); }
    if (this.theme === "lava") for (let x = 0; x < W; x++) { const h = 3 + Math.round(1.5 * Math.sin(x / 2.5 + n / 18)) + (x < 5 || x > 26 ? 4 : 0); for (let k = 0; k < h; k++) cell(x, FLOOR - 1 - k, k > h - 2 ? E + 3 : E + 1, 2); }
    if (this.theme === "candy") for (let x = 0; x < W; x++) for (let y = 5; y < 21; y++) if ((x + y + (n >> 4)) % 8 < 2) cell(x, y, E + 1 + (x >> 2 & 1), 2);
    if (this.theme === "void") for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 20 - (n / 9 + i * 0.7) % 20; cell(16 + r * Math.cos(a), 13 + r * 0.7 * Math.sin(a), E + 1 + i % 3, 2); }
    if (on("coins") && n % 12 === 0) this.coins++;
    if (on("coins")) for (let i = 0; i < 16; i++) { const y = 4 + ((n >> 2) + Math.floor(rnd(i + 5) * 60)) % 22; if (y < 20) block(i * 2, y & 30, COIN); }
    if (on("snow")) for (let i = 0; i < 30; i++) cell((Math.floor(rnd(i) * 32) + (Math.sin(n / 40 + i) > 0 ? 1 : 0)) & 31, 4 + ((n >> 3) + Math.floor(rnd(i + 50) * 90)) % 18, i % 3 ? 0xaf : 38, 2);
    if (on("rain")) for (let i = 0; i < 26; i++) cell(Math.floor(rnd(i + 9) * 32), 4 + ((n >> 1) + Math.floor(rnd(i + 70) * 90)) % 18, 37, 2);
    if (on("fire")) { pal.splice(5, 3, 0x28, 0x27, 0x16); for (let x = 0; x < W; x++) { const h = 2 + Math.floor(rnd((n >> 2) * 40 + x) * 4) + (x < 6 || x > 25 ? 5 : 0); for (let k = 0; k < h; k++) cell(x, FLOOR - 1 - k, k < h * 0.35 ? 37 : k < h * 0.7 ? 38 : 39, 1); } }
    if (this.party) { const r = Math.floor(beat); pal.splice(5, 3, ...[0, 2, 4].map((i) => RAINBOW[(r + i) % 7])); pal.splice(9, 3, ...[1, 3, 5].map((i) => RAINBOW[(r + i) % 7])); for (let x = 0; x < 32; x++) if (x < 6 || x > 25) { const h = 2 + Math.floor(rnd(r * 2 + (n >> 3) % 2 + x * 31) * 11); for (let k = 0; k < h; k++) cell(x, FLOOR - 1 - k, 37 + (k / 4 | 0) % 3, 2); } }

    // The big ones.
    if (full?.[0] === "nuke") {
      if (ft < 180) { huge(String(3 - Math.floor(ft / 60)), 5); this.nuked = 0; }
      else { const t = ft - 180; if (!this.nuked) { this.nuked = 1; this.shook = n; this.dream = null; for (const [k, v] of this.on) if (v.group === "tint" || v.group === "over") this.on.delete(k); } if (t < 40) { const c = [0x30, 0x30, 0x10, 0x00][t / 10 | 0]; for (const i of [0, 4, 8, 12]) pal[i] = c; } if (t < 120 && t % 18 === 0) this.shook = n; pal.splice(9, 3, 0x28, 0x27, 0x16); const g = Math.min(1, t / 130), top = 18 - 13 * g; for (let y = 4; y < FLOOR; y++) for (let x = 0; x < W; x++) { const cap = ((x - 15.5) / (11 * g + 1)) ** 2 + ((y - top - 2) / (4 * g + 0.5)) ** 2, stem = y > top + 2 && Math.abs(x - 15.5) < 2.5 + (y > 19 ? (y - 19) * 3 : 0), v = (x * 3 + y * 5 + (t >> 3)) % 7; if (cap < 1 || stem) cell(x, y, E + (cap < 0.35 ? 1 : v < 3 ? 2 : 3), 2, cap < 1); } }
    }
    if (full?.[0] === "static") for (let y = 4; y < 24; y++) for (let x = 0; x < W; x++) if (rnd(x + y * 40 + (n >> 3) * 999) > 0.45) cell(x, y, E + 1 + (x + y & 1), 3, true);
    if (this.slots) { const t = n - this.slots.at; if (t > 330) this.slots = null; else { huge(this.slots.reels.map((r, i) => t > 60 + i * 50 ? r : "7XOM"[(n >> 2) + i & 3]).join(""), 5); mid(t < 160 ? "SPINNING" : this.slots.win ? "JACKPOT!" : "NOTHING. SPIN AGAIN", 13); } }
    if (this.big && this.big.until > n) huge(this.big.text, 4);
    const note = this.sent?.until > n ? this.sent.text : this.by && !this.boss ? `SENT BY ${this.by}` : ""; if (note) mid(note.slice(0, 30), 4);

    // Below the ground: a fight, a vote, or what the character says.
    if (this.boss) { const b = this.boss, k = Math.ceil(28 * Math.max(0, b.hp) / b.max); if (b.over) mid(b.over, 25); else { for (let i = 0; i < 28; i++) cell(2 + i, 25, i < k ? E + (k < 9 ? 3 : 2) : 0x28, 3, true); } mid(b.over ? (b.mvp ? `MVP ${b.mvp}` : "TRY AGAIN") : n % 240 < 120 || !b.last ? `TYPE !HIT   ${b.left} SECONDS` : `${b.last} HIT FOR ${b.dmg}`, 27); }
    else if (this.vote) { const v = this.vote, row = (i, name) => `${i + 1} ${name}`.slice(0, 22).padEnd(24) + String(v.votes[i]).padStart(4); mid(`TYPE 1 OR 2 IN CHAT${String(v.left).padStart(9)}`, 25); mid(row(0, v.a), 26); mid(row(1, v.b), 27); }
    else {
      const [a, b, between, busy] = this.words(n); mid(a.slice(0, 28), 25); mid(b, 27); if (between) mid(between, 26);
      if (busy) { const at = Math.abs((n >> 2) % 44 - 22); for (let i = 0; i < 28; i++) cell(2 + i, 27, i >= at && i < at + 6 ? E + 2 : 0x28, 3, true); } // a wish is on the drawing board
    }
    if (full?.[0] === "blackhole") this.swallow(T, A, ft, full[1].T);
    if (n - this.flashAt < 4) for (const i of [1, 2, 3, 5, 6, 7, 9, 10, 11]) pal[i] = 0x30;
    return end();
  }
  /** Everything between the status line and the words goes round and down the hole, and comes back. */
  swallow(T, A, t, len) {
    const from = T.slice(), col = A.slice(), k = Math.sin(Math.PI * Math.min(1, t / len)); T.fill(E, 4 * W, 24 * W);
    for (let y = 4; y < 24; y++) for (let x = 0; x < W; x++) { const dx = x - 15.5, dy = (y - 13.5) * 1.1, r = Math.hypot(dx, dy); if (r < 3.2 * k) { if (r > 2.2 * k) { T[y * W + x] = E + 1; A[(y >> 1) * 16 + (x >> 1)] = 3; } continue; } const a = Math.atan2(dy, dx) + k * 9 / (1 + r * 0.25), q = r / (1 - 0.72 * k), X = Math.round(15.5 + q * Math.cos(a)), Y = Math.round(13.5 + q * Math.sin(a) / 1.1); if (X >= 0 && X < W && Y >= 4 && Y < 24) { T[y * W + x] = from[Y * W + X]; A[(y >> 1) * 16 + (x >> 1)] = col[(Y >> 1) * 16 + (X >> 1)]; } }
  }
  flappy(cell, text, mid, huge, pal, end) {
    const f = this.bird, n = this.n; pal.splice(5, 3, 0x27, 0x17, 0x07); pal.splice(9, 3, 0x2a, 0x1a, 0x30);
    text("SCORE", 3, 2); text(String(f.score).padStart(3, "0"), 3, 3); text("BEST", 14, 2); text(String(Math.max(f.best, f.score)).padStart(3, "0"), 14, 3); text("LIVES", 24, 2); for (let i = 0; i < f.lives; i++) cell(24 + i * 2, 3, E + 3, 3, true);
    const rows = pose(this.puppet, f.v < 0 ? 2 : 0, false), H = rows.length, w = rows[0].length, y = Math.round(f.y), S = 6;
    if (!(f.safe && f.safe >> 3 & 1) || f.dead) for (let b = 0; b < 4; b++) for (let a = 0; a < S; a++) { const c = rows[Math.min(H - 1, Math.floor((b + 0.5) * H * 0.8 / 4))][Math.min(w - 1, Math.floor((a + 0.5) * w / S))]; if (c !== ".") cell(3 + a, y + b, E + +c, 0, true); }
    for (const p of f.pipes) for (let q = 4; q < FLOOR; q++) if (q < p.gap || q >= p.gap + 10) { const lip = q === p.gap - 1 || q === p.gap + 10; for (let a = lip ? -1 : 0; a < (lip ? 5 : 4); a++) cell(p.x + a, q, E + (a === 0 && !lip ? 3 : lip ? 1 : 1 + (a > 2)), 2); }
    for (let x = 0; x < W; x++) for (let q = FLOOR; q < 24; q++) cell(x, q, [0xb4, 0xb5, 0xb6, 0xb7][(q & 1) * 2 + (x + Math.floor(f.went / 14) & 1)], 1, true);
    if (f.dead) { huge("OUCH!", 6); mid(f.score > f.best ? "NEW RECORD!" : `SCORE ${f.score}`, 15); mid(f.mvp ? `TOP FLAPPER ${f.mvp}` : "THANKS CHAT", 25); }
    else { mid("TYPE !FLAP TO FLY", 25); mid(f.last ? `${f.last} FLAPPED` : "THE WHOLE CHAT IS ONE BIRD", 27); }
    return end();
  }
  /** Two characters against each other, each squeezed into its half. The right one looks left. */
  duel(cell, text, mid, huge, pal, end) {
    const f = this.fight, n = this.n, [a, b] = f.sides, name = (s, most = 13) => { s = String(s); while (s.length > most && s.includes(" ")) s = s.slice(s.indexOf(" ") + 1); return s.slice(0, most); }; pal.splice(1, 3, ...a.puppet.colors); pal.splice(9, 3, ...b.puppet.colors); if (n - f.hitAt < 5 && f.side !== undefined) pal.splice(f.side ? 1 : 9, 3, 0x30, 0x30, 0x10);
    text(name(a.name), 2, 2); text(name(b.name), 30 - name(b.name).length, 2); for (let i = 0; i < 13; i++) { const on = (s) => i < Math.ceil(13 * Math.max(0, s.hp) / f.max), c = (s) => s.hp < f.max * 0.3 ? E + 3 : E + 2; cell(2 + i, 3, on(a) ? c(a) : 0x28, 3, true); cell(29 - i, 3, on(b) ? c(b) : 0x28, 3, true); }
    f.sides.forEach((s, k) => {
      const rows = pose(s.puppet, n >> 4 & 1 && f.side === k && n - f.hitAt < 40 ? 2 : 0, (n + k * 70) % 210 < 8), H0 = rows.length, w0 = rows[0].length, scale = Math.min(1, 14 / w0, 15 / H0), w = Math.max(1, Math.round(w0 * scale)), lost = f.over && f.won !== k, t = n - (f.overAt ?? n), H = Math.max(1, Math.round(H0 * scale * (lost ? Math.max(0.2, 1 - t / 40) : 1)));
      const lunge = f.side === k && n - f.hitAt < 14 ? Math.round(4 * Math.sin(Math.PI * (n - f.hitAt) / 14)) : 0, back = f.side === 1 - k && n - f.hitAt < 10 ? 1 : 0, walk = Math.max(0, 14 - (n - f.born >> 2)), hop = f.over && !lost ? Math.round(3 * Math.abs(Math.sin(n / 9))) : !f.over && (n + k * 15) % 60 < 8 ? 1 : 0, from = k ? 31 - (15 - w >> 1) - w : 15 - w >> 1, x0 = from + (k ? 1 : -1) * (walk + back - lunge), y0 = FLOOR - H - hop;
      for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const c = rows[Math.min(H0 - 1, Math.floor((y + 0.5) * H0 / H))][Math.min(w0 - 1, Math.floor(((k ? w - 1 - x : x) + 0.5) * w0 / w))]; if (c !== "." && y0 + y >= 4) cell(x0 + x, y0 + y, E + +c, k ? 2 : 0); }
      if (scale < 1 && !lost) for (const [ex, ey] of s.puppet.eyes) if (rows[ey]?.[ex] === "0") { const x = Math.min(w - 1, Math.floor((ex + 0.5) * w / w0)), y = Math.floor((ey + 0.5) * H / H0); cell(x0 + (k ? w - 1 - x : x), y0 + y, E, k ? 2 : 0); } // a squeezed face keeps both eyes
    });
    for (let x = 0; x < W; x++) for (let y = FLOOR; y < 24; y++) cell(x, y, [0xb4, 0xb5, 0xb6, 0xb7][(y & 1) * 2 + (x & 1)], 1, true);
    if (this.big && this.big.until > n) huge(this.big.text, 4);
    if (f.over) { mid(f.over.slice(0, 30), 25); mid(f.mvp ? `MVP ${f.mvp}` : "WHO IS NEXT? TYPE !FIGHT", 27); }
    else { mid("TYPE 1 OR 2 TO HIT", 25); text(`1 ${name(a.name, 11)}`, 2, 27); text(`${name(b.name, 11)} 2`, 28 - name(b.name, 11).length, 27); }
    return end();
  }
  color(pal, n) { for (const [k, v] of this.on) if (v.group === "tint") return pal.map((c, i) => TINT[k](c, n, i & 3)); return pal; }
  done(T, A, pal) {
    const page = new Uint8Array(1024); page.set(T);
    for (let i = 0; i < 240; i++) { const x = i & 15, y = i >> 4; page[960 + (y >> 1) * 8 + (x >> 1)] |= A[i] << ((x & 1) * 2 + (y & 1) * 4); }
    return { frame: 0, page, pal: Uint8Array.from(pal) };
  }
}
