import type { SongMood } from './scene';
import { WEATHERS, type Weather } from './sky';
import type { Track } from './types';

/** Kata irama di judul: remix dan koplo tetap ramai walau liriknya sedih. */
const BEAT_WORDS: readonly (readonly [SongMood, RegExp])[] = [
  ['electro', /\b(?:dj|remix|edm|techno|trance|dugem|breakbeat|funkot|jedag|electro(?:nic)?|dubstep)\b/i],
  ['hype', /\b(?:koplo|metal|punk|semangat)\b/i]
];
/** Kata perasaan di judul. Bisa menipu ("Asal Kau Bahagia" lagu sedih), jadi kalah dari liriknya. */
const FEELING_WORDS: readonly (readonly [SongMood, RegExp])[] = [
  ['sad', /\b(?:galau|sedih|patah hati|nangis|menangis|tangis(?:an)?|air mata|kecewa|perpisahan|perceraian|terluka|luka|lara|perih|sad|heart ?break|broken|tears|cry(?:ing)?|lonely)\b/i],
  ['happy', /\b(?:ceria|bahagia|gembira|happy|sunshine)\b/i],
  ['calm', /\b(?:akustik|acoustic|santai|tenang|chill|relax(?:ing)?|lullaby|lo-?fi|jazz|cafe|kafe)\b/i]
];

/** Topik YouTube yang menandakan suasana. Pop dan "Music of Asia" ada di hampir semua lagu Indonesia, jadi tidak berarti apa-apa. */
const TOPIC_MOOD: readonly (readonly [string, SongMood])[] = [
  ['Electronic_music', 'electro'], ['Rock_music', 'hype'], ['Hip_hop_music', 'hype'], ['Jazz', 'calm'], ['Classical_music', 'calm'], ['Soul_music', 'calm']
];

const LYRIC_WORDS = {
  sad: /\b(?:sedih|kesedihan|luka(?:ku|mu)?|terluka|melukai(?:ku)?|sakit(?:nya)?|perih|pedih|tangis(?:ku|an)?|nangis|menangis|air ?mata(?:ku)?|kecewa|patah|hancur|pergi|tinggalkan|ditinggal(?:kan)?|meninggalkan(?:ku)?|berpisah|perpisahan|kehilangan|hilang|sendiri(?:an)?|sepi|sunyi|menyesal|penyesalan|merelakan|relakan|rindu(?:ku)?|kangen|duka|lara|pilu|hampa|rapuh|lelah|kenangan|kenang|(?:me)?lupakan(?:ku|mu)?|berakhir|usai|dusta|khianat(?:i)?|bohong|selingkuh|maaf(?:kan)?|tersiksa|menderita|menyakiti(?:ku|mu)?|cry(?:ing)?|cried|tears?|lonely|alone|broken|broke|hurts?|pain|goodbye|gone|miss(?:ing)? you|sorry|sad|lost|leave|leaving|without you|heartbreak|forget)\b/i,
  happy: /\b(?:bahagia(?:ku|nya)?|senang|gembira|ceria|tersenyum|senyum(?:mu|an)?|tertawa|tawa(?:mu)?|canda|indah(?:nya)?|cerah|mentari|pelangi|menari|bernyanyi|jatuh (?:cinta|hati)|terpesona|pesona(?:mu)?|cantik|manis(?:nya)?|asyik|asik|joget|bergoyang|goyang|happy|smil(?:e|ing)|sunshine|danc(?:e|ing)|laugh(?:ing)?|beautiful|joy|party|clap)\b/i,
  hype: /\b(?:semangat|bangkit|berjuang|perjuangan|juang|menang|pemenang|juara|taklukkan|melawan|lawan|api|membara|berani|menyerah|teriak(?:kan)?|merdeka|garuda|pahlawan|legenda|berkibar|jaya|pantang|tegak|kuat|bertahan|jump|fight(?:er)?|fire|burn(?:ing)?|rock|champions?|loud(?:er)?|scream|surviv(?:e|or)|strong(?:er)?|power|glory|rival|win)\b/i
} as const;
type LyricMood = keyof typeof LYRIC_WORDS;
/** "Tak bahagia" bukan ceria. */
const NEGATED = /\b(?:tak|tidak|tiada|bukan|jangan|not|no|never|don't)\s+(?:lagi\s+|akan\s+|pernah\s+)?(?:bahagia|senang|gembira|ceria|indah|tersenyum|happy|menangis|nangis|sedih|cry|pergi|sad)\w*/gi;

/** Baris berbeda yang memuat kata suasana, dan jarak minimal ke suasana kedua. Kurang dari itu dianggap tidak tahu. */
const LINES_MIN = 3;
const LEAD_MIN = 1.5;

const firstMatch = (list: typeof BEAT_WORDS, title: string): SongMood | undefined => list.find(([, words]) => words.test(title))?.[0];

/** Topik dari YouTube berupa URL Wikipedia; hanya nama halamannya yang dibaca. */
export function moodOfTopics(urls: unknown): SongMood | undefined {
  if (!Array.isArray(urls)) return undefined;
  const topics = new Set(urls.map((u) => (typeof u === 'string' ? u.slice(u.lastIndexOf('/') + 1) : '')));
  return TOPIC_MOOD.find(([topic]) => topics.has(topic))?.[1];
}

/** Baris yang diulang (reff) dihitung sekali, supaya satu kalimat tidak menentukan seluruh lagu. */
export function moodOfLyrics(lines: readonly { text: string }[]): SongMood | null {
  const unique = [...new Set(lines.map((l) => l.text.toLowerCase().replace(NEGATED, ' ')))];
  const ranked = (Object.keys(LYRIC_WORDS) as LyricMood[])
    .map((mood) => ({ mood, n: unique.filter((text) => LYRIC_WORDS[mood].test(text)).length }))
    .sort((a, b) => b.n - a.n);
  return ranked[0].n >= LINES_MIN && ranked[0].n >= ranked[1].n * LEAD_MIN ? ranked[0].mood : null;
}

/** Tebakan suasana; null = tidak ada petunjuk. Urutan: irama, lirik, kata perasaan di judul, lalu genre (rock bisa berisi balada). */
export function guessMood(track: Pick<Track, 'title' | 'topicMood'>, fromLyrics?: SongMood | null): SongMood | null {
  if (track.topicMood === 'electro') return 'electro';
  return firstMatch(BEAT_WORDS, track.title) ?? fromLyrics ?? firstMatch(FEELING_WORDS, track.title) ?? track.topicMood ?? null;
}

export const MOOD_WEATHER: Record<SongMood, Weather> = { sad: 'rain', happy: 'sunny', hype: 'sunset', calm: 'meadow', electro: 'aurora' };
/** Tanpa petunjuk, langitnya tenang. Dua pilihan supaya daftar lagu tidak seragam; lagu yang sama selalu mendapat langit yang sama. */
const UNKNOWN_WEATHER: readonly Weather[] = WEATHERS.filter((w) => w === 'dusk' || w === 'meadow');

export function weatherOfMood(mood: SongMood | null, id: string): Weather {
  if (mood) return MOOD_WEATHER[mood];
  let hash = 0;
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return UNKNOWN_WEATHER[hash % UNKNOWN_WEATHER.length];
}
