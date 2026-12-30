import { Chat, dirty, showable, parseTwitch, parseRelay } from "./chat.mjs";
const ok = (name, v) => { console.log(v ? "ok  " : "FAIL", name); if (!v) process.exitCode = 1; };
let t = 1e6, live = true, out = [], drew = 0;
const chat = new Chat({ now: () => t, live: () => live, send: (m) => m.type !== "chat" && out.push(m), draw: async (ask) => { drew++; if (ask === "bad idea") throw new Error("refused"); return { name: ask.toUpperCase(), rows: [], line: "HI" }; } });
const m = (user, text, mod) => chat.message({ platform: "twitch", user, text, mod }), rest = () => new Promise((r) => setTimeout(r, 5)), go = (s) => { for (let i = 0; i < s * 4; i++) { t += 250; chat.tick(); } };
m("ann", "hello everyone"); m("ann", "!become a sad toaster"); await rest(); go(1);
ok("one wish goes straight on stage with the name", out.length === 1 && out[0].puppet.name === "SAD TOASTER" && out[0].user === "ANN");
m("ann", "!become a duck"); ok("the same viewer has to wait a minute", chat.queue.length === 0);
m("bob", "!become angry duck"); m("cat", "!turn into a wizard"); m("cat2", "!become wizard"); await rest(); ok("repeats of a waiting wish are dropped", chat.queue.length === 2);
go(10); ok("nothing changes before the turn is over", out.length === 1); go(35); ok("two waiting wishes start a vote", !!chat.vote);
m("a", "1"); m("b", "2"); m("c", "2"); m("c", "2"); m("d", "!2"); ok("one vote each", chat.tally().join() === "1,3"); go(21);
ok("the winner is shown", out.length === 2 && out[1].puppet.name === "WIZARD"); ok("the loser gets one more chance", chat.queue.length === 1);
m("mod", "!skip"); ok("viewers cannot skip", out.length === 2); m("mod", "!skip", true); ok("moderators can", out.at(-1).type === "back"); go(6); ok("the next one follows in five seconds", out.at(-1).puppet?.name === "ANGRY DUCK");
out = []; m("e", "!coins"); m("f", "!coins"); m("e", "!fire"); ok("effects cool down", out.length === 1 && out[0].order === "coins"); t += 2000; m("g", "!boom"); t += 7000; m("h", "!boom"); m("h2", "!nuke"); ok("flashes keep their distance", out.length === 2); t += 60000;
let n = drew; out.length = 0; m("x", "!become bad idea"); await rest(); { const no = out.find((o) => o.type === "nope"); ok("the stream hears about a refusal, without the wish", no && no.text.length <= 28 && no.tip.length <= 28 && !/bad idea/i.test(JSON.stringify(no))); }
{ const was = out.length; for (const why of ["Hateful dictator", "Contains a slur"]) chat.nope("x", "X", `refused: ${why}`); ok("hate gets no attention", out.length === was); }
 ok("a refused wish disappears", drew === n + 1 && chat.queue.length === 0 && /refused/.test(chat.note));
