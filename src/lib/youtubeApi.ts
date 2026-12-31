import type { Track } from './types';
import { moodOfTopics } from './songMood';
import { isVideoId, MAX_DURATION_S, readYoutubeInput, youtubeTrack } from './youtube';

const API = 'https://www.googleapis.com/youtube/v3/';
const MUSIC_CATEGORY = '10';
const REGION = 'ID';
const CHART_SIZE = 25;
/** Batas YouTube per permintaan. Satu halaman memakai satu jatah pencarian, berapa pun isinya. */
const SEARCH_PAGE_SIZE = 50;
/** Paling banyak 4 x 50 = 200 lagu per kata, supaya satu orang tidak menghabiskan jatah semua pengunjung. */
export const SEARCH_PAGES_MAX = 4;
const HOUR_MS = 3600 * 1000;
export const TERM_MIN = 2;
export const TERM_MAX = 100;

/**
 * daily = jatah harian habis, busy = terlalu banyak permintaan sesaat, denied = key ditolak,
 * network = tidak tersambung, failed = gangguan lain.
 */
export type YoutubeApiErrorKind = 'daily' | 'busy' | 'denied' | 'network' | 'failed';
export class YoutubeApiError extends Error {
  readonly kind: YoutubeApiErrorKind;
  constructor(kind: YoutubeApiErrorKind) { super(`YouTube Data API: ${kind}`); this.name = 'YoutubeApiError'; this.kind = kind; }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const records = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
/** Penanda halaman berikutnya dari YouTube; null bila tidak ada atau bentuknya tidak dikenal. */
export const pageToken = (v: unknown): string | null => (typeof v === 'string' && /^[\w-]{1,200}={0,2}$/.test(v) ? v : null);
const text = (v: unknown): string => (typeof v === 'string' && v.length <= 200 ? v.trim() : '');

/** Durasi ISO 8601 dari YouTube ("PT4M13S") ke detik; 0 bila tidak dikenal atau siaran langsung ("P0D"). */
export function parseIsoDuration(v: unknown): number {
  const m = typeof v === 'string' ? /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v) : null;
  if (!m) return 0;
  const [d, h, min, s] = m.slice(1).map((x) => Number(x ?? 0));
  const total = d * 86400 + h * 3600 + min * 60 + s;
  return total <= MAX_DURATION_S ? total : 0;
}

/** Respons luar tidak tepercaya: entri rusak, tidak boleh di-embed, tidak publik, atau tanpa durasi (siaran langsung) dilewati. */
export function parseVideos(json: unknown, now: number): Track[] {
  if (!isRecord(json) || !Array.isArray(json.items)) throw new YoutubeApiError('failed');
  const byId = new Map<string, Track>();
  for (const item of records(json.items)) {
    const { id, snippet, status, contentDetails, topicDetails } = item;
    if (!isVideoId(id) || !isRecord(snippet) || !isRecord(status) || !isRecord(contentDetails)) continue;
    const title = text(snippet.title), channel = text(snippet.channelTitle), duration = parseIsoDuration(contentDetails.duration);
    if (!title || !channel || !duration || status.embeddable !== true || status.privacyStatus !== 'public') continue;
    if (!byId.has(id)) byId.set(id, youtubeTrack(id, title, channel, now, duration, isRecord(topicDetails) ? moodOfTopics(topicDetails.topicCategories) : undefined));
  }
  return [...byId.values()];
}

/** Bedakan jatah harian habis dari batas sesaat: keduanya bisa datang sebagai 403 atau 429. */
export function errorKind(status: number, body: unknown): YoutubeApiErrorKind {
  const error = isRecord(body) && isRecord(body.error) ? body.error : {};
  const details = records(error.details);
  const reasons = [...records(error.errors), ...details].map((e) => String(e.reason ?? ''));
  const limits = details.map((d) => (isRecord(d.metadata) ? `${String(d.metadata.quota_limit ?? '')} ${String(d.metadata.quota_unit ?? '')}` : ''));
  const perDay = /per\s?day|\/d\b|\/day/i.test([...limits, String(error.message ?? '')].join(' '));
  if (reasons.some((r) => r === 'quotaExceeded' || r === 'dailyLimitExceeded')) return 'daily';
  if (status === 429 || reasons.some((r) => /rateLimitExceeded|RATE_LIMIT_EXCEEDED/i.test(r))) return perDay ? 'daily' : 'busy';
  if (status === 401 || status === 403 || reasons.some((r) => r === 'keyInvalid' || r === 'API_KEY_INVALID')) return 'denied';
  return 'failed';
}

