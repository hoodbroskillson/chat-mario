// Who may use the AI right now. Built-in commands, games and saved characters always work. These are methods of Chat (chat.mjs).
const NEW = 180000, MINUTE = 60000;
/** The artist's reason when somebody tried to give it orders instead of a subject. */
const TRICK = /instruct|overrid|reveal|prompt|\bsystem\b|\btools?\b|control|jailbreak|\bcode\b/i;
export const guard = {
  /** Why this viewer cannot use the AI: "" when nothing is in the way. The streamer is only stopped by the button. */
  gate(key) {
    const now = this.now(); if (!this.aiOn) return "off"; if (this.owners.has(key)) return "";
    if (now < (this.tricks.get(key)?.until || 0)) return "tricks"; if (this.offline()) return "offline";
    return this.crowded() && now - (this.since.get(key) ?? now) < NEW ? "crowd" : "";
  },
  /** A wave: ten newcomers (thirty after a raid) want the AI within a minute. For five minutes it is then for people who have been here for three. */
  crowded() { return this.now() < this.waveEnd; },
  arrive(key) {
    const now = this.now(); if (this.owners.has(key) || now - (this.since.get(key) ?? now) >= NEW) return;
    this.newcomers.set(key, now); for (const [k, t] of this.newcomers) if (now - t > MINUTE) this.newcomers.delete(k);
    if (this.newcomers.size >= (now - this.raidAt < 600000 ? 30 : 10)) { if (!this.crowded()) this.log("wave", { newcomers: this.newcomers.size }); this.waveEnd = now + 300000; }
  },
  /** True when the AI may be asked. Otherwise the viewer hears why, at most every 20 seconds. */
  may(key, name, drop, ask) {
    this.arrive(key); const why = this.gate(key); if (!why) return true; drop(`ai ${why}`, ask); const now = this.now(), k = `may|${key}`; if (now < (this.used.get(k) || 0)) return false; this.used.set(k, now + 20000);
    const left = Math.max(1, Math.ceil((NEW - (now - (this.since.get(key) ?? now))) / MINUTE)), [text, tip] = { tricks: ["NICE TRY HACKER", "TAKE A LITTLE BREAK"], crowd: ["WELCOME! IT IS BUSY HERE", `THE ARTIST IS FREE IN ${left} MIN`] }[why] || ["THE ARTIST IS TAKING A NAP", "TRY !NUKE !FLAPPY OR !BOSS"];
    this.send({ type: "nope", soft: true, user: name, text, tip }); return false;
  },
  /** Every third attempt to trick the AI costs five minutes of it, then ten, and so on. The rest of the show stays open. */
  trick(key, error) {
    if (!key || key === "host" || this.owners.has(key) || !TRICK.test(error)) return; const now = this.now(), d = this.tricks.get(key) || { n: 0, until: 0 }; d.n++; this.tricks.set(key, d); if (d.n % 3) return;
    d.until = now + 300000 * d.n / 3; this.log("tricked", { times: d.n, viewer: this.people.get(key), platform: key.split(":")[0] }); const own = (x) => x.key !== key; this.ideas = this.ideas.filter(own); this.queue = this.queue.filter((q) => q.key !== key || q.puppet);
  },
  /** Adverts never reach the AI. Three cost five minutes. */
  advert(key, name) {
    const now = this.now(), n = (this.adverts.get(key) || 0) + 1; this.adverts.set(key, n); this.log("advert", { times: n, viewer: this.people.get(key), platform: key.split(":")[0] });
    if (n % 3 === 0) { this.muted.set(key, now + 300000); return this.clear(key); } this.send({ type: "nope", soft: true, user: name, text: "NO ADS IN THIS CASTLE", tip: "TRY A SILLY ANIMAL" });
  },
  /** The button on the control page. What is waiting for the AI is dropped, what is ready stays. */
  switchAi(on) { this.aiOn = on; if (!on) { this.queue = this.queue.filter((q) => q.puppet); this.ideas = []; this.fights = this.fights.filter((f) => f.ready || f.sides.every((s) => s.puppet)); } else this.work(); this.keepAi?.(on); },
};
