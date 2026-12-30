// Finds your own game file: MIC_ROM, "rom" in config.json, or any .nes file in this folder or the one above it.
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { config } from "./config.mjs";
const SHA1 = "facee9c577a5262dbe33ac4930bb0b58c8c037f7"; // Super Mario Bros. (World), without the 16 byte header
export const right = (b) => b.length >= 40976 && b.subarray(0, 4).toString("latin1") === "NES\x1a" && createHash("sha1").update(b.subarray(16)).digest("hex") === SHA1;
let found;
export async function rom() {
  if (found) return found; const here = fileURLToPath(new URL(".", import.meta.url)), set = process.env.MIC_ROM || config.rom, list = set ? [set] : []; let seen = 0;
  if (!set) for (const d of [here, join(here, "..")]) for (const f of await readdir(d).catch(() => [])) if (/\.nes$/i.test(f)) list.push(join(d, f));
  for (const f of list) { const b = await readFile(f).catch(() => null); if (!b) continue; seen++; if (right(b)) return found = b; }
  throw new Error(seen ? "The .nes file that was found is not the right version. It has to be Super Mario Bros. (World)." : "No game file found. Put your own Super Mario Bros. (World) .nes file in the Chat Mario folder and press Start again.");
}
