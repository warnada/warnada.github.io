import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/config', () => ({ YOUTUBE_API_KEY: 'kunci-uji' }));
const KEY = 'warnada:youtube-cache';
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb';
const video = (id: string) => ({ id, snippet: { title: `Lagu ${id[0]}`, channelTitle: 'Kanal' }, status: { embeddable: true, privacyStatus: 'public' }, contentDetails: { duration: 'PT4M2S' } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const quota = () => json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, 403);

let data: Map<string, string>;
let get: ReturnType<typeof vi.fn<(url: string) => Promise<Response>>>;
const calls = (path: string) => get.mock.calls.filter(([u]) => u.includes(`/v3/${path}?`)).length;
const reply = (ids: string[]) => async (url: string) => (url.includes('/search?') ? json({ items: ids.map((videoId) => ({ id: { videoId } })) }) : json({ items: ids.map(video) }));

/** Modul dimuat ulang tiap uji supaya keadaan dan penanda jatahnya bersih, seperti membuka aplikasi lagi. */
async function open() {
  vi.resetModules();
  const settings = await import('./settings');
  const store = await import('./youtube');
  settings.useSettings.getState().set({ youtube: true });
  return { ...store, settings: settings.useSettings, state: store.useYoutubeBrowse.getState };
}

beforeEach(() => {
  data = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) });
  vi.stubGlobal('navigator', { onLine: true });
  get = vi.fn(reply([A, B]));
  vi.stubGlobal('fetch', get);
});
afterEach(() => vi.unstubAllGlobals());

describe('searchYoutube', () => {
  it('menampilkan hasil, lalu memakai simpanan setelah aplikasi dibuka lagi', async () => {
    const s = await open();
    await s.searchYoutube('  Sheila   on 7 ');
    expect(s.state()).toMatchObject({ term: 'Sheila on 7', status: 'done', error: null });
    expect(s.state().results.map((t) => t.id)).toEqual([`yt-${A}`, `yt-${B}`]);
    expect(s.state().pool.has(`yt-${A}`)).toBe(true);
    const again = await open();
    await again.searchYoutube('sheila on 7');
    expect(again.state().results).toHaveLength(2);
    expect(calls('search')).toBe(1);
  });
  it('kata yang menunggu izin dilupakan begitu pencarian berjalan atau dibersihkan', async () => {
    const s = await open();
    s.useYoutubeBrowse.setState({ held: 'hujan' });
    await s.searchYoutube('hujan');
    expect(s.state().held).toBe('');
    s.useYoutubeBrowse.setState({ held: 'hujan' });
    s.clearYoutubeSearch();
    expect(s.state().held).toBe('');
  });
  it('tanpa izin tidak ada permintaan', async () => {
    const s = await open();
    s.settings.getState().set({ youtube: false });
    await s.searchYoutube('dan'); await s.loadYoutubeChart();
    expect(get).not.toHaveBeenCalled();
  });
  it('jatah habis: tidak bertanya lagi, tetapi simpanan tetap bisa dibuka', async () => {
    const s = await open();
    await s.searchYoutube('dan');
    get.mockImplementation(async () => quota());
    await s.searchYoutube('kita'); await s.searchYoutube('sephia');
    expect(s.state()).toMatchObject({ term: 'sephia', error: 'daily', results: [] });
    expect(calls('search')).toBe(2);
    await s.searchYoutube('dan');
    expect(s.state()).toMatchObject({ error: null, term: 'dan' });
  });
  it('link, kata pendek, dan offline ditolak tanpa memakai jatah', async () => {
    const s = await open();
    await s.searchYoutube(`https://youtu.be/${A}`); expect(s.state().error).toBe('link');
    await s.searchYoutube('a'); expect(s.state().error).toBe('short');
    vi.stubGlobal('navigator', { onLine: false });
    await s.searchYoutube('dan'); expect(s.state().error).toBe('offline');
    expect(get).not.toHaveBeenCalled();
  });
  it('jawaban lama tidak menimpa pencarian yang lebih baru', async () => {
    const s = await open();
    let release = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    get.mockImplementation(async (url) => { if (url.includes('q=lama')) await gate; return reply(url.includes('q=lama') ? [A] : [B])(url); });
    const old = s.searchYoutube('lama');
    await s.searchYoutube('baru');
    release(); await old;
    expect(s.state().term).toBe('baru');
  });
  it('izin dicabut selama menunggu: tidak ada yang tampil atau tersimpan', async () => {
    const s = await open();
    const pending = [s.searchYoutube('dan'), s.loadYoutubeChart()];
    s.settings.getState().set({ youtube: false }); s.forgetYoutubeBrowse();
    await Promise.all(pending);
    expect(s.state()).toMatchObject({ status: 'idle', results: [], chart: null, chartLoading: false });
    expect(s.state().pool.size).toBe(0);
    expect(data.has(KEY)).toBe(false);
  });
});

describe('loadYoutubeChart', () => {
  it('dimuat sekali lalu dipakai ulang, juga setelah aplikasi dibuka lagi', async () => {
    const s = await open();
    await Promise.all([s.loadYoutubeChart(), s.loadYoutubeChart()]); await s.loadYoutubeChart();
    expect(s.state().chart?.tracks).toHaveLength(2);
    const again = await open(); await again.loadYoutubeChart();
    expect(again.state().chart?.tracks).toHaveLength(2);
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('gagal atau kosong bisa dicoba lagi', async () => {
    const s = await open();
    get.mockImplementationOnce(async () => { throw new TypeError('putus'); });
    await s.loadYoutubeChart(); expect(s.state()).toMatchObject({ chart: null, chartError: 'network', chartLoading: false });
    get.mockImplementationOnce(async () => json({ items: [] }));
    await s.loadYoutubeChart(); expect(s.state().chart?.tracks).toHaveLength(0);
    await s.loadYoutubeChart(); expect(s.state().chart?.tracks).toHaveLength(2);
  });
});
