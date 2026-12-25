import { isYoutube } from './youtube';
import { weatherFor, type Weather } from './sky';
import type { Track } from './types';

/** Suasana yang bisa dipilih di Beranda: satu langit, satu kata sehari-hari. */
export const MOODS: readonly { weather: Weather; label: string }[] = [
  { weather: 'rain', label: 'Galau' }, { weather: 'sunny', label: 'Ceria' }, { weather: 'sunset', label: 'Semangat' },
  { weather: 'dusk', label: 'Syahdu' }, { weather: 'aurora', label: 'Joget' }, { weather: 'meadow', label: 'Adem' }
];

/** Suasana sebuah lagu; null untuk lagu YouTube karena langitnya hanya hiasan (genrenya tidak diketahui). */
export const moodOf = (t: Track): Weather | null => (isYoutube(t) ? null : weatherFor(t.genre));

/** Antrean satu suasana: mulai dari lagu acak selain yang sedang dimuat, lalu berputar supaya semua lagunya kebagian. Kosong = tidak ada lagu lain. */
export function moodQueue(ids: string[], currentId: string | null, random: number): string[] {
  const others = ids.filter((id) => id !== currentId);
  if (!others.length) return [];
  const start = ids.indexOf(others[Math.min(others.length - 1, Math.floor(random * others.length))]);
  return [...ids.slice(start), ...ids.slice(0, start)];
}
