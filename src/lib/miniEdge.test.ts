import { describe, expect, it } from 'vitest';
import { STRIP_MIN, visibleStrip } from './miniEdge';

const at = (left: number, screen = {}) => visibleStrip({ left, width: 240, screenLeft: 0, screenWidth: 1920, ...screen });

describe('visibleStrip', () => {
  it('terlihat penuh, termasuk saat menempel di tepi', () => {
    for (const left of [0, 600, 1680, -8, 1688]) expect(at(left)).toBeNull();
  });
  it('digeser keluar tepi kanan: bagian kiri jendela yang terlihat', () => expect(at(1820)).toEqual({ width: 100, side: 'left' }));
  it('digeser keluar tepi kiri: bagian kanan jendela yang terlihat', () => expect(at(-140)).toEqual({ width: 100, side: 'right' }));
  it('tidak menyempit melewati lebar tiga tombol', () => {
    expect(at(1900)).toEqual({ width: STRIP_MIN, side: 'left' });
    expect(at(-235)).toEqual({ width: STRIP_MIN, side: 'right' });
  });
  it('layar kedua yang mulai dari angka selain nol', () => {
    expect(at(2000, { screenLeft: 1920 })).toBeNull();
    expect(at(-1980, { screenLeft: -1920 })).toEqual({ width: 180, side: 'right' });
  });
  it('jendela lebih lebar dari layar: tetap selebar jendela', () => expect(at(-50, { screenWidth: 150 })).toBeNull());
});
