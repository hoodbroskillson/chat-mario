// What the commands do to the picture. Everything is made of 8 x 8 tiles from the cartridge, four palettes and the scroll position.
export const E = 36, W = 32, FLOOR = 22; // tile 36 is empty, 37 to 39 are solid in colour 1 to 3
export const rnd = (a) => { a = Math.imul(a ^ a >>> 15, 0x2c1b3c6d); a = Math.imul(a ^ a >>> 12, 0x297a2d39); return ((a ^ a >>> 15) >>> 0) / 2 ** 32; };
const mod = (a, b) => ((a % b) + b) % b, sin = Math.sin, PI = Math.PI;

/** Where each cell of the picture looks in the character. at(x, y) gives a colour or ".". H, w: its size. t: frames since the start, T: how long. */
export const BODY = {
  big: (x, y, b) => b.at(16 + (x - 16) / 1.45, FLOOR - (FLOOR - y) / 1.45 - 1),
  huge: (x, y, b) => b.at(16 + (x - 16) / 2.6, b.eye + (y - 11) / 2.6),
  tiny: (x, y, b) => b.at(16 + (x - 16 - 9 * sin(b.t / 50)) * 2.4, FLOOR - (FLOOR - y) * 2.4 + 1),
  flip: (x, y, b) => b.at(x, b.top + FLOOR - 1 - y),
  spin: (x, y, b) => { const c = Math.cos(b.t / 11); return b.at(16 + (x - 15.5) / (Math.abs(c) < 0.12 ? 0.12 : c), y); },
  melt: (x, y, b) => { const p = Math.min(1, b.t / b.T * 1.6), up = b.t > b.T - 60 ? (b.T - b.t) / 60 : 1, k = Math.max(0.12, 1 - p * up * (0.55 + 0.45 * rnd(x + 5))); return b.at(16 + (x - 16) / (1 + (1 - k) * 0.5 * (y / FLOOR)), FLOOR - 1 - (FLOOR - 1 - y) / k); },
  clones: (x, y, b) => { const i = Math.floor(x / 10.7), hop = Math.abs(sin(b.t / 14 + i * 1.3)) * 4; return b.at(16 + (x - i * 10.7 - 5) * 1.75, FLOOR - (FLOOR - y - hop) * 1.75 + 1); },
  wide: (x, y, b) => b.at(16 + (x - 16) / 1.8, FLOOR - (FLOOR - y) / 0.62 + 0.5),
  float: (x, y, b) => b.at(x - Math.round(5 * sin(b.t / 45)), y + 3 + Math.round(3 * sin(b.t / 23))),
  run: (x, y, b) => { const at = b.t * 0.42, back = Math.floor((at + 16) / 52) & 1, dx = mod(at + 16, 52) - 26; return b.at(back ? 32 - (x + dx) : x - dx, y - (Math.floor(b.t / 6) & 1)); },
  headoff: (x, y, b) => { const cut = b.top + Math.round(b.H * 0.62), go = Math.min(1, b.t / 40, (b.T - b.t) / 40), hx = Math.round(9 * sin(b.t / 26) * go), hy = Math.round((3 + 2 * sin(b.t / 17)) * go), head = b.at(x - hx, y + hy); return y + hy < cut && head !== "." ? head : y >= cut ? b.at(x, y) : "."; },
  laser: (x, y, b) => b.at(x, y),
  ufo: (x, y, b) => { const p = b.t / b.T, lift = p < 0.2 ? 0 : p < 0.55 ? (p - 0.2) / 0.35 * 20 : p < 0.7 ? 40 : Math.max(0, (1 - p) / 0.3 * 20); return b.at(16 + (x - 16) * (1 + Math.min(lift, 20) / 14), y + Math.round(lift)); },
  wobble: (x, y, b) => b.at(x + Math.round(3 * sin(y / 2.6 + b.t / 9)), y),
  bounce: (x, y, b) => { const s = Math.abs(sin(b.t / 16)), k = 0.65 + 0.45 * s; return b.at(16 + (x - 16) * (0.75 + 0.35 * s), FLOOR - 1 - (FLOOR - 1 - y - Math.round(s * 4)) / k); },
};
const HEART = [".1.1.", "11111", "11111", ".111.", "..1.."], INV = [["...11...", ".112211.", "11133111", ".111111.", "1..11..1"], ["...22...", ".112211.", "11133111", ".111111.", ".1.11.1."]], SAUCER = ["......1111......", "....11111111....", ".22222222222222.", "2232232232232232", "..222222222222.."], ROCK = [".33.", "3223", "3223", ".33."], BEE = ["22.", "131", "22."];
/** Things in the world. s: { cell(x, y, tile, palette, inFront), n: frame, t, T, pal, put(rows, x, y, palette, inFront) } */
export const OVER = {
  hearts: (s) => { s.sky(0x24, 0x15, 0x05); for (let i = 0; i < 9; i++) { const y = 24 - mod((s.t >> 2) + rnd(i) * 40, 30); s.put(HEART, Math.floor(rnd(i + 9) * 28 + 2 * sin(s.t / 20 + i)), Math.floor(y), 2, i % 3 === 0); } },
  flood: (s) => { s.sky(0x21, 0x11, 0x2c); const up = Math.min(1, s.t / 200, (s.T - s.t) / 150), top = Math.round(FLOOR - 15 * up); for (let x = 0; x < W; x++) { const y0 = top + Math.round(sin(x / 3 + s.t / 12)); for (let y = Math.max(4, y0); y < FLOOR; y++) s.cell(x, y, y === y0 ? E + 3 : (x * 7 + y * 3 + (s.t >> 4)) % 23 ? E + 2 : E + 1, 2, y > 18 && up > 0.8); } },
  meteors: (s) => { s.ground(0x27, 0x16, 0x07); for (let i = 0; i < 6; i++) { const k = mod(s.t + i * 37, 110) / 4, x = Math.floor(rnd(i + Math.floor((s.t + i * 37) / 110) * 7) * 34 + 8 - k), y = Math.floor(k) + 2; s.put(ROCK, x, y, 1, true); for (let j = 1; j < 6; j++) s.cell(x + 3 + j, y - j, E + 1 + (j > 2), 1, true); } if (s.t % 37 < 2) s.shake(); },
  tornado: (s) => { s.sky(0x10, 0x00, 0x2d); const cx = 16 + 18 * sin(s.t / 60); for (let y = 4; y < FLOOR; y++) { const r = 1 + (FLOOR - y) * 0.42, mid = cx + 2 * sin(s.t / 9 + y / 3); for (let x = Math.ceil(mid - r); x <= mid + r; x++) if ((x * 3 + y * 5 + (s.t >> 2)) % 7 > 1) s.cell(x, y, E + 1 + ((x + y + (s.t >> 2)) & 1), 2, true); } },
  lightning: (s) => { s.sky(0x30, 0x21, 0x28); const k = Math.floor(s.t / 90), f = s.t % 90; if (f === 0) s.flash(); if (f < 22) { let x = 4 + Math.floor(rnd(k + 3) * 24); for (let y = 4; y < FLOOR; y++) { x += Math.round(rnd(k * 40 + y) * 3 - 1.5); s.cell(x, y, E + 1, 2, true); s.cell(x + 1, y, E + 3, 2, true); } } },
  matrix: (s) => { s.sky(0x2a, 0x1a, 0x0a); for (let x = 0; x < W; x += 1 + (x & 1)) { const y = mod((s.t >> 2) * (1 + (x % 3) * 0.4) + rnd(x) * 40, 34); for (let k = 0; k < 9; k++) s.cell(x, Math.floor(y - k), 1 + Math.floor(rnd(x * 50 + Math.floor(y - k)) * 34), 2); } },
  fireworks: (s) => { const c = [0x28, 0x24, 0x2a, 0x2c][Math.floor(s.t / 50) & 3]; s.sky(c, 0x30, c); for (const o of [0, 25]) { const k = Math.floor((s.t + o) / 50), f = (s.t + o) % 50, x = 4 + rnd(k * 3 + o) * 24, y = 7 + rnd(k * 5 + o) * 6; if (f < 12) s.cell(Math.floor(x), Math.floor(FLOOR - (FLOOR - y) * f / 12), E + 2, 2, true); else for (let i = 0; i < 16; i++) { const a = i * PI / 8, r = (f - 12) * 0.24 * (i & 1 ? 1 : 0.65); s.cell(Math.round(x + r * 1.1 * Math.cos(a)), Math.round(y + r * sin(a) + (f - 12) ** 2 / 500), f > 40 ? 0xaf : E + 1 + (i & 1), 2, true); } } },
  tetris: (s) => { s.sky(0x2c, 0x27, 0x24); const high = Array(16).fill(0); for (let i = 0; i < 46; i++) { const c = Math.floor(rnd(i * 11 + 2) * 15), two = i % 3 > 0, base = Math.max(high[c], two ? high[c + 1] : 0), y = FLOOR / 2 - 1 - base, now = (s.t - i * 18) / 5; if (now < 0) break; const at = Math.min(y, Math.floor(now)); high[c] = base + 1; if (two) high[c + 1] = base + 1; if (y > 1) for (let q = 0; q < (two ? 4 : 2); q++) for (const r of [0, 1]) s.cell(c * 2 + q, at * 2 + r, E + 1 + i % 3, 2, at < y); } },
  eyes: (s) => { s.sky(0x30, 0x28, 0x16); for (let i = 0; i < 14; i++) { const x = Math.floor(rnd(i * 3 + 1) * 28), y = 5 + Math.floor(rnd(i * 3 + 2) * 15), open = s.t > i * 14 && mod(s.t + i * 31, 150) > 9; if (open) { const look = sin(s.t / 40 + i) > 0 ? 1 : 0; for (const e of [0, 3]) { s.cell(x + e, y, E + (look ? 1 : 3), 2, true); s.cell(x + e + 1, y, E + (look ? 3 : 1), 2, true); } } } },
  invaders: (s) => { s.sky(0x2a, 0x2a, 0x30); const dx = Math.round(3 * sin(s.t / 50)), y = 5 + Math.floor(s.t / 160) * 2; for (let i = 0; i < 6; i++) s.put(INV[s.t >> 5 & 1], (i % 3) * 11 + 1 + dx, y + (i > 2 ? 7 : 0), 2, true); for (let i = 0; i < 4; i++) s.cell(Math.floor(rnd(i + Math.floor(s.t / 60)) * 32), y + 12 + (s.t % 60) / 5 | 0, E + 3, 2, true); },
  confetti: (s) => { s.sky(0x24, 0x28, 0x2a); for (let i = 0; i < 46; i++) s.cell(Math.floor(mod(rnd(i) * 32 + 2 * sin(s.t / 14 + i), 32)), 4 + mod((s.t >> 2) + Math.floor(rnd(i + 80) * 60), 18), E + 1 + i % 3, 2, i % 4 === 0); },
  bees: (s) => { s.sky(0x0f, 0x28, 0x30); for (let i = 0; i < 9; i++) s.put(BEE, Math.round(16 + (8 + 5 * rnd(i)) * sin(s.t / (17 + i * 2) + i * 2)), Math.round(12 + 7 * sin(s.t / (13 + i) + i * 3)), 2, true); },
  bubbles: (s) => { s.sky(0x21, 0x2c, 0x30); for (let i = 0; i < 16; i++) { const x = Math.floor(rnd(i) * 30 + 1.5 * sin(s.t / 18 + i)), y = 22 - mod((s.t >> 2) + rnd(i + 40) * 50, 22) | 0; if (i & 1) s.cell(x, y, E + 1, 2, true); else for (const [a, b] of [[1, 0], [0, 1], [2, 1], [1, 2]]) s.cell(x + a, y + b, E + 1 + (a === 1 && !b) * 2, 2, i % 4 === 0); } },
  snake: (s) => { s.sky(0x2a, 0x1a, 0x30); for (let k = 0; k < 34; k++) { const p = s.t / 4 - k; if (p < 0) break; const q = mod(Math.floor(p), 92), [x, y] = q < 30 ? [q, 6] : q < 44 ? [30, 6 + q - 30] : q < 74 ? [30 - (q - 44), 20] : q < 88 ? [0, 20 - (q - 74)] : [0, 6]; for (const a of [0, 1]) for (const b of [0, 1]) s.cell(x + a, y + b, k < 2 ? E + 3 : E + 1 + (k >> 1 & 1), 2, true); } },
};
export function ufo(s) { s.sky(0x10, 0x2a, 0x28); const x = 8 + Math.round(2 * sin(s.t / 25)); if (s.t > s.T * 0.15 && s.t < s.T * 0.92) for (let y = 9; y < FLOOR; y++) for (let k = 0; k < 2; k++) s.cell(k ? 16 + (y >> 1) - 1 + 1 : 15 - (y >> 1) + 1, y, E + 3, 2, true); s.put(SAUCER, x, 4, 2, true); }

