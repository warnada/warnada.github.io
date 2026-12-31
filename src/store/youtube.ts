import { create } from 'zustand';
import { YOUTUBE_API_KEY } from '@/config';
import type { Track } from '@/lib/types';
import { parseYoutubeLink } from '@/lib/youtube';
import { CHART_TTL_MS, cleanTerm, createYoutubeApi, quotaResetAt, SEARCH_PAGES_MAX, YoutubeApiError, type YoutubeApi } from '@/lib/youtubeApi';
import { EMPTY_CACHE, findSearch, isFresh, parseCache, withSearch, type CachedList, type SearchList, type YoutubeCache } from '@/lib/youtubeCache';
import type { BrowseError } from '@/lib/youtubeMessages';
import { isOffline, useSettings } from './settings';

const KEY = 'warnada:youtube-cache';
const api = YOUTUBE_API_KEY ? createYoutubeApi(YOUTUBE_API_KEY) : null;
/** false = aplikasi dibangun tanpa key: hanya tempel link. */
export const canBrowseYoutube = !!api;

interface BrowseState {
  /** kata yang terakhir dikirim; kosong = belum mencari */
  term: string;
  /** kata atau link yang dikirim sebelum YouTube disetujui; belum dikirim ke mana pun */
  held: string;
  status: 'idle' | 'loading' | 'done';
  results: Track[];
  /** saat halaman pertama diambil; umur simpanan dihitung dari sini */
  resultsAt: number;
  pages: number;
  /** penanda halaman berikutnya; null = sudah semua */
  next: string | null;
  moreLoading: boolean;
  /** lanjutan gagal dimuat; hasil yang sudah tampil tetap ada */
  moreError: BrowseError | null;
  error: BrowseError | null;
  /** saat pencarian gagal, untuk menghitung jam jatah dibuka */
  failedAt: number;
  chart: CachedList | null;
  chartLoading: boolean;
  chartError: BrowseError | null;
  /** daftar populer sedang dibuka di halaman Cari; diingat selama aplikasi terbuka */
  chartOpen: boolean;
  /**
   * Lagu yang pernah tampil di hasil cari atau daftar populer. Sengaja terpisah dari koleksi supaya Beranda dan Pustaka
   * tidak ikut terisi; lagunya baru masuk koleksi saat diputar, disukai, atau masuk playlist (lihat adoptTrack di engine).
   */
  pool: ReadonlyMap<string, Track>;
}
const NO_RESULTS = { results: [], resultsAt: 0, pages: 0, next: null, moreLoading: false, moreError: null } satisfies Partial<BrowseState>;
const EMPTY: BrowseState = { term: '', held: '', status: 'idle', ...NO_RESULTS, error: null, failedAt: 0, chart: null, chartLoading: false, chartError: null, chartOpen: false, pool: new Map() };
export const useYoutubeBrowse = create<BrowseState>(() => EMPTY);

const readCache = (now: number): YoutubeCache => { try { return parseCache(JSON.parse(localStorage.getItem(KEY) ?? 'null'), now); } catch { return EMPTY_CACHE; } };
const writeCache = (cache: YoutubeCache) => { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* penyimpanan penuh atau diblokir: tanpa cache */ } };
const pooled = (tracks: Track[]) => new Map([...useYoutubeBrowse.getState().pool, ...tracks.map((t) => [t.id, t] as const)]);
const kindOf = (e: unknown): BrowseError => (e instanceof YoutubeApiError ? e.kind : 'failed');
const offlineKind = (): BrowseError => (navigator.onLine ? 'offlineMode' : 'offline');

let searchTurn = 0;
let chartTurn = 0;
/** Setelah jatah habis, jangan bertanya lagi sampai dibuka. */
let blockedUntil = 0;

const showResults = (term: string, { tracks, at, pages, next }: SearchList) =>
  useYoutubeBrowse.setState({ term, status: 'done', results: tracks, resultsAt: at, pages, next, moreLoading: false, moreError: null, error: null, pool: pooled(tracks) });

/** Tambahkan halaman berikutnya. Halaman yang isinya tersaring habis atau kembar semua dilewati, supaya hasil tidak berhenti tanpa sebab. */
async function nextPage(api: YoutubeApi, term: string, from: SearchList): Promise<SearchList> {
  const known = new Map(from.tracks.map((t) => [t.id, t]));
  let { pages, next } = from;
  do {
    const page = await api.search(term, next);
    pages++;
    next = pages < SEARCH_PAGES_MAX ? page.next : null;
    for (const t of page.tracks) if (!known.has(t.id)) known.set(t.id, t);
  } while (next && known.size === from.tracks.length);
  return { at: from.at, tracks: [...known.values()], pages, next };
}

