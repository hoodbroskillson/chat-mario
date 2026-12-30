// One line per event, on this computer only. The file appears with the first event that is worth keeping.
import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
export class Log {
  constructor(dir = fileURLToPath(new URL("logs", import.meta.url))) { this.dir = dir; }
  add(what, data = {}) {
    try { if (!this.file) { if (what === "stream") return; mkdirSync(this.dir, { recursive: true }); this.file = join(this.dir, `${new Date().toLocaleString("sv").replace(" ", "_").replaceAll(":", "-")}.jsonl`); } appendFileSync(this.file, JSON.stringify({ t: Date.now(), what, ...data }) + "\n"); }
    catch (x) { if (!this.bad) console.log("The log could not be written:", x.message); this.bad = true; } // never stops the show
  }
}
