import { describe, expect, it } from 'vitest';
import { adoptGenres, parseSavedTracks, tracksToSave } from './saved';
import type { Track } from './types';

const jm = (n: number, extra: Partial<Track> = {}): Track => ({
  id: `jm-${n}`, title: `Lagu ${n}`, artist: 'A', album: 'B', genre: 'pop', duration: 80, size: 1000,
  audio: `https://prod-1.storage.jamendo.com/?trackid=${n}`, lyrics: null, source: 'jamendo', downloadable: true, artwork: undefined,
  license: { label: 'CC BY-NC-ND 3.0', url: 'https://creativecommons.org/licenses/by-nc-nd/3.0/' }, ...extra
});
const demo: Track = { id: 'demo', title: 'D', artist: 'A', album: 'B', genre: 'lofi', duration: 1, size: 1, audio: 'audio/x.mp3', lyrics: null, source: 'demo' };

describe('parseSavedTracks', () => {
  it('mengembalikan lagu yang sama setelah disimpan sebagai JSON', () => {
    const list = [jm(1), jm(2, { downloadable: false, artwork: 'https://usercontent.jamendo.com/a.jpg' })];
    expect(parseSavedTracks(JSON.parse(JSON.stringify(list)), 'all')).toEqual(list);
  });
  it('membuang entri rusak, ganda, atau dari domain asing', () => {
    const bad = [null, 5, {}, { ...jm(3), audio: 'https://evil.com/a.mp3' }, { ...jm(4), id: 'demo' }, { ...jm(5), genre: 'x' }, { ...jm(6), duration: 0 }, { ...jm(7), license: { label: 'x', url: 'javascript:alert(1)' } }];
    expect(parseSavedTracks([...bad, jm(1), jm(1)], 'all').map((t) => t.id)).toEqual(['jm-1']);
    expect(parseSavedTracks('rusak', 'all')).toEqual([]);
    expect(parseSavedTracks([{ ...jm(1), artwork: 'https://evil.com/a.jpg' }], 'all')[0].artwork).toBeUndefined();
  });
  it('kebijakan commercial membuang lagu NC yang sudah tersimpan', () => {
    const by = jm(2, { license: { label: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' } });
    expect(parseSavedTracks([jm(1), by], 'commercial')).toEqual([by]);
  });
});

describe('tracksToSave', () => {
  it('hanya menyimpan lagu Jamendo yang masih dipakai', () => {
    expect(tracksToSave([jm(2)], [demo, jm(1), jm(2)], new Set(['demo', 'jm-1'])).map((t) => t.id)).toEqual(['jm-1']);
  });
  it('mempertahankan simpanan tab lain yang tidak dikenal sesi ini', () => {
    expect(tracksToSave([jm(9)], [jm(1)], new Set(['jm-1'])).map((t) => t.id)).toEqual(['jm-1', 'jm-9']);
  });
});

describe('adoptGenres', () => {
  it('memperbarui genre tanpa mengubah URL audio', () => {
    const saved = jm(1);
    const [out, other] = adoptGenres([saved, demo], [jm(1, { genre: 'jazz', audio: 'https://prod-2.storage.jamendo.com/?trackid=1' }), jm(1, { genre: 'rock' })]);
    expect(out).toEqual({ ...saved, genre: 'jazz' });
    expect(other).toBe(demo);
  });
});
