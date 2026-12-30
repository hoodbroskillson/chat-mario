# Chat Mario

Your Twitch chat controls an unmodified Super Mario Bros. live. A glitch in World 1-2 makes the game run controller input as code. From then on the controller port carries every picture and sound, and whatever chat types happens on screen.

By [hoodbroskillson](https://github.com/hoodbroskillson) ([@LazyChillZone](https://x.com/LazyChillZone)) and Claude. It runs in an emulator, not on a real console.

## Set it up

You need Windows, macOS or Linux, [Node.js](https://nodejs.org) 22 or newer, Chrome, and your own `Super Mario Bros. (World)` game file. The game is not included, and we cannot tell you where to get it. It has only been tried on Windows.

1. Download this repository (green **Code** button, **Download ZIP**) and unpack it, or `git clone` it.
2. Put your `.nes` file in the folder.
3. On Windows double-click `Start Mic Mario.cmd`. Elsewhere run `npm start`.
4. On the page that opens, type your Twitch channel. No login or password is needed, it only reads chat.
5. Press **START**. The glitch comes after 58 seconds. "Skip to the glitch" takes up to half a minute the first time and is instant later.
6. In OBS add a **Browser** source with the address `http://localhost:8795/stage`, 1920 wide and 1080 high, and tick "Control audio via OBS". Use `/stage?chat` to keep the lower right free for a chat box, or 1080 x 1920 for a vertical stream.

In Streamlabs Desktop, `node streamlabs.mjs setup` makes a "Mic Mario" scene for you.

Keep the Chrome tab open while you stream: the game runs in it. "Restart from power-on" lets viewers see the glitch happen.

### Letting chat invent things

`!become`, `!scene`, `!ask` and unknown words are drawn or written by an AI. For that you need [Claude Code](https://claude.com/claude-code) or Codex installed and signed in on the same computer. **It uses your account's allowance**, up to three effects or scenes, two drawings and one answer at the same time. Without it, all built-in effects, combos and games still work.

What protects your allowance (`guard.mjs`):

- With Streamlabs Desktop, only you can use the AI while the stream is off. "Let chat use the AI while I am offline" changes that. Without Streamlabs the program cannot know, so press "AI: ON" or close the page when you stop.
- "AI: OFF" on the control page stops all AI use at once. Built-in commands, games and saved characters go on.
- When ten new viewers ask for the AI within a minute (thirty after a raid), it is for five minutes only for people who have been here for three.
- Every third attempt to give the AI orders costs that viewer five minutes of it, then ten, and so on. Web addresses and "follow somebody else" never reach it; three of those cost five minutes.
- The control page counts requests and, with Codex, tokens. There is no hard limit, so look at it now and then.

### Kick

Kick has no simple public way to read chat, so it needs a helper program of your own. Put its address in `config.json` as `"kickRelay": "http://localhost:8788"`. It has to answer `GET /kick?since=N` with `{"seq": 12, "status": "live", "events": [{"event": "ChatMessageEvent", "data": "{\"content\": \"!nuke\", \"sender\": {\"username\": \"someone\"}}"}]}`: the events after number N. `since=-1` only asks for the newest number.

### YouTube

The same helper can pass on YouTube live chat: add `"youtube": "live"` (or `"offline"`) to its answer, and events `{"event": "yt.action", "data": "..."}` with one action from YouTube's own chat page (`addChatItemAction`) as text. `"youtube": false` in `config.json` ignores YouTube.

### Before you go live

- Strangers decide what is on your screen. There is a hate filter and the AI has rules, but **no filter is perfect**. Keep a hand on "Skip and block" and "Pause chat".
- Turn on your platform's own chat filter as well. This one does not cover a chat box on your stream.
- Some effects flash. Warn viewers with photosensitive epilepsy.
- The game and its characters belong to Nintendo. Whether you may stream this is between you, them and your platform.

## Chat control

- `!become a sad toaster` draws a new character. `1` or `2` votes when two are waiting and at least nine people play.
- Any of the built-in effects in `web/commands.js` (`!ufo !melt !huge !clones !tornado !blackhole !nuke !corrupt !roll !gameboy !tetris` and so on, with nicknames).
- `!` and any other word, or `!imagine a cheese storm`: the artist invents an effect in about 5 seconds. Single words are kept in `kept.json` and work instantly from then on. Delete a line there to forget one.
- Combos: `!huge spin then nuke`. Words side by side happen together, `then` or a comma means afterwards (up to six steps). Typed effects that viewers invented work in it too.
- `!scene a cow falls on mario and explodes` (or four and more words after an unknown command): the artist writes a scene of two to six steps in about 6 seconds (`scene.txt`).
- `!make doom is huge then nuke` (or a description) saves a new command, `!doom`. It belongs to its maker, ten each. `!forget doom` deletes it (its maker or a moderator).
- Idle RPG (`rpg.mjs`, `web/quest.js`): `!join knight` (or wizard, archer, healer). One party climbs floors by itself, once a second, with a boss on every fifth. `!hero`, `!sword`, `!armor`, `!special`. It is off until you press "Idle RPG" on the control page, or you or a moderator type `!rpg on` (`!rpg off` hides it again). It fills the screen after 40 seconds without a command, or for 20 seconds after `!rpg`. Heroes are kept in `kept.json` and earn gold for up to 8 hours while their viewer is away.
- `!flappy`, then `!flap`: the whole chat is one bird. It sinks slowly because viewers see the stream late. The record is kept.
- `!fight shrek vs a sad toaster`: both are drawn, then `1` or `2` hits for a side. One name fights whoever is on stage, no name brings two old friends. A fight takes at most half a minute, and fights and new characters take turns. The winner takes the stage. Drawings are kept in `kept.json`, so asking again is instant; a skipped one is forgotten.
- Chat goal: 50 commands together unlock a big show, then the goal grows. Follows, subs and raids fill it faster.
- `!clip` saves the last seconds (see below).
- `!boss`, then `!hit`: 75 seconds, its health grows with the number of players.
- `!ask` a question, `!8ball`, `!slots`, `!random`, `!chaos`.
- Several commands in one message are played one by one, the first five. A command that a game blocks is kept and comes right after it.
- Commands fill the chaos meter. When it is full there is a 20 second meltdown. It fills more slowly when many people play.
- Moderators: `!skip`. On the control page: "Stop all effects", skip, block, pause.

Common commands of other bots (`!discord`, `!lurk`, `!uptime` ...) are ignored: the list is `BOTS` in `chat.mjs`.

- Settings are in `config.json`, made by the control page: `twitch`, `rom` (path of the game file), `kickRelay`, `kickRelayStart` (a program that starts the helper). `MIC_TWITCH`, `MIC_ROM`, `MIC_RELAY` and `MIC_NO_CHAT=1` go first.
- A drawing takes about 9 seconds and stays for at least 10. One wish per viewer per 12 seconds (5 while five or fewer people play), twelve waiting, at most three drawn ahead. One invented effect per viewer per 10 seconds (4 in a small chat), one question per 8 seconds. An effect per viewer every second. At least 8 seconds between flashes that chat asks for.
- Hate: `filter.mjs` looks at every message, name, wish, drawing and AI answer for slurs (also spelled with numbers, gaps, stars, foreign letters or backwards), hate symbols and hostility towards groups of people. The first time a viewer is ignored for five minutes, the second time locked out with everything they made, until "Let ... back in" on the control page. The message is written to `logs/` so that a mistake of the filter can be found. When the artist refuses two wishes of one viewer as hidden hate, that also costs five minutes, and four cost the evening; after the first it looks more closely at what that viewer asks. The artist refuses hidden hate, sexual requests, politics and anything mean about real people as a second check. Friendly cartoons of real people are fine, and known characters come out as off-brand parodies. No filter is perfect: keep a hand on "Skip and block". It covers this game only, not a chat box or alerts from other programs on the stream.
- Wishes come from strangers, so Codex runs with its tools, connected apps and personal settings switched off, and an answer that used any tool is thrown away.

## Follows, subs and raids

Twitch announces subs, gift subs, bits and raids in chat, so they work without a login. Twitch does **not** announce follows there, so those are not seen. Kick subs, gifts, hosts and follows are understood if your helper program passes them on. A raid brings a boss with the raider's name. The buttons under "See how it looks" show each one.

## When nobody types

After 40 quiet seconds the show goes on by itself: old characters come back, two of them fight, Mario complains. This uses no AI, and it stops as soon as somebody's wish is ready. "Quiet-time fun" on the control page switches it off.

## Clips

Fights, boss wins, raids, goals, meltdowns and records are saved by themselves, at most one a minute. "CLIP THAT!" and `!clip` save one at any time. They land in `Videos/Chat Mario` (`"clips"` in `config.json` changes that) and are never uploaded. You need [ffmpeg](https://ffmpeg.org).

- Streaming with Streamlabs Desktop on Windows: the clip is your whole stream, with your voice, as long as the replay time in its settings (normally 20 seconds). The instant replay is started and stopped for you.
- Otherwise: the game alone, 25 seconds.

Put `"record": true` in `config.json` and Streamlabs also records every stream from start to end, into its own recording folder.

"Share to X" opens a post with the text written and, on Windows, copies the video, so Ctrl+V should attach it. If not, "Show file" lets you drag it in. You press Post yourself.

## After a stream

`node report.mjs` sums up the newest evening in `logs/` (or give it a file): what viewers asked for, what was refused, votes, waiting times, stutters and crashes. Sessions less than 15 minutes apart are read together. Viewers are numbers there, not names. Chat messages that are not commands are only counted, except those stopped as hate. Nothing leaves your computer except the wishes, which go to the AI you use.

## How it works

- The strip under the picture is read from the emulated console: the address its processor is at (in RAM, so not the game's own code), the bytes there, and the bytes coming in through the controller port.
- `web/effects.js` effects, colours, camera and flappy. The camera is the console's own scroll position and picture bank.
- Player: the 474-byte program of smb1-live-ace. Each frame it reads 424 bytes from the controller port: 226 sound samples (13.6 kHz, 7 bits) and up to 144 changed tiles.
- `web/live.js` picture and sound per frame, `web/stage.js` pictures from the cartridge's own tiles and the talking, `web/puppets.js` characters, `web/band.js` music and effects (four original tunes).
- `!become` asks Claude Code or Codex on this PC for a drawing (`artist.mjs`, `artist.txt`, `dream.txt` for effects, `ask.txt` for answers). It uses that account's allowance. With Codex, drawings use its default model and everything else the quicker `gpt-6-luna` (`MIC_CODEX_MODEL` changes that). `MIC_ARTIST=claude`, `quick` or `codex` forces one.

## Checks

- `node filter-check.mjs` hate filter, `node chat-check.mjs` chat rules, combos, scenes and the RPG.
- `node check.mjs ROM OUTFOLDER` plays a made-up chat through the real engine and stops if the NES program crashes. `sheet.png` shows every command.

Emulator only. Not tested on a console.

## Credits

- **Made by** hoodbroskillson and Claude (Anthropic's AI, in Claude Code): idea and direction by hoodbroskillson, code by Claude. The font, the drawn characters and the music are original too.
- **Emulator** (`web/ace.wasm`): [RatNES](https://github.com/mikolalysenko/ratnes) by Mikola Lysenko, MIT ([license](web/RatNES-LICENSE.txt)), wrapped for the browser by us.
- **Route to the glitch** (`web/route.rnm`, button presses only): the `mario-3416` run that comes with RatNES. The first half of its World 1-1 is HappyLee's [TASVideos #1715](https://tasvideos.org/1715M), its second half comes from an unnamed player's movie, and the mushroom in 1-2 was found with MrWint's [smb-opt](https://github.com/MrWint/smb-opt).

## License

[MIT](LICENSE) for our own work. The emulator and the route have the license named above.

There is no game file here, and nothing copied from it: bring your own. Mario, the letters and the blocks on screen are read from your cartridge file while it runs. Not affiliated with Nintendo.
