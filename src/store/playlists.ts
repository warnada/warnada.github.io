import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addToPlaylist, dropTracks, insertPlaylist, newPlaylistId, removeFromPlaylist, renamePlaylist, reorderPlaylist, sanitizePlaylists, type Playlist } from '@/lib/playlists';

export const PLAYLISTS_KEY = 'warnada:playlists';

interface PlaylistState {
  lists: Playlist[];
  /** Mengembalikan id-nya, atau null bila nama kosong atau jumlah playlist sudah penuh. */
  create: (name: string, ids?: string[]) => string | null;
  /** Kembalikan playlist yang baru dihapus ke tempatnya semula. */
  restore: (p: Playlist, at: number) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  /** false = tidak berubah (sudah ada di sana, atau playlist penuh). */
  add: (id: string, trackId: string, at?: number) => boolean;
  drop: (id: string, trackId: string) => void;
  move: (id: string, trackId: string, overId: string) => void;
  forget: (match: (trackId: string) => boolean) => void;
}

/** Playlist buatan pengguna. Hanya id lagunya; data lagu disimpan bersama lagu yang disukai (store/library). */
export const usePlaylists = create<PlaylistState>()(
  persist(
    (set, get) => {
      /** Tanpa perubahan = tidak ditulis ke penyimpanan. */
      const apply = (lists: Playlist[]) => { const changed = lists !== get().lists; if (changed) set({ lists }); return changed; };
      return {
        lists: [],
        create: (name, ids = []) => { const id = newPlaylistId(Date.now(), Math.random()); return apply(insertPlaylist(get().lists, { id, name, ids })) ? id : null; },
        restore: (p, at) => { apply(insertPlaylist(get().lists, p, at)); },
        rename: (id, name) => { apply(renamePlaylist(get().lists, id, name)); },
        remove: (id) => { if (get().lists.some((p) => p.id === id)) set({ lists: get().lists.filter((p) => p.id !== id) }); },
        add: (id, trackId, at) => apply(addToPlaylist(get().lists, id, trackId, at)),
        drop: (id, trackId) => { apply(removeFromPlaylist(get().lists, id, trackId)); },
        move: (id, trackId, overId) => { apply(reorderPlaylist(get().lists, id, trackId, overId)); },
        forget: (match) => { apply(dropTracks(get().lists, match)); }
      };
    },
    {
      name: PLAYLISTS_KEY, version: 1,
      partialize: (s) => ({ lists: s.lists }),
      merge: (saved, current) => ({ ...current, lists: sanitizePlaylists((saved as { lists?: unknown } | undefined)?.lists) })
    }
  )
);