async function getJson(path: string, params: Record<string, string>, get: typeof fetch): Promise<unknown> {
  let res: Response;
  try { res = await get(`${API}${path}?${new URLSearchParams(params)}`); } catch { throw new YoutubeApiError('network'); }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new YoutubeApiError(errorKind(res.status, body));
  return body;
}

const VIDEO_PARTS = 'snippet,status,contentDetails,topicDetails';
const VIDEO_FIELDS = 'items(id,snippet(title,channelTitle),status(embeddable,privacyStatus),contentDetails(duration),topicDetails(topicCategories))';

/** `next` null = tidak ada halaman lagi. Isi halaman bisa kosong walau masih ada halaman berikutnya. */
export interface SearchPage { tracks: Track[]; next: string | null }

export interface YoutubeApi {
  /** Memakai 1 dari 100 pencarian per hari untuk SEMUA pengunjung. Panggil hanya saat pengguna mengirim pencarian atau menggulir sampai ujung hasil. */
  search(term: string, page?: string | null, now?: number): Promise<SearchPage>;
  /** Musik terpopuler di Indonesia. Tidak memakai jatah pencarian. */
  chart(now?: number): Promise<Track[]>;
}

export function createYoutubeApi(key: string, get: typeof fetch = (...args) => fetch(...args)): YoutubeApi {
  return {
    async search(term, page = null, now = Date.now()) {
      const found = await getJson('search', {
        part: 'snippet', type: 'video', videoCategoryId: MUSIC_CATEGORY, videoEmbeddable: 'true', videoSyndicated: 'true',
        regionCode: REGION, maxResults: String(SEARCH_PAGE_SIZE), q: term, fields: 'nextPageToken,items(id(videoId))', key, ...(page && { pageToken: page })
      }, get);
      // `items` bisa tidak dikirim saat hasilnya kosong
      const ids = isRecord(found) ? [...new Set(records(found.items).flatMap((i) => (isRecord(i.id) && isVideoId(i.id.videoId) ? [i.id.videoId] : [])))] : [];
      const next = isRecord(found) ? pageToken(found.nextPageToken) : null;
      if (!ids.length) return { tracks: [], next };
      // judul dari search.list berisi entitas HTML dan tanpa durasi, jadi datanya diambil dari videos.list
      const tracks = parseVideos(await getJson('videos', { part: VIDEO_PARTS, id: ids.join(','), fields: VIDEO_FIELDS, key }, get), now);
      const rank = new Map(ids.map((id, i) => [`yt-${id}`, i]));
      return { tracks: tracks.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)), next };
    },
    async chart(now = Date.now()) {
      return parseVideos(await getJson('videos', {
        part: VIDEO_PARTS, chart: 'mostPopular', regionCode: REGION, videoCategoryId: MUSIC_CATEGORY, maxResults: String(CHART_SIZE), fields: VIDEO_FIELDS, key
      }, get), now);
    }
  };
}

/** Rapikan spasi; null bila terlalu pendek untuk dicari. */
export function cleanTerm(term: string): string | null {
  const t = term.replace(/\s+/g, ' ').trim().slice(0, TERM_MAX);
  return t.length >= TERM_MIN ? t : null;
}
/** Kata yang layak dicari di YouTube; null untuk link (utuh atau rusak) dan kata yang terlalu pendek. */
export const searchableTerm = (text: string): string | null => (readYoutubeInput(text).kind === 'term' ? cleanTerm(text) : null);

const pacificClock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
function pacificSeconds(at: number): number {
  const part = Object.fromEntries(pacificClock.formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return part.hour * 3600 + part.minute * 60 + part.second;
}
/** Jatah harian dibuka lagi pada tengah malam waktu Pasifik berikutnya. */
export function quotaResetAt(now: number): number {
  const midnight = Math.floor(now / 1000) * 1000 + (86400 - pacificSeconds(now)) * 1000;
  const drift = pacificSeconds(midnight); // bukan 0 hanya pada hari pergantian jam musim panas
  if (drift === 0) return midnight;
  return midnight + (drift > 43200 ? 86400 - drift : -drift) * 1000;
}

/** "pukul 15.00 WIB", ditambah "besok" bila sudah beda tanggal, dalam waktu setempat pengguna. */
export function clockLabel(at: number, now: number, timeZone?: string): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' });
  const time = new Intl.DateTimeFormat('id-ID', { timeZone, hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(at);
  return `pukul ${time}${day.format(at) === day.format(now) ? '' : ' besok'}`;
}

export const SEARCH_TTL_MS = 24 * HOUR_MS;
export const CHART_TTL_MS = 6 * HOUR_MS;
