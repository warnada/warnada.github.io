import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SONG_MOODS, type SongMood } from '@/lib/scene';
import { guessMood, weatherOfMood } from '@/lib/songMood';
import { weatherOf, type Weather } from '@/lib/sky';
import type { Track } from '@/lib/types';
import { isYoutube, videoIdOf } from '@/lib/youtube';

const PICKS_MAX = 200;

interface MoodState {
  /** suasana yang dipilih sendiri per lagu YouTube; menang atas tebakan */
  picks: Record<string, SongMood>;
  /** tebakan dari lirik yang sudah tampil; hanya di memori */
  heard: Record<string, SongMood>;
  /** null = kembali ke otomatis */
  pick: (id: string, mood: SongMood | null) => void;
  hear: (id: string, mood: SongMood | null) => void;
  forget: () => void;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Data dari localStorage tidak tepercaya. */
export function parsePicks(raw: unknown): Record<string, SongMood> {
  if (!isRecord(raw) || !isRecord(raw.picks)) return {};
  const valid = Object.entries(raw.picks).filter((e): e is [string, SongMood] => !!videoIdOf(e[0]) && SONG_MOODS.some((m) => m === e[1]));
  return Object.fromEntries(valid.slice(-PICKS_MAX));
}

export const useMoodStore = create<MoodState>()(
  persist(
    (set) => ({
      picks: {}, heard: {},
      pick: (id, mood) => set((s) => {
        const others = Object.entries(s.picks).filter(([k]) => k !== id);
        return { picks: Object.fromEntries([...others, ...(mood ? [[id, mood] as const] : [])].slice(-PICKS_MAX)) };
      }),
      hear: (id, mood) => set((s) => (!mood || s.heard[id] === mood ? s : { heard: { ...s.heard, [id]: mood } })),
      forget: () => set({ picks: {}, heard: {} })
    }),
    { name: 'warnada:mood', version: 1, partialize: (s) => ({ picks: s.picks }), merge: (saved, current) => ({ ...current, picks: parsePicks(saved) }) }
  )
);

/** Tebakan otomatis sebuah lagu YouTube, tanpa melihat pilihan pengguna. null = tidak ada petunjuk. */
export function useGuessedMood(track: Track): SongMood | null {
  const heard = useMoodStore((s) => s.heard[track.id]);
  return guessMood(track, heard);
}

/** Langit lagu di pemutar dan Beranda: lagu YouTube mengikuti suasananya, lagu lain mengikuti genre. */
export function useSongWeather(track: Track | undefined): Weather | undefined {
  const pick = useMoodStore((s) => (track ? s.picks[track.id] : undefined));
  const heard = useMoodStore((s) => (track ? s.heard[track.id] : undefined));
  if (!track) return undefined;
  return isYoutube(track) ? weatherOfMood(pick ?? guessMood(track, heard), track.id) : weatherOf(track);
}
