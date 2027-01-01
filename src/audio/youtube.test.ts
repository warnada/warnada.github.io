import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Events { onReady: () => void; onStateChange: (e: { data: number }) => void; onError: (e: { data: number }) => void; onAutoplayBlocked: () => void }
interface FakePlayer { events: Events; getCurrentTime: () => number; seekTo: ReturnType<typeof vi.fn>; loadVideoById: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn>; getVolume: () => number; setVolume: ReturnType<typeof vi.fn> }
interface FakeScript { onerror?: () => void; remove: () => void; src?: string }

let scripts: FakeScript[];
let players: FakePlayer[];
let win: { YT?: unknown; onYouTubeIframeAPIReady?: () => void; setTimeout: typeof setTimeout };

const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const apiReady = async () => {
  win.YT = { Player: class { constructor(_el: unknown, o: { events: Events }) { const p = { events: o.events, loadVideoById: vi.fn(), destroy: vi.fn(), getVolume: () => 60, setVolume: vi.fn(), getCurrentTime: () => 0, seekTo: vi.fn() }; players.push(p); return p; } } };
  win.onYouTubeIframeAPIReady?.();
  await flush();
};

/** Tempat pemutar di dokumen milik sebuah jendela. */
const hostIn = (view: object) => {
  const ownerDocument = { defaultView: view, createElement: () => ({ remove: vi.fn() }), head: { append: (s: FakeScript) => scripts.push(s) } };
  return { replaceChildren: vi.fn(), ownerDocument } as unknown as HTMLElement;
};

async function setup() {
  const mod = await import('./youtube'); // modul baru tiap tes: janji pemuatan API disimpan di tingkat modul
  mod.setYoutubeHost(hostIn(win));
  const on = { onState: vi.fn(), onError: vi.fn(), onBlocked: vi.fn() };
  return { yt: mod.createYoutube(on), on };
}

beforeEach(() => {
  vi.resetModules();
  scripts = []; players = [];
  win = { setTimeout };
  vi.stubGlobal('window', win);
  vi.stubGlobal('location', { origin: 'https://warnada.github.io' });
});
afterEach(() => vi.unstubAllGlobals());

describe('volume timer tidur', () => {
  const start = async () => { const s = await setup(); void s.yt.load('AAAAAAAAAAA'); await apiReady(); return s; };
  it('tanpa timer: volume pilihan pengguna tidak disentuh', async () => {
    const { yt } = await start(); players[0].events.onReady(); yt.setLevel(1);
    expect(players[0].setVolume).not.toHaveBeenCalled();
  });
  it('mengecil dari volume pengguna, lalu kembali ke sana', async () => {
    const { yt } = await start(); players[0].events.onReady();
    yt.setLevel(0.5); yt.setLevel(0.5); yt.setLevel(0.1); yt.setLevel(1);
    expect(players[0].setVolume.mock.calls).toEqual([[30], [6], [60]]);
  });
  it('pemutar baru di tengah pengecilan ikut kecil sejak awal', async () => {
    const { yt } = await start(); yt.setLevel(0.5); players[0].events.onReady();
    expect(players[0].setVolume.mock.calls).toEqual([[30]]);
  });
  it('pemutar dilepas saat kecil: pemutar berikutnya kembali ke volume pengguna', async () => {
    const { yt } = await start(); players[0].events.onReady(); yt.setLevel(0.1); yt.stop(); yt.setLevel(1);
    void yt.load('BBBBBBBBBBB'); await flush(); players[1].events.onReady();
    expect(players[1].setVolume.mock.calls).toEqual([[60]]);
  });
});

