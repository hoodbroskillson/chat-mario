# Chat Mario (folder and scene are still called Mic Mario)

Twitch and Kick chat control an unmodified Super Mario Bros. live. A glitch in World 1-2 makes the game run controller input as code. From then on the controller port carries every picture and sound.

By [hoodbroskillson](https://github.com/hoodbroskillson) ([@LazyChillZone](https://x.com/LazyChillZone)) and Claude.

1. Double-click `Start Mic Mario.cmd` (needs Node and Chrome) and press START.
2. In Streamlabs Desktop pick the "Mic Mario" scene (made once with `node streamlabs.mjs setup`).
3. "Restart from power-on" on stream lets people see the glitch happen.

The game file is expected at `../Super Mario Bros. (World).nes` (or set `MIC_ROM`).

## Chat control

- `!become a sad toaster` draws a new character. `1` or `2` votes when two are waiting.
- Any of the built-in effects in `web/commands.js` (`!ufo !melt !huge !clones !tornado !blackhole !nuke !corrupt !roll !gameboy !tetris` and so on, with nicknames).
- `!` and any other word, or `!imagine a cheese storm`: the artist invents an effect in about 8 seconds. Single words are kept in `kept.json` and work instantly from then on. Delete a line there to forget one.
- Combos: `!huge spin then nuke`. Words side by side happen together, `then` or a comma means afterwards (up to six steps). Typed effects that viewers invented work in it too.
- `!scene a cow falls on mario and explodes` (or four and more words after an unknown command): the artist writes a scene of two to six steps in about 10 seconds (`scene.txt`).
- `!make doom is huge then nuke` (or a description) saves a new command, `!doom`. It belongs to its maker, ten each. `!forget doom` deletes it (its maker or a moderator).
- Idle RPG (`rpg.mjs`, `web/quest.js`): `!join knight` (or wizard, archer, healer). One party climbs floors by itself, once a second, with a boss on every fifth. `!hero`, `!sword`, `!armor`, `!special`. It fills the screen after 40 seconds without a command, or for 20 seconds after `!rpg`. Heroes are kept in `kept.json` and earn gold for up to 8 hours while their viewer is away.
- `!flappy`, then `!flap`: the whole chat is one bird. It sinks slowly because viewers see the stream late. The record is kept.
- `!boss`, then `!hit`: 75 seconds, its health grows with the number of players.
- `!ask` a question, `!8ball`, `!slots`, `!random`, `!chaos`.
- Commands fill the chaos meter. When it is full there is a 20 second meltdown. It fills more slowly when many people play.
- Moderators: `!skip`. On the control page: "Stop all effects", skip, block, pause.

Common commands of other bots (`!discord`, `!lurk`, `!uptime` ...) are ignored: the list is `BOTS` in `chat.mjs`.

- `chat.mjs` reads Twitch without a login and gets Kick from the multichat's own helper (`Documents/Start Kick Relay.bat`, started if it is not running). `MIC_TWITCH`, `MIC_RELAY` and `MIC_NO_CHAT=1` change that.
- One wish per viewer per minute, twelve waiting, at most two drawn ahead. One invented effect per viewer per 45 seconds, one question per 40 seconds. An effect per viewer every 4 seconds. At least 8 seconds between flashes that chat asks for.
- Hate: `filter.mjs` looks at every message, name, wish, drawing and AI answer for slurs (also spelled with numbers, gaps, stars, foreign letters or backwards), hate symbols and hostility towards groups of people. Whoever sends some is locked out of the game with everything they made, until "Let ... back in" on the control page. The artist refuses hidden hate, sexual and mean real-person requests as a second check. No filter is perfect: keep a hand on "Skip and block". It covers this game only, not a chat box or alerts from other programs on the stream.
- Wishes come from strangers, so Codex runs with its tools, connected apps and personal settings switched off, and an answer that used any tool is thrown away.

## After a stream

`node report.mjs` sums up the newest session in `logs/` (or give it a file): what viewers asked for, what was refused, votes, waiting times, stutters and crashes. Viewers are numbers there, not names. Chat messages that are not commands are only counted.

## How it works

- The strip under the picture is read from the emulated console: the address its processor is at (in RAM, so not the game's own code), the bytes there, and the bytes coming in through the controller port.
- `web/effects.js` effects, colours, camera and flappy. The camera is the console's own scroll position and picture bank.
- Player: the 474-byte program of smb1-live-ace. Each frame it reads 424 bytes from the controller port: 226 sound samples (13.6 kHz, 7 bits) and up to 144 changed tiles.
- `web/live.js` picture and sound per frame, `web/stage.js` pictures from the cartridge's own tiles and the talking, `web/puppets.js` characters, `web/band.js` music and effects (four original tunes).
- `!become` asks Claude Code or Codex on this PC for a drawing (`artist.mjs`, `artist.txt`, `dream.txt` for effects, `ask.txt` for answers). It uses that account's allowance. `MIC_ARTIST=claude` or `codex` forces one.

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
