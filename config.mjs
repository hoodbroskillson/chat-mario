// Settings of this computer, in config.json (not in git). The control page writes the Twitch channel there.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const FILE = process.env.MIC_CONFIG || fileURLToPath(new URL("config.json", import.meta.url));
export const config = (() => { try { return JSON.parse(readFileSync(FILE, "utf8")); } catch (x) { if (x.code !== "ENOENT") console.log("config.json could not be read:", x.message); return {}; } })();
/** A channel name, also from a pasted address. Empty when it cannot be one. */
export const channelName = (t) => { const n = String(t || "").trim().toLowerCase().replace(/^.*twitch\.tv\//, "").replace(/^[@#]/, "").replace(/[/?].*$/, ""); return /^[a-z0-9_]{2,25}$/.test(n) ? n : ""; };
export const keep = (change) => { Object.assign(config, change); writeFileSync(FILE, JSON.stringify(config, null, 2) + "\n"); };
