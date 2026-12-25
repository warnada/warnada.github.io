import { describe, expect, it } from 'vitest';
import { addHeard, dayDetail, dayKey, dayLabel, hasTrail, markOf, MAX_DAYS, monthCells, monthStat, monthSummary, neighborMonth, sanitizeTrail, weekOf, type TrailDays } from './trail';

const TODAY = '2026-12-25';

describe('addHeard', () => {
  it('menjumlah per hari dan per langit tanpa mengubah data asli', () => {
    const a = addHeard({}, TODAY, 'rain', 40), b = addHeard(a, TODAY, 'rain', 30), c = addHeard(b, TODAY, 'youtube', 5);
    expect(a).toEqual({ [TODAY]: { rain: 40 } });
    expect(c).toEqual({ [TODAY]: { rain: 70, youtube: 5 } });
  });
  it('mengabaikan detik nol, negatif, dan NaN', () => {
    const days = { [TODAY]: { rain: 1 } };
    for (const s of [0, -3, NaN]) expect(addHeard(days, TODAY, 'rain', s)).toBe(days);
  });
  it('melepas hari tertua bila penuh', () => {
    const days: TrailDays = Object.fromEntries(Array.from({ length: MAX_DAYS }, (_, i) => [dayKey(new Date(2020, 0, 1 + i, 12)), { rain: 60 }]));
    const next = addHeard(days, TODAY, 'rain', 60);
    expect(Object.keys(next)).toHaveLength(MAX_DAYS);
    expect(next['2020-01-01']).toBeUndefined();
    expect(next[TODAY]).toBeDefined();
  });
});

describe('sanitizeTrail', () => {
  it('membuang tanggal palsu, langit asing, dan angka aneh', () => {
    expect(sanitizeTrail({ '2026-02-30': { rain: 60 }, abc: { rain: 60 }, '2026-12-01': { rain: 60, badai: 9, sunny: -1, dusk: 'x', aurora: Infinity }, '2026-12-02': null, '2026-12-03': {} }))
      .toEqual({ '2026-12-01': { rain: 60 } });
    expect(sanitizeTrail({ '2026-12-01': { rain: 1e9 } })).toEqual({ '2026-12-01': { rain: 86400 } });
    for (const raw of [null, undefined, 3, 'x', []]) expect(sanitizeTrail(raw)).toEqual({});
  });
});

describe('markOf', () => {
  it('butuh semenit', () => {
    expect(markOf(undefined)).toBeNull();
    expect(markOf({ rain: 59.9 })).toBeNull();
    expect(markOf({ rain: 60 })).toBe('rain');
    expect(markOf({ rain: 30, sunny: 31 })).toBe('sunny');
  });
  it('memakai langit terlama; YouTube hanya bila lagu lain belum semenit', () => {
    expect(markOf({ rain: 100, dusk: 200, youtube: 9000 })).toBe('dusk');
    expect(markOf({ rain: 40, youtube: 40 })).toBe('youtube');
    expect(markOf({ youtube: 60 })).toBe('youtube');
  });
  it('hasTrail mengikuti batas semenit', () => {
    expect(hasTrail({ [TODAY]: { rain: 10 } })).toBe(false);
    expect(hasTrail({ [TODAY]: { rain: 60 } })).toBe(true);
  });
});

describe('kalender', () => {
  it('bulan dimulai dari kolom Senin', () => {
    expect(monthCells('2026-12')).toMatchObject({ blanks: 1 });
    expect(monthCells('2026-11').blanks).toBe(6);
    expect(monthCells('2026-06').blanks).toBe(0);
    expect(monthCells('2028-02').days).toHaveLength(29);
    expect(monthCells('2026-12').days.at(-1)).toBe('2026-12-31');
  });
  it('minggu Senin sampai Minggu, juga saat lewat tahun', () => {
    expect(weekOf(TODAY)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(weekOf('2027-01-03')[0]).toBe('2026-12-28');
    expect(weekOf('2026-12-28')[6]).toBe('2027-01-03');
  });
  it('panah melompati bulan kosong dan tidak ke masa depan', () => {
    const days: TrailDays = { '2026-08-03': { rain: 60 }, '2026-10-03': { rain: 5 }, '2026-11-03': { rain: 60 }, '2027-02-01': { rain: 60 } };
    expect(neighborMonth(days, '2026-12', TODAY, -1)).toBe('2026-11');
    expect(neighborMonth(days, '2026-11', TODAY, -1)).toBe('2026-08');
    expect(neighborMonth(days, '2026-08', TODAY, -1)).toBeNull();
    expect(neighborMonth(days, '2026-11', TODAY, 1)).toBe('2026-12');
    expect(neighborMonth(days, '2026-12', TODAY, 1)).toBeNull();
  });
  it('dayLabel', () => expect(dayLabel('2026-12-23')).toBe('Rabu, 23 Desember'));
});

describe('teks', () => {
  const days: TrailDays = { '2025-12-31': { dusk: 60 }, '2026-11-01': { youtube: 99 }, '2026-12-01': { rain: 60 }, '2026-12-02': { rain: 60 }, '2026-12-03': { sunny: 900 }, '2026-12-04': { sunny: 60 }, '2026-12-05': { youtube: 600 }, '2026-12-06': { rain: 5 } };
  it('seri dimenangkan yang lebih lama didengar; YouTube dihitung harinya saja', () =>
    expect(monthStat(days, '2026-12')).toEqual({ count: 5, top: 'sunny', topDays: 2 }));
  it('ringkasan', () => {
    expect(monthSummary(days, '2026-12', TODAY)).toBe('5 hari bareng Wada bulan ini. Langitmu paling sering cerah ceria, 2 hari.');
    expect(monthSummary(days, '2026-11', TODAY)).toBe('1 hari bareng Wada di November.');
    expect(monthSummary(days, '2025-12', TODAY)).toBe('1 hari bareng Wada di Desember 2025. Langitnya remang ungu.');
    expect(monthSummary({ '2026-11-01': { rain: 60 } }, '2026-12', TODAY)).toBe('Belum ada jejak bulan ini. Dengarkan lagu semenit saja untuk memulai.');
    expect(monthSummary({ [TODAY]: { rain: 60 } }, '2026-12', TODAY)).toBe('Hari pertamamu bareng Wada. Langitnya hujan senja.');
    expect(monthSummary({ [TODAY]: { youtube: 60 } }, '2026-12', TODAY)).toBe('Hari pertamamu bareng Wada.');
    expect(monthSummary({ '2026-12-01': { rain: 60 }, '2026-12-02': { dusk: 60 } }, '2026-12', TODAY)).toBe('2 hari bareng Wada bulan ini.');
  });
  it('rincian hari', () => {
    expect(dayDetail({ dusk: 2880, meadow: 1440 })).toBe('1 jam 12 menit. Remang ungu 48 menit, padang pagi 24 menit.');
    expect(dayDetail({ rain: 300, sunny: 4 })).toBe('5 menit. Langitnya hujan senja.');
    expect(dayDetail({ youtube: 2100, rain: 3 })).toBe('35 menit lagu YouTube. Langitnya tidak diketahui, jadi Wada yang mengisi.');
    expect(dayDetail({ rain: 120, youtube: 600 })).toBe('12 menit. Lagu YouTube 10 menit, hujan senja 2 menit.');
    expect(dayDetail({ rain: 25, sunny: 20, dusk: 20 })).toBe('1 menit. Langitnya hujan senja.');
  });
});
