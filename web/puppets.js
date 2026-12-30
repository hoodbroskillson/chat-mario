// Puppets: pictures of up to 24 x 20 blocks, three colours, with a mouth that opens and eyes that blink.
// Mario, Luigi and the ? block are read from your own cartridge file while it runs. The drawn characters are in cast.js.
import { DRAWN } from "./cast.js";
const bank = (chr, table, ids) => { // tiles two across, as rows of 0 to 3
  const rows = [];
  for (let j = 0; j < ids.length; j += 2) for (let y = 0; y < 8; y++) rows.push([ids[j], ids[j + 1]].map((t) => { const a = table * 4096 + t * 16 + y; let s = ""; for (let b = 7; b >= 0; b--) s += (chr[a] >> b & 1) | (chr[a + 8] >> b & 1) << 1; return s; }).join(""));
  return rows;
};
const holes = (rows) => rows.map((r) => r.replace(/0/g, ".")), set = (rows, x, y, s) => { rows[y] = rows[y].slice(0, x) + s + rows[y].slice(x + s.length); };
export const NAMES = ["mario", "luigi", ...Object.keys(DRAWN)];
export function cast(chr) {
  const man = holes(bank(chr, 0, [0, 1, 2, 3, 4, 5]).slice(0, 19));
  for (let y = 12; y < 19; y++) man[y] = man[y].slice(0, 12) + "....";
  set(man, 8, 4, "23"); set(man, 8, 5, "23");
  const plumber = { mouth: [8, 10, 5], eyes: [[9, 4]], rows: man };
  const box = [0x53, 0x54, 0x55, 0x56];
  return { mario: { name: "MARIO", colors: [0x16, 0x37, 0x07], voice: "normal", ...plumber }, luigi: { name: "LUIGI", colors: [0x2a, 0x37, 0x09], voice: "high", ...plumber },
    box: { name: "???", colors: [0x27, 0x30, 0x17], voice: "robot", mouth: [5, 12, 6], eyes: [], rows: holes(bank(chr, 1, box)) },
    ...Object.fromEntries(Object.entries(DRAWN).map(([k, p]) => [k, { name: k.toUpperCase(), ...p }])) };
}
/** The puppet at one moment: rows of ".0123". */
export function pose(p, open, blink) {
  const rows = p.rows.map((r) => [...r]), H = rows.length, [mx, my, mw] = p.mouth;
  if (blink) for (const [x, y] of p.eyes) for (const dy of [0, 1]) if (rows[y + dy]) { const side = [rows[y + dy][x - 1], rows[y + dy][x + 1]].find((c) => c && c !== "." && c !== "0"); rows[y + dy][x] = dy ? "0" : side || "2"; }
  if (open) {
    for (let k = 0; k < open; k++) if (my + k < H - 1) for (let i = 0; i < mw; i++) if (!((open > 1) && (k === 0 || k === open - 1) && (i === 0 || i === mw - 1) && mw > 4 && k) && rows[my + k][mx + i] !== undefined) rows[my + k][mx + i] = "0";
    if (open === 3 && my + 2 < H - 1) for (let i = 2; i < mw - 1; i++) if (rows[my + 2][mx + i] !== undefined) rows[my + 2][mx + i] = p.colors[0] === 0x30 ? "2" : "1"; // tongue
  }
  return rows;
}
