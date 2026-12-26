import { beforeEach, describe, expect, it } from 'vitest';
import { parsePicks, useMoodStore } from './mood';

const A = 'yt-M7lc1UVf-VE', B = 'yt-jNQXAC9IVRw';

describe('simpanan suasana', () => {
  beforeEach(() => useMoodStore.getState().forget());
  it('pilihan per lagu; null = kembali otomatis', () => {
    const { pick } = useMoodStore.getState();
    pick(A, 'sad'); pick(B, 'hype'); pick(A, 'happy');
    expect(useMoodStore.getState().picks).toEqual({ [A]: 'happy', [B]: 'hype' });
    pick(A, null);
    expect(useMoodStore.getState().picks).toEqual({ [B]: 'hype' });
  });
  it('lirik tanpa petunjuk tidak menghapus tebakan', () => {
    useMoodStore.getState().hear(A, 'sad'); useMoodStore.getState().hear(A, null);
    expect(useMoodStore.getState().heard).toEqual({ [A]: 'sad' });
  });
  it('forget menghapus semua ID', () => {
    useMoodStore.getState().pick(A, 'sad'); useMoodStore.getState().hear(B, 'sad'); useMoodStore.getState().forget();
    expect(useMoodStore.getState()).toMatchObject({ picks: {}, heard: {} });
  });
  it('data rusak dibuang, jumlahnya dibatasi', () => {
    for (const bad of [null, [], {}, { picks: 'x' }]) expect(parsePicks(bad)).toEqual({});
    expect(parsePicks({ picks: { [A]: 'sad', [B]: 'marah', lain: 'sad' } })).toEqual({ [A]: 'sad' });
    const many = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`yt-${String(i).padStart(11, '0')}`, 'calm']));
    expect(Object.keys(parsePicks({ picks: many }))).toHaveLength(200);
  });
});
