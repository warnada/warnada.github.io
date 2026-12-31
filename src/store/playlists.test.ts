import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config', () => ({ YOUTUBE_API_KEY: '', JAMENDO_CLIENT_ID: '', LICENSE_POLICY: 'all' }));
const DAY = 86_400_000;
const YT = 'yt-aaaaaaaaaaa', YT2 = 'yt-bbbbbbbbbbb';
const yt = (id: string, fetchedAt = Date.now()) => ({ id, title: `Lagu ${id[3]}`, artist: 'Kanal', album: 'YouTube', genre: 'pop', duration: 200, audio: '', size: 0, source: 'youtube', fetchedAt });
const jm = { id: 'jm-1', title: 'Satu', artist: 'Band', album: 'Album', genre: 'pop', duration: 100, audio: 'https://prod-1.storage.jamendo.com/?trackid=1', size: 5, source: 'jamendo', license: { label: 'CC BY', url: 'https://creativecommons.org/licenses/by/3.0/' }, downloadable: true };

let data: Map<string, string>;
let listeners: ((e: { key: string | null }) => void)[];
const stored = (key: string) => JSON.parse(data.get(key) ?? 'null');

beforeEach(() => {
  data = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('location', { href: 'http://localhost/', origin: 'http://localhost' });
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('window', globalThis); // zustand persist membaca window.localStorage
  listeners = [];
  vi.stubGlobal('addEventListener', (type: string, run: (e: { key: string | null }) => void) => { if (type === 'storage') listeners.push(run); });
  vi.stubGlobal('caches', { open: async () => ({ keys: async () => [] }) });
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('tidak boleh ada permintaan jaringan'); }));
  vi.resetModules();
});
afterEach(() => vi.unstubAllGlobals());

const open = async () => {
  const { usePlaylists } = await import('./playlists');
  const { useLibrary } = await import('./library');
  const queue = await import('./queue');
  await useLibrary.getState().load();
  return { lists: usePlaylists, library: useLibrary, queue };
};

describe('playlist tersimpan', () => {
  it('playlist dan data lagunya kembali setelah aplikasi dibuka lagi', async () => {
    const a = await open();
    expect(a.library.getState().status).toBe('ready');
    a.library.getState().addTracks([yt(YT), yt(YT2)] as never);
    const id = a.lists.getState().create('Malam', [YT])!;
    expect(id).toBeTruthy();
    vi.resetModules();
    const b = await open();
    expect(b.lists.getState().lists).toEqual([{ id, name: 'Malam', ids: [YT] }]);
    const ids = b.library.getState().tracks.map((t) => t.id);
    expect(ids).toContain(YT);
    expect(ids).not.toContain(YT2);
  });
  it('nama kosong ditolak, lagu kembar dilaporkan', async () => {
    const { lists } = await open();
    expect(lists.getState().create('  ')).toBeNull();
    const id = lists.getState().create('Satu')!;
    expect(lists.getState().add(id, 'a')).toBe(true);
    expect(lists.getState().add(id, 'a')).toBe(false);
  });
  it('playlist yang diubah tab lain dipakai di sini, lengkap dengan data lagunya, dan tidak tertimpa', async () => {
    const { lists, library } = await open();
    const id = lists.getState().create('Malam')!;
    data.set('warnada:saved-tracks', JSON.stringify([yt(YT)]));
    data.set('warnada:playlists', JSON.stringify({ state: { lists: [{ id, name: 'Malam', ids: [YT] }] }, version: 1 }));
    listeners.forEach((run) => run({ key: 'warnada:playlists' }));
    expect(library.getState().tracks.map((t) => t.id)).toContain(YT);
    lists.getState().add(id, 'jm-2');
    expect(stored('warnada:playlists').state.lists[0].ids).toEqual([YT, 'jm-2']);
    expect(stored('warnada:saved-tracks').map((t: { id: string }) => t.id)).toEqual([YT]);
  });
  it('mencabut izin YouTube membuang lagunya dari playlist dan antrean, playlistnya tetap ada', async () => {
    data.set('warnada:queue', JSON.stringify({ ids: ['jm-2', YT, 'jm-1'], tracks: [yt(YT), jm] }));
    const { lists, library, queue } = await open();
    library.getState().addTracks([yt(YT)] as never);
    lists.getState().create('Campur', ['jm-2', YT]);
    expect(queue.queuedTrack(YT)).toBeTruthy();
    library.getState().forgetYoutube();
    expect(lists.getState().lists[0].ids).toEqual(['jm-2']);
    expect(queue.lastQueue()).toEqual(['jm-2', 'jm-1']);
    expect(queue.queuedTrack(YT)).toBeUndefined();
    expect(queue.queuedTrack('jm-1')).toBeTruthy();
    for (const key of data.keys()) expect(data.get(key), key).not.toContain('aaaaaaaaaaa');
  });
});

describe('antrean tersimpan', () => {
  it('data YouTube yang lewat 30 hari dibuang dari penyimpanan saat dibuka', async () => {
    data.set('warnada:queue', JSON.stringify({ ids: [YT, YT2], tracks: [yt(YT, Date.now() - 31 * DAY), yt(YT2)] }));
    const queue = await import('./queue');
    expect(queue.queuedTrack(YT)).toBeUndefined();
    expect(queue.queuedTrack(YT2)).toBeTruthy();
    expect(stored('warnada:queue').tracks.map((t: { id: string }) => t.id)).toEqual([YT2]);
  });
  it('isi rusak dianggap kosong', async () => {
    data.set('warnada:queue', '{rusak');
    expect((await import('./queue')).lastQueue()).toEqual([]);
    vi.resetModules();
    data.set('warnada:queue', '{"ids":5,"tracks":{"a":1}}');
    expect((await import('./queue')).lastQueue()).toEqual([]);
  });
  it('data lagu yang masih dikenal ikut disimpan', async () => {
    const queue = await import('./queue');
    queue.saveQueue(['jm-1', 'jm-404'], 'jm-1', (id) => (id === 'jm-1' ? jm : undefined) as never);
    expect(stored('warnada:queue')).toEqual({ ids: ['jm-1', 'jm-404'], tracks: [jm] });
  });
});

describe('lagu contoh versi lama', () => {
  it('dibuang dari favorit, riwayat, lagu terakhir, playlist, dan antrean; lagu lain tetap', async () => {
    data.set('warnada:session', JSON.stringify({ state: { favorites: ['rinai-senja', 'jm-1'], history: ['gula-gula', 'jm-1'], recentSearches: ['hujan'], last: { id: 'rinai-senja', position: 9 } }, version: 1 }));
    data.set('warnada:playlists', JSON.stringify({ state: { lists: [{ id: 'p1', name: 'Campur', ids: ['rinai-senja', 'jm-1'] }] }, version: 1 }));
    data.set('warnada:queue', JSON.stringify({ ids: ['rinai-senja', 'jm-1'], tracks: [jm] }));
    data.set('warnada:saved-tracks', JSON.stringify([jm]));
    const { lists, library, queue } = await open();
    const { useSession } = await import('./session');
    const s = useSession.getState();
    expect([s.favorites, s.history, s.recentSearches, s.last]).toEqual([['jm-1'], ['jm-1'], ['hujan'], null]);
    expect(lists.getState().lists).toEqual([{ id: 'p1', name: 'Campur', ids: ['jm-1'] }]);
    expect(queue.lastQueue()).toEqual(['jm-1']);
    expect(library.getState().tracks.map((t) => t.id)).toEqual(['jm-1']);
    expect(stored('warnada:saved-tracks').map((t: { id: string }) => t.id)).toEqual(['jm-1']);
  });
});
