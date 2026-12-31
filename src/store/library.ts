import { create } from 'zustand';
import type { Track } from '@/lib/types';
import { isRemovedId, keepSet, mergeTracks, type LibraryStatus } from '@/lib/library';
import { audioKey, canDownload, downloadTrack, listCachedAudio, removeTrack } from '@/lib/offline';
import { downloadErrorMessage } from '@/lib/downloadError';
import { createJamendoSource } from '@/lib/jamendo';
import { JAMENDO_CLIENT_ID, LICENSE_POLICY } from '@/config';
import { adoptGenres } from '@/lib/saved';
import { lookupVideo, missingYoutubeIds, YOUTUBE_ID_PREFIX } from '@/lib/youtube';
import { PLAYLISTS_KEY, usePlaylists } from './playlists';
import { forgetYoutubeQueue } from './queue';
import { forgetYoutubeTracks, readSavedTracks, saveTracks } from './saved';
import { useLyricsStore } from './lyrics';
import { useMoodStore } from './mood';
import { useSettings } from './settings';
import { useSession } from './session';
import { toast } from './ui';
import { forgetYoutubeBrowse } from './youtube';

const FEATURED_PER_GENRE = 8;
const REFRESH_MAX = 40;
const REFRESH_BATCH = 5;
export const jamendo = JAMENDO_CLIENT_ID ? createJamendoSource(JAMENDO_CLIENT_ID, LICENSE_POLICY) : null;

interface LibraryState {
  tracks: Track[];
  status: LibraryStatus;
  /** true selama lagu Jamendo masih dimuat di belakang layar */
  loadingRemote: boolean;
  /** true bila Jamendo tidak memberi lagu sama sekali (biasanya karena koneksi) */
  remoteFailed: boolean;
  cachedKeys: Set<string>;
  downloaded: Set<string>;
  busy: Set<string>;
  load: () => Promise<void>;
  retry: () => Promise<void>;
  addTracks: (incoming: Track[]) => void;
  /** Unduh tanpa pesan; gagal atau dibatalkan = melempar. */
  save: (t: Track, signal?: AbortSignal) => Promise<void>;
  download: (t: Track) => Promise<void>;
  remove: (t: Track) => Promise<void>;
  forgetYoutube: () => void;
}

const downloadedIds = (tracks: Track[], keys: Set<string>) => new Set(tracks.filter((t) => keys.has(audioKey(t))).map((t) => t.id));

export const useLibrary = create<LibraryState>((set, get) => ({
  tracks: [], status: 'idle', loadingRemote: false, remoteFailed: false, cachedKeys: new Set(), downloaded: new Set(), busy: new Set(),
  async retry() {
    if (get().status === 'ready') return loadFeatured();
    set({ status: 'idle' });
    await get().load();
  },
  addTracks(incoming) {
    set((s) => {
      const tracks = mergeTracks(s.tracks, incoming);
      return tracks === s.tracks ? s : { tracks, downloaded: keepSet(s.downloaded, downloadedIds(tracks, s.cachedKeys)) };
    });
  },
  async load() {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading' });
    try {
      const cachedKeys = await listCachedAudio();
      forgetRemovedTracks();
      const tracks = readSavedTracks();
      set({ tracks, cachedKeys, downloaded: downloadedIds(tracks, cachedKeys), status: 'ready', loadingRemote: !!jamendo });
    } catch {
      set({ status: 'error' });
      return;
    }
    void refreshYoutube();
    await loadFeatured();
  },
  async save(t, signal) {
    const flag = (on: boolean) => set((s) => { const busy = new Set(s.busy); if (on) busy.add(t.id); else busy.delete(t.id); return { busy }; });
    flag(true);
    try {
      await downloadTrack(t, signal);
      set((s) => { const cachedKeys = new Set(s.cachedKeys).add(audioKey(t)); return { cachedKeys, downloaded: downloadedIds(s.tracks, cachedKeys) }; });
    } finally { flag(false); }
  },
  async download(t) {
    if (!canDownload(t)) { toast('Penyedia tidak mengizinkan unduhan lagu ini.'); return; }
    try {
      await get().save(t);
      toast(`“${t.title}” siap diputar offline`);
    } catch (e) {
      toast(downloadErrorMessage(e, { source: t.source, online: navigator.onLine }));
    }
  },
  async remove(t) {
    await removeTrack(t);
    set((s) => { const cachedKeys = new Set(s.cachedKeys); cachedKeys.delete(audioKey(t)); return { cachedKeys, downloaded: downloadedIds(s.tracks, cachedKeys) }; });
  },
  forgetYoutube() {
    forgetYoutubeTracks();
    forgetYoutubeBrowse();
    forgetYoutubeQueue();
    useLyricsStore.getState().forget();
    useMoodStore.getState().forget();
    set((s) => ({ tracks: s.tracks.filter((t) => t.source !== 'youtube') }));
    const fromYoutube = (id: string) => id.startsWith(YOUTUBE_ID_PREFIX);
    useSession.getState().forget(fromYoutube);
    usePlaylists.getState().forget(fromYoutube);
  }
}));

