import { describe, expect, it } from 'vitest';
import { FIRST_ROWS, firstRows, neighborTab, tabIndex } from './tabs';

describe('tabs', () => {
  it('mengenali menu, termasuk garis miring penutup', () => {
    expect(tabIndex('/')).toBe(0);
    expect(tabIndex('/pustaka/')).toBe(2);
    expect(tabIndex('/putar')).toBe(-1);
  });
  it('tetangga sesuai urutan menu', () => {
    expect(neighborTab('/', 'next')).toBe('/cari');
    expect(neighborTab('/cari', 'prev')).toBe('/');
    expect(neighborTab('/pustaka', 'next')).toBe('/unduhan');
  });
  it('tidak melingkar di ujung dan null di luar menu', () => {
    expect(neighborTab('/', 'prev')).toBeNull();
    expect(neighborTab('/unduhan', 'next')).toBeNull();
    expect(neighborTab('/tidak-ada', 'next')).toBeNull();
  });
});

import { paneX, settleMs } from './tabs';

describe('paneX', () => {
  it('panel aktif di 0, tetangga satu langkah di kiri/kanan, semua ikut seretan', () => {
    expect(paneX(1, 1, 0, 430)).toBe(0);
    expect(paneX(2, 1, 0, 430)).toBe(430);
    expect(paneX(0, 1, -50, 430)).toBe(-480);
    expect(paneX(2, 1, -50, 430)).toBe(380);
  });
});

describe('settleMs', () => {
  it('dibatasi 170–320 ms', () => {
    expect(settleMs(400, 0)).toBe(320);
    expect(settleMs(20, 5)).toBe(170);
  });
  it('sentakan lebih cepat = lebih singkat', () => {
    expect(settleMs(300, 3)).toBeLessThan(settleMs(300, 0.5));
  });
});

describe('firstRows', () => {
  const list = Array.from({ length: FIRST_ROWS + 5 }, (_, i) => i);
  it('menu yang belum dibuka hanya memasang baris pertama, urutannya tetap', () => {
    expect(firstRows(list, false)).toEqual(list.slice(0, FIRST_ROWS));
  });
  it('menu yang sudah dibuka, atau daftar pendek, memakai daftar yang sama persis', () => {
    expect(firstRows(list, true)).toBe(list);
    const short = list.slice(0, FIRST_ROWS);
    expect(firstRows(short, false)).toBe(short);
  });
});