/** Dipanggil hanya saat pengguna mengirim kata, bukan per ketikan: jatahnya 100 pencarian per hari untuk semua pengunjung. */
export async function searchYoutube(input: string): Promise<void> {
  if (!api || !useSettings.getState().youtube) return;
  useYoutubeBrowse.setState({ held: '' });
  const state = useYoutubeBrowse.getState();
  const term = cleanTerm(input);
  if (term && (state.status === 'loading' || state.moreLoading) && state.term === term) return;
  const turn = ++searchTurn;
  const fail = (error: BrowseError) => useYoutubeBrowse.setState({ term: term ?? input.trim(), status: 'done', ...NO_RESULTS, error, failedAt: Date.now() });
  if (!term) { if (input.trim()) fail('short'); else clearYoutubeSearch(); return; }
  const link = parseYoutubeLink(input);
  if (link.ok || link.reason === 'playlist') { fail('link'); return; }
  const now = Date.now();
  const cached = findSearch(readCache(now), term);
  if (cached) { showResults(term, cached); return; }
  if (isOffline()) { fail(offlineKind()); return; }
  if (now < blockedUntil) { fail('daily'); return; }
  useYoutubeBrowse.setState({ term, status: 'loading', ...NO_RESULTS, error: null });
  try {
    const list = await nextPage(api, term, { at: now, tracks: [], pages: 0, next: null });
    if (!useSettings.getState().youtube) return; // izin dicabut selama menunggu: jangan simpan apa pun
    writeCache(withSearch(readCache(Date.now()), term, list)); // tetap disimpan walau pengguna sudah mencari yang lain: jatahnya sudah terpakai
    if (turn === searchTurn) showResults(term, list);
  } catch (e) {
    const kind = kindOf(e);
    if (kind === 'daily') blockedUntil = quotaResetAt(Date.now());
    if (turn === searchTurn) fail(kind);
  }
}

/** Dipanggil saat pengguna menggulir sampai ujung hasil. Setiap halaman memakai satu jatah pencarian. */
export async function loadMoreYoutube(): Promise<void> {
  if (!api || !useSettings.getState().youtube) return;
  const { term, status, results, resultsAt, pages, next, moreLoading } = useYoutubeBrowse.getState();
  if (status !== 'done' || !next || moreLoading) return;
  const fail = (moreError: BrowseError) => useYoutubeBrowse.setState({ moreLoading: false, moreError, failedAt: Date.now() });
  if (isOffline()) { fail(offlineKind()); return; }
  if (Date.now() < blockedUntil) { fail('daily'); return; }
  const turn = searchTurn;
  useYoutubeBrowse.setState({ moreLoading: true, moreError: null });
  try {
    const list = await nextPage(api, term, { at: resultsAt, tracks: results, pages, next });
    if (!useSettings.getState().youtube) return;
    writeCache(withSearch(readCache(Date.now()), term, list));
    if (turn === searchTurn) showResults(term, list);
  } catch (e) {
    const kind = kindOf(e);
    if (kind === 'daily') blockedUntil = quotaResetAt(Date.now());
    if (turn === searchTurn) fail(kind);
  }
}

export function clearYoutubeSearch(): void {
  searchTurn++;
  useYoutubeBrowse.setState({ term: '', held: '', status: 'idle', ...NO_RESULTS, error: null });
}

export async function loadYoutubeChart(): Promise<void> {
  if (!api || !useSettings.getState().youtube) return;
  const { chart, chartLoading } = useYoutubeBrowse.getState();
  const now = Date.now();
  if (chartLoading || (chart?.tracks.length && isFresh(chart.at, CHART_TTL_MS, now))) return;
  const show = (list: CachedList) => useYoutubeBrowse.setState({ chart: list, chartLoading: false, chartError: null, pool: pooled(list.tracks) });
  const cached = readCache(now).chart;
  if (cached?.tracks.length) { show(cached); return; }
  if (isOffline()) { useYoutubeBrowse.setState({ chartError: offlineKind() }); return; }
  const turn = ++chartTurn;
  useYoutubeBrowse.setState({ chartLoading: true, chartError: null });
  try {
    const list = { tracks: await api.chart(), at: Date.now() };
    if (turn !== chartTurn) return;
    if (list.tracks.length) writeCache({ ...readCache(list.at), chart: list });
    show(list);
  } catch (e) {
    if (turn === chartTurn) useYoutubeBrowse.setState({ chartLoading: false, chartError: kindOf(e) });
  }
}

/** Hapus hasil cari, daftar populer, dan cache-nya (saat izin dicabut). Permintaan yang masih berjalan diabaikan. */
export function forgetYoutubeBrowse(): void {
  searchTurn++; chartTurn++;
  useYoutubeBrowse.setState(EMPTY);
  try { localStorage.removeItem(KEY); } catch { /* penyimpanan diblokir: tidak ada yang tersimpan */ }
}

// buang cache yang lewat masanya setiap kali aplikasi dibuka, juga bila halaman YouTube tidak pernah dibuka lagi
try { if (localStorage.getItem(KEY)) writeCache(readCache(Date.now())); } catch { /* penyimpanan diblokir */ }
