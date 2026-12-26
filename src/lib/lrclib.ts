import { parseLrc, type LyricLine } from './lrc';
import type { Track } from './types';

export const LRCLIB_URL = 'https://lrclib.net';
const CLIENT = 'Warnada (https://warnada.github.io)';
const TIMEOUT_MS = 12_000;
const QUERY_MAX = 120;
const RESULTS_MAX = 20;
const BODY_MAX = 2_000_000;
const LRC_MAX = 40_000;
const LINES_MAX = 400;
const TEXT_MAX = 160;
/** Selisih durasi terbesar antara video dan versi liriknya. Lebih dari ini waktunya hampir pasti meleset. */
const DURATION_GAP_S = 30;
/** Bagian kata judul video yang harus ada di hasil, supaya lagu lain dari artis yang sama tidak ikut terpilih. */
const TITLE_MATCH = 0.75;
const RETRY_DEFAULT_S = 30;
const RETRY_MAX_S = 600;
const CACHE_MAX = 30;

/** Kurung yang isinya keterangan video, bukan bagian judul lagu. */
const NOISE = /[([{][^)\]}]*\b(?:official|video|audio|lyrics?|lirik|visuali[sz]er|mv|m\/v|hd|hq|4k|live|remaster(?:ed)?|performance|clip|klip)\b[^)\]}]*[)\]}]/gi;
const NOISE_TAIL = /\b(?:official\s+(?:music\s+|lyrics?\s+)?(?:video|audio|visuali[sz]er|mv)|(?:music|lyrics?)\s+video|video\s+(?:klip|clip|lirik)|lirik\s+lagu)\b/gi;
const FEAT = /[([]?\b(?:feat|ft)\b\.?\s+[^()[\]|-]+[)\]]?/gi;

const tidy = (s: string): string => s.replace(/[([{]\s*[)\]}]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—|:]+|[\s\-–—|:]+$/g, '');
export const cleanTitle = (title: string): string => tidy(title.replace(NOISE, ' ').replace(FEAT, ' ').replace(NOISE_TAIL, ' ').split(/\s[|｜]\s/)[0]) || tidy(title);
export const cleanChannel = (channel: string): string => tidy(channel.replace(/\s+-\s+Topic$/i, '').replace(/VEVO$/i, '').replace(/\b(?:official|channel)\b/gi, ' ')) || tidy(channel);

const words = (s: string): Set<string> => new Set(s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
const share = (need: Set<string>, have: Set<string>): number => (need.size ? [...need].filter((w) => have.has(w)).length / need.size : 0);

/** Judul "Artis - Lagu" sudah lengkap. Selain itu nama kanal ikut dicari dulu, lalu judulnya saja (kanal bisa milik label). */
export function lyricQueries(track: Pick<Track, 'title' | 'artist'>): string[] {
  const title = cleanTitle(track.title).slice(0, QUERY_MAX);
  if (/\s[-–—]\s/.test(title)) return [title];
  return [`${title} ${cleanChannel(track.artist)}`.slice(0, QUERY_MAX), title];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function toLines(lrc: string): LyricLine[] {
  const lines = parseLrc(lrc.slice(0, LRC_MAX)).slice(0, LINES_MAX).map((l) => ({ time: l.time, text: l.text.slice(0, TEXT_MAX) }));
  return lines.some((l) => l.text) ? lines : [];
}

/** Respons luar tidak tepercaya. Dipilih versi yang judul dan artisnya cocok dengan durasi terdekat ke video; tidak ada yang cocok = []. */
export function pickLyrics(raw: unknown, track: Pick<Track, 'title' | 'artist' | 'duration'>): LyricLine[] {
  if (!Array.isArray(raw)) return [];
  const title = words(cleanTitle(track.title)), known = words(`${track.title} ${track.artist}`);
  let best: { gap: number; lines: LyricLine[] } | null = null;
  for (const r of raw.slice(0, RESULTS_MAX) as unknown[]) {
    if (!isRecord(r) || typeof r.syncedLyrics !== 'string' || typeof r.trackName !== 'string' || typeof r.artistName !== 'string') continue;
    if (share(title, words(`${r.trackName} ${r.artistName}`)) < TITLE_MATCH || !share(words(r.artistName), known)) continue;
    const length = typeof r.duration === 'number' && r.duration > 0 ? r.duration : null;
    const gap = track.duration && length !== null ? Math.abs(length - track.duration) : DURATION_GAP_S;
    if (gap > DURATION_GAP_S || (best && gap >= best.gap)) continue;
    const lines = toLines(r.syncedLyrics);
    if (!lines.length || (track.duration && lines[lines.length - 1].time > track.duration + DURATION_GAP_S)) continue;
    best = { gap, lines };
  }
  return best?.lines ?? [];
}

let blockedUntil = 0;
const cache = new Map<string, LyricLine[]>();

async function search(q: string, signal: AbortSignal): Promise<unknown> {
  if (Date.now() < blockedUntil) throw new Error('LRCLIB meminta jeda');
  const stop = new AbortController(), abort = () => stop.abort();
  signal.addEventListener('abort', abort);
  const timer = setTimeout(abort, TIMEOUT_MS);
  try { return await request(q, stop.signal); } finally { clearTimeout(timer); signal.removeEventListener('abort', abort); }
}

async function request(q: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(`${LRCLIB_URL}/api/search?${new URLSearchParams({ q })}`, {
    headers: { 'Lrclib-Client': CLIENT }, credentials: 'omit', referrerPolicy: 'no-referrer', signal
  });
  if (res.status === 429 || res.status === 503) {
    const wait = Number(res.headers.get('retry-after'));
    blockedUntil = Date.now() + Math.min(RETRY_MAX_S, wait > 0 ? wait : RETRY_DEFAULT_S) * 1000;
  }
  if (!res.ok) throw new Error(`LRCLIB ${res.status}`);
  const body = await res.text();
  if (body.length > BODY_MAX) throw new Error('Respons LRCLIB terlalu besar');
  return JSON.parse(body) as unknown;
}

/** Lirik lagu YouTube. Hanya dipanggil saat pengguna menyalakan lirik. Disimpan di memori saja; kegagalan tidak disimpan supaya bisa dicoba lagi. */
export async function findLyrics(track: Track, signal: AbortSignal): Promise<LyricLine[]> {
  const hit = cache.get(track.id);
  if (hit) return hit;
  let lines: LyricLine[] = [];
  for (const q of lyricQueries(track)) {
    lines = pickLyrics(await search(q, signal), track);
    if (lines.length) break;
  }
  cache.set(track.id, lines);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  return lines;
}

export function forgetFoundLyrics(): void { cache.clear(); blockedUntil = 0; }
