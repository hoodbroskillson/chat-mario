// Keeps hate off the screen. Everything a viewer types, every name and everything the AI answers goes through here.
// The words are turned round by 13 letters so that this file can be opened on stream.
const rot = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)), list = (s) => rot(s.trim()).split(/\s+/);
// Hate, looked for even across spaces and inside other words.
const SOLID = list(`avttre avttn avttre avttr atten avoore snttbg uvgyre ubybpnhfg genaal furznyr fjnfgvxn xhxyhk juvgrcbjre juvgrcevqr juvgrfhcerz ergneq gbjryurnq enturnq mvccreurnq cbepuzbaxrl whatyrohaal jrgonpx fhouhzna hagrezrafpu fvrturvy tnfpunzore tnfgurwrj arbanmv enpvnyubyljne tergercynpr zbatbybvq xaerrteb`);
// Hate, looked for inside a single word.
const INSIDE = list(`anmv avtt sntt snttb tblvz xnssve ornare fdhnj erqfxva unysoerrq`);
// Hate as a whole word.
const EXACT = new Set(list(`snt sntf snttl xlxr xlxrf xvxr xvxrf fcvp fcvpf fcvpx puvax puvaxf puvaxl tbbx tbbxf pbba pbbaf cnxv cnxvf wnc wncf qlxr qlxrf gebba gebbaf arteb artebrf artre artref avoon avoonf avxxre avxxn atte attn xxx urvy ervpu nelna pbbyvr avc avcf jbt jbtf tbycbb urror ulzvr yvzcjevfg tenaq_jvmneq ylapu ylapuvat`));
// Not hate, but not for this screen either.
const RUDE_SOLID = list(`cbeabt puvyqcbea crqbcuvy zbyrfg xvyylbhefrys xvyyzlfrys`);
const RUDE = new Set(list(`ent encr encrq encvat encvfg crqb crqbf ybyv cbea cbeab nahf cravf qvpx pbpx chffl phag intvan grfgvpyr obbof gvgf ahqr anxrq frk frkl qvyqb phz wvmm fhvpvqr vfvf orurnq juber fyhg erncr`).filter((w) => w !== rot("ent") && w !== rot("erncr")));
// Hostility towards a group of people, in any wording.
const GROUP = /\b(?:jews?|jewish|blacks|(?:black|brown|white|asian|gay|trans|african|native|disabled) (?:people|persons?|m[ae]n|guys?|wom[ae]n|girls?|boys?|kids?|folks?|lives)|africans?|muslims?|islam|arabs?|mexicans?|asians?|chinese|indians?|immigrants?|migrants?|refugees?|gays?|lesbians?|lgbtq?|trans(?:gender|sexual)?s?|homosexuals?|women|disabled|hispanics?|latin[oa]s?|whites|christians?|hindus?|sikhs?|palestinians?|israelis?|roma|gypsies|foreigners?)\b/;
const HOSTILE = /\b(?:kill(?:ing|ed|s)?|gas(?:sed|sing)?|hang(?:ed|ing)?|hate[sd]?|burn(?:ed|ing)?|shoot(?:ing)?|exterminat\w*|eradicat\w*|deport\w*|genocide|enslave\w*|slaves?|slavery|whip(?:ped|ping)?|die|death|dead|murder\w*|inferior|vermin|rats?|roach(?:es)?|cockroach(?:es)?|parasites?|apes?|monkeys?|gorillas?|animals?|savages?|criminals?|terrorists?|disgusting|dirty|filthy|stupid|dumb|lazy|cancer|disease|plague|ban all|get out|go home|cotton|watermelon|fried chicken|oven|camp)\b/;
const LOOKS = { а: "a", е: "e", о: "o", р: "p", с: "c", х: "x", у: "y", і: "i", ї: "i", ј: "j", ѕ: "s", ԁ: "d", ո: "n", п: "n", г: "r", т: "t", м: "m", к: "k", н: "h", в: "b", ɡ: "g", ι: "i", ο: "o", α: "a", ε: "e", ν: "v", ρ: "p", τ: "t", υ: "u", κ: "k", η: "n", ø: "o", ł: "l", đ: "d", ß: "ss", æ: "ae", œ: "oe", ı: "i", ɴ: "n", ɪ: "i", ɢ: "g", ᴇ: "e", ʀ: "r", ᴀ: "a", "🅰": "a", "🅱": "b", "🅾": "o" };
export const plain = (t) => [...String(t).normalize("NFKD").toLowerCase().normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "")].map((c) => LOOKS[c] ?? c).join("");
const leet = (t, one) => t.replace(/vv/g, "w").replace(/[01345678@$€!|(]/g, (c) => ({ 0: "o", 1: one, 3: "e", 4: "a", 5: "s", 6: "g", 7: "t", 8: "b", "@": "a", $: "s", "€": "e", "!": one, "|": one, "(": "c" }[c])).replace(/9/g, "g");
const short = (w) => w.replace(/(.)\1+/g, "$1"), HATE = [...SOLID, ...INSIDE, ...[...EXACT].filter((w) => w.length > 3)].map(short), SHORT = { s: SOLID.map(short), i: INSIDE.map(short) };
// Ordinary words and names that contain or equal something above.
const HARMLESS = /\b(?:nigeri(?:a|ans?)|snigger(?:s|ed|ing)?|niggl(?:es?|ed|ing|y)|(?:fire|flame) retardants?|maine coons?|coon ?(?:dogs?|hounds?)|spic and span|chinks? in (?:the|his|her|my|your|their) armou?r|(?:david|loretta|kelly|jane|merrill|jennifer|ross) lynch|(?:robert|steve) reich)\b/g;
/** Years, scores and other plain numbers are numbers, not letters: "in 1963" is no slur. Digits that sit between single letters or next to a mix of letters and digits still count as letters. */
const numbers = (t) => { const w = t.split(/\s+/), odd = (x) => x !== undefined && (/^[^a-z0-9]*[a-z0-9][^a-z0-9]*$/.test(x) || (/[a-z]/.test(x) && /\d/.test(x) && !/^\W*\d+(?:s|st|nd|rd|th|k|am|pm|x)\W*$/.test(x))); return w.map((x, i) => /^\W*\d[\d.,:]*\d(?:s|st|nd|rd|th|k|am|pm|x)?\W*$/.test(x) && !odd(w[i - 1]) && !odd(w[i + 1]) ? " " : x).join(" "); };
const turned = (s) => [...s].reverse().join("");
function check(text, solidList, solidShort, exact, inside = [], insideShort = []) {
  const base = numbers(plain(text).replace(HARMLESS, " "));
  for (const t of [leet(base, "i"), leet(base, "l")]) {
    const words = t.split(/[^a-z]+/).filter(Boolean), solid = words.join(""), once = short(solid), single = words.filter((w) => w.length === 1).join("");
    if (solidList.some((w) => solid.includes(w)) || solidShort.some((w) => w.length > 4 && once.includes(w))) return true;
    if (words.some((w) => exact.has(w) || (/(.)\1\1/.test(w) && exact.has(short(w))) || inside.some((x) => w.includes(x)) || insideShort.some((x) => x.length > 4 && short(w).includes(x)))) return true;
    if (single.length > 2 && ([...exact].some((w) => single.includes(w)) || inside.some((w) => single.includes(w)))) return true;
  }
  return false;
}
/** Slurs and hate symbols. */
export function slur(text) {
  const t = plain(text);
  if (/(?:^|\D)14\D{0,3}88(?:\D|$)/.test(t) || /(?:^|\D)13\s*(?:\/|percent|do)\s*5[02]/.test(t) || /[卐卍]/u.test(String(text)) || /ϟϟ/u.test(String(text)) || (/(?:^|\D)88(?:\D|$)/.test(t) && /\b(?:hh|heil|white|14|sieg)\b/.test(t))) return true;
  if (check(text, SOLID, SHORT.s, EXACT, INSIDE, SHORT.i)) return true;
  const back = turned(t.replace(/[^a-z0-9]/g, "")); if (SOLID.some((w) => w.length > 4 && leet(back, "i").includes(w))) return true;
  for (const w of t.split(/\s+/)) if (/[a-z][*#?_.~^-]+[a-z]/.test(w) && w.length < 14) { const re = new RegExp(`^${w.replace(/[^a-z*#?_.~^-]/g, "").replace(/[*#?_.~^-]/g, "[a-z]?")}s?$`); if (HATE.some((h) => re.test(h)) || [...SOLID, ...EXACT].some((h) => h.length > 3 && re.test(h))) return true; }
  return false;
}
/** Slurs, hate symbols and hostility towards a group. Whoever sends this to the game is out. */
export function hateful(text) { const s = plain(text).replace(/[^a-z0-9]+/g, " ").replace(/\b(?:african|asian|indian|chinese|mexican) (?:animals?|elephants?|tigers?|lions?|dragons?|food|restaurants?)\b/g, " "); return slur(text) || (GROUP.test(s) && HOSTILE.test(s)); }
/** Web addresses, and sending viewers to another channel, server or shop. */
const SITE = /https?:|\bwww\.|\b(?!polka)[a-z0-9_-]{2,}\s*[\[(]?\s*\bdot\b\s*[\])]?\s*(?:com|net|org|tv|gg|io|xyz|ru|co|shop)\b|[a-z0-9_-]{2,}\.(?:com|net|org|tv|gg|io|xyz|ru|shop|store|site|online|link|ly|info|biz|cc|vip|bet|casino|co)\b|\b[a-z0-9_-]{2,}\.[a-z]{2,6}\/\w|\b(?:twitch|kick|youtube|discord) (?:tv|com|gg)\b/;
const PROMO = /\b(?:follow|subscribe(?: to)?|sub to|watch|check out|go to|visit|join|raid)\b.{0,24}\b(?:my|our|his|her|their)\s+(?:\w+\s+)?(?:streams?|channel|twitch|kick|youtube|discord|server|insta\w*|tiktok|telegram|onlyfans)\b|\b(?:follow|subscribe to|sub to|watch|find|add)\s+(?:me|us|@?\w+)\s+(?:on|at)\s+(?:twitch|kick|youtube|discord|insta\w*|tiktok|telegram|x|twitter|snapchat)\b|\b(?:follow|subscribe to|sub to)\s+(?:@\w+|\w+\s+instead)\b|\b(?:free|cheap|buy|get)\s+(?:followers|viewers|views|subs|nitro|robux|v-?bucks|crypto|bitcoins?)\b|\bonlyfans\b/;
export const advert = (text) => { const t = plain(text); return SITE.test(t) || PROMO.test(t.replace(/\s+/g, " ")); };
export const dirty = (text) => advert(text) || hateful(text) || check(text, RUDE_SOLID, RUDE_SOLID.map(short), RUDE);
export const showable = (name) => { const n = plain(name).toUpperCase().replace(/[^A-Z0-9 -]/g, " ").replace(/\s+/g, " ").trim().slice(0, 16); return !n || dirty(name) || dirty(n) ? "A VIEWER" : n; };

/** Does a drawing look like a hooked cross? It looks the same after a quarter turn, but not in a mirror. */
export function hooked(rows) {
  for (const on of [(c) => c !== "." && c !== undefined, ...["0", "1", "2", "3"].map((k) => (c) => c === k)]) {
    const ys = rows.map((r, y) => [...r].some(on) ? y : -1).filter((y) => y >= 0), xs = [...rows[0]].map((_, x) => rows.some((r) => on(r[x])) ? x : -1).filter((x) => x >= 0); if (!ys.length) continue;
    const x0 = xs[0], y0 = ys[0], w = xs.at(-1) - x0 + 1, h = ys.at(-1) - y0 + 1; if (Math.min(w, h) < 5 || Math.max(w, h) / Math.min(w, h) > 1.35) continue;
    const N = 15, g = (x, y) => on(rows[y0 + Math.floor((y + 0.5) * h / N)][x0 + Math.floor((x + 0.5) * w / N)]); let turn = 0, mirror = 0, ink = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = g(x, y); ink += a; turn += a === g(N - 1 - y, x); mirror += a === g(N - 1 - x, y); }
    const all = N * N; if (turn / all > 0.86 && mirror / all < 0.8 && ink / all > 0.25 && ink / all < 0.8) return true;
  }
  return false;
}
