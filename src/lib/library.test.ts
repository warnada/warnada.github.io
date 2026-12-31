import { describe, expect, it } from 'vitest';
import { isRemovedId, keepSet, mergeTracks, shownStatus } from './library';
import type { Track } from './types';

const t = (id: string, source: Track['source'] = 'youtube'): Track => ({ id, title: id, artist: 'a', album: 'b', genre: 'pop', duration: 1, audio: 'audio/x.mp3', size: 1, source });

describe('mergeTracks', () => {
  it('menambah yang baru, mempertahankan urutan, dan membuang duplikat id', () => {
    const out = mergeTracks([t('a'), t('b')], [t('b', 'jamendo'), t('c', 'jamendo')]);
    expect(out.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(out[1].source).toBe('youtube');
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

describe('isRemovedId', () => {
  it('hanya lagu contoh lama, bukan Jamendo atau YouTube', () => {
    expect(['rinai-senja', 'jm-1', 'yt-M7lc1UVf-VE', 'gula-gula'].filter(isRemovedId)).toEqual(['rinai-senja', 'gula-gula']);
  });
});

describe('shownStatus', () => {
  const s = (over: object) => shownStatus({ status: 'ready', empty: true, loadingRemote: false, remoteFailed: false, ...over });
  it('koleksi kosong mengikuti keadaan Jamendo', () => {
    expect(s({ loadingRemote: true })).toBe('loading');
    expect(s({ remoteFailed: true })).toBe('error');
    expect(s({ loadingRemote: true, remoteFailed: true })).toBe('loading');
    expect(s({})).toBe('ready');
  });
  it('koleksi yang berisi tetap tampil walau Jamendo gagal', () => expect(s({ empty: false, remoteFailed: true })).toBe('ready'));
  it('status koleksi sendiri didahulukan', () => { expect(s({ status: 'error', loadingRemote: true })).toBe('error'); expect(s({ status: 'idle' })).toBe('idle'); });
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
