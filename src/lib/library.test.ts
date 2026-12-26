import { describe, expect, it } from 'vitest';
import { keepSet, mergeTracks } from './library';
import type { Track } from './types';

const t = (id: string, source: Track['source'] = 'demo'): Track => ({ id, title: id, artist: 'a', album: 'b', genre: 'pop', duration: 1, audio: 'audio/x.mp3', lyrics: null, size: 1, source });

describe('mergeTracks', () => {
  it('menambah yang baru, mempertahankan urutan, dan membuang duplikat id', () => {
    const out = mergeTracks([t('a'), t('b')], [t('b', 'jamendo'), t('c', 'jamendo')]);
    expect(out.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(out[1].source).toBe('demo');
  });
  it('mengembalikan array yang sama bila tidak ada yang baru (hindari render ulang)', () => {
    const base = [t('a')];
    expect(mergeTracks(base, [t('a')])).toBe(base);
  });
  it('melengkapi topik suasana lagu lama tanpa mengubah data lainnya', () => {
    const base = [t('a'), t('b')], out = mergeTracks(base, [{ ...t('a', 'jamendo'), topicMood: 'hype' }, t('c')]);
    expect(out).toEqual([{ ...t('a'), topicMood: 'hype' }, t('b'), t('c')]);
    expect(out[1]).toBe(base[1]);
    expect(base[0].topicMood).toBeUndefined();
  });
  it('topik yang sudah ada tidak ditimpa atau dihapus, dan array lama dipakai lagi', () => {
    const base = [{ ...t('a'), topicMood: 'calm' as const }];
    expect(mergeTracks(base, [{ ...t('a'), topicMood: 'hype' }])).toBe(base);
    expect(mergeTracks(base, [t('a')])).toBe(base);
  });
});

describe('keepSet', () => {
  it('isi sama: Set lama dipakai lagi', () => {
    const prev = new Set(['a', 'b']);
    expect(keepSet(prev, new Set(['b', 'a']))).toBe(prev);
  });
  it('isi berbeda, meski jumlahnya sama: Set baru', () => {
    const prev = new Set(['a', 'b']);
    for (const next of [new Set(['a', 'c']), new Set(['a']), new Set(['a', 'b', 'c'])]) expect(keepSet(prev, next)).toBe(next);
  });
});