/** An effect that the artist invented for a word nobody had built in. d: { sprites, motion, count, ... } checked by the server. */
export function dream(s, d) {
  s.sky(...d.colors);
  const big = ["giant", "grow"].includes(d.motion), one = ["enter", "leave", "drop", "hat"].includes(d.motion), n = big || one ? 1 : d.count;
  for (let i = 0; i < n; i++) {
    const art = d.sprites[i % d.sprites.length], w = art[0].length, h = art.length, r = rnd(i * 7 + 1), q = rnd(i * 13 + 5), t = s.t; let x, y;
    switch (d.motion) {
      case "enter": x = Math.max(Math.min(W - w, 23), W - t / 4); y = FLOOR - h - (x > 23 ? Math.floor(t / 8) & 1 : 0); break;
      case "leave": x = Math.min(W - w, 23) + t / 4; y = FLOOR - h - (Math.floor(t / 8) & 1); break;
      case "hat": x = 16 - w / 2; y = Math.max(4, s.top - h + 1); break;
      case "drop": { const land = Math.max(4, s.top - h + 1); x = 16 - w / 2; y = Math.min(land, 4 - h + t * t / 60); if (y === land) { const f = t - Math.sqrt((land - 4 + h) * 60); if (f < 1.5) s.shake(); y = Math.max(4, land - Math.abs(3 * sin(f / 9)) * Math.max(0, 1 - f / 60)); } break; }
      case "chase": x = mod(t / 2.2 - i * (w + 3), W + n * (w + 3)) - w; y = FLOOR - h - (Math.floor(t / 6 + i) & 1) * 2; break;
      case "rise": x = r * (W - w) + 2 * sin(t / 20 + i); y = 22 - mod(t / 4 + q * 50, 22 + h); break;
      case "fly": x = i & 1 ? W - mod(t / 3.5 + q * 60, W + w * 2) : mod(t / 3.5 + q * 60, W + w * 2) - w; y = 4 + r * (17 - h); break;
      case "orbit": x = 16 - w / 2 + 13 * Math.cos(t / 22 + i * 2 * PI / n); y = 12 - h / 2 + 7 * sin(t / 22 + i * 2 * PI / n); break;
      case "bounce": x = mod(r * 60 + t / 5, 2 * (W - w)); if (x > W - w) x = 2 * (W - w) - x; y = FLOOR - h - Math.abs(sin(t / 19 + q * 6)) * 13; break;
      case "burst": { const f = mod(t, 100) / 100, a = i * 2 * PI / n + Math.floor(t / 100); x = 16 - w / 2 + 20 * f * Math.cos(a); y = 12 - h / 2 + 14 * f * sin(a); break; }
      case "march": x = mod(t / 5 + i * (w + 2), Math.max(W + w, n * (w + 2))) - w; y = FLOOR - h - (Math.floor(t / 10 + i) & 1); break;
      case "swarm": x = 16 - w / 2 + 14 * sin(t / (23 + i * 3) + i * 2); y = 12 - h / 2 + 8 * sin(t / (17 + i * 2) + i); break;
      case "pile": { const land = FLOOR - h - Math.floor(i / Math.max(1, Math.floor(W / w))) * h; x = (i % Math.max(1, Math.floor(W / w))) * w; y = Math.min(land, (t - i * 14) / 3 - h); if (land < 4) continue; break; }
      default: x = r * (W - w); y = mod(t / 4 + q * 50, 24 + h) - h + 2; // rain
    }
    if (big) { const k = d.motion === "grow" ? Math.min(20 / h, 32 / w, 0.3 + t / 45) : Math.min(3, 0.6 + t / 90), hh = h * k, ww = w * k, x0 = 16 - ww / 2 + 3 * sin(t / 30), y0 = 13 - hh / 2; for (let b = 0; b < hh; b++) for (let a = 0; a < ww; a++) { const c = art[Math.floor(b / k)]?.[Math.floor(a / k)]; if (c && c !== ".") s.cell(Math.round(x0 + a), Math.round(y0 + b), E + +c, 2, true); } }
    else s.put(art, Math.round(x), Math.round(y), 2, one || i % 3 !== 2);
  }
}
// ---- Colours ----
const LOW = [0x0f, 0x00, 0x10, 0x30], bright = (c) => (c & 15) > 13 || c === 0x1d ? 0 : (c & 15) === 13 ? (c >> 4 > 1 ? 1 : 0) : Math.min(3, (c >> 4) + (c >> 4 < 3 && (c & 15) === 0 ? 1 : 0)), ramp = (r) => (c) => r[bright(c)];
export const TINT = {
  gray: ramp(LOW), gameboy: ramp([0x09, 0x1a, 0x2a, 0x39]), virtualboy: ramp([0x0f, 0x06, 0x16, 0x26]), gold: ramp([0x07, 0x17, 0x28, 0x38]), ice: ramp([0x01, 0x11, 0x21, 0x31]),
  negative: (c) => { const b = 3 - bright(c), h = c & 15; return b === 3 ? 0x30 : b === 0 ? 0x0f : (h > 0 && h < 13 ? (h + 5) % 12 + 1 : 0) | b << 4; },
  night: (c) => { const b = bright(c); return b < 1 ? 0x0f : c - 16 < 0 ? 0x0f : c - 16; },
  rainbow: (c, n, i) => !i ? 0x0f : (((c & 15) + (n >> 5) + i) % 12 + 1) | (Math.max(1, bright(c)) << 4 & 0x30), acid: (c, n, i) => !i ? [0x0a, 0x09, 0x04, 0x03][n >> 5 & 3] : [0x2a, 0x24, 0x28, 0x2c, 0x25, 0x39][(i + (n >> 5)) % 6],
};
// ---- The camera: the console's own scroll registers and picture bank, so the whole screen moves at no cost ----
export const CAMERA = {
  quake: (t) => ({ x: Math.round(5 * sin(t * 1.9)), y: Math.round(3 + 3 * sin(t * 2.7)) }), roll: (t, T) => ({ y: mod(Math.round(240 * 3 * (t / T) ** 1.5), 240) }), dizzy: (t, T) => ({ x: Math.round(70 * sin(t / 24) * Math.min(1, (T - t) / 60)) }),
  drunk: (t) => ({ x: Math.round(12 * sin(t / 31)), y: Math.round(6 + 6 * sin(t / 19)) }), corrupt: () => ({ bank: 0 }), sideways: (t, T) => ({ x: Math.round(512 * (t / T)) }),
};

