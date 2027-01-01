import { create } from 'zustand';
import type { Genre, Track } from '@/lib/types';

/** Isi lembar daftar. Lagunya dibawa utuh supaya tetap tampil dan tersimpan walau daftar asalnya berganti. */
export type ListSheet =
  /** menu lagu; `playlistId` bila dibuka dari halaman playlist */
  | { kind: 'track'; track: Track; playlistId?: string }
  /** suasana satu lagu YouTube */
  | { kind: 'mood'; track: Track }
  /** nama playlist: ganti nama bila ada `playlistId`, selain itu buat baru berisi `tracks` */
  | { kind: 'name'; playlistId?: string; tracks?: Track[] }
  | { kind: 'add' | 'playlist'; playlistId: string };

/** Yang menunggu persetujuan YouTube: dijalankan hanya bila pengguna setuju. `text` = kata cari; null = link video. */
export interface YoutubeAsk { text: string | null; run: () => void }

/** Tombol di toast: menjalankan sesuatu, atau membuka halaman. */
export type ToastAction = { label: string; run: () => void } | { label: string; to: string };

export type LibraryFilter = 'semua' | 'disukai' | 'offline' | Genre;

interface UiState {
  /** chip yang dipilih di Pustaka; di sini supaya tetap ada saat halamannya dilepas oleh layar Putar */
  libraryFilter: LibraryFilter;
  toast: { id: number; text: string; action?: ToastAction } | null;
  themeSheet: boolean;
  queueSheet: boolean;
  /** menu lagu atau playlist; null = tertutup */
  listSheet: ListSheet | null;
  /** lembar persetujuan YouTube */
  youtubeSheet: boolean;
  /** pencarian atau link yang memunculkan lembar itu; null = dibuka tanpa permintaan */
  youtubeAsk: YoutubeAsk | null;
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
  /** jendela mini yang memuat video YouTube; null = tertutup */
  mini: Window | null;
  lyricsPanel: boolean;
  panelTab: 'lyrics' | 'queue';
  setUi: (p: Partial<Omit<UiState, 'setUi'>>) => void;
}
export const useUi = create<UiState>((set) => ({ libraryFilter: 'semua', toast: null, themeSheet: false, queueSheet: false, listSheet: null, youtubeSheet: false, youtubeAsk: null, sleepSheet: false, letterTrack: null, letterOpen: false, videoSlot: null, sheetSlot: null, mini: null, lyricsPanel: true, panelTab: 'lyrics', setUi: (p) => set(p) }));

/** Ada lembar atau layar penuh yang terbuka di atas halaman. */
export const sheetOpen = (s: Pick<UiState, 'themeSheet' | 'queueSheet' | 'listSheet' | 'youtubeSheet' | 'sleepSheet' | 'letterTrack' | 'letterOpen'>) => s.themeSheet || s.queueSheet || !!s.listSheet || s.youtubeSheet || s.sleepSheet || !!s.letterTrack || s.letterOpen;

type Layers = Pick<UiState, 'themeSheet' | 'queueSheet' | 'listSheet' | 'youtubeSheet' | 'sleepSheet' | 'letterTrack'>;
/** Lapisan yang ditutup tombol Back. Surat kiriman tidak termasuk: ia punya alamat sendiri, jadi Back sudah meninggalkannya. */
export const layerOpen = (s: Layers): boolean => sheetOpen({ ...s, letterOpen: false });
const CONSENT_CLOSED = { youtubeSheet: false, youtubeAsk: null };
/** Permintaan yang menunggu ikut dibuang, supaya tidak berjalan saat YouTube disetujui belakangan untuk hal lain. */
export const closeYoutubeSheet = () => useUi.setState(CONSENT_CLOSED);
export const askYoutube = (youtubeAsk: YoutubeAsk) => useUi.setState({ youtubeSheet: true, youtubeAsk });
/** Tutup satu lapisan. Lembar persetujuan bisa terbuka di atas yang lain, jadi ia lebih dulu. */
export const closeTopLayer = () => useUi.setState((s) => (s.youtubeSheet ? CONSENT_CLOSED : { themeSheet: false, queueSheet: false, listSheet: null, sleepSheet: false, letterTrack: null }));

/** Yang menutupi video: YouTube tidak boleh diputar di baliknya. Antrean, menu lagu, dan warna aksen tidak termasuk karena menampilkan videonya sendiri (SheetVideo). */
export const videoCovered = (s: Pick<UiState, 'youtubeSheet' | 'sleepSheet' | 'letterTrack' | 'letterOpen'>) => s.youtubeSheet || s.sleepSheet || !!s.letterTrack || s.letterOpen;

/** Lembar antrean ikut ditutup: hanya satu lembar yang boleh memegang tempat video. */
export const openListSheet = (listSheet: ListSheet) => useUi.setState({ listSheet, queueSheet: false });
export const closeListSheet = () => useUi.setState({ listSheet: null });

let timer: number | undefined;
/** ms 0 = tetap tampil sampai ditutup. Mengembalikan id untuk dismissToast. */
export function toast(text: string, action?: ToastAction, ms = 4000): number {
  const id = Date.now();
  useUi.setState({ toast: { id, text, action } });
  clearTimeout(timer);
  if (ms > 0) timer = window.setTimeout(() => useUi.setState((s) => (s.toast?.id === id ? { toast: null } : s)), ms);
  return id;
}
/** Dengan id: hanya bila toast itu yang masih tampil. */
export const dismissToast = (id?: number) => useUi.setState((s) => (id === undefined || s.toast?.id === id ? { toast: null } : s));
