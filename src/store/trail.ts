import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addHeard, dayKey, sanitizeTrail, type Heard, type TrailDays } from '@/lib/trail';

const KEY = 'warnada:trail';

/** Jejak langit: hanya tanggal dan lama mendengarkan per langit, tanpa judul lagu, dan hanya di perangkat ini. */
export const useTrail = create<{ days: TrailDays }>()(
  persist(() => ({ days: {} as TrailDays }), {
    name: KEY, version: 1,
    merge: (saved, current) => ({ ...current, days: sanitizeTrail((saved as { days?: unknown } | undefined)?.days) })
  })
);

export const recordHeard = (heard: Heard, seconds: number) =>
  useTrail.setState((s) => ({ days: addHeard(s.days, dayKey(new Date()), heard, seconds) }));

// Tab lain ikut mencatat: ambil catatannya supaya tidak tertimpa oleh salinan lama di tab ini.
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) void useTrail.persist.rehydrate(); });
