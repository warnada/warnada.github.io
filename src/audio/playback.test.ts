import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config', () => ({ YOUTUBE_API_KEY: '', JAMENDO_CLIENT_ID: '', LICENSE_POLICY: 'all' }));
vi.mock('./youtube', () => ({
  createYoutube: () => ({ load: () => {}, stop: () => {}, loaded: () => false, time: () => 0, duration: () => 0, play: () => {}, pause: () => {}, seek: () => {}, setLevel: () => {} })
}));

/** <audio> tiruan: peristiwanya dikirim sendiri oleh test, supaya urutannya bisa diatur. */
class FakeAudio {
  static last: FakeAudio;
  src = ''; paused = true; duration = 0; currentTime = 0; error: unknown = null;
  private listeners = new Map<string, { cb: () => void; once: boolean }[]>();
  constructor() { FakeAudio.last = this; }
  addEventListener(type: string, cb: () => void, opts?: { once?: boolean }) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), { cb, once: !!opts?.once }]); }
  fire(type: string) {
    const all = this.listeners.get(type) ?? [];
    this.listeners.set(type, all.filter((l) => !l.once));
    all.forEach((l) => l.cb());
  }
  loaded(duration = 200) { this.duration = duration; this.fire('loadedmetadata'); }
  play() { this.paused = false; this.fire('play'); return Promise.resolve(); }
  pause() { if (!this.paused) { this.paused = true; this.fire('pause'); } }
  load() { this.error = null; this.currentTime = 0; }
}

const song = (id: string) => ({ id, title: id, artist: 'Warnada', album: 'Demo', genre: 'pop', duration: 200, audio: `audio/${id}.mp3`, lyrics: null, size: 1 });

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('location', { href: 'http://localhost/', origin: 'http://localhost' });
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('caches', { open: async () => ({ keys: async () => [] }) });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/** Aplikasi baru dibuka: lagu a dipulihkan di detik 25, metadatanya belum termuat. */
const restored = async () => {
  const engine = await import('./engine');
  const { useLibrary } = await import('@/store/library');
  const { useSession } = await import('@/store/session');
  useLibrary.setState({ status: 'ready', tracks: ['a', 'b', 'c'].map(song) as never });
  useSession.setState({ last: { id: 'a', position: 25 } } as never);
  expect(engine.restoreLast()).toBe(true);
  return { ...engine, useSession, audio: FakeAudio.last };
};

describe('posisi lagu terakhir', () => {
  it('dipasang setelah metadata lagu itu termuat', async () => {
    const { audio } = await restored();
    audio.loaded();
    expect(audio.currentTime).toBe(25);
  });
  it('tidak melewati akhir lagu', async () => {
    const { audio } = await restored();
    audio.loaded(10);
    expect(audio.currentTime).toBe(10);
  });
  it('tidak terbawa ke lagu lain yang diputar sebelum metadatanya termuat', async () => {
    const { audio, playTrack } = await restored();
    playTrack('b');
    audio.loaded();
    expect(audio.currentTime).toBe(0);
  });
  it('tidak menimpa geseran pengguna sebelum metadata termuat', async () => {
    const { audio, seek } = await restored();
    seek(90);
    audio.loaded();
    expect(audio.currentTime).toBe(90);
  });
  it('hanya dipasang sekali: memuat ulang metadata tidak melompat lagi', async () => {
    const { audio } = await restored();
    audio.loaded();
    audio.currentTime = 60;
    audio.loaded();
    expect(audio.currentTime).toBe(60);
  });
  it('terbaca sebagai posisi sekarang selama metadata belum termuat', async () => {
    const { getTime } = await restored();
    expect(getTime()).toBe(25);
  });
});
