import type { Track } from './types';
import { parseSavedYoutube } from './youtube';
import { CHART_TTL_MS, pageToken, SEARCH_PAGES_MAX, SEARCH_TTL_MS } from './youtubeApi';

const SEARCHES_MAX = 20;
const TRACKS_MAX = 200;
/** Jumlah lagu dari semua pencarian yang disimpan, supaya penyimpanan perangkat tidak penuh oleh hasil cari. */
const SEARCH_TRACKS_MAX = 1000;

export interface CachedList { at: number; tracks: Track[] }
/** `pages`: halaman yang sudah diambil. `next`: penanda halaman berikutnya, null bila sudah habis atau mencapai batas. */
export interface SearchList extends CachedList { pages: number; next: string | null }
export interface YoutubeCache { chart: CachedList | null; searches: (SearchList & { term: string })[] }
export const EMPTY_CACHE: YoutubeCache = { chart: null, searches: [] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const cacheKey = (term: string): string => term.toLowerCase();
export const isFresh = (at: number, ttl: number, now: number): boolean => at <= now && now - at < ttl;

function parseList(raw: unknown, ttl: number, now: number): CachedList | null {
  if (!isRecord(raw) || typeof raw.at !== 'number' || !isFresh(raw.at, ttl, now) || !Array.isArray(raw.tracks)) return null;
  return { at: raw.at, tracks: raw.tracks.slice(0, TRACKS_MAX).flatMap((t) => parseSavedYoutube(t, now) ?? []) };
}

/** Data dari localStorage tidak tepercaya: yang rusak atau lewat masanya dibuang. */
export function parseCache(raw: unknown, now: number): YoutubeCache {
  if (!isRecord(raw)) return EMPTY_CACHE;
  const searches = (Array.isArray(raw.searches) ? raw.searches : []).slice(0, SEARCHES_MAX).flatMap((s: unknown) => {
    const list = parseList(s, SEARCH_TTL_MS, now);
    // tanpa `pages` = simpanan versi lama yang tidak bisa dilanjutkan: cari ulang
    if (!list || !isRecord(s) || typeof s.term !== 'string' || typeof s.pages !== 'number' || !(s.pages >= 1)) return [];
    return [{ term: s.term, ...list, pages: s.pages, next: s.pages < SEARCH_PAGES_MAX ? pageToken(s.next) : null }];
  });
  return { chart: parseList(raw.chart, CHART_TTL_MS, now), searches };
}

export const findSearch = (cache: YoutubeCache, term: string): SearchList | undefined => cache.searches.find((s) => s.term === cacheKey(term));
/** Pencarian terbaru di depan; yang terlama terbuang saat penuh. */
export function withSearch(cache: YoutubeCache, term: string, list: SearchList): YoutubeCache {
  let total = 0;
  const searches = [{ term: cacheKey(term), ...list }, ...cache.searches.filter((s) => s.term !== cacheKey(term))]
    .slice(0, SEARCHES_MAX).filter((s) => (total += s.tracks.length) <= SEARCH_TRACKS_MAX);
  return { ...cache, searches };
}
