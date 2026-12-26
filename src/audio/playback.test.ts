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

describe('lagu gagal dimuat', () => {
  /** Antrean a, b, c dengan lagu `first` diminta diputar. */
  const queued = async (first = 'a', state: object = {}) => {
    const engine = await import('./engine');
    const { useLibrary } = await import('@/store/library');
    const { useUi } = await import('@/store/ui');
    useLibrary.setState({ status: 'ready', tracks: ['a', 'b', 'c'].map(song) as never });
    engine.usePlayer.setState(state);
    engine.playTrack(first, ['a', 'b', 'c']);
    const audio = FakeAudio.last;
    return { ...engine, audio, now: engine.usePlayer.getState, fail: () => { audio.error = { code: 4 }; audio.fire('error'); }, text: () => useUi.getState().toast?.text ?? '' };
  };

  it('dilewati ke lagu berikutnya dengan pemberitahuan', async () => {
    const p = await queued();
    p.fail();
    expect(p.now().currentId).toBe('b');
    expect(p.audio.src).toContain('b.mp3');
    expect(p.audio.paused).toBe(false);
    expect(p.text()).toBe('“a” gagal dimuat, dilewati.');
  });
  it('berhenti di akhir antrean', async () => {
    const p = await queued('c');
    p.fail();
    expect(p.now()).toMatchObject({ currentId: 'c', playing: false, buffering: false });
    expect(p.audio.paused).toBe(true);
    expect(p.text()).toBe('Lagu gagal dimuat. Coba lagi.');
  });
  it('ulangi semua: berhenti setelah semuanya gagal, tidak berputar terus', async () => {
    const p = await queued('b', { repeat: 'all' });
    const tried: (string | null)[] = [];
    for (let i = 0; i < 6 && !p.audio.paused; i++) { tried.push(p.now().currentId); p.fail(); }
    expect(tried).toEqual(['b', 'c', 'a']);
    expect(p.now().playing).toBe(false);
  });
  it('acak: tiap lagu dicoba paling banyak sekali', async () => {
    const p = await queued('a', { shuffle: true });
    const tried: (string | null)[] = [];
    for (let i = 0; i < 6 && !p.audio.paused; i++) { tried.push(p.now().currentId); p.fail(); }
    expect([...tried].sort()).toEqual(['a', 'b', 'c']);
  });
  it('ulangi satu lagu tidak mengulang lagu yang gagal', async () => {
    const p = await queued('a', { repeat: 'one' });
    p.fail();
    expect(p.now().currentId).toBe('b');
  });
  it('berhenti setelah lima lagu beruntun gagal', async () => {
    const p = await queued();
    const { useLibrary } = await import('@/store/library');
    const ids = Array.from({ length: 20 }, (_, i) => `x${i}`);
    useLibrary.setState({ tracks: ids.map(song) as never });
    p.playTrack('x0', ids);
    let tries = 0;
    while (tries < 20 && !p.audio.paused) { tries++; p.fail(); }
    expect(tries).toBe(5);
  });
  it('lagu yang berhasil diputar mengulang hitungan dari awal', async () => {
    const p = await queued('a', { repeat: 'all' });
    p.fail();
    p.audio.fire('playing');
    p.playTrack('c');
    p.fail();
    expect(p.now().currentId).toBe('a'); // a boleh dicoba lagi
  });
  it('lagu yang dijeda atau baru dipulihkan tidak memulai lagu lain sendiri', async () => {
    const p = await restored();
    p.audio.fire('error');
    expect(p.usePlayer.getState().currentId).toBe('a');
    expect(p.audio.paused).toBe(true);
  });
  it('tombol putar mencoba lagi dari posisi terakhir', async () => {
    const p = await queued('c');
    p.audio.loaded();
    p.audio.currentTime = 70;
    p.fail();
    p.toggle();
    expect(p.audio.error).toBeNull();
    expect(p.audio.paused).toBe(false);
    p.audio.loaded();
    expect(p.audio.currentTime).toBe(70);
  });
  it('penolakan play() dari lagu lama tidak mematikan status lagu baru', async () => {
    const p = await queued();
    let reject: (e: Error) => void = () => {};
    p.audio.play = () => { p.audio.paused = false; p.audio.fire('play'); return new Promise<void>((...settle) => { reject = settle[1]; }); };
    p.playTrack('b');
    const old = reject;
    p.playTrack('c');
    old(new Error('AbortError'));
    await Promise.resolve(); await Promise.resolve();
    expect(p.now()).toMatchObject({ currentId: 'c', playing: true, buffering: true });
  });
});
