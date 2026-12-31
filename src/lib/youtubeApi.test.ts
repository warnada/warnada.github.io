import { describe, expect, it } from 'vitest';
import { cleanTerm, clockLabel, createYoutubeApi, errorKind, parseIsoDuration, parseVideos, quotaResetAt, searchableTerm, YoutubeApiError } from './youtubeApi';

const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC';
const video = (id: string, over: Record<string, unknown> = {}) => ({
  id, snippet: { title: `Judul ${id[0]}`, channelTitle: 'Kanal' }, status: { embeddable: true, privacyStatus: 'public' }, contentDetails: { duration: 'PT4M8S' }, ...over
});
function fakeFetch(...replies: { status?: number; body: unknown }[]) {
  const urls: URL[] = [];
  const get = (async (url: string) => { urls.push(new URL(url)); const r = replies[urls.length - 1]; return new Response(JSON.stringify(r.body), { status: r.status ?? 200 }); }) as unknown as typeof fetch;
  return { get, urls };
}

describe('parseIsoDuration', () => {
  it.each([['PT4M8S', 248], ['PT1H2M3S', 3723], ['PT45S', 45], ['PT3M', 180], ['P1DT0S', 86400], ['P0D', 0], ['P2D', 0], ['4:08', 0], [undefined, 0]])('%s', (v, sec) => expect(parseIsoDuration(v)).toBe(sec));
});

describe('parseVideos', () => {
  it('mengisi judul, kanal, dan durasi', () => expect(parseVideos({ items: [video(A)] }, 7)[0]).toMatchObject({ id: `yt-${A}`, title: 'Judul A', artist: 'Kanal', duration: 248, fetchedAt: 7, source: 'youtube', downloadable: false }));
  it('melewati yang rusak, tidak boleh di-embed, tidak publik, siaran langsung, dan ganda', () => {
    const items = [null, video('pendek'), video(B, { status: { embeddable: false, privacyStatus: 'public' } }), video(B, { status: { embeddable: true, privacyStatus: 'private' } }),
      video(B, { contentDetails: { duration: 'P0D' } }), video(B, { snippet: { title: ' ', channelTitle: 'X' } }), video(A), video(A)];
    expect(parseVideos({ items }, 1).map((t) => t.id)).toEqual([`yt-${A}`]);
  });
  it('membaca suasana dari topik musik', () => {
    const topicCategories = ['https://en.wikipedia.org/wiki/Pop_music', 'https://en.wikipedia.org/wiki/Rock_music'];
    expect(parseVideos({ items: [video(A, { topicDetails: { topicCategories } })] }, 1)[0].topicMood).toBe('hype');
  });
  it.each([[undefined], [null], ['Rock_music'], [{}], [{ topicCategories: 'Rock_music' }], [{ topicCategories: [null, 7, {}] }], [{ topicCategories: ['https://en.wikipedia.org/wiki/Pop_music'] }]])(
    'topik kosong, rusak, atau tanpa suasana (%j): lagunya tetap ada', (topicDetails) => {
      const [track] = parseVideos({ items: [video(A, { topicDetails })] }, 1);
      expect(track.id).toBe(`yt-${A}`);
      expect(track).not.toHaveProperty('topicMood');
    });
  it('menolak bentuk respons yang salah', () => expect(() => parseVideos({ error: 1 }, 1)).toThrow(YoutubeApiError));
});

describe('errorKind', () => {
  const legacy = (reason: string, message = '') => ({ error: { message, errors: [{ reason }] } });
  const limit = (quota_limit: string) => ({ error: { errors: [{ reason: 'rateLimitExceeded' }], details: [{ reason: 'RATE_LIMIT_EXCEEDED', metadata: { quota_limit } }] } });
  it.each([
    [403, legacy('quotaExceeded'), 'daily'], [403, legacy('dailyLimitExceeded'), 'daily'], [429, limit('defaultSearchListPerDayPerProject'), 'daily'],
    [429, legacy('rateLimitExceeded', "Quota exceeded for quota metric 'Search Queries' and limit 'Search Queries per day'"), 'daily'],
    [429, limit('defaultPerMinutePerProject'), 'busy'], [403, legacy('rateLimitExceeded'), 'busy'], [429, null, 'busy'],
    [403, legacy('forbidden'), 'denied'], [400, { error: { details: [{ reason: 'API_KEY_INVALID' }] } }, 'denied'], [400, legacy('invalidParameter'), 'failed'], [500, null, 'failed']
  ])('%i %j = %s', (status, body, kind) => expect(errorKind(status, body)).toBe(kind));
});

