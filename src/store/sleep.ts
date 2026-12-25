import { create } from 'zustand';
import type { SleepTimer } from '@/lib/sleep';

/** Timer tidur yang sedang berjalan. Sengaja tidak disimpan: aplikasi yang dibuka lagi mulai tanpa timer. */
export const useSleep = create<{ timer: SleepTimer | null }>(() => ({ timer: null }));
