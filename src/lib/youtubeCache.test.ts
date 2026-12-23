import { describe, expect, it } from 'vitest';
import { youtubeTrack } from './youtube';
import { CHART_TTL_MS, SEARCH_TTL_MS } from './youtubeApi';
import { EMPTY_CACHE, findSearch, parseCache, withSearch } from './youtubeCache';

const track = youtubeTrack('AAAAAAAAAAA', 'Judul', 'Kanal', 1000, 200);
const list = { at: 1000, tracks: [track] };
const stored = (cache: unknown) => JSON.parse(JSON.stringify(cache));

describe('cache YouTube', () => {
  it('utuh setelah disimpan dan dibaca, termasuk durasi', () => {
    const cache = withSearch({ ...EMPTY_CACHE, chart: list }, 'Sheila', list);
    expect(parseCache(stored(cache), 2000)).toEqual(cache);
    expect(findSearch(cache, 'SHEILA')?.tracks).toEqual([track]);
    expect(findSearch(cache, 'lain')).toBeUndefined();
  });
  it('daftar populer 6 jam, pencarian 24 jam', () => {
    const raw = stored(withSearch({ ...EMPTY_CACHE, chart: list }, 'a', list));
    expect(parseCache(raw, 1000 + CHART_TTL_MS)).toMatchObject({ chart: null, searches: [{ term: 'a' }] });
    expect(parseCache(raw, 1000 + SEARCH_TTL_MS)).toEqual(EMPTY_CACHE);
  });
  it('menolak waktu dari masa depan dan isi rusak', () => {
    expect(parseCache({ chart: { at: 9999, tracks: [track] }, searches: [{ at: 1, tracks: 'x', term: 'a' }, null, { ...list }] }, 2000)).toEqual(EMPTY_CACHE);
    expect(parseCache('x', 1)).toEqual(EMPTY_CACHE);
    expect(parseCache({ chart: { at: 1000, tracks: [{ ...track, id: 'yt-../x' }, track] } }, 2000).chart?.tracks).toEqual([track]);
  });
  it('kata yang sama menggantikan yang lama, dan jumlahnya dibatasi', () => {
    let cache = EMPTY_CACHE;
    for (let i = 0; i < 25; i++) cache = withSearch(cache, `kata ${i}`, list);
    cache = withSearch(cache, 'KATA 24', { at: 5, tracks: [] });
    expect(cache.searches).toHaveLength(20);
    expect(cache.searches[0]).toMatchObject({ term: 'kata 24', at: 5 });
    expect(cache.searches.filter((s) => s.term === 'kata 24')).toHaveLength(1);
  });
});