/** Lagu populer Jamendo. Dipanggil lagi lewat tombol "Coba lagi" bila gagal. */
async function loadFeatured() {
  if (!jamendo) return;
  useLibrary.setState({ loadingRemote: true, remoteFailed: false });
  const featured = await jamendo.featured(FEATURED_PER_GENRE).catch(() => []);
  if (featured.length) {
    useLibrary.setState((s) => ({ tracks: adoptGenres(s.tracks, featured) }));
    useLibrary.getState().addTracks(featured);
  }
  useLibrary.setState({ loadingRemote: false, remoteFailed: !featured.length });
}

/** Bersihkan jejak lagu contoh lama dari favorit, riwayat, dan playlist, supaya jumlah lagunya cocok dengan isinya. */
function forgetRemovedTracks() {
  const { favorites, history, last, forget } = useSession.getState();
  if ([...favorites, ...history, ...(last ? [last.id] : [])].some(isRemovedId)) forget(isRemovedId);
  if (playlistIds().some(isRemovedId)) usePlaylists.getState().forget(isRemovedId);
}

const playlistIds = () => usePlaylists.getState().lists.flatMap((p) => p.ids);

/** Ambil ulang data video yang masih dipakai tetapi simpanannya sudah lewat 30 hari. */
function refreshYoutube() {
  const { favorites, history, last } = useSession.getState();
  return refreshVideos([...(last ? [last.id] : []), ...history, ...favorites, ...playlistIds()], REFRESH_MAX);
}

/** Lengkapi data video yang hilang dari koleksi. Video yang sudah dihapus dilewati. */
export async function refreshVideos(used: string[], max = Infinity) {
  if (!useSettings.getState().youtube || !navigator.onLine) return;
  const ids = missingYoutubeIds(used, useLibrary.getState().tracks).slice(0, max);
  for (let i = 0; i < ids.length; i += REFRESH_BATCH) {
    const found = await Promise.allSettled(ids.slice(i, i + REFRESH_BATCH).map((id) => lookupVideo(id)));
    if (!useSettings.getState().youtube) return; // persetujuan dicabut selama menunggu
    useLibrary.getState().addTracks(found.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])));
  }
}

// izin baru saja diberikan: lengkapi lagu yang datanya kedaluwarsa selama YouTube berhenti
useSettings.subscribe((s, p) => { if (s.youtube && !p.youtube && useLibrary.getState().status === 'ready') void refreshYoutube(); });

/** Simpan data lagu yang masih dipakai. Sebelum katalog siap, simpanan lama belum dimuat, jadi jangan ditimpa. */
function persistSavedTracks() {
  const { status, tracks, downloaded } = useLibrary.getState();
  if (status !== 'ready') return;
  const { favorites, history, last } = useSession.getState();
  saveTracks(tracks, new Set([...downloaded, ...favorites, ...history, ...(last ? [last.id] : []), ...playlistIds()]));
}
useLibrary.subscribe((s, p) => { if (s.status !== p.status || s.tracks !== p.tracks || s.downloaded !== p.downloaded) persistSavedTracks(); });
// posisi putar berubah tiap beberapa detik; hanya perubahan daftar lagu yang perlu disimpan
useSession.subscribe((s, p) => { if (s.favorites !== p.favorites || s.history !== p.history || s.last?.id !== p.last?.id) persistSavedTracks(); });
usePlaylists.subscribe((s, p) => { if (s.lists !== p.lists) persistSavedTracks(); });

/** Playlist diubah di tab lain: pakai versi itu, supaya perubahan berikutnya di sini tidak menimpanya dengan salinan lama. */
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== PLAYLISTS_KEY) return;
  void usePlaylists.persist.rehydrate();
  if (useLibrary.getState().status === 'ready') useLibrary.getState().addTracks(readSavedTracks());
});
