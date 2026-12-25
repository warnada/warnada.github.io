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
  lyricsPanel: boolean;
  panelTab: 'lyrics' | 'queue';
  setUi: (p: Partial<Omit<UiState, 'setUi'>>) => void;
}
export const useUi = create<UiState>((set) => ({ toast: null, themeSheet: false, queueSheet: false, youtubeSheet: false, sleepSheet: false, letterTrack: null, letterOpen: false, videoSlot: null, lyricsPanel: true, panelTab: 'lyrics', setUi: (p) => set(p) }));

/** Lembar yang menutupi layar: video YouTube tidak boleh diputar di baliknya. */
export const sheetOpen = (s: Pick<UiState, 'themeSheet' | 'queueSheet' | 'youtubeSheet' | 'sleepSheet' | 'letterTrack' | 'letterOpen'>) => s.themeSheet || s.queueSheet || s.youtubeSheet || s.sleepSheet || !!s.letterTrack || s.letterOpen;

let timer: number | undefined;
export function toast(text: string, action?: { label: string; run: () => void }, ms = 4000) {
  const id = Date.now();
  useUi.setState({ toast: { id, text, action } });
  clearTimeout(timer);
  if (ms > 0) timer = window.setTimeout(() => useUi.setState((s) => (s.toast?.id === id ? { toast: null } : s)), ms);
}
export const dismissToast = () => useUi.setState({ toast: null });
