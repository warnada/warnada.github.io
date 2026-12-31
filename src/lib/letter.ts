import { SKY, weatherOf, type Weather } from './sky';
import { GENRES, type Genre, type Track } from './types';
import { videoIdOf, YOUTUBE_ID_PREFIX } from './youtube';

/** Kiriman langit: semua isinya ada di link, tanpa server. */
export interface Letter {
  trackId: string;
  /** suasana langit pengirim, sekaligus genre lagu Jamendo (API tidak memberitahukannya) */
  genre: Genre;
  from: string;
  message: string;
}

export const FROM_MAX = 24;
export const MESSAGE_MAX = 80;
/** Isi sah terpanjang (emoji semua) jauh di bawah ini; lebih dari itu pasti bukan buatan Warnada. */
const HASH_MAX = 4000;
const MARK = 'langit';
const VERSION = '1';
const JAMENDO_ID = /^jm-\d{1,12}$/;
/** Lagu contoh bawaan versi lama: suratnya masih sah, tetapi lagunya sudah tidak ada. */
const REMOVED_ID = /^(?!jm-|yt-)[a-z0-9-]{1,64}$/;
/** Karakter kontrol dan pembalik arah tulisan: bisa menyamarkan isi pesan. */
// eslint-disable-next-line no-control-regex
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g;

export type LetterSource = Track['source'] | 'removed';
const sourceOf = (id: string): LetterSource | null =>
  id.startsWith(YOUTUBE_ID_PREFIX) ? (videoIdOf(id) ? 'youtube' : null) : JAMENDO_ID.test(id) ? 'jamendo' : REMOVED_ID.test(id) ? 'removed' : null;

export function cleanText(v: string, max: number): string {
  return [...v.replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
}

/** Setelah tanda # supaya nama dan pesan tidak terkirim ke server hosting. Genre di akhir: link yang terpotong pasti ketahuan. */
export function letterHash(l: Letter): string {
  const q = new URLSearchParams({ [MARK]: VERSION });
  const from = cleanText(l.from, FROM_MAX), message = cleanText(l.message, MESSAGE_MAX);
  if (from) q.set('dari', from);
  if (message) q.set('pesan', message);
  q.set('lagu', l.trackId);
  q.set('genre', l.genre);
  return `#${q}`;
}

export const isLetterHash = (hash: string): boolean => hash.startsWith(`#${MARK}=`);

/** Isi link tidak tepercaya. null = rusak atau terpotong. */
export function parseLetter(hash: string): Letter | null {
  if (!isLetterHash(hash) || hash.length > HASH_MAX) return null;
  const q = new URLSearchParams(hash.slice(1));
  const trackId = q.get('lagu') ?? '', genre = GENRES.find((g) => g === q.get('genre'));
  if (q.get(MARK) !== VERSION || !genre || !sourceOf(trackId)) return null;
  return { trackId, genre, from: cleanText(q.get('dari') ?? '', FROM_MAX), message: cleanText(q.get('pesan') ?? '', MESSAGE_MAX) };
}

export const letterSource = (l: Letter): LetterSource => sourceOf(l.trackId) ?? 'removed';
/** Langit yang dilihat pengirim. Bisa dihitung sebelum data lagunya datang. */
export const letterWeather = (l: Letter): Weather => weatherOf({ id: l.trackId, genre: l.genre, source: letterSource(l) === 'youtube' ? 'youtube' : 'jamendo' });

const skyName = (w: Weather) => `langit ${SKY[w].label.toLowerCase()}`;
export const senderLine = (l: Letter): string => `${l.from || 'Seseorang'} mengirim ${skyName(letterWeather(l))}`;
/** Teks pengantar di aplikasi chat. Pesannya sengaja tidak disebut, supaya dibaca di suratnya. */
export const shareText = (l: Letter): string => `${cleanText(l.from, FROM_MAX) || 'Aku'} mengirim ${skyName(letterWeather(l))} untukmu di Warnada`;
