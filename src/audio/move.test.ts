import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Pemutar YouTube tiruan: mencatat apa yang diminta engine. */
const yt = vi.hoisted(() => ({ loaded: false, at: 0, loads: [] as [string, number][], plays: 0, handlers: {} as { onState: (s: string) => void; onBlocked: () => void } }));
vi.mock('@/config', () => ({ YOUTUBE_API_KEY: '', JAMENDO_CLIENT_ID: '', LICENSE_POLICY: 'all' }));
vi.mock('./youtube', () => ({
  createYoutube: (handlers: typeof yt.handlers) => {
    yt.handlers = handlers;
    return {
      load: (id: string, at: number) => { yt.loaded = true; yt.at = at; yt.loads.push([id, at]); },
      stop: () => { yt.loaded = false; yt.at = 0; },
      loaded: () => yt.loaded, time: () => yt.at, duration: () => 200,
      play: () => { yt.plays++; }, pause: () => yt.handlers.onState('paused'), seek: () => {}, setLevel: () => {}
    };
  }
}));

const ID = 'yt-aaaaaaaaaaa';
const track = { id: ID, title: 'Lagu', artist: 'Kanal', album: 'YouTube', genre: 'pop', duration: 200, audio: '', size: 0, source: 'youtube', fetchedAt: Date.now() };
let page: { hidden: boolean; addEventListener: () => void };

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  Object.assign(yt, { loaded: false, at: 0, loads: [], plays: 0 });
  page = { hidden: false, addEventListener: () => {} };
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('document', page);
  vi.stubGlobal('Audio', class { paused = true; duration = 0; currentTime = 0; pause() {} addEventListener() {} });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('location', { href: 'http://localhost/', origin: 'http://localhost' });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('caches', { open: async () => ({ keys: async () => [] }) });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** Lagu YouTube sedang diputar di detik 88. */
const playing = async () => {
  const engine = await import('./engine');
  const { useUi } = await import('@/store/ui');
  const { useLibrary } = await import('@/store/library');
  const { useSettings } = await import('@/store/settings');
  useSettings.setState({ youtube: true });
  useLibrary.setState({ tracks: [track] as never });
  engine.playTrack(ID);
  yt.handlers.onState('playing');
  yt.at = 88;
  yt.loads = [];
  const mini = (hidden = false) => useUi.setState({ mini: { document: { hidden } } as never });
  return { ...engine, useUi, mini, state: engine.usePlayer.getState };
};

describe('video pindah antara halaman dan jendela mini', () => {
  it('posisi dibawa dan video lanjut di tempat baru', async () => {
    const a = await playing();
    a.mini();
    const place = vi.fn(() => expect(yt.loaded).toBe(false)); // pemutar lama dilepas dulu
    a.moveVideo(place);
    expect(place).toHaveBeenCalledOnce();
    expect(yt.loads).toEqual([['aaaaaaaaaaa', 88]]);
  });
  it('video yang dijeda tidak berputar sendiri, posisinya dipakai saat diputar', async () => {
    const a = await playing();
    yt.handlers.onState('paused');
    a.mini();
    a.moveVideo(() => {});
    expect(yt.loads).toEqual([]);
    expect(a.state()).toMatchObject({ video: 'off', playing: false, buffering: false });
    a.toggle();
    expect(yt.loads).toEqual([['aaaaaaaaaaa', 88]]);
  });
  it('jendela mini ditutup saat aplikasi tertutup: baru lanjut setelah aplikasi terlihat', async () => {
    const a = await playing();
    a.mini();
    page.hidden = true;
    a.moveVideo(() => a.useUi.setState({ mini: null }));
    expect(yt.loads).toEqual([]);
    page.hidden = false;
    a.videoVisibility();
    expect(yt.loads).toEqual([['aaaaaaaaaaa', 88]]);
    yt.loads = [];
    a.videoVisibility(); // hanya sekali
    expect(yt.loads).toEqual([]);
  });
  it('timer tidur membatalkan lanjut otomatis itu', async () => {
    const a = await playing();
    a.mini();
    page.hidden = true;
    a.moveVideo(() => a.useUi.setState({ mini: null }));
    a.stopPlaying();
    page.hidden = false;
    a.videoVisibility();
    expect(yt.loads).toEqual([]);
  });
});

describe('video di jendela mini', () => {
  it('halaman utama tersembunyi tidak menjeda video', async () => {
    const a = await playing();
    a.mini();
    page.hidden = true;
    yt.handlers.onState('playing');
    expect(a.state().playing).toBe(true);
  });
  it('tanpa jendela mini, halaman tersembunyi menjeda video dan melanjutkannya saat kembali', async () => {
    const a = await playing();
    const back = vi.fn();
    a.onVideoReturn(back);
    page.hidden = true;
    a.videoVisibility();
    expect(a.state().video).toBe('paused');
    page.hidden = false;
    a.videoVisibility();
    expect(yt.plays).toBe(1);
    expect(back).toHaveBeenCalledOnce();
  });
  it('browser menunggu klik: ajakannya di jendela mini, bukan pesan di halaman utama', async () => {
    const a = await playing();
    a.mini();
    a.moveVideo(() => {});
    yt.handlers.onBlocked();
    expect(a.state()).toMatchObject({ video: 'loading', playing: false, buffering: false }); // syarat ajakan di MiniWindow
    expect(a.useUi.getState().toast).toBeNull();
    a.toggle();
    expect(yt.plays).toBe(1);
  });
  it('kembali dari jendela mini lalu browser meminta klik: tawaran lanjut menetap sampai video berputar', async () => {
    const a = await playing();
    a.mini();
    a.moveVideo(() => a.useUi.setState({ mini: null }));
    yt.handlers.onBlocked();
    vi.advanceTimersByTime(60_000);
    const offer = a.useUi.getState().toast;
    expect(offer?.text).toContain('Lanjut dari 1:28');
    if (offer?.action && 'run' in offer.action) offer.action.run();
    expect(yt.plays).toBe(1);
    yt.handlers.onState('playing');
    expect(a.useUi.getState().toast).toBeNull();
  });
  it('di halaman utama ajakannya tetap berupa pesan', async () => {
    const a = await playing();
    yt.handlers.onBlocked();
    expect(a.useUi.getState().toast?.text).toContain('Ketuk videonya');
  });
});