describe('createYoutube', () => {
  it('ganti lagu selama API dimuat: hanya lagu terakhir yang diputar', async () => {
    const { yt } = await setup();
    void yt.load('AAAAAAAAAAA'); void yt.load('BBBBBBBBBBB', 12);
    await apiReady();
    expect(scripts).toHaveLength(1);
    expect(players).toHaveLength(1);
    players[0].events.onReady();
    expect(players[0].loadVideoById.mock.calls).toEqual([[{ videoId: 'BBBBBBBBBBB', startSeconds: 12 }]]);
  });

  it('ganti lagu sebelum pemutar siap memakai lagu terbaru', async () => {
    const { yt } = await setup();
    void yt.load('AAAAAAAAAAA');
    await apiReady();
    void yt.load('BBBBBBBBBBB');
    expect(players[0].loadVideoById).not.toHaveBeenCalled();
    players[0].events.onReady();
    expect(players[0].loadVideoById.mock.calls).toEqual([[{ videoId: 'BBBBBBBBBBB', startSeconds: 0 }]]);
  });

  it('sebelum video berputar, posisi yang dilaporkan adalah yang diminta, bukan 0', async () => {
    const { yt } = await setup();
    void yt.load('AAAAAAAAAAA', 88);
    await apiReady();
    players[0].events.onReady();
    expect(yt.time()).toBe(88);
    yt.seek(40);
    expect(yt.time()).toBe(40);
    players[0].events.onStateChange({ data: 1 });
    players[0].getCurrentTime = () => 41;
    expect(yt.time()).toBe(41);
    void yt.load('BBBBBBBBBBB');
    expect(yt.time()).toBe(0); // bukan sisa posisi lagu sebelumnya
  });

  it('dihentikan selama API dimuat: tidak ada pemutar yang dibuat', async () => {
    const { yt, on } = await setup();
    void yt.load('AAAAAAAAAAA'); yt.stop();
    await apiReady();
    expect(players).toHaveLength(0);
    expect(on.onError).not.toHaveBeenCalled();
  });

  it('API gagal dimuat dilaporkan sekali, dan bisa dicoba lagi', async () => {
    const { yt, on } = await setup();
    void yt.load('AAAAAAAAAAA');
    scripts[0].onerror?.();
    await flush();
    expect(on.onError.mock.calls).toEqual([[null, 0]]);
    expect(yt.loaded()).toBe(false);
    void yt.load('AAAAAAAAAAA');
    expect(scripts).toHaveLength(2);
    await apiReady();
    expect(players).toHaveLength(1);
  });

  describe('pemutar yang tidak kunjung siap', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('dilaporkan gagal sekali, dilepas, dan bisa dicoba lagi', async () => {
      const { yt, on } = await setup();
      void yt.load('AAAAAAAAAAA');
      await apiReady();
      vi.advanceTimersByTime(60_000);
      expect(on.onError.mock.calls).toEqual([[null, 0]]);
      expect(players[0].destroy).toHaveBeenCalled();
      expect(yt.loaded()).toBe(false);
      players[0].events.onReady(); // siap terlambat: sudah dilepas
      expect(players[0].loadVideoById).not.toHaveBeenCalled();
      void yt.load('AAAAAAAAAAA');
      await flush();
      expect(players).toHaveLength(2);
    });

    it('sudah siap atau sudah dihentikan: tidak dilaporkan gagal, walau iklannya lama', async () => {
      const { yt, on } = await setup();
      void yt.load('AAAAAAAAAAA');
      await apiReady();
      players[0].events.onReady();
      vi.advanceTimersByTime(60_000);
      yt.stop();
      void yt.load('BBBBBBBBBBB');
      await flush();
      yt.stop();
      vi.advanceTimersByTime(60_000);
      expect(on.onError).not.toHaveBeenCalled();
    });
  });

  it('video yang ditolak melepas pemutar; peristiwa terlambat darinya diabaikan', async () => {
    const { yt, on } = await setup();
    void yt.load('AAAAAAAAAAA');
    await apiReady();
    players[0].events.onReady();
    players[0].events.onStateChange({ data: 1 });
    expect(on.onState).toHaveBeenCalledWith('playing');
    players[0].events.onError({ data: 150 });
    expect(on.onError).toHaveBeenCalledWith(150, expect.any(Number));
    expect(players[0].destroy).toHaveBeenCalled();
    players[0].events.onStateChange({ data: 2 });
    players[0].events.onError({ data: 150 });
    expect(on.onState).toHaveBeenCalledTimes(1);
    expect(on.onError).toHaveBeenCalledTimes(1);
  });

  it('gagal di tengah video melaporkan detik terakhir; gagal sebelum berputar melaporkan detik yang diminta', async () => {
    const { yt, on } = await setup();
    void yt.load('AAAAAAAAAAA', 20);
    await apiReady();
    players[0].events.onReady();
    players[0].events.onError({ data: 5 });
    expect(on.onError).toHaveBeenLastCalledWith(5, 20);
    void yt.load('AAAAAAAAAAA', 20);
    await flush();
    players[1].events.onReady();
    players[1].events.onStateChange({ data: 1 });
    players[1].getCurrentTime = () => 470;
    players[1].events.onError({ data: 5 });
    expect(on.onError).toHaveBeenLastCalledWith(5, 470);
  });
});

describe('jendela mini', () => {
  it('API dimuat di jendela mini, dan dipakai lagi setelah kembali ke halaman', async () => {
    const mod = await import('./youtube');
    const page = hostIn(win); const mini = hostIn({ setTimeout });
    const { yt } = await setup();
    mod.setYoutubeHost(page);
    void yt.load('AAAAAAAAAAA'); await apiReady();
    expect(scripts).toHaveLength(1);
    yt.stop(); mod.setMiniHost(mini);
    expect(mod.inMini()).toBe(true);
    void yt.load('AAAAAAAAAAA', 42);
    expect(scripts).toHaveLength(2);
    yt.stop();
    expect(mini.replaceChildren).toHaveBeenCalled();
    mod.setMiniHost(null);
    void yt.load('AAAAAAAAAAA', 42); await flush();
    expect(scripts).toHaveLength(2);
    expect(players).toHaveLength(2);
  });
});