describe('createYoutubeApi', () => {
  it('mencari sekali, lalu mengambil data video dengan urutan hasil pencarian', async () => {
    const { get, urls } = fakeFetch({ body: { items: [{ id: { videoId: B } }, { id: { videoId: A } }, { id: {} }, { id: { videoId: B } }] } }, { body: { items: [video(A), video(B)] } });
    expect((await createYoutubeApi('k', get).search('sheila & on', null, 1)).tracks.map((t) => t.id)).toEqual([`yt-${B}`, `yt-${A}`]);
    expect(urls.map((u) => u.pathname.split('/').pop())).toEqual(['search', 'videos']);
    expect(Object.fromEntries(urls[0].searchParams)).toMatchObject({ q: 'sheila & on', type: 'video', videoEmbeddable: 'true', videoCategoryId: '10', regionCode: 'ID' });
    expect(urls[1].searchParams.get('id')).toBe(`${B},${A}`);
  });
  it('hasil kosong tidak meminta data video', async () => {
    const { get, urls } = fakeFetch({ body: {} });
    expect(await createYoutubeApi('k', get).search('zzz')).toEqual({ tracks: [], next: null });
    expect(urls).toHaveLength(1);
  });
  it('halaman lanjutan: 50 per halaman, penandanya diteruskan dan yang aneh diabaikan', async () => {
    const urls: URL[] = [];
    let token: unknown = 'CDIQAA';
    const get = (async (u: string) => { urls.push(new URL(u)); return new Response(JSON.stringify({ nextPageToken: token })); }) as unknown as typeof fetch;
    const api = createYoutubeApi('k', get);
    expect(await api.search('dan')).toEqual({ tracks: [], next: 'CDIQAA' });
    token = 'a&key=x';
    expect(await api.search('dan', 'CDIQAA')).toEqual({ tracks: [], next: null });
    expect(urls.map((u) => u.searchParams.get('pageToken'))).toEqual([null, 'CDIQAA']);
    expect(urls[0].searchParams.get('maxResults')).toBe('50');
    expect(urls[0].searchParams.get('fields')).toContain('nextPageToken');
  });
  it('daftar populer tidak memakai search.list', async () => {
    const { get, urls } = fakeFetch({ body: { items: [video(C)] } });
    expect(await createYoutubeApi('k', get).chart(1)).toHaveLength(1);
    expect(urls[0].pathname).toMatch(/\/videos$/);
    expect(urls[0].searchParams.get('chart')).toBe('mostPopular');
  });
  it('meneruskan jenis galat', async () => {
    const { get } = fakeFetch({ status: 403, body: { error: { errors: [{ reason: 'quotaExceeded' }] } } });
    await expect(createYoutubeApi('k', get).search('abc')).rejects.toMatchObject({ kind: 'daily' });
    await expect(createYoutubeApi('k', (async () => { throw new TypeError('x'); }) as unknown as typeof fetch).chart()).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('jam buka jatah', () => {
  const iso = (s: string) => new Date(quotaResetAt(Date.parse(s))).toISOString();
  it('tengah malam Pasifik, musim dingin dan musim panas', () => {
    expect(iso('2026-12-24T02:00:00.500Z')).toBe('2026-12-24T08:00:00.000Z');
    expect(iso('2026-12-24T08:00:00Z')).toBe('2026-12-25T08:00:00.000Z');
    expect(iso('2026-07-01T12:00:00Z')).toBe('2026-07-02T07:00:00.000Z');
  });
  it('tepat pada hari pergantian jam', () => {
    expect(iso('2026-03-08T08:30:00Z')).toBe('2026-03-09T07:00:00.000Z');
    expect(iso('2026-11-01T07:30:00Z')).toBe('2026-11-02T08:00:00.000Z');
  });
  it('ditulis dalam waktu setempat', () => {
    const at = Date.parse('2026-12-24T08:00:00Z');
    expect(clockLabel(at, Date.parse('2026-12-24T02:00:00Z'), 'Asia/Jakarta')).toBe('pukul 15.00 WIB');
    expect(clockLabel(at, Date.parse('2026-12-23T09:00:00Z'), 'Asia/Jakarta')).toBe('pukul 15.00 WIB besok');
  });
});

describe('searchableTerm', () => {
  it('kata biasa dirapikan', () => expect(searchableTerm('  dewa  19 kangen ')).toBe('dewa 19 kangen'));
  it('terlalu pendek atau kosong = null', () => { expect(searchableTerm('a')).toBeNull(); expect(searchableTerm('  ')).toBeNull(); });
  it('link video, playlist, dan link rusak = null', () => {
    for (const link of ['https://youtu.be/jNQXAC9IVRw', 'https://www.youtube.com/playlist?list=PL123', 'youtube.com/abc']) expect(searchableTerm(link)).toBeNull();
  });
});

describe('cleanTerm', () => {
  it('merapikan spasi dan membatasi panjang', () => { expect(cleanTerm('  sheila   on 7 ')).toBe('sheila on 7'); expect(cleanTerm('x'.repeat(300))).toHaveLength(100); });
  it('menolak yang terlalu pendek', () => { expect(cleanTerm(' a ')).toBeNull(); expect(cleanTerm('')).toBeNull(); });
});
