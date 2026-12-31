import { describe, expect, it } from 'vitest';
import { migrateSettings, sanitizeSettings } from './validate';

describe('sanitizeSettings', () => {
  const def = { accent: 'lilac', theme: 'dark', followGenre: true, offlineMode: false, bannerDismissed: false, blurTransition: true, youtube: false, youtubeRenew: false } as const;
  it('membuang nilai tak valid dan mempertahankan yang valid', () => {
    expect(sanitizeSettings({ accent: '"><script>', theme: 'neon', followGenre: 'ya', offlineMode: true }, def)).toEqual({ ...def, offlineMode: true });
    expect(sanitizeSettings({ accent: 'sage', theme: 'light' }, def)).toEqual({ ...def, accent: 'sage', theme: 'light' });
  });
  it('tahan terhadap input bukan objek', () => expect(sanitizeSettings(42, def)).toEqual(def));
});

describe('migrateSettings', () => {
  it('v1: blur dimatikan', () => expect(migrateSettings({ blurTransition: true, theme: 'light' }, 1)).toEqual({ blurTransition: false, theme: 'light' }));
  it('v2: izin YouTube lama harus diperbarui, pilihan blur dipertahankan', () =>
    expect(migrateSettings({ blurTransition: true, youtube: true }, 2)).toEqual({ blurTransition: true, youtube: false, youtubeRenew: true }));
  it('v2 tanpa izin YouTube tidak diminta memperbarui', () => expect(migrateSettings({ youtube: false }, 2)).toEqual({ youtube: false }));
  it('v3: izin baru tidak disentuh', () => expect(migrateSettings({ youtube: true, youtubeRenew: false }, 3)).toEqual({ youtube: true, youtubeRenew: false }));
  it('tahan terhadap data rusak', () => expect(migrateSettings('x', 1)).toBe('x'));
});

describe('sanitizeSettings: data lama', () => {
  const def = { accent: 'lilac', theme: 'dark', followGenre: true, offlineMode: false, bannerDismissed: false, blurTransition: true, youtube: false, youtubeRenew: false } as const;
  it('mengabaikan field genre lama tanpa merusak pengaturan lain', () => {
    expect(sanitizeSettings({ genre: 'jazz', theme: 'light', offlineMode: true }, def)).toEqual({ ...def, theme: 'light', offlineMode: true });
  });
});
