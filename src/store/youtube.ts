import { create } from 'zustand';
import { YOUTUBE_API_KEY } from '@/config';
import type { Track } from '@/lib/types';
import { parseYoutubeLink } from '@/lib/youtube';
import { CHART_TTL_MS, cleanTerm, createYoutubeApi, quotaResetAt, YoutubeApiError } from '@/lib/youtubeApi';
import { EMPTY_CACHE, findSearch, isFresh, parseCache, withSearch, type CachedList, type YoutubeCache } from '@/lib/youtubeCache';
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
const EMPTY: BrowseState = { term: '', held: '', status: 'idle', results: [], error: null, failedAt: 0, chart: null, chartLoading: false, chartError: null, chartOpen: false, pool: new Map() };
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

const showResults = (term: string, tracks: Track[]) => useYoutubeBrowse.setState({ term, status: 'done', results: tracks, error: null, pool: pooled(tracks) });

/** Dipanggil hanya saat pengguna mengirim kata, bukan per ketikan: jatahnya 100 pencarian per hari untuk semua pengunjung. */
export async function searchYoutube(input: string): Promise<void> {
  if (!api || !useSettings.getState().youtube) return;
  useYoutubeBrowse.setState({ held: '' });
  const state = useYoutubeBrowse.getState();
  const term = cleanTerm(input);
  if (term && state.status === 'loading' && state.term === term) return;
  const turn = ++searchTurn;
  const fail = (error: BrowseError) => useYoutubeBrowse.setState({ term: term ?? input.trim(), status: 'done', results: [], error, failedAt: Date.now() });
  if (!term) { if (input.trim()) fail('short'); else clearYoutubeSearch(); return; }
  const link = parseYoutubeLink(input);
  if (link.ok || link.reason === 'playlist') { fail('link'); return; }
  const now = Date.now();
  const cached = findSearch(readCache(now), term);
  if (cached) { showResults(term, cached.tracks); return; }
  if (isOffline()) { fail(offlineKind()); return; }
  if (now < blockedUntil) { fail('daily'); return; }
  useYoutubeBrowse.setState({ term, status: 'loading', results: [], error: null });
  try {
    const tracks = await api.search(term);
    if (!useSettings.getState().youtube) return; // izin dicabut selama menunggu: jangan simpan apa pun
    const at = Date.now();
    writeCache(withSearch(readCache(at), term, { at, tracks })); // tetap disimpan walau pengguna sudah mencari yang lain: jatahnya sudah terpakai
    if (turn === searchTurn) showResults(term, tracks);
  } catch (e) {
    const kind = kindOf(e);
    if (kind === 'daily') blockedUntil = quotaResetAt(Date.now());
    if (turn === searchTurn) fail(kind);
  }
}

export function clearYoutubeSearch(): void {
  searchTurn++;
  useYoutubeBrowse.setState({ term: '', held: '', status: 'idle', results: [], error: null });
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
