import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { forgetFoundLyrics } from '@/lib/lrclib';
import { videoIdOf } from '@/lib/youtube';

export const SHIFT_STEP_S = 0.5;
export const SHIFT_MAX_S = 60;
const SHIFTS_MAX = 200;

interface LyricsState {
  /** lirik lagu YouTube menyala: judul dan artis dikirim ke LRCLIB */
  on: boolean;
  /** geseran waktu lirik per lagu (detik); positif = lirik muncul lebih lambat */
  shifts: Record<string, number>;
  toggle: () => void;
  shift: (id: string, by: number) => void;
  forget: () => void;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const validShift = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v !== 0 && Math.abs(v) <= SHIFT_MAX_S;

/** Data dari localStorage tidak tepercaya. */
export function parseLyricsState(raw: unknown): Pick<LyricsState, 'on' | 'shifts'> {
  if (!isRecord(raw)) return { on: false, shifts: {} };
  const shifts = isRecord(raw.shifts) ? Object.entries(raw.shifts).filter((e): e is [string, number] => !!videoIdOf(e[0]) && validShift(e[1])) : [];
  return { on: raw.on === true, shifts: Object.fromEntries(shifts.slice(-SHIFTS_MAX)) };
}

export const useLyricsStore = create<LyricsState>()(
  persist(
    (set) => ({
      on: false, shifts: {},
      toggle: () => set((s) => ({ on: !s.on })),
      shift: (id, by) => set((s) => {
        const { [id]: old = 0, ...rest } = s.shifts;
        const to = Math.max(-SHIFT_MAX_S, Math.min(SHIFT_MAX_S, old + by));
        return { shifts: Object.fromEntries([...Object.entries(rest), ...(to ? [[id, to] as const] : [])].slice(-SHIFTS_MAX)) };
      }),
      forget: () => { forgetFoundLyrics(); set({ on: false, shifts: {} }); }
    }),
    { name: 'warnada:lyrics', version: 1, partialize: (s) => ({ on: s.on, shifts: s.shifts }), merge: (saved, current) => ({ ...current, ...parseLyricsState(saved) }) }
  )
);
