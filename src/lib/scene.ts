import type { Weather } from './sky';

/** Suasana lagu YouTube: menentukan langitnya (songMood.ts). */
export const SONG_MOODS = ['sad', 'happy', 'hype', 'calm', 'electro'] as const;
export type SongMood = (typeof SONG_MOODS)[number];

export const MOOD_LABEL: Record<SongMood, string> = { sad: 'Sedih', happy: 'Ceria', hype: 'Semangat', calm: 'Tenang', electro: 'Elektronik' };

/** Titik warna langit di pilihan suasana lagu. */
export const WEATHER_DOT: Record<Weather, string> = { rain: '#8F9CD8', sunny: '#6FC3F7', sunset: '#FB9292', dusk: '#AC92DF', aurora: '#161A4A', meadow: '#93DCC8' };
