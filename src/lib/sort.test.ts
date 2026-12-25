import { describe, expect, it } from 'vitest';
import { moveTo } from './playlists';
import { dropIndex, edgeSpeed } from './sort';

const even = [0, 60, 120, 180].map((top) => ({ top, height: 60 }));

describe('dropIndex', () => {
  it('belum melewati setengah tetangga: tetap di tempat', () => {
    for (const top of [60, 89, 31]) expect(dropIndex(even, 1, top, 60)).toBe(1);
  });
  it('melewati setengah tetangga: bertukar', () => {
    expect(dropIndex(even, 1, 91, 60)).toBe(2);
    expect(dropIndex(even, 1, 29, 60)).toBe(0);
  });
  it('sampai ujung daftar', () => {
    expect(dropIndex(even, 0, 180, 60)).toBe(3);
    expect(dropIndex(even, 3, 0, 60)).toBe(0);
  });
  it('tinggi baris bercampur: baris tinggi dilewati di setengah tingginya', () => {
    const mixed = [{ top: 0, height: 60 }, { top: 60, height: 82 }, { top: 142, height: 60 }];
    expect(dropIndex(mixed, 0, 40, 60)).toBe(0);
    expect(dropIndex(mixed, 0, 42, 60)).toBe(1);
  });
  it('sama dengan tempat akhir di moveTo, ke bawah maupun ke atas', () => {
    const ids = ['a', 'b', 'c', 'd'];
    expect(moveTo(ids, 'a', ids[dropIndex(even, 0, 125, 60)])).toEqual(['b', 'c', 'a', 'd']);
    expect(moveTo(ids, 'd', ids[dropIndex(even, 3, 65, 60)])).toEqual(['a', 'd', 'b', 'c']);
  });
});

describe('edgeSpeed', () => {
  it('diam di tengah, makin cepat ke arah tepi, terbatas di luar wadah', () => {
    expect(edgeSpeed(300, 0, 600)).toBe(0);
    expect(edgeSpeed(560, 0, 600)).toBeGreaterThan(0);
    expect(edgeSpeed(20, 0, 600)).toBeLessThan(0);
    expect(edgeSpeed(590, 0, 600)).toBeGreaterThan(edgeSpeed(560, 0, 600));
    expect(edgeSpeed(9999, 0, 600)).toBe(edgeSpeed(600, 0, 600));
  });
  it('wadah pendek tetap punya bagian tengah yang diam', () => {
    expect(edgeSpeed(50, 0, 100)).toBe(0);
  });
});
