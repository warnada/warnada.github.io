import { beforeEach, describe, expect, it } from 'vitest';
import { createMeter } from './meter';

let id: string | null, pos: number, now: number, heard: [string, number][];
const make = () => createMeter({ listening: () => id, position: () => pos, now: () => now, record: (i, s) => heard.push([i, s]) });
const pass = (seconds: number, advance = seconds) => { now += seconds * 1000; pos += advance; };
beforeEach(() => { id = 'a'; pos = 0; now = 1_000_000; heard = []; });

describe('createMeter', () => {
  it('mencatat detik yang berjalan sejak sync terakhir', () => {
    const m = make(); m.sync(); pass(10); m.sync(); pass(5); m.sync();
    expect(heard).toEqual([['a', 10], ['a', 5]]);
  });
  it('tidak mencatat saat jeda, dan sisa sebelum jeda tetap masuk', () => {
    const m = make(); m.sync(); pass(4); id = null;
    expect(m.changed()).toBe(true);
    m.sync(); pass(60, 0); m.sync();
    expect(heard).toEqual([['a', 4]]);
    expect(m.changed()).toBe(false);
  });
  it('perangkat tertidur atau video macet: waktu berlalu tanpa posisi maju tidak dihitung', () => {
    const m = make(); m.sync(); pass(3600, 2); m.sync();
    expect(heard).toEqual([['a', 2]]);
  });
  it('melompat ke depan tidak menambah hitungan', () => {
    const m = make(); m.sync(); pass(5, 200); m.sync();
    expect(heard).toEqual([['a', 5]]);
  });
  it('mundur dengan restart tetap menghitung yang sebelum dan sesudahnya', () => {
    const m = make(); m.sync(); pass(8); m.sync(); pos = 0; m.restart(); pass(3); m.sync();
    expect(heard).toEqual([['a', 8], ['a', 3]]);
  });
  it('jam perangkat dimundurkan tidak menghasilkan angka negatif', () => {
    const m = make(); m.sync(); now -= 5000; pos += 5; m.sync();
    expect(heard).toEqual([]);
  });
  it('pindah lagu: detiknya masuk ke lagu lama', () => {
    const m = make(); pos = 50; m.sync(); pass(6); m.sync(); id = 'b'; pos = 0; m.sync(); pass(2); m.sync();
    expect(heard).toEqual([['a', 6], ['b', 2]]);
  });
});
