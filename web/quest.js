// The idle RPG on the NES screen: heroes on the left, the monster on the right, all in the cartridge's own blocks.
import { E, W, FLOOR } from "./effects.js";
import { pose } from "./puppets.js";
// 1 skin or white, 2 blue or orange, 3 gold or red, depending on the palette of the class.
const HEROES = {
  knight: { pal: 3, rows: ["..33..", ".1111.", ".1001.", ".1111.", "221113", "22111.", ".1..1."] },
  wizard: { pal: 2, rows: ["...2..", "..22..", "222222", ".1010.", ".11113", ".22223", ".2222."] },
  archer: { pal: 2, rows: [".3333.", ".3113.", ".1010.", ".1111.", "33333.", ".333.2", ".1..1."] },
  healer: { pal: 3, rows: [".1111.", ".1221.", ".2020.", ".2222.", "113311", "133331", ".1331."] },
};
const TIPS = ["TYPE !JOIN TO FIGHT", "!SWORD AND !ARMOR COST GOLD", "!SPECIAL IS YOUR BIG MOVE", "HEROES FIGHT WHILE YOU CHILL", "!JOIN WIZARD OR ANY CLASS", "OR TYPE ! AND ANY WORD"];
export function drawRpg({ cell, text, mid, put, pal, n }, r, cast, s) {
  const f = r.foe, p = cast[f.who] || cast.ghost, id = `${r.floor} ${f.name}`, beat = n % 60;
  if (s.foeId !== id) { s.foeId = id; s.foeAt = n; } if (s.foeHp !== f.hp) { s.foeHp = f.hp; s.foeHit = n; }
  pal.splice(1, 3, ...(n - s.foeHit < 4 ? [0x30, 0x30, 0x10] : p.colors)); pal.splice(5, 3, ...[[0x27, 0x17, 0x07], [0x2a, 0x1a, 0x09], [0x10, 0x00, 0x13], [0x28, 0x16, 0x06]][Math.floor((r.floor - 1) / 5) % 4]); pal.splice(9, 3, 0x37, 0x21, 0x28);
  text("FLOOR", 3, 2); text(String(r.floor), 3, 3); text("BEST", 10, 2); text(String(r.best), 10, 3); text("HEROES", 16, 2); text(String(r.size), 16, 3); text("CHAOS", 24, 2); const c = Math.round((s.stats?.chaos || 0) / 100 * 6); for (let i = 0; i < 6; i++) cell(24 + i, 3, i < c ? E + 1 + (i > 1) + (i > 3) : 0x28, 3, true);
  const rows = pose(p, beat > 45 ? 2 : 0, n % 210 < 8), H = Math.min(17, rows.length), w = Math.min(16, rows[0].length), from = rows[0].length - w >> 1, rise = Math.max(0, 9 - (n - s.foeAt >> 1)) * 2, lunge = beat > 45 && beat < 54 ? 1 : 0;
  for (let y = 0; y < H; y++) { const Y = FLOOR - H + y + rise; if (Y < FLOOR) for (let x = 0; x < w; x++) { const k = rows[rows.length - H + y][x + from]; if (k !== ".") cell(W - w + x - lunge, Y, E + +k, 0, true); } }
  r.heroes.forEach((h, i) => {
    const look = HEROES[h.c] || HEROES.knight, x = 2 + i % 2 * 7, y = 5 + (i >> 1) * 9, hit = (n + i * 10) % 60, down = !h.hp;
    if (down) put(["..11..", ".1111.", ".1111.", ".1111."], x, y + 3, 3, true); else put(look.rows, x + (hit < 8 ? 1 : 0), y, look.pal, true);
    for (let k = 0; k < 6; k++) cell(x + k, y + 7, k < Math.ceil(h.hp * 6) ? E + (h.hp < 0.35 ? 3 : 1) : 0x28, 3, true);
    if (!down && hit >= 8 && hit < 24) { const X = x + 6 + Math.round((hit - 8) * (W - w - x - 6) / 16); if (X < W - w + 2) cell(X, y + 4, h.c === "knight" ? 0x28 : h.c === "archer" ? 0x28 : E + 1, 2); }
  });
  for (let x = 0; x < W; x++) cell(x, FLOOR, [0xb4, 0xb5][x & 1], 1, true), cell(x, FLOOR + 1, [0xb6, 0xb7][x & 1], 1, true);
  if (f.boss && n >> 4 & 1) text("BOSS", 26, 4);
  mid(f.name.slice(0, 28), 24); const k = Math.ceil(28 * f.hp / f.max); for (let i = 0; i < 28; i++) cell(2 + i, 25, i < k ? E + (k < 9 ? 3 : 2) : 0x28, 3, true);
  if (s.rpgLast !== r.last) { s.rpgLast = r.last; s.rpgAt = n; }
  const news = r.last && n - (s.rpgAt ?? -999) < 200; mid(news ? r.last.replace(/[^A-Z0-9 !.-]/g, " ").slice(0, 32) : TIPS[Math.floor(n / 240) % TIPS.length], 27);
}