n = drew; m("y", "!become GHOST"); await rest(); ok("the cast needs no drawing", drew === n && chat.queue[0].puppet.who === "ghost");
for (let i = 0; i < 30; i++) m("raid" + i, "!become thing number " + i); await rest(); ok("a raid cannot run up the bill", chat.queue.length <= 12 && drew - n <= 2);
chat.command({ do: "block", id: chat.queue[1].id }); const gone = chat.blocked.size; ok("block works", gone === 1);
live = false; m("z", "!become ghost"); go(1); ok("nothing happens before the glitch", !chat.queue.some((q) => q.user === "Z")); live = true;
chat.command({ do: "on", value: false }); out = []; m("q", "!snow"); go(100); ok("off is off", out.length === 0);
const r = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
for (const s of ["a avttre", "a a v t t r e", "avttttre", "uvgyre on a horse", "crqb orne"].map(r)) ok("filter stops a bad one", dirty(s));
for (const s of ["a grape", "therapist", "a raccoon", "cocktail glass", "assassin", "class clown", "dickens", "peacock", "spicy taco", "a cook", "night knight", "document"]) ok(`filter allows ${s}`, !dirty(s));
ok("names are cleaned", showable("Night_Owl_88") === "NIGHT OWL 88" && showable("💀💀") === "A VIEWER" && showable(r("Avttre99".toLowerCase())) === "A VIEWER");
{ // games, chaos and inventions
  let now = 1e6, sent = [], made = 0, d = 0.5; const c = new Chat({ now: () => now, live: () => true, dice: () => d, send: (x) => x.type !== "chat" && sent.push(x), draw: async () => ({ name: "X" }), imagine: async (w) => { made++; return { title: w.toUpperCase(), say: "HI", big: "" }; }, reply: async () => ({ say: "NO." }) });
  const say = (u, x) => c.message({ platform: "kick", user: u, text: x }), run = (s) => { for (let i = 0; i < s * 4; i++) { now += 250; c.tick(); } };
  say("a", "!cheese"); await rest(); ok("an unknown word gets invented", made === 1 && sent.at(-1)?.dream.title === "CHEESE"); now += 60000; say("b", "!cheese"); ok("and is instant the next time", made === 1 && sent.at(-1).user === "B");
  now += 60000; say("a", "!discord"); say("a", "!constructor"); await rest(); ok("commands of other bots are left alone, odd words are safe", made === 2); now += 60000; say("a", r2("!avttre")); ok("bad words are not invented", c.ideas.length === 0);
  sent = []; say("p1", "!boss"); ok("boss starts", c.game?.k === "boss" && sent.some((x) => x.type === "boss")); let blows = 0; while (!c.game.over && blows < 500) { now += 1300; blows++; say("p1", "!hit"); } ok(`one player can win (${blows} hits)`, c.game.over === "CHAT WINS!"); run(9); ok("and the boss leaves", !c.game && sent.at(-1).boss === null);
  now += 90000; say("p1", "!boss"); run(80); ok("nobody hits: the boss wins", c.losses === 1); run(8); ok("game over", !c.game);
  sent = []; say("p1", "!flap"); ok("flap starts flappy", c.game?.k === "flappy"); for (let i = 0; i < 5; i++) { now += 500; say("p2", "flap"); } ok("flaps arrive", sent.filter((x) => x.type === "flap").length === 5 && c.mvp() === "P2"); c.command({ do: "bird", score: 7 }); ok("the record is kept", c.memory.best === 7 && !c.game);
  now += 60000; for (let i = 0; i < 180 && !c.melts; i++) { now += 1000; c.tick(); say("u" + (i % 30), ["!random", "!coins", "!hearts", "!spin", "!gold", "!bees"][i % 6]); } ok("a busy chat melts everything", c.melts === 1); sent = []; run(21); ok("the meltdown throws effects and ends", sent.length > 8 && c.chaos < 5);
  now += 60000; sent = []; say("BotRix", "!coins"); say("botrixoficial", "!boss"); ok("other bots cannot play", !sent.length && !c.game);
  now += 60000; say("z", "!ask are you real"); await rest(); ok("questions get answers", sent.at(-1).text === "NO."); now += 60000; d = 0.01; say("z", "!slots"); ok("jackpot", sent.at(-1).win === true);
}
{ // hate, combos, scenes, viewers' own commands and the idle RPG
  let now = 1e6, sent = [], asked = []; const memory = {}, c = new Chat({ memory, now: () => now, live: () => true, dice: () => 0.5, send: (x) => x.type !== "chat" && sent.push(x), draw: async () => ({ name: "X" }), imagine: async () => ({ title: "OK" }), reply: async () => ({ say: "NO." }),
    direct: async (w) => { asked.push(w); return { title: "A SCENE", sprites: {}, steps: [{ seconds: 3, show: [], do: ["quake"], big: /sneaky/.test(w) ? r2("avt") : "", say: "" }, { seconds: 3, show: [], do: ["nuke"], big: /sneaky/.test(w) ? r2("tre") : "", say: "" }] }; } });
  const say = (u, x, mod) => c.message({ platform: "kick", user: u, text: x, mod }), run = (s) => { for (let i = 0; i < s * 4; i++) { now += 250; c.tick(); } }, scene = () => sent.filter((x) => x.type === "scene" && x.scene);
  say("a", "!huge + spin, nuke"); ok("a combo plays in order", scene()[0]?.scene.steps.map((s) => s.do.join("+")).join() === "huge+spin,nuke"); say("b", "!gold rain then wobble"); ok("the next scene waits", scene().length === 1); run(20); ok("and then plays", scene().length === 2 && scene()[1].scene.steps.length === 2);
  run(20); say("a", "!spin faster please"); ok("one command with chatter stays one command", sent.at(-1).order === "spin");
  say("c", "!make doom is huge then nuke"); run(30); sent = []; say("d", "!doom"); ok("a viewer's own command", scene()[0]?.scene.title === "DOOM"); say("d", "!make doom is tiny then flip"); ok("nobody else can change it", memory.made.doom.scene.steps[0].do[0] === "huge"); say("d", "!forget doom"); ok("or delete it", !!memory.made.doom); for (const w of ["nuke", "boss", "join", "constructor"]) say("e" + w, `!make ${w} is huge then flip`); ok("built-in names stay", Object.keys(memory.made).join() === "doom"); say("m", "!forget doom", true); ok("moderators can delete it", !memory.made.doom);
  run(60); sent = []; say("e", "!scene a whale eats mario and explodes"); await rest(); run(2); ok("a described scene plays", asked.length === 1 && scene().length === 1); run(60); say("e", "!make whale = a whale eats mario"); await rest(); run(1); ok("and can become a command", !!memory.made.whale); say("f", "!frogs eat the entire moon"); await rest(); ok("a long wish becomes a scene", asked.length === 3);
  run(60); sent = []; say("g", "!scene something sneaky here"); await rest(); run(2); ok("a slur spread over two steps is refused", scene().length === 0);
  run(60); say("vhs", "!join knight"); say("bob", "!wizard"); ok("heroes join", c.rpg.party().length === 2 && c.state().rpg.show); run(300); ok(`they fight alone (floor ${memory.rpg.floor})`, memory.rpg.floor > 3 && c.state().rpg.show); say("x", "!coins"); ok("any command brings the show back", !c.state().rpg.show); say("vhs", "!sword"); ok("gold buys a sword", memory.rpg.heroes["kick:vhs"].sword === 1); say("nobody", "!sword"); ok("no hero, no sword", /JOIN FIRST/.test(c.rpg.last));
  const gold = memory.rpg.heroes["kick:bob"].gold; now += 3 * 3600e3; say("bob", "!join"); ok("heroes earn while away", memory.rpg.heroes["kick:bob"].gold > gold);
  say("bob", r2("!orpbzr n avttre")); sent = []; say("bob", "!hearts"); ok("a slur and that viewer is out, hero and all", !sent.length && c.blocked.has("kick:bob") && !c.rpg.has("kick:bob")); say("z", r2("lbh avttre")); say("z", "!hearts"); ok("also in ordinary chat", !sent.length); say(r2("avttreybire"), "!hearts"); ok("and in a name", !sent.length); say("y", "i hate this boss, kill it"); say("y", "!hearts"); ok("harmless talk is fine", sent.length === 1); c.command({ do: "pardon" }); ok("the streamer can forgive", c.blocked.size === 0);
}
function r2(s) { return s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)); }
ok("Twitch", (() => { const p = parseTwitch("@badges=moderator/1;display-name=Ann;mod=1 :ann!ann@ann.tmi.twitch.tv PRIVMSG #x :!become a: duck"); return p.user === "Ann" && p.mod && p.text === "!become a: duck"; })());
ok("Kick", parseRelay({ event: "App\\Events\\ChatMessageEvent", data: JSON.stringify({ content: "!coins", sender: { username: "k", identity: { badges: [{ type: "moderator" }] } } }) }).mod);
ok("YouTube is left out", parseRelay({ event: "yt.action", data: "{}" }) === null);
