import { describe, expect, it } from 'vitest';
import { activeLine, lyricDelay, parseLrc, lyricWindow } from './lrc';

const src = '[ti:Judul]\n[00:05.50]Satu\n[00:10.00][00:30.25]Dua\n[01:02]\n';

describe('parseLrc', () => {
  it('mengabaikan tag meta, mengurutkan, dan mendukung banyak stempel', () => {
    const l = parseLrc(src);
    expect(l.map((x) => x.time)).toEqual([5.5, 10, 30.25, 62]);
    expect(l[2].text).toBe('Dua');
  });
});

describe('activeLine', () => {
  const l = parseLrc(src);
  it('-1 sebelum baris pertama', () => expect(activeLine(l, 1)).toBe(-1));
  it('memilih baris terakhir yang sudah mulai', () => {
    expect(activeLine(l, 5.5)).toBe(0);
    expect(activeLine(l, 29)).toBe(1);
    expect(activeLine(l, 999)).toBe(3);
  });
  it('daftar kosong', () => expect(activeLine([], 3)).toBe(-1));
});

describe('lyricDelay', () => {
  const l = parseLrc(src);
  it('bangun tepat saat baris berikutnya mulai', () => expect(lyricDelay(l, 5.4)).toBe(100));
  it('dibatasi 250 ms bila baris berikutnya masih jauh atau sudah habis', () => {
    expect(lyricDelay(l, 11)).toBe(250);
    expect(lyricDelay(l, 999)).toBe(250);
  });
  it('tidak pernah nol, supaya timer tidak berputar tanpa jeda', () => expect(lyricDelay(l, 5.4999)).toBe(16));
});

describe('lyricWindow', () => {
  const lines = Array.from({ length: 5 }, (_, i) => ({ time: i, text: `b${i}` }));
  const shown = (active: number, from = lines) => lyricWindow(from, active).rows.map((l) => l.text);
  it('baris aktif di tengah, dan tetap tiga baris di awal dan akhir lagu', () => {
    expect(shown(2)).toEqual(['b1', 'b2', 'b3']);
    expect(shown(-1)).toEqual(['b0', 'b1', 'b2']); // sebelum baris pertama dinyanyikan
    expect(shown(4)).toEqual(['b2', 'b3', 'b4']);
    expect(lyricWindow(lines, 4).first).toBe(2);
  });
  it('lirik lebih pendek dari tiga baris tampil semua', () => {
    expect(shown(1, lines.slice(0, 2))).toEqual(['b0', 'b1']);
    expect(shown(-1, [])).toEqual([]);
  });
});