/** The whole chat is one bird. Slow on purpose: viewers see the stream some seconds late. */
export class Flappy {
  constructor(n, best) { Object.assign(this, { start: n, y: 11, v: 0, pipes: [], score: 0, best: best || 0, lives: 3, idle: 0, safe: 240, dead: 0, went: 0, flaps: 0, last: "", who: new Map() }); }
  /** Each flap lifts the bird a little and it always sinks slowly, so late flaps still help. In a big chat one flap counts for less. */
  flap(user) { if (this.dead) return; this.flaps++; this.last = user; this.who.set(user, this.went); let busy = 0; for (const t of this.who.values()) if (this.went - t < 600) busy++; this.v -= 0.13 / Math.max(1, busy ** 0.8); }
  /** One frame. Returns a sound, or "end". */
  step() {
    if (this.dead) return ++this.dead > 300 ? "end" : null;
    if (!this.flaps) { this.y = 11 + Math.sin(++this.idle / 30); if (this.idle > 2700) this.dead = 1; return null; } // it waits up to 45 seconds for the first flap
    this.went++; if (this.safe) this.safe--; let few = 0; for (const t of this.who.values()) if (this.went - t < 900) few++; const easy = few < 4; // slower for a small chat
    this.v = Math.max(-0.16, this.v + ((easy ? 0.012 : 0.02) - this.v) * 0.05); this.y += this.v; let out = null;
    if (this.y < 5) { this.y = 5; this.v = 0; }
    if (this.went % (easy ? 19 : 14) === 0) { for (const p of this.pipes) { p.x--; if (p.x === 2) { this.score++; out = "coin"; } } this.pipes = this.pipes.filter((p) => p.x > -5); if (!this.pipes.length || this.pipes.at(-1).x < 17) this.pipes.push({ x: 33, gap: 5 + Math.floor(rnd(this.went + 3) * 7) }); }
    const hit = this.y > 19.5 || this.pipes.some((p) => p.x < 9 && p.x + 4 > 4 && (this.y + 0.6 < p.gap || this.y + 2.6 > p.gap + 10));
    if (this.y > 19.5) this.y = 19.5;
    if (hit && this.safe && this.y >= 19.5) this.v = -0.06;
    if (hit && !this.safe) { out = "boom"; if (--this.lives <= 0) this.dead = 1; else { this.safe = 240; this.y = 10; this.v = -0.03; this.pipes = this.pipes.filter((p) => p.x > 16); } }
    if (this.score >= 50) this.dead = 1;
    return out;
  }
}
