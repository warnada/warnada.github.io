import { create } from 'zustand';
import type { Track } from '@/lib/types';

interface UiState {
  toast: { id: number; text: string; action?: { label: string; run: () => void } } | null;
  themeSheet: boolean;
  queueSheet: boolean;
  /** lembar persetujuan YouTube */
  youtubeSheet: boolean;
  /** layar penuh timer tidur */
  sleepSheet: boolean;
  /** lagu yang sedang dibuatkan surat (layar Kirim langit); null = tertutup */
  letterTrack: Track | null;
  /** surat kiriman dari link sedang terbuka */
  letterOpen: boolean;
  /** tempat video di halaman ini; null = video menempel di bawah */
  videoSlot: HTMLElement | null;
  /** tempat video di lembar yang sedang terbuka; menang atas videoSlot */
  sheetSlot: HTMLElement | null;
  lyricsPanel: boolean;
  panelTab: 'lyrics' | 'queue';
  setUi: (p: Partial<Omit<UiState, 'setUi'>>) => void;
}
export const useUi = create<UiState>((set) => ({ toast: null, themeSheet: false, queueSheet: false, youtubeSheet: false, sleepSheet: false, letterTrack: null, letterOpen: false, videoSlot: null, sheetSlot: null, lyricsPanel: true, panelTab: 'lyrics', setUi: (p) => set(p) }));

/** Ada lembar atau layar penuh yang terbuka di atas halaman. */
export const sheetOpen = (s: Pick<UiState, 'themeSheet' | 'queueSheet' | 'youtubeSheet' | 'sleepSheet' | 'letterTrack' | 'letterOpen'>) => s.themeSheet || s.queueSheet || s.youtubeSheet || s.sleepSheet || !!s.letterTrack || s.letterOpen;

/** Yang menutupi video: YouTube tidak boleh diputar di baliknya. Antrean dan warna aksen tidak termasuk karena menampilkan videonya sendiri (SheetVideo). */
export const videoCovered = (s: Pick<UiState, 'youtubeSheet' | 'sleepSheet' | 'letterTrack' | 'letterOpen'>) => s.youtubeSheet || s.sleepSheet || !!s.letterTrack || s.letterOpen;

let timer: number | undefined;
/** ms 0 = tetap tampil sampai ditutup. Mengembalikan id untuk dismissToast. */
export function toast(text: string, action?: { label: string; run: () => void }, ms = 4000): number {
  const id = Date.now();
  useUi.setState({ toast: { id, text, action } });
  clearTimeout(timer);
  if (ms > 0) timer = window.setTimeout(() => useUi.setState((s) => (s.toast?.id === id ? { toast: null } : s)), ms);
  return id;
}
/** Dengan id: hanya bila toast itu yang masih tampil. */
export const dismissToast = (id?: number) => useUi.setState((s) => (id === undefined || s.toast?.id === id ? { toast: null } : s));
