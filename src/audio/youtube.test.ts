import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Events { onReady: () => void; onStateChange: (e: { data: number }) => void; onError: (e: { data: number }) => void; onAutoplayBlocked: () => void }
interface FakePlayer { events: Events; loadVideoById: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }
interface FakeScript { onerror?: () => void; remove: () => void; src?: string }

let scripts: FakeScript[];
let players: FakePlayer[];
let win: { YT?: unknown; onYouTubeIframeAPIReady?: () => void; setTimeout: typeof setTimeout };

const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const apiReady = async () => {
  win.YT = { Player: class { constructor(_el: unknown, o: { events: Events }) { const p = { events: o.events, loadVideoById: vi.fn(), destroy: vi.fn() }; players.push(p); return p; } } };
  win.onYouTubeIframeAPIReady?.();
  await flush();
};

async function setup() {
  const mod = await import('./youtube'); // modul baru tiap tes: janji pemuatan API disimpan di tingkat modul
  mod.setYoutubeHost({ replaceChildren: vi.fn() } as unknown as HTMLElement);
  const on = { onState: vi.fn(), onError: vi.fn(), onBlocked: vi.fn() };
  return { yt: mod.createYoutube(on), on };
}

beforeEach(() => {
  vi.resetModules();
  scripts = []; players = [];
  win = { setTimeout };
  vi.stubGlobal('window', win);
  vi.stubGlobal('location', { origin: 'https://warnada.github.io' });
  vi.stubGlobal('document', { createElement: () => ({ remove: vi.fn() }), head: { append: (s: FakeScript) => scripts.push(s) } });
});
afterEach(() => vi.unstubAllGlobals());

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
    expect(on.onError.mock.calls).toEqual([[null]]);
    expect(yt.loaded()).toBe(false);
    void yt.load('AAAAAAAAAAA');
    expect(scripts).toHaveLength(2);
    await apiReady();
    expect(players).toHaveLength(1);
  });

  it('video yang ditolak melepas pemutar; peristiwa terlambat darinya diabaikan', async () => {
    const { yt, on } = await setup();
    void yt.load('AAAAAAAAAAA');
    await apiReady();
    players[0].events.onReady();
    players[0].events.onStateChange({ data: 1 });
    expect(on.onState).toHaveBeenCalledWith('playing');
    players[0].events.onError({ data: 150 });
    expect(on.onError).toHaveBeenCalledWith(150);
    expect(players[0].destroy).toHaveBeenCalled();
    players[0].events.onStateChange({ data: 2 });
    players[0].events.onError({ data: 150 });
    expect(on.onState).toHaveBeenCalledTimes(1);
    expect(on.onError).toHaveBeenCalledTimes(1);
  });
});
