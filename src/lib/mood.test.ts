import { describe, expect, it } from 'vitest';
import { MOODS, moodOf, moodQueue } from './mood';
import { WEATHERS } from './sky';
import { GENRES, type Track } from './types';
import { youtubeTrack } from './youtube';

const t = (genre: Track['genre']): Track => ({ id: genre, title: genre, artist: 'a', album: 'b', genre, duration: 1, audio: 'x', lyrics: null, size: 1, source: 'demo' });

describe('MOODS', () => {
  it('tiap langit punya tepat satu suasana', () => {
    expect(MOODS.map((m) => m.weather).sort()).toEqual([...WEATHERS].sort());
    expect(new Set(MOODS.map((m) => m.label)).size).toBe(MOODS.length);
  });
  it('tiap suasana punya genre, jadi tidak ada tombol yang selalu kosong', () => {
    const covered = new Set(GENRES.map((g) => moodOf(t(g))));
    expect(MOODS.every((m) => covered.has(m.weather))).toBe(true);
  });
});

describe('moodOf', () => {
  it('mengikuti genre, dan null untuk YouTube', () => {
    expect(moodOf(t('lofi'))).toBe('rain');
    expect(moodOf(youtubeTrack('M7lc1UVf-VE', 'Judul', 'Kanal', 1))).toBeNull();
  });
});

describe('moodQueue', () => {
  const ids = ['a', 'b', 'c'];
  it('mulai dari lagu acak, lalu berputar ke semua lagu', () => {
    expect(moodQueue(ids, null, 0)).toEqual(['a', 'b', 'c']);
    expect(moodQueue(ids, null, 0.5)).toEqual(['b', 'c', 'a']);
    expect(moodQueue(ids, null, 1)).toEqual(['c', 'a', 'b']);
  });
  it('tidak mulai dari lagu yang sedang dimuat', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) expect(moodQueue(ids, 'b', r)[0]).not.toBe('b');
    expect(moodQueue(ids, 'a', 0)).toEqual(['b', 'c', 'a']);
  });
  it('kosong bila tidak ada lagu lain', () => {
    expect(moodQueue(['a'], 'a', 0)).toEqual([]);
    expect(moodQueue([], null, 0)).toEqual([]);
  });
});
