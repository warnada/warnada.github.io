import { describe, expect, it } from 'vitest';
import { bekalOrder, bekalView, favoriteSkies, MAX_MISSES, pickBekal, spokenDuration, stopReason, totalSeconds } from './bekal';
import type { Genre, Track } from './types';

const song = (id: string, genre: Genre, p: Partial<Track> = {}): Track => ({ id, title: id, artist: 'a', album: 'b', genre, duration: 240, audio: id, lyrics: null, size: 100, source: 'jamendo', ...p });
const ids = (l: Track[]) => l.map((t) => t.id);
const none = { favorites: [], history: [], downloaded: new Set<string>() };

describe('favoriteSkies', () => {
  const tracks = [song('r1', 'lofi'), song('r2', 'lofi'), song('s1', 'pop'), song('yt', 'pop', { source: 'youtube' })];
  it('terbanyak didengar di depan; YouTube dan id tak dikenal tidak dihitung', () => {
    expect(favoriteSkies(tracks, ['s1', 'r1', 'r2', 'yt', 'yt', 'yt', 'hilang'])).toEqual(['rain', 'sunny']);
  });
  it('belum pernah mendengar apa pun: kosong', () => expect(favoriteSkies(tracks, [])).toEqual([]));
});

describe('bekalOrder', () => {
  it('YouTube, yang dilarang diunduh, dan yang sudah ada tidak ikut', () => {
    const tracks = [song('a', 'pop'), song('b', 'pop', { downloadable: false }), song('c', 'pop', { source: 'youtube' }), song('d', 'pop')];
    expect(ids(bekalOrder(tracks, { ...none, downloaded: new Set(['d']) }))).toEqual(['a']);
  });
  it('langit yang sering didengar dulu, lagu disukai di depannya, lalu langit lain', () => {
    const tracks = [song('pop1', 'pop'), song('lofi1', 'lofi'), song('lofi2', 'lofi'), song('edm1', 'edm')];
    expect(ids(bekalOrder(tracks, { ...none, favorites: ['lofi2'] }))).toEqual(['lofi2', 'lofi1', 'pop1', 'edm1']);
  });
  it('lagu yang sudah diunduh tetap ikut menentukan langit', () => {
    const tracks = [song('pop1', 'pop'), song('edm1', 'edm'), song('edm2', 'edm')];
    expect(ids(bekalOrder(tracks, { ...none, history: ['edm1'], downloaded: new Set(['edm1']) }))).toEqual(['edm2', 'pop1']);
  });
  it('pengguna baru: semua langit bergiliran', () => {
    const tracks = [song('r1', 'lofi'), song('r2', 'lofi'), song('s1', 'pop'), song('s2', 'pop'), song('a1', 'edm')];
    expect(ids(bekalOrder(tracks, none))).toEqual(['r1', 's1', 'a1', 'r2', 's2']);
  });
  it('katalog kosong', () => expect(bekalOrder([], none)).toEqual([]));
});

describe('pickBekal', () => {
  const list = Array.from({ length: 20 }, (_, i) => song(`t${i}`, 'pop'));
  it('berhenti begitu durasinya cukup', () => {
    expect(pickBekal(list, 1800)).toHaveLength(8);
    expect(totalSeconds(pickBekal(list, 1800))).toBe(1920);
  });
  it('lagu kurang: semua dibawa', () => expect(pickBekal(list.slice(0, 3), 7200)).toHaveLength(3));
  it('sudah cukup: tidak ada', () => expect(pickBekal(list, 0)).toEqual([]));
  it('rekaman yang jauh melewati durasi dilewati, lagu sesudahnya tetap diambil', () => {
    expect(ids(pickBekal([song('mix', 'pop', { duration: 5400 }), list[0]], 1800))).toEqual(['t0']);
  });
});

describe('stopReason', () => {
  const on = { online: true, aborted: false, misses: 1 };
  const e = new TypeError('Failed to fetch');
  it('satu lagu gagal: lanjut ke lagu berikutnya', () => expect(stopReason(e, on)).toBeNull());
  it('gagal beruntun: berhenti', () => expect(stopReason(e, { ...on, misses: MAX_MISSES })).toBe('failed'));
  it('batal, internet putus, penyimpanan penuh', () => {
    expect(stopReason(e, { ...on, aborted: true })).toBe('cancelled');
    expect(stopReason(e, { ...on, aborted: true, online: false })).toBe('offline');
    expect(stopReason(new DOMException('x', 'QuotaExceededError'), on)).toBe('full');
  });
});

describe('bekalView', () => {
  const base = { phase: 'idle', packed: 0, online: true, loading: false, available: 5 } as const;
  it.each([
    [{}, 'start'], [{ available: 0 }, 'empty'], [{ available: 0, loading: true }, 'start'], [{ online: false }, 'offline'],
    [{ phase: 'busy', online: false }, 'busy'],
    [{ phase: 'done', packed: 3 }, 'done'], [{ phase: 'done', packed: 3, online: false }, 'done'], [{ phase: 'done' }, 'start'],
    [{ phase: 'stopped' }, 'stopped'], [{ phase: 'stopped', online: false }, 'offline'], [{ phase: 'stopped', packed: 1, online: false }, 'stopped']
  ] as const)('%o -> %s', (p, view) => expect(bekalView({ ...base, ...p })).toBe(view));
});

it('spokenDuration', () => {
  expect([20, 1800, 3600, 3720, 7260].map(spokenDuration)).toEqual(['1 menit', '30 menit', '1 jam', '1 jam 2 menit', '2 jam 1 menit']);
});
