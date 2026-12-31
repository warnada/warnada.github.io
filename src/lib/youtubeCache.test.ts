import { describe, expect, it } from 'vitest';
import { youtubeTrack } from './youtube';
import { CHART_TTL_MS, SEARCH_TTL_MS } from './youtubeApi';
import { EMPTY_CACHE, findSearch, parseCache, withSearch } from './youtubeCache';

const track = youtubeTrack('AAAAAAAAAAA', 'Judul', 'Kanal', 1000, 200);
const chart = { at: 1000, tracks: [track] };
const list = { ...chart, pages: 1, next: 'CDIQAA' };
const stored = (cache: unknown) => JSON.parse(JSON.stringify(cache));

describe('cache YouTube', () => {
  it('utuh setelah disimpan dan dibaca, termasuk durasi', () => {
    const cache = withSearch({ ...EMPTY_CACHE, chart }, 'Sheila', list);
    expect(parseCache(stored(cache), 2000)).toEqual(cache);
    expect(findSearch(cache, 'SHEILA')?.tracks).toEqual([track]);
    expect(findSearch(cache, 'lain')).toBeUndefined();
  });
  it('daftar populer 6 jam, pencarian 24 jam', () => {
    const raw = stored(withSearch({ ...EMPTY_CACHE, chart }, 'a', list));
    expect(parseCache(raw, 1000 + CHART_TTL_MS)).toMatchObject({ chart: null, searches: [{ term: 'a' }] });
    expect(parseCache(raw, 1000 + SEARCH_TTL_MS)).toEqual(EMPTY_CACHE);
  });
  it('menolak waktu dari masa depan dan isi rusak', () => {
    expect(parseCache({ chart: { at: 9999, tracks: [track] }, searches: [{ at: 1, tracks: 'x', term: 'a' }, null, { ...list }] }, 2000)).toEqual(EMPTY_CACHE);
    expect(parseCache('x', 1)).toEqual(EMPTY_CACHE);
    expect(parseCache({ chart: { at: 1000, tracks: [{ ...track, id: 'yt-../x' }, track] } }, 2000).chart?.tracks).toEqual([track]);
  });
  it('simpanan versi lama tanpa halaman dibuang, dan penanda rusak atau di batas tidak dilanjutkan', () => {
    const read = (extra: object) => parseCache({ searches: [{ term: 'a', ...chart, ...extra }] }, 2000).searches[0];
    expect(read({})).toBeUndefined();
    expect(read({ pages: 2, next: 'CGQQAA' })).toMatchObject({ pages: 2, next: 'CGQQAA' });
    expect(read({ pages: 2, next: 'x&y' }).next).toBeNull();
    expect(read({ pages: 4, next: 'CGQQAA' }).next).toBeNull();
  });
  it('200 lagu per kata tersimpan utuh, dan totalnya dibatasi 1000 lagu', () => {
    const many = Array.from({ length: 200 }, (_, i) => youtubeTrack(`id${String(i).padStart(9, '0')}`, 'Judul', 'Kanal', 1000, 200));
    let cache = EMPTY_CACHE;
    for (let i = 0; i < 7; i++) cache = withSearch(cache, `kata ${i}`, { ...list, tracks: many });
    expect(cache.searches.map((s) => s.term)).toEqual(['kata 6', 'kata 5', 'kata 4', 'kata 3', 'kata 2']);
    expect(parseCache(stored(cache), 2000).searches[0].tracks).toHaveLength(200);
  });
  it('kata yang sama menggantikan yang lama, dan jumlahnya dibatasi', () => {
    let cache = EMPTY_CACHE;
    for (let i = 0; i < 25; i++) cache = withSearch(cache, `kata ${i}`, list);
    cache = withSearch(cache, 'KATA 24', { at: 5, tracks: [], pages: 1, next: null });
    expect(cache.searches).toHaveLength(20);
    expect(cache.searches[0]).toMatchObject({ term: 'kata 24', at: 5 });
    expect(cache.searches.filter((s) => s.term === 'kata 24')).toHaveLength(1);
  });
});
