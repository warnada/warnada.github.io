import { ACCENTS, type AccentName, type ThemeMode } from './types';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export interface Settings { accent: AccentName; theme: ThemeMode; followGenre: boolean; offlineMode: boolean; bannerDismissed: boolean; blurTransition: boolean; youtube: boolean; youtubeRenew: boolean }

/**
 * Naikkan pengaturan tersimpan ke versi terbaru.
 * v2: blur geser antarmenu jadi opsi yang bawaannya mati, termasuk untuk yang sebelumnya menyala otomatis.
 * v3: kata pencarian kini juga dikirim ke YouTube, jadi yang dulu setuju harus menyetujui teks barunya lebih dulu.
 */
export function migrateSettings(saved: unknown, version: number): unknown {
  if (!isRecord(saved)) return saved;
  return {
    ...saved,
    ...(version < 2 ? { blurTransition: false } : {}),
    ...(version < 3 && saved.youtube === true ? { youtube: false, youtubeRenew: true } : {})
  };
}

/** Data dari localStorage bisa rusak/diubah; ambil hanya nilai valid, sisanya pakai bawaan. */
export function sanitizeSettings(raw: unknown, fallback: Settings): Settings {
  if (!isRecord(raw)) return { ...fallback };
  const bool = (k: keyof Settings) => (typeof raw[k] === 'boolean' ? (raw[k] as boolean) : (fallback[k] as boolean));
  return {
    accent: typeof raw.accent === 'string' && (ACCENTS as readonly string[]).includes(raw.accent) ? (raw.accent as AccentName) : fallback.accent,
    theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : fallback.theme,
    followGenre: bool('followGenre'), offlineMode: bool('offlineMode'), bannerDismissed: bool('bannerDismissed'), blurTransition: bool('blurTransition'), youtube: bool('youtube'), youtubeRenew: bool('youtubeRenew')
  };
}
