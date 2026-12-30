// The idle RPG: one party made of everybody who typed !join. Heroes fight by themselves, once a second, for as long as the show runs. No drawing here.
export const CLASSES = { knight: { hp: 34, hit: 4, says: "tough" }, wizard: { hp: 20, hit: 7, says: "strong but fragile" }, archer: { hp: 26, hit: 5, says: "often hits twice" }, healer: { hp: 28, hit: 3, says: "heals the party" } };
const FOES = ["SLEEPY", "RUDE", "DAMP", "HAUNTED", "UNPAID", "SPICY", "CURSED", "FORBIDDEN", "TAX EXEMPT", "COSMIC"], AWAY = 8 * 3600, HERE = 45 * 60e3;
const need = (l) => Math.round(18 * l ** 1.55), price = (n) => Math.round(15 * 1.45 ** n), most = (h) => CLASSES[h.c].hp + 7 * (h.l - 1) + 9 * h.armor, power = (h) => CLASSES[h.c].hit + 1.4 * (h.l - 1) + 2.4 * h.sword;

export class Rpg {
  /** saved: { floor, best, heroes } and is changed in place. foes: which characters can be fought, the first one is the boss. */
  constructor(saved, { now, dice, foes }) { Object.assign(this, { s: saved, now, dice, foes, last: "", foe: null, beats: 0, kills: 0 }); saved.floor ||= 1; saved.best ||= 1; saved.heroes ||= {}; this.next(); }
  /** Who has been in chat lately, best first. */
  party() { const t = this.now(); return Object.values(this.s.heroes).filter((h) => t - h.seen < HERE).sort((a, b) => b.l - a.l || b.xp - a.xp); }
/** This viewer said something. Whoever comes back finds the gold their hero earned meanwhile. */
  seen(key) {
    if (!this.has(key)) return; const h = this.s.heroes[key], t = this.now(), away = Math.min(AWAY, Math.max(0, (t - h.seen - HERE) / 1000)), gold = Math.floor(away / 60 * (1 + h.l * 0.4));
    h.seen = t; h.gold += gold; if (gold) this.last = `${h.user} EARNED ${gold} GOLD WHILE AWAY`;
  }
  has(key) { return Object.hasOwn(this.s.heroes, key); }
  next() {
    const f = this.s.floor, boss = f % 5 === 0, n = Math.max(1, this.party().length), max = Math.round((14 + 9 * f + 1.1 * f ** 1.75) * n ** 0.85 * (boss ? 2.2 : 1)), who = boss ? this.foes[0] : this.foes[1 + (f - 1) % (this.foes.length - 1)] || this.foes[0];
    this.foe = { who, name: `${FOES[(f - 1) % FOES.length]} ${who.toUpperCase()}`, hp: max, max, boss, hit: (1.6 + 0.62 * f) * (boss ? 1.5 : 1), left: 60 };
  }
  join(key, user, wish) {
    const t = this.now(), old = this.has(key) && this.s.heroes[key], c = Object.hasOwn(CLASSES, wish) ? wish : null;
    if (old) {
      old.user = user;
      if (c && c !== old.c) { old.c = c; old.hp = Math.min(old.hp, most(old)); return this.last = `${user} IS A ${c.toUpperCase()} NOW`; }
      return /AWAY$/.test(this.last) && this.last.startsWith(user) ? this.last : this.last = `${user} IS LEVEL ${old.l}`;
    }
    const all = Object.entries(this.s.heroes); if (all.length >= 3000) { const [k] = all.sort((a, b) => a[1].seen - b[1].seen)[0]; delete this.s.heroes[k]; }
    const h = this.s.heroes[key] = { user, c: c || Object.keys(CLASSES)[Math.floor(this.dice() * 4)], l: 1, xp: 0, gold: 10, sword: 0, armor: 0, hp: 0, seen: t }; h.hp = most(h);
    return this.last = `${user} THE ${h.c.toUpperCase()} JOINED`;
  }
  buy(key, what) {
    const h = this.s.heroes[key], cost = price(h[what]); if (h.gold < cost) return this.last = `${h.user} NEEDS ${cost - h.gold} MORE GOLD`;
    h.gold -= cost; h[what]++; if (what === "armor") h.hp += 9; return this.last = `${h.user} HAS ${what.toUpperCase()} ${h[what]} NOW`;
  }
  /** A hero's own big move. */
  special(key) {
    const h = this.s.heroes[key]; if (h.down) return this.last = `${h.user} IS KNOCKED OUT`;
    if (h.c === "healer") { for (const x of this.party()) { x.down = 0; x.hp = most(x); } return this.last = `${h.user} HEALED EVERYBODY`; }
    const d = Math.round(power(h) * 6); this.foe.hp -= d; return this.last = `${h.user} HITS FOR ${d}!`;
  }
  card(key) { const h = this.s.heroes[key]; return `${h.user} ${h.c.toUpperCase()} LEVEL ${h.l}. ${h.gold} GOLD. SWORD ${h.sword} ARMOR ${h.armor}`; }
  /** One second of fighting. Returns what is worth a sound: "level", "win", "boss" or "lost". */
  tick() {
    const p = this.party(), f = this.foe; if (!p.length) return null; let out = null; this.beats++;
    for (const h of p) { if (h.down) { if (--h.down <= 0) { h.down = 0; h.hp = most(h); } continue; } const twice = h.c === "archer" && this.dice() < 0.35 ? 2 : 1; f.hp -= power(h) * (0.7 + 0.6 * this.dice()) * twice; if (h.c === "healer") { const weak = p.filter((x) => !x.down).sort((a, b) => a.hp / most(a) - b.hp / most(b))[0]; weak.hp = Math.min(most(weak), weak.hp + 2 + h.l); } }
    if (f.hp > 0) { const up = p.filter((h) => !h.down); for (let i = 0; i < Math.ceil(up.length / 4); i++) { const h = up[Math.floor(this.dice() * up.length)]; if (h.down) continue; h.hp -= f.hit * (0.6 + 0.8 * this.dice()); if (h.hp <= 0) { h.hp = 0; h.down = 15; this.last = `${h.user} WAS KNOCKED OUT`; } } }
    if (f.hp <= 0) {
      const gold = Math.ceil((3 + this.s.floor * 0.9) * (f.boss ? 4 : 1)), xp = Math.ceil((5 + this.s.floor * 1.6) * (f.boss ? 3 : 1)); this.kills++; out = f.boss ? "boss" : "win"; this.last = `${f.name} DEFEATED! ${gold} GOLD EACH`;
      for (const h of p) { h.gold += gold; h.xp += xp; if (!h.down) h.hp = Math.min(most(h), h.hp + most(h) * 0.3); while (h.xp >= need(h.l)) { h.xp -= need(h.l); h.l++; h.hp = most(h); if (out !== "boss") out = "level"; this.last = `${h.user} REACHED LEVEL ${h.l}!`; } }
      this.s.floor++; this.s.best = Math.max(this.s.best, this.s.floor); this.next();
    } else if (p.every((h) => h.down) || --f.left <= 0) { this.last = p.every((h) => h.down) ? "THE PARTY FELL. ONE FLOOR DOWN" : `${f.name} GOT BORED AND LEFT`; if (this.s.floor > 1) this.s.floor--; for (const h of p) { h.down = 0; h.hp = most(h); } this.next(); out = "lost"; }
    return out;
  }
  /** What the screen needs: four heroes at a time, everybody gets a turn. */
  view() {
    const p = this.party(), at = p.length > 4 ? Math.floor(this.beats / 6) * 4 % p.length : 0, f = this.foe;
    return { floor: this.s.floor, best: this.s.best, size: p.length, last: this.last, foe: { who: f.who, name: f.name, boss: f.boss, hp: Math.max(0, Math.round(f.hp)), max: f.max }, heroes: [...p, ...p].slice(at, at + Math.min(4, p.length)).map((h) => ({ u: h.user, c: h.c, l: h.l, hp: h.down ? 0 : Math.max(0.01, h.hp / most(h)) })) };
  }
}
