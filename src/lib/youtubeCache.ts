import type { Track } from './types';
import { parseSavedYoutube } from './youtube';
import { CHART_TTL_MS, SEARCH_TTL_MS } from './youtubeApi';

const SEARCHES_MAX = 20;
const TRACKS_MAX = 50;

export interface CachedList { at: number; tracks: Track[] }
export interface YoutubeCache { chart: CachedList | null; searches: (CachedList & { term: string })[] }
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
    return list && isRecord(s) && typeof s.term === 'string' ? [{ term: s.term, ...list }] : [];
  });
  return { chart: parseList(raw.chart, CHART_TTL_MS, now), searches };
}

export const findSearch = (cache: YoutubeCache, term: string): CachedList | undefined => cache.searches.find((s) => s.term === cacheKey(term));
/** Pencarian terbaru di depan; yang terlama terbuang saat penuh. */
export const withSearch = (cache: YoutubeCache, term: string, list: CachedList): YoutubeCache =>
  ({ ...cache, searches: [{ term: cacheKey(term), ...list }, ...cache.searches.filter((s) => s.term !== cacheKey(term))].slice(0, SEARCHES_MAX) });
