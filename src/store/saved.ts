import type { Track } from '@/lib/types';
import { parseSavedTracks, tracksToSave } from '@/lib/saved';
import { LICENSE_POLICY } from '@/config';

const KEY = 'warnada:saved-tracks';

/** Data lagu Jamendo dan YouTube yang disukai/diunduh/pernah diputar, supaya tetap dikenali saat aplikasi dibuka lagi. */
export function readSavedTracks(): Track[] {
  try { return parseSavedTracks(JSON.parse(localStorage.getItem(KEY) ?? '[]'), LICENSE_POLICY); } catch { return []; }
}

export function saveTracks(tracks: Track[], keep: ReadonlySet<string>): void {
  try { localStorage.setItem(KEY, JSON.stringify(tracksToSave(readSavedTracks(), tracks, keep))); } catch { /* penyimpanan penuh atau diblokir: aplikasi tetap jalan */ }
}


/** Hapus data video YouTube dari perangkat (saat pengguna mencabut persetujuan). */
export function forgetYoutubeTracks(): void {
  try { localStorage.setItem(KEY, JSON.stringify(readSavedTracks().filter((t) => t.source !== 'youtube'))); } catch { /* penyimpanan diblokir: tidak ada yang tersimpan */ }
}
