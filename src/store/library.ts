import { create } from 'zustand';
import type { Track } from '@/lib/types';
import { staticCatalog } from '@/lib/catalog';
import { mergeTracks } from '@/lib/library';
import { audioKey, canDownload, downloadTrack, listCachedAudio, removeTrack } from '@/lib/offline';
import { downloadErrorMessage } from '@/lib/downloadError';
import { createJamendoSource } from '@/lib/jamendo';
import { JAMENDO_CLIENT_ID, LICENSE_POLICY } from '@/config';
import { adoptGenres } from '@/lib/saved';
import { readSavedTracks, saveTracks } from './saved';
import { useSession } from './session';
import { toast } from './ui';

const FEATURED_PER_GENRE = 8;
export const jamendo = JAMENDO_CLIENT_ID ? createJamendoSource(JAMENDO_CLIENT_ID, LICENSE_POLICY) : null;

interface LibraryState {
  tracks: Track[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** true selama lagu Jamendo masih dimuat di belakang layar */
  loadingRemote: boolean;
  cachedKeys: Set<string>;
  downloaded: Set<string>;
  busy: Set<string>;
  load: () => Promise<void>;
  retry: () => Promise<void>;
  addTracks: (incoming: Track[]) => void;
  download: (t: Track) => Promise<void>;
  remove: (t: Track) => Promise<void>;
}

const downloadedIds = (tracks: Track[], keys: Set<string>) => new Set(tracks.filter((t) => keys.has(audioKey(t))).map((t) => t.id));

export const useLibrary = create<LibraryState>((set, get) => ({
  tracks: [], status: 'idle', loadingRemote: false, cachedKeys: new Set(), downloaded: new Set(), busy: new Set(),
  async retry() { set({ status: 'idle' }); await get().load(); },
  addTracks(incoming) {
    set((s) => {
      const tracks = mergeTracks(s.tracks, incoming);
      return tracks === s.tracks ? s : { tracks, downloaded: downloadedIds(tracks, s.cachedKeys) };
    });
  },
  async load() {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading' });
    try {
      const [catalog, cachedKeys] = await Promise.all([staticCatalog.tracks(), listCachedAudio()]);
      const tracks = mergeTracks(catalog, readSavedTracks());
      set({ tracks, cachedKeys, downloaded: downloadedIds(tracks, cachedKeys), status: 'ready' });
    } catch {
      set({ status: 'error' });
      return;
    }
    if (!jamendo) return;
    set({ loadingRemote: true });
    try {
      const featured = await jamendo.featured(FEATURED_PER_GENRE);
      set((s) => ({ tracks: adoptGenres(s.tracks, featured) }));
      get().addTracks(featured);
    } catch { /* katalog demo tetap jalan */ }
    finally { set({ loadingRemote: false }); }
  },
  async download(t) {
    if (!canDownload(t)) { toast('Penyedia tidak mengizinkan unduhan lagu ini.'); return; }
    const flag = (on: boolean) => set((s) => { const busy = new Set(s.busy); if (on) busy.add(t.id); else busy.delete(t.id); return { busy }; });
    flag(true);
    try {
      await downloadTrack(t);
      set((s) => { const cachedKeys = new Set(s.cachedKeys).add(audioKey(t)); return { cachedKeys, downloaded: downloadedIds(s.tracks, cachedKeys) }; });
      toast(`“${t.title}” siap diputar offline`);
    } catch (e) {
      toast(downloadErrorMessage(e, { source: t.source, online: navigator.onLine }));
    } finally { flag(false); }
  },
  async remove(t) {
    await removeTrack(t);
    set((s) => { const cachedKeys = new Set(s.cachedKeys); cachedKeys.delete(audioKey(t)); return { cachedKeys, downloaded: downloadedIds(s.tracks, cachedKeys) }; });
  }
}));

/** Simpan data lagu yang masih dipakai. Sebelum katalog siap, simpanan lama belum dimuat, jadi jangan ditimpa. */
function persistSavedTracks() {
  const { status, tracks, downloaded } = useLibrary.getState();
  if (status !== 'ready') return;
  const { favorites, history, last } = useSession.getState();
  saveTracks(tracks, new Set([...downloaded, ...favorites, ...history, ...(last ? [last.id] : [])]));
}
useLibrary.subscribe((s, p) => { if (s.status !== p.status || s.tracks !== p.tracks || s.downloaded !== p.downloaded) persistSavedTracks(); });
// posisi putar berubah tiap beberapa detik; hanya perubahan daftar lagu yang perlu disimpan
useSession.subscribe((s, p) => { if (s.favorites !== p.favorites || s.history !== p.history || s.last?.id !== p.last?.id) persistSavedTracks(); });
