import type { Genre, Track } from './types';

/** Lagu YouTube tidak punya data genre, jadi tidak ikut filter genre. */
export const hasGenre = (t: Track, genre: Genre): boolean => t.source !== 'youtube' && t.genre === genre;

/** Gabungkan lagu baru ke daftar lama tanpa duplikat id. Mengembalikan array lama bila tak ada yang baru. */
export function mergeTracks(current: Track[], incoming: Track[]): Track[] {
  const seen = new Set(current.map((t) => t.id));
  const fresh = incoming.filter((t) => !seen.has(t.id) && seen.add(t.id));
  return fresh.length ? [...current, ...fresh] : current;
}

/** Kembalikan Set lama bila isinya sama, supaya komponen dan memo yang memakainya tidak dihitung ulang percuma. */
export function keepSet<T>(prev: Set<T>, next: Set<T>): Set<T> {
  return prev.size === next.size && [...next].every((v) => prev.has(v)) ? prev : next;
}
