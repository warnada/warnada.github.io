import type { Genre, Track } from './types';

/** Lagu YouTube tidak punya data genre, jadi tidak ikut filter genre. */
export const hasGenre = (t: Track, genre: Genre): boolean => t.source !== 'youtube' && t.genre === genre;

/** Lagu contoh bawaan versi lama (id tanpa awalan sumber) sudah dihapus dari aplikasi. */
export const isRemovedId = (id: string): boolean => !/^(jm|yt)-/.test(id);

export type LibraryStatus = 'idle' | 'loading' | 'ready' | 'error';
/** Status untuk layar: selama koleksi masih kosong, keadaan Jamendo yang menentukan (memuat atau gagal, bukan "belum ada lagu"). */
export function shownStatus(s: { status: LibraryStatus; empty: boolean; loadingRemote: boolean; remoteFailed: boolean }): LibraryStatus {
  if (s.status !== 'ready' || !s.empty) return s.status;
  return s.loadingRemote ? 'loading' : s.remoteFailed ? 'error' : 'ready';
}

/** Gabungkan lagu baru ke daftar lama tanpa duplikat id. Lagu lama hanya dilengkapi topik suasananya (lagu dari link tidak punya). Mengembalikan array lama bila tak ada yang berubah. */
export function mergeTracks(current: Track[], incoming: Track[]): Track[] {
  const seen = new Set(current.map((t) => t.id));
  const fresh = incoming.filter((t) => !seen.has(t.id) && seen.add(t.id));
  const topics = new Map(incoming.flatMap((t) => (t.topicMood ? [[t.id, t.topicMood] as const] : [])));
  const lacks = (t: Track) => !t.topicMood && topics.has(t.id);
  const known = topics.size && current.some(lacks) ? current.map((t) => (lacks(t) ? { ...t, topicMood: topics.get(t.id) } : t)) : current;
  return fresh.length ? [...known, ...fresh] : known;
}

/** Kembalikan Set lama bila isinya sama, supaya komponen dan memo yang memakainya tidak dihitung ulang percuma. */
export function keepSet<T>(prev: Set<T>, next: Set<T>): Set<T> {
  return prev.size === next.size && [...next].every((v) => prev.has(v)) ? prev : next;
}
