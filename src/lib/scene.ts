import type { Weather } from './sky';

/** Suasana lagu di pemutar YouTube: menentukan ekspresi dan gerak Wada. */
export const SONG_MOODS = ['sad', 'happy', 'hype', 'calm', 'electro'] as const;
export type SongMood = (typeof SONG_MOODS)[number];

export const MOOD_LABEL: Record<SongMood, string> = { sad: 'Sedih', happy: 'Ceria', hype: 'Semangat', calm: 'Tenang', electro: 'Elektronik' };

const WEATHER_MOOD: Record<Weather, SongMood> = { rain: 'sad', sunny: 'happy', sunset: 'hype', dusk: 'calm', aurora: 'electro', meadow: 'calm' };
export const moodOfWeather = (w: Weather): SongMood => WEATHER_MOOD[w];

export interface CatMotion {
  /** detik per ketukan */
  beat: number;
  /** ayunan kepala (derajat dan satuan gambar) */
  sway: number;
  nod: number;
  /** kepala turun (+) atau tegak (-) */
  droop: number;
  tilt: number;
  tail: number; tailRest: number;
  /** tinggi ketukan tangan; 0 = tangan diam */
  paw: number;
  ear: number;
  /** detik per buka-tutup mulut */
  sing: number;
  mouth: number;
  notes: number;
}

export const CAT_MOTION: Record<SongMood, CatMotion> = {
  sad: { beat: 1.15, sway: 3.2, nod: 2, droop: 5, tilt: -5, tail: 3, tailRest: 14, paw: 0, ear: 13, sing: 2.4, mouth: 0.75, notes: 1 },
  happy: { beat: 0.55, sway: 6, nod: 4, droop: 0, tilt: 0, tail: 13, tailRest: 0, paw: 8, ear: 0, sing: 1.2, mouth: 1, notes: 3 },
  hype: { beat: 0.42, sway: 2.5, nod: 9, droop: -7, tilt: 0, tail: 9, tailRest: 0, paw: 11, ear: -4, sing: 0.84, mouth: 1.05, notes: 3 },
  calm: { beat: 1.4, sway: 4, nod: 1.5, droop: 1, tilt: 0, tail: 5, tailRest: 0, paw: 0, ear: 3, sing: 2.4, mouth: 0.8, notes: 1 },
  electro: { beat: 0.36, sway: 4, nod: 5, droop: 0, tilt: 0, tail: 11, tailRest: 0, paw: 10, ear: -3, sing: 1.2, mouth: 0.9, notes: 3 }
};

export interface ScenePalette {
  /** langit dari atas ke cakrawala */
  sky: readonly [string, string, string];
  /** bukit terjauh sampai rumput terdekat */
  land: readonly [string, string, string, string];
  glow: string;
}

/** Warna adegan video: lebih pekat daripada SKY supaya bukitnya punya kedalaman. Warna tulisan tetap dari SKY. */
export const SCENE: Record<Weather, ScenePalette> = {
  rain: { sky: ['#8F9CD8', '#C3C4EC', '#F3E0EA'], land: ['#B3B5E0', '#8F93CC', '#6F76B4', '#5A61A0'], glow: '#F6D7EA' },
  sunny: { sky: ['#6FC3F7', '#BFE6FB', '#FFF1CC'], land: ['#C2E9C6', '#8FD49A', '#5FB87A', '#4AA56A'], glow: '#FFF6D8' },
  sunset: { sky: ['#FB9292', '#FFBB90', '#FFE8AE'], land: ['#F3A78C', '#DB7F7A', '#B45F79', '#944A73'], glow: '#FFE0B8' },
  dusk: { sky: ['#AC92DF', '#DBA9D3', '#FFD6AC'], land: ['#BD9ACB', '#9474B6', '#70559B', '#573F83'], glow: '#FFE3C4' },
  aurora: { sky: ['#161A4A', '#2F3A86', '#6163B4'], land: ['#414C95', '#2E3878', '#20285C', '#181E49'], glow: '#BFC6FF' },
  meadow: { sky: ['#93DCC8', '#D3F2D2', '#FFF1BE'], land: ['#CDEBAE', '#A2D88C', '#74BE74', '#57A563'], glow: '#FFFFFF' }
};
