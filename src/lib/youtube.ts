import { SONG_MOODS } from './scene';
import type { Track } from './types';

export const YOUTUBE_ID_PREFIX = 'yt-';
/** Kebijakan YouTube: metadata video tidak boleh disimpan lebih dari 30 hari tanpa diperbarui. */
export const YOUTUBE_MAX_AGE_MS = 30 * 24 * 3600 * 1000;
export const YOUTUBE_TERMS_URL = 'https://www.youtube.com/t/terms';
export const GOOGLE_PRIVACY_URL = 'https://policies.google.com/privacy';
/** Batas wajar durasi video (YouTube membatasi unggahan 12 jam). */
export const MAX_DURATION_S = 24 * 3600;
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const PATH_WITH_ID = /^\/(?:shorts|embed|live|v)\/([^/]+)/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && !!v.trim() && v.length <= 200;
export const isVideoId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{11}$/.test(v);
export const isYoutube = (t: Pick<Track, 'source'> | undefined): boolean => t?.source === 'youtube';
/** at = detik mulai; di bawah satu detik diabaikan. */
export const watchUrl = (videoId: string, at = 0) => `https://www.youtube.com/watch?v=${videoId}${at >= 1 ? `&t=${Math.floor(at)}s` : ''}`;
export const thumbUrl = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
/** ID video dari ID lagu ("yt-xxxxxxxxxxx"); null bila bukan lagu YouTube. */
export const videoIdOf = (trackId: string): string | null => {
  const id = trackId.startsWith(YOUTUBE_ID_PREFIX) ? trackId.slice(YOUTUBE_ID_PREFIX.length) : null;
  return isVideoId(id) ? id : null;
};

/** Lagu YouTube di koleksi, yang terbaru ditambahkan di depan. */
export const youtubeTracks = (tracks: Track[]): Track[] => tracks.filter(isYoutube).sort((a, b) => (b.fetchedAt ?? 0) - (a.fetchedAt ?? 0));

export type ParsedLink = { ok: true; videoId: string } | { ok: false; reason: 'invalid' | 'playlist' };

/** Baca ID video dari link yang ditempel. Domain lain ditolak walau bentuknya mirip. */
export function parseYoutubeLink(input: string): ParsedLink {
  const raw = input.trim();
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return { ok: false, reason: 'invalid' }; }
  const short = url.hostname === 'youtu.be';
  if (!short && !HOSTS.has(url.hostname)) return { ok: false, reason: 'invalid' };
  const id = short ? url.pathname.slice(1).split('/')[0] : url.searchParams.get('v') ?? PATH_WITH_ID.exec(url.pathname)?.[1];
  if (isVideoId(id)) return { ok: true, videoId: id };
  return { ok: false, reason: url.searchParams.has('list') ? 'playlist' : 'invalid' };
}

export const linkErrorMessage = (reason: 'invalid' | 'playlist'): string => reason === 'playlist'
  ? 'Itu link playlist. Buka salah satu videonya, lalu salin link video itu.'
  : 'Link YouTube tidak dikenali. Contoh: https://youtu.be/xxxxxxxxxxx';

const LOOKS_LIKE_LINK = /^(https?:\/\/|((www|m|music)\.)?(youtube\.com|youtu\.be)(\/|$))/i;
export type YoutubeInput = { kind: 'video'; videoId: string } | { kind: 'badLink'; reason: 'invalid' | 'playlist' } | { kind: 'term' };
/** Kolom cari menerima kata dan link sekaligus. Link yang rusak ditolak, supaya tidak memakai jatah pencarian. */
export function readYoutubeInput(input: string): YoutubeInput {
  const link = parseYoutubeLink(input);
  if (link.ok) return { kind: 'video', videoId: link.videoId };
  return link.reason === 'playlist' || LOOKS_LIKE_LINK.test(input.trim()) ? { kind: 'badLink', reason: link.reason } : { kind: 'term' };
}

/** Durasi 0 = tidak diketahui (oEmbed tidak memberi durasi). Genre YouTube tidak diketahui; 'pop' hanya menentukan warna langit dan tidak ikut filter genre (lihat hasGenre). */
export function youtubeTrack(videoId: string, title: string, artist: string, fetchedAt: number, duration = 0, topicMood?: Track['topicMood']): Track {
  return {
    id: YOUTUBE_ID_PREFIX + videoId, title, artist, album: 'YouTube', genre: 'pop', duration, size: 0,
    audio: watchUrl(videoId), lyrics: null, source: 'youtube', downloadable: false, fetchedAt, ...(topicMood && { topicMood })
  };
}

/** Data tersimpan yang rusak atau sudah lewat 30 hari dibuang; pemanggil mengambil ulang yang masih dipakai. */
export function parseSavedYoutube(raw: unknown, now: number): Track | null {
  if (!isRecord(raw) || raw.source !== 'youtube' || typeof raw.id !== 'string') return null;
  const videoId = videoIdOf(raw.id);
  const { title, artist, fetchedAt } = raw;
  const duration = typeof raw.duration === 'number' && raw.duration > 0 && raw.duration <= MAX_DURATION_S ? raw.duration : 0;
  if (!videoId || !isText(title) || !isText(artist) || typeof fetchedAt !== 'number') return null;
  const topicMood = SONG_MOODS.find((m) => m === raw.topicMood);
  const age = now - fetchedAt;
  return age >= 0 && age < YOUTUBE_MAX_AGE_MS ? youtubeTrack(videoId, title, artist, fetchedAt, duration, topicMood) : null;
}

export class YoutubeLookupError extends Error {
  /** gone = videonya memang tidak bisa dipakai; mencoba lagi tidak membantu */
  constructor(message: string, readonly gone = false) { super(message); this.name = 'YoutubeLookupError'; }
}

/** Judul dan kanal lewat oEmbed resmi: tanpa API key dan tanpa jatah pencarian. */
export async function lookupVideo(videoId: string, now = Date.now(), get: typeof fetch = fetch): Promise<Track> {
  let res: Response;
  try { res = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl(videoId))}`); }
  catch { throw new YoutubeLookupError('YouTube tidak bisa dihubungi. Cek koneksi lalu coba lagi.'); }
  if (res.status === 401 || res.status === 403) throw new YoutubeLookupError('Video ini privat atau tidak boleh diputar di aplikasi lain.', true);
  if (res.status === 400 || res.status === 404) throw new YoutubeLookupError('Video tidak ditemukan. Cek lagi link-nya.', true);
  if (!res.ok) throw new YoutubeLookupError('YouTube sedang bermasalah. Coba lagi nanti.');
  const json: unknown = await res.json().catch(() => null);
  if (!isRecord(json) || !isText(json.title)) throw new YoutubeLookupError('Data video dari YouTube tidak terbaca.');
  return youtubeTrack(videoId, json.title, isText(json.author_name) ? json.author_name : 'YouTube', now);
}

/** ID lagu YouTube yang masih dipakai tetapi datanya tidak ada (kedaluwarsa), untuk diambil ulang. */
export function missingYoutubeIds(used: string[], tracks: Track[]): string[] {
  const known = new Set(tracks.map((t) => t.id));
  return [...new Set(used)].filter((id) => !known.has(id)).flatMap((id) => videoIdOf(id) ?? []);
}

/** Kode dari onError IFrame Player API. */
export function playerErrorMessage(code: number): string {
  if (code === 101 || code === 150) return 'Pemilik video tidak mengizinkannya diputar di aplikasi lain.';
  if (code === 100) return 'Video ini sudah dihapus atau privat.';
  return 'Video gagal diputar. Coba lagi.';
}
