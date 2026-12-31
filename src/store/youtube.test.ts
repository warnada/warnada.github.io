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

describe('loadMoreYoutube', () => {
  const ids = (page: number) => Array.from({ length: 50 }, (_, i) => `p${page}${String(i).padStart(9, '0')}`);
  const pageOf = (url: string) => Number(new URL(url).searchParams.get('pageToken')?.slice(1) ?? 1);
  /** `total` halaman; isi tiap halaman bisa diganti. */
  const paged = (total: number, content: (page: number) => string[] = ids) => async (url: string) => {
    if (!url.includes('/search?')) return json({ items: new URL(url).searchParams.get('id')!.split(',').map(video) });
    const page = pageOf(url);
    return json({ items: content(page).map((videoId) => ({ id: { videoId } })), ...(page < total && { nextPageToken: `T${page + 1}` }) });
  };

  it('menambah di bawah hasil lama dan berhenti di 200 lagu', async () => {
    get.mockImplementation(paged(9));
    const s = await open();
    await s.searchYoutube('dan');
    expect(s.state().results).toHaveLength(50);
    const first = s.state().results[0];
    for (let i = 0; i < 6; i++) await s.loadMoreYoutube();
    expect(s.state().results).toHaveLength(200);
    expect(s.state().results[0]).toEqual(first);
    expect(s.state()).toMatchObject({ next: null, pages: 4, moreLoading: false });
    expect(calls('search')).toBe(4);
    const again = await open();
    await again.searchYoutube('dan');
    expect(again.state().results).toHaveLength(200);
    expect(calls('search')).toBe(4);
  });
  it('dilanjutkan dari simpanan setelah aplikasi dibuka lagi', async () => {
    get.mockImplementation(paged(9));
    const s = await open(); await s.searchYoutube('dan'); await s.loadMoreYoutube();
    const again = await open(); await again.searchYoutube('dan'); await again.loadMoreYoutube();
    expect(again.state()).toMatchObject({ pages: 3, next: 'T4' });
    expect(again.state().results).toHaveLength(150);
    expect(calls('search')).toBe(3);
  });
  it('dipanggil berkali-kali saat menggulir hanya memakai satu jatah', async () => {
    get.mockImplementation(paged(9));
    const s = await open(); await s.searchYoutube('dan');
    await Promise.all([s.loadMoreYoutube(), s.loadMoreYoutube(), s.searchYoutube('dan'), s.loadMoreYoutube()]);
    expect(s.state().results).toHaveLength(100);
    expect(calls('search')).toBe(2);
  });
  it('id kembar dibuang, dan halaman tanpa lagu baru dilewati', async () => {
    get.mockImplementation(paged(4, (p) => (p === 3 ? [...ids(1).slice(0, 5), ...ids(3)].slice(0, 50) : ids(1))));
    const s = await open(); await s.searchYoutube('dan'); await s.loadMoreYoutube();
    expect(s.state()).toMatchObject({ pages: 3, next: 'T4' });
    expect(s.state().results).toHaveLength(95);
    expect(new Set(s.state().results.map((t) => t.id)).size).toBe(95);
  });
  it('halaman pertama kosong tetapi masih ada lanjutan: diteruskan', async () => {
    get.mockImplementation(paged(2, (p) => (p === 1 ? [] : ids(2))));
    const s = await open(); await s.searchYoutube('dan');
    expect(s.state().results).toHaveLength(50);
  });
  it('gagal: hasil lama tetap tampil dan bisa dicoba lagi', async () => {
    get.mockImplementation(paged(3));
    const s = await open(); await s.searchYoutube('dan');
    get.mockImplementationOnce(async () => { throw new TypeError('putus'); });
    await s.loadMoreYoutube();
    expect(s.state()).toMatchObject({ error: null, moreError: 'network', moreLoading: false, next: 'T2' });
    expect(s.state().results).toHaveLength(50);
    await s.loadMoreYoutube();
    expect(s.state()).toMatchObject({ moreError: null, pages: 2 });
    expect(s.state().results).toHaveLength(100);
  });
  it('jatah habis dan offline tidak bertanya ke YouTube', async () => {
    get.mockImplementation(paged(3));
    const s = await open(); await s.searchYoutube('dan');
    vi.stubGlobal('navigator', { onLine: false });
    await s.loadMoreYoutube(); expect(s.state().moreError).toBe('offline');
    vi.stubGlobal('navigator', { onLine: true });
    get.mockImplementation(async () => quota());
    await s.loadMoreYoutube(); await s.loadMoreYoutube();
    expect(s.state().moreError).toBe('daily');
    expect(s.state().results).toHaveLength(50);
    expect(calls('search')).toBe(2);
  });
  it('kata diganti atau izin dicabut selama menunggu: lanjutannya tidak ikut tampil', async () => {
    get.mockImplementation(paged(3));
    const s = await open(); await s.searchYoutube('lama');
    const old = s.loadMoreYoutube();
    await s.searchYoutube('baru'); await old;
    expect(s.state()).toMatchObject({ term: 'baru', pages: 1, moreLoading: false });
    expect(s.state().results).toHaveLength(50);
    const late = s.loadMoreYoutube();
    s.settings.getState().set({ youtube: false }); s.forgetYoutubeBrowse(); await late;
    expect(s.state()).toMatchObject({ status: 'idle', results: [], next: null });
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
