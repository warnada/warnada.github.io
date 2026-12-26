import { beforeEach, describe, expect, it } from 'vitest';
import { parseLyricsState, useLyricsStore } from './lyrics';

const A = 'yt-M7lc1UVf-VE', B = 'yt-jNQXAC9IVRw';

describe('simpanan lirik', () => {
  beforeEach(() => useLyricsStore.getState().forget());
  it('geseran per lagu; kembali ke nol = dihapus', () => {
    const { shift } = useLyricsStore.getState();
    shift(A, 0.5); shift(A, 0.5); shift(B, -0.5);
    expect(useLyricsStore.getState().shifts).toEqual({ [A]: 1, [B]: -0.5 });
    shift(B, 0.5);
    expect(useLyricsStore.getState().shifts).toEqual({ [A]: 1 });
  });
  it('geseran dibatasi', () => {
    useLyricsStore.getState().shift(A, 999);
    expect(useLyricsStore.getState().shifts[A]).toBe(60);
  });
  it('forget menghapus pilihan dan semua ID', () => {
    useLyricsStore.getState().toggle(); useLyricsStore.getState().shift(A, 1);
    useLyricsStore.getState().forget();
    expect(useLyricsStore.getState()).toMatchObject({ on: false, shifts: {} });
  });
  it('data rusak dibuang', () => {
    expect(parseLyricsState(null)).toEqual({ on: false, shifts: {} });
    expect(parseLyricsState({ on: 'ya', shifts: { [A]: 2, [B]: 'x', lain: 1, 'yt-../../etc': 1 } })).toEqual({ on: false, shifts: { [A]: 2 } });
    expect(parseLyricsState({ on: true, shifts: { [A]: 900, [B]: Infinity } })).toEqual({ on: true, shifts: {} });
  });
});
