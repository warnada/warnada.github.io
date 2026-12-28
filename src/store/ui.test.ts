import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/lib/types';
import { askYoutube, closeListSheet, closeTopLayer, closeYoutubeSheet, dismissToast, openListSheet, sheetOpen, toast, useUi, videoCovered } from './ui';

const listSheet = { kind: 'track' as const, track: { id: 'yt-a' } as Track };
const closed = { themeSheet: false, queueSheet: false, listSheet: null, youtubeSheet: false, sleepSheet: false, letterTrack: null, letterOpen: false };

describe('videoCovered', () => {
  it('antrean, menu lagu, dan warna aksen menampilkan videonya sendiri, jadi tidak menutupi', () => {
    for (const open of [{ queueSheet: true }, { listSheet }, { themeSheet: true }]) {
      expect(sheetOpen({ ...closed, ...open })).toBe(true);
      expect(videoCovered({ ...closed, ...open })).toBe(false);
    }
  });
  it('lembar izin, layar tidur, dan surat menutupi', () => {
    for (const open of [{ youtubeSheet: true }, { sleepSheet: true }, { letterOpen: true }]) expect(videoCovered({ ...closed, ...open })).toBe(true);
  });
});

describe('askYoutube', () => {
  it('menolak lembar izin dengan cara apa pun membuang permintaan yang menunggu tanpa menjalankannya', () => {
    for (const close of [closeYoutubeSheet, closeTopLayer]) {
      const run = vi.fn();
      askYoutube({ text: 'hujan', run });
      expect(useUi.getState()).toMatchObject({ youtubeSheet: true, youtubeAsk: { text: 'hujan' } });
      close();
      expect(useUi.getState()).toMatchObject({ youtubeSheet: false, youtubeAsk: null });
      expect(run).not.toHaveBeenCalled();
    }
  });
});

describe('libraryFilter', () => {
  it('mulai dari Semua dan tidak ikut berubah saat lembar dibuka atau ditutup', () => {
    expect(useUi.getState().libraryFilter).toBe('semua');
    useUi.setState({ libraryFilter: 'disukai' });
    openListSheet(listSheet); closeTopLayer();
    expect(useUi.getState().libraryFilter).toBe('disukai');
    useUi.setState({ libraryFilter: 'semua' });
  });
});

describe('openListSheet', () => {
  it('menggantikan lembar antrean, tidak menumpuk di atasnya', () => {
    useUi.setState({ queueSheet: true });
    openListSheet(listSheet);
    expect(useUi.getState()).toMatchObject({ queueSheet: false, listSheet });
    closeListSheet();
    expect(sheetOpen(useUi.getState())).toBe(false);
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
