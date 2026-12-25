import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dismissToast, sheetOpen, toast, useUi, videoCovered } from './ui';

const closed = { themeSheet: false, queueSheet: false, youtubeSheet: false, sleepSheet: false, letterTrack: null, letterOpen: false };

describe('videoCovered', () => {
  it('antrean dan warna aksen menampilkan videonya sendiri, jadi tidak menutupi', () => {
    for (const open of [{ queueSheet: true }, { themeSheet: true }]) {
      expect(sheetOpen({ ...closed, ...open })).toBe(true);
      expect(videoCovered({ ...closed, ...open })).toBe(false);
    }
  });
  it('lembar izin, layar tidur, dan surat menutupi', () => {
    for (const open of [{ youtubeSheet: true }, { sleepSheet: true }, { letterOpen: true }]) expect(videoCovered({ ...closed, ...open })).toBe(true);
  });
});

describe('dismissToast', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('window', globalThis); });
  afterEach(() => { dismissToast(); vi.useRealTimers(); vi.unstubAllGlobals(); });
  it('dengan id lama tidak menutup toast yang lebih baru', () => {
    const old = toast('lama', undefined, 0);
    vi.advanceTimersByTime(10);
    toast('baru', undefined, 0); dismissToast(old);
    expect(useUi.getState().toast?.text).toBe('baru');
  });
});
