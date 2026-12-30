// Music, effects and the talking blips as numbers, on their way into the controller port. The tune is original.
const RATE = 39375000 / 22 / 132, SIX = RATE * 60 / 140 / 4;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const BASS = [45, 0, 45, 57, 0, 45, 55, 0, 41, 0, 41, 53, 0, 41, 52, 0, 48, 0, 48, 60, 0, 48, 59, 0, 43, 0, 43, 55, 47, 0, 50, 55];
const LEAD = [69, 0, 72, 0, 76, 74, 72, 0, 69, 0, 65, 0, 69, 72, 0, 0, 67, 0, 72, 0, 76, 79, 76, 0, 74, 0, 71, 0, 67, 71, 74, 0, 69, 0, 72, 0, 76, 74, 72, 0, 77, 0, 76, 0, 72, 69, 0, 0, 79, 0, 76, 0, 72, 76, 79, 0, 78, 79, 78, 74, 71, 74, 79, 0];
const FX = { // note, length in seconds; negative: noise
  coin: [[83, 0.07], [88, 0.35]], power: [[60, 0.05], [64, 0.05], [67, 0.05], [72, 0.05], [76, 0.05], [79, 0.05], [84, 0.2]], jump: [[60, 0.04], [64, 0.04], [68, 0.04], [73, 0.04], [79, 0.08]], warp: [[72, 0.05], [66, 0.05], [60, 0.05], [54, 0.05], [48, 0.12]],
  bell: [[84, 0.12], [79, 0.12], [88, 0.4]], boom: [[-1, 0.9]], hiss: [[-0.4, 0.7]], sad: [[64, 0.2], [63, 0.2], [62, 0.2], [61, 0.6]], tick: [[76, 0.03]],
};
FX.horn = [[58, 0.1], [58, 0.1], [58, 0.1], [63, 0.55]]; FX.fart = [[31, 0.07], [28, 0.09], [33, 0.05], [27, 0.12], [24, 0.25]]; FX.laugh = [[76, 0.07], [71, 0.07], [76, 0.07], [71, 0.07], [74, 0.07], [69, 0.07], [72, 0.07], [67, 0.16]];
FX.alarm = [[76, 0.18], [70, 0.18], [76, 0.18], [70, 0.18], [76, 0.18], [70, 0.18]]; FX.laser = [[98, 0.03], [93, 0.03], [88, 0.03], [83, 0.03], [78, 0.03], [73, 0.03], [68, 0.05]]; FX.drum = [[-1, 0.09], [-0.5, 0.06], [-1, 0.09], [-0.5, 0.06], [-1, 0.25]]; FX.buzz = [[35, 0.5], [34, 0.4]];
const _ = 0;
const TUNES = [[BASS, LEAD], // four original loops
  [[40, 40, _, 40, _, 43, _, 40, 40, 40, _, 40, _, 38, _, 35, 36, 36, _, 36, _, 40, _, 36, 38, 38, _, 38, _, 42, 45, 42], [76, _, _, 79, _, _, 76, _, 74, _, 71, _, 74, _, _, _, 72, _, _, 76, _, _, 72, _, 74, _, 78, _, 81, 78, 74, _]],
  [[45, _, 52, _, 57, _, 52, _, 44, _, 51, _, 56, _, 51, _, 43, _, 50, _, 55, _, 50, _, 42, _, 49, _, 54, _, 49, _], [81, 80, 81, _, 76, _, 72, _, 80, 79, 80, _, 76, _, 71, _, 79, 78, 79, _, 74, _, 71, _, 78, 77, 78, _, 73, 76, 78, 81]],
  [[48, _, 55, _, 48, _, 55, _, 53, _, 60, _, 53, _, 60, _, 50, _, 57, _, 50, _, 57, _, 55, _, 50, _, 47, _, 43, _], [84, _, 79, _, 76, _, 79, _, 81, _, 77, _, 72, _, 77, _, 78, _, 74, _, 69, _, 74, _, 79, 81, 83, _, 86, _, 83, _]]];
export class Band {
  constructor() { this.on = false; this.t = 0; this.p = [0, 0, 0]; this.r = 1; this.duck = 1; this.fx = null; this.hiss = 0; this.tune = 0; this.at = 0; this.speed = 1; this.left = 0; }
  change() { this.tune = (this.tune + 1) % TUNES.length; this.at = 0; }
  pace(speed, secs) { this.speed = speed; this.left = secs * RATE; }
  play(name) { if (FX[name]) this.fx = { notes: FX[name], i: 0, t: 0, ph: 0 }; }
  blip(kind) { this.say = { hz: { deep: 150, ghost: 210, robot: 260, normal: 330, high: 470, tiny: 620 }[kind] || 330, t: 0, ph: 0 }; this.say.hz *= 1 + (this.t % 5 - 2) * 0.03; }
  noise(every) { if (this.t % every < 1) { this.r = (this.r >> 1) | ((this.r ^ this.r >> 1) & 1) << 14; } return this.r & 1 ? 1 : -1; }
  next(playing, talking) {
    this.t++;
    let out = 0;
    if (playing) {
      if (this.left > 0 && --this.left <= 0) this.speed = 1; this.at += this.speed / SIX; const [low, top] = TUNES[this.tune], at = this.at, k = Math.floor(at), f = at - k, note = (list, c, vol, duty, fade) => { const m = list[k % list.length]; if (!m) return 0; this.p[c] = (this.p[c] + hz(m) / RATE) % 1; return (this.p[c] < duty ? 1 : -1) * vol * Math.max(0, 1 - f * fade); };
      out += note(top, 0, 0.13, 0.25, 0.7) + note(low, 1, 0.17, 0.5, 0.3);
      const d = k % 8; if (d === 0) out += Math.sin(60 * Math.exp(-f * 3)) * 0.35 * (1 - f); if (d === 4) out += this.noise(2) * 0.18 * (1 - f) ** 2; if (k & 1) out += this.noise(1) * 0.05 * (1 - f) ** 4;
      this.duck += ((talking ? 0.55 : 1) - this.duck) * 0.0008; out *= this.duck;
    }
    const x = this.fx;
    if (x) {
      const [m, len] = x.notes[x.i], f = x.t++ / (len * RATE);
      if (m < 0) out += this.noise(m === -1 ? 9 : 2) * -m * 0.4 * (1 - f) ** 2; else { x.ph = (x.ph + hz(m) / RATE) % 1; out += (x.ph < 0.5 ? 1 : -1) * 0.16 * (1 - f * 0.6); }
      if (f >= 1) { x.t = 0; if (++x.i >= x.notes.length) this.fx = null; }
    }
    const s = this.say; if (s) { const f = s.t++ / (0.045 * RATE); s.ph = (s.ph + s.hz / RATE) % 1; out += (s.ph < 0.5 ? 1 : -1) * 0.2 * (1 - f); if (f >= 1) this.say = null; }
    return out;
  }
}
