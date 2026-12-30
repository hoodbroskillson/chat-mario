// Saves the last seconds as a video on this computer. Nothing is ever uploaded.
// While you stream with Streamlabs, a clip is your whole stream (its instant replay). Otherwise it is the game alone, made with ffmpeg.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, statfsSync, rmSync, createReadStream } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, delimiter, resolve } from "node:path";
const zz = (ms) => new Promise((r) => setTimeout(r, ms)), WIN = process.platform === "win32", SECONDS = 25, RATE = "39375000/655171";
const onPath = (name) => { for (const d of (process.env.PATH || "").split(delimiter)) { const p = join(d, name + (WIN ? ".exe" : "")); if (d && existsSync(p)) return p; } };
const run = (exe, args, input) => new Promise((ok, bad) => { const p = spawn(exe, args, { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] }); let e = ""; p.stderr.on("data", (b) => e = (e + b).slice(-400)); p.on("error", bad); p.on("close", (c) => c ? bad(new Error(e.trim() || `stopped with ${c}`)) : ok()); p.stdin.on("error", () => {}); const gone = new Promise((r) => p.once("close", r)); if (!input) return p.stdin.end(); (async () => { for (const b of input) if (!p.stdin.write(b)) await Promise.race([new Promise((r) => p.stdin.once("drain", r)), gone]); p.stdin.end(); })(); });
/** Where Streamlabs puts its videos. */
const replayFolders = () => { const l = new Set(); try { for (const m of readFileSync(join(process.env.APPDATA || "", "slobs-client", "basic.ini"), "utf8").matchAll(/^(?:Rec)?FilePath=(.+)$/gm)) l.add(resolve(m[1].trim().replace(/\\\\/g, "\\"))); } catch {} return [...l].filter((d) => existsSync(d)); };
export class Clips {
  /** streamlabs(): the open connection, or nothing. changed(): the list is different. saved(clip): one more. */
  constructor({ dir = join(homedir(), "Videos", "Chat Mario"), streamlabs = () => null, log = () => {}, changed = () => {}, saved = () => {}, palette, ffmpeg = process.env.MIC_FFMPEG || onPath("ffmpeg") }) {
    Object.assign(this, { dir, streamlabs, log, changed, saved, ffmpeg, frames: [], list: [], busy: 0, line: Promise.resolve(), last: 0, autos: 0, note: "", auto: true, ours: false, record: false, taping: "" });
    this.pal = Buffer.alloc(1024); for (let i = 0; i < 256; i++) { const k = (i & 63) * 3; this.pal.set([palette[k + 2], palette[k + 1], palette[k], 255], i * 4); }
    try { this.list = JSON.parse(readFileSync(join(dir, "clips.json"), "utf8")).filter((c) => /^[\w-]+\.mp4$/.test(c.file) && existsSync(join(dir, c.file))); } catch {}
  }
  state() { return { type: "clips", auto: this.auto, saving: this.busy, recording: this.taping, note: this.note, list: this.list.slice(-12).reverse() }; }
  /** Every frame that goes to the stream passes here. */
  frame(b, live) { if (!this.ffmpeg) return; if (!live) { if (this.frames.length) this.frames = []; return; } this.frames.push(b); if (this.frames.length > SECONDS * 60 + 120) this.frames.splice(0, 120); }
  /** The instant replay runs only while you are live. */
  async stream(status) {
    const sl = this.streamlabs(); if (!sl?.open || this.asking) return; this.asking = true;
    try {
      if (status === "live" && !this.replaying) { const on = (await sl.call("StreamingService", "getModel")).replayBufferStatus; if (on === "offline") { await sl.call("StreamingService", "startReplayBuffer"); this.ours = true; } this.replaying = true; this.since = Date.now(); }
      if (status === "offline" && this.replaying) { this.replaying = false; if (this.ours) { this.ours = false; await sl.call("StreamingService", "stopReplayBuffer"); } }
    } catch (x) { console.log("Clips: Streamlabs' instant replay did not start.", x.message); if (status === "live") this.replaying = false; }
    this.asking = false;
  }
  /** With "record" in config.json, Streamlabs records the whole stream: on when you go live, off when you stop. If you stop it yourself, it stays off. */
  async tape(status) {
    const sl = this.streamlabs(); if (!this.record || !sl?.open || this.taped || !["live", "offline"].includes(status) || (status === "live") === !!this.taping || (status === "live" && this.gave)) return; this.taped = true;
    try {
      const now = async () => (await sl.call("StreamingService", "getModel")).recordingStatus, on = await now();
      if (status === "live") {
        const f = statfsSync(homedir()); if (f.bavail * f.bsize < 10e9) { this.gave = true; throw new Error("the disk is nearly full."); }
        if (on === "offline") { await sl.call("StreamingService", "toggleRecording"); await zz(2500); if (await now() !== "recording") throw new Error("Streamlabs did not start it."); }
        this.taping = "on"; this.log("recording", { on: true }); console.log("Recording the whole stream.");
      } else { this.taping = ""; if (on === "recording") await sl.call("StreamingService", "toggleRecording"); this.log("recording", { on: false }); console.log("The recording is saved."); }
    } catch (x) { console.log("Recording:", x.message); this.log("recordfailed", { error: String(x.message).slice(0, 160) }); }
    if (status === "offline") this.gave = false; this.taped = false; this.changed();
  }
  /** Highlights wait for the best part to be over and keep some distance. A viewer or you can always ask. */
  want({ why, text, user }) {
    const now = Date.now(), asked = why === "viewer" || why === "you"; if (!asked && (!this.auto || (this.streamlabs()?.open && !this.replaying) || now - this.last < 60000 || this.autos >= 60)) return false; if (why === "viewer" && now - this.last < 15000) return false;
    this.last = now; if (!asked) this.autos++; this.busy++; this.changed();
    this.line = this.line.then(() => zz(Math.max(0, (asked ? 1500 : 5000) - (Date.now() - now)))).then(() => this.save(why, text)).then((c) => { this.note = ""; this.list.push(c); this.keep(); this.log("clipped", { why, kind: c.kind }); this.saved({ ...c, user }); }, (x) => { this.note = `No clip: ${x.message.slice(0, 160)}`; console.log(this.note); this.log("clipfailed", { why, error: x.message.slice(0, 160) }); }).then(() => { this.busy--; this.changed(); });
    return true;
  }
  keep() { writeFileSync(join(this.dir, "clips.json"), JSON.stringify(this.list.slice(-300), null, 1)); }
  async save(why, text) {
    mkdirSync(this.dir, { recursive: true }); const f = statfsSync(this.dir); if (f.bavail * f.bsize < 3e9) throw new Error("the disk is nearly full.");
    const at = Date.now(), id = new Date(at).toLocaleString("sv").replace(/\D/g, "-") + "-" + why, file = `${id}.mp4`, to = join(this.dir, file); let kind = "stream";
    try { if (!(this.replaying && this.streamlabs()?.open)) throw new Error("not streaming"); await this.replay(to); }
    catch (x) { if (this.replaying) console.log("Clips: the replay did not work, saving the game alone.", x.message); kind = "game"; await this.game(to); }
    return { id, file, at, why, text, kind };
  }
  async replay(to) {
    const from = Date.now() - 1500, look = () => replayFolders().flatMap((d) => readdirSync(d).filter((n) => /\.(?:mp4|mkv|mov)$/i.test(n)).map((n) => { const p = join(d, n), s = statSync(p); return { p, size: s.size, born: s.birthtimeMs }; })).filter((x) => x.born >= from).sort((a, b) => b.born - a.born)[0];
    await this.streamlabs().call("StreamingService", "saveReplay"); let was = -1, got;
    for (let i = 0; i < 40; i++) { await zz(400); got = look(); if (got && got.size > 50000 && got.size === was) break; was = got?.size ?? -1; got = null; }
    if (!got) throw new Error("Streamlabs saved no file.");
    if (!this.ffmpeg) throw new Error(`ffmpeg is missing, so the clip stays where Streamlabs put it: ${got.p}`);
    await run(this.ffmpeg, ["-v", "error", "-y", "-i", got.p, "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy", "-movflags", "+faststart", to]); // a plain MP4, as X likes it
    if (statSync(to).size > got.size * 0.5) rmSync(got.p); // the same video under a better name
  }
  async game(to) {
    if (!this.ffmpeg) throw new Error("ffmpeg is needed for that (ffmpeg.org)."); const l = this.frames.slice(-SECONDS * 60); if (l.length < 120) throw new Error("the game has to run past the glitch first.");
    const start = (b) => { const n = b.readUInt32LE(0); return 4 + n + (4 - n % 4) % 4; }, sound = join(tmpdir(), `chat-mario-${process.pid}.pcm`), pal = this.pal; writeFileSync(sound, Buffer.concat(l.map((b) => b.subarray(start(b) + 61440))));
    try { await run(this.ffmpeg, ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "pal8", "-s", "256x240", "-r", RATE, "-i", "-", "-f", "s16le", "-ar", "48000", "-ac", "1", "-i", sound, "-vf", "scale=1440:1080:flags=neighbor,format=yuv420p", "-af", "volume=1.8", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-threads", "3", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", to], (function* () { for (const b of l) { const s = start(b); yield b.subarray(s, s + 61440); yield pal; } })()); }
    finally { rmSync(sound, { force: true }); }
  }
  find(id) { const c = this.list.find((x) => x.id === id); return c && existsSync(join(this.dir, c.file)) ? { ...c, path: join(this.dir, c.file) } : null; }
  /** Puts the file itself on the clipboard, so that Ctrl+V in a new post attaches it. */
  async copy(id) { const c = this.find(id); if (!c) throw new Error("That clip is gone."); if (!WIN) return false; process.env.CHAT_MARIO_CLIP = c.path; await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-STA", "-Command", "Set-Clipboard -LiteralPath $env:CHAT_MARIO_CLIP"]); return true; }
  show(id) { const c = this.find(id); if (!c) throw new Error("That clip is gone."); const [e, a] = WIN ? ["explorer.exe", ["/select,", c.path]] : process.platform === "darwin" ? ["open", ["-R", c.path]] : ["xdg-open", [this.dir]]; spawn(e, a, { stdio: "ignore", detached: true }).on("error", () => {}).unref(); }
  /** The video for the control page, in the pieces that a player asks for. */
  serve(id, req, res) {
    const c = this.find(id); if (!c) { res.writeHead(404); return res.end(); } const size = statSync(c.path).size, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ""), a = m ? +m[1] : 0, z = m && m[2] ? Math.min(+m[2], size - 1) : size - 1; if (a > z) { res.writeHead(416, { "content-range": `bytes */${size}` }); return res.end(); }
    res.writeHead(m ? 206 : 200, { "content-type": "video/mp4", "content-length": z - a + 1, "accept-ranges": "bytes", "cache-control": "no-store", "x-content-type-options": "nosniff", ...(m ? { "content-range": `bytes ${a}-${z}/${size}` } : {}) }); createReadStream(c.path, { start: a, end: z }).on("error", () => res.destroy()).pipe(res);
  }
}
