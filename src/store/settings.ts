import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AccentName, ThemeMode } from '@/lib/types';
import { migrateSettings, sanitizeSettings } from '@/lib/validate';

interface SettingsState {
  accent: AccentName;
  theme: ThemeMode;
  followGenre: boolean;
  offlineMode: boolean;
  bannerDismissed: boolean;
  /** blur opsional saat geser antarmenu (bawaan mati: paling mulus di HP) */
  blurTransition: boolean;
  /** pengguna sudah menyetujui pemakaian YouTube */
  youtube: boolean;
  /** pernah setuju dengan teks lama: YouTube berhenti sampai teks barunya disetujui, datanya tidak dihapus */
  youtubeRenew: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
}

/** Offline sungguhan atau Mode offline aktif. */
export const isOffline = () => useSettings.getState().offlineMode || !navigator.onLine;

const prefersLight = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: light)').matches;

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      accent: 'lilac', theme: prefersLight ? 'light' : 'dark', followGenre: true, offlineMode: false, bannerDismissed: false, blurTransition: false, youtube: false, youtubeRenew: false,
      set: (patch) => set(patch)
    }),
    { name: 'warnada:settings', version: 3, migrate: migrateSettings,
      merge: (saved, current) => ({ ...current, ...sanitizeSettings(saved, current) }), partialize: (s) => ({ accent: s.accent, theme: s.theme, followGenre: s.followGenre, offlineMode: s.offlineMode, bannerDismissed: s.bannerDismissed, blurTransition: s.blurTransition, youtube: s.youtube, youtubeRenew: s.youtubeRenew }) }
  )
);
