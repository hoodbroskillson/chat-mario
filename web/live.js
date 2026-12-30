// A show without an end or a script: the picture is composed at the last moment, from what chat asked for.
import { Feeder } from "./feeder.js";
import { Film, FPS } from "./film.js";
import { Band } from "./band.js";
const CPU = 39375000 / 22;

export class LiveFilm extends Film {
  constructor(known, stage, band) { super({ cues: [], sound: new Float32Array(2), rate: 48000, frames: Infinity }, known); Object.assign(this, { stage, band }); }
  next() {
    const s = this.stage, letter = s.speak(this.n);
    if (letter) this.band.blip(s.puppet.voice);
    for (let k = Math.min(14, this.n - (this.was ?? this.n)); s.bird && k > 0; k--) { const r = s.bird.step(); if (r === "end") { this.onBird?.(s.bird); s.best = Math.max(s.best, s.bird.score); s.bird = null; } else if (r) this.band.play(r); }
    this.was = this.n;
    const cue = s.compose(this.n), shown = this.nt[this.shown];
    if (this.ink && cue.page.every((v, i) => v === shown[i]) && cue.pal.every((v, i) => v === this.ink[i])) return -1;
    this.cues = [cue];
    return 0;
  }
  picture() {
    this.cur = -1; const q = super.picture(), c = this.stage.camera(), e = q.length - 4; // its last bytes are the scroll position, the picture bank and what is visible
    const x = ((Math.round(c.x || 0) % 256) + 256) % 256, page = x > 128 ? 1 - this.shown : this.shown; // both pages hold nearly the same picture, so it wraps round
    q[e] = x; q[e + 1] = Math.max(0, Math.min(239, Math.round(c.y || 0))); q[e + 2] = (c.bank === 0 ? 0 : 0x10) | page;
    return q;
  }
  level(cycle) {
    this.sound[0] = this.sound[1] = Math.tanh(this.band.next(this.stage.party || this.band.on, this.stage.open));
    const at = cycle / CPU * this.rate; this.rate = 0; // the parent reads sample 0, which is this moment's
    return super.level(cycle);
  }
}
export class LiveFeeder extends Feeder {
  constructor(stage, onBird) { super(); this.stage = stage; this.onBird = onBird; this.band = new Band(); }
  packet() { const b = super.packet(); if (this.film && !(this.film instanceof LiveFilm)) this.film = Object.assign(new LiveFilm(this.film, this.stage, this.band), { onBird: this.onBird }); return b; }
  begin() { this.screen({ live: true }); }
}
export { FPS };
