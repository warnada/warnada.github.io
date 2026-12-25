import { describe, expect, it } from 'vitest';
import { sleepExpired, sleepProgress, sleepRowLabel, sleepStatus, sleepVolume, type SleepChoice, type SleepTimer } from './sleep';

const NOW = 1_000_000;
const NO_TRACK = { time: 0, duration: 0 };
const timer = (choice: SleepChoice): SleepTimer => ({ choice, startedAt: NOW });
const after = (choice: SleepChoice, sec: number) => sleepStatus(timer(choice), NOW + sec * 1000, NO_TRACK);
const track = (time: number, duration: number) => sleepStatus(timer('track'), NOW, { time, duration });

describe('sleepStatus', () => {
  it('menghitung sisa dari waktu nyata', () => {
    expect(after(15, 0)).toEqual({ left: 900, total: 900 });
    expect(after(30, 21 * 60)).toEqual({ left: 540, total: 1800 });
  });
  it('tidak pernah negatif, walau tab lama tertidur', () => expect(after(15, 9 * 3600).left).toBe(0));
  it('jam perangkat dimundurkan: sisa tidak melebihi pilihan', () => expect(after(15, -3600).left).toBe(900));
  it('akhir lagu mengikuti posisi lagu', () => expect(track(50, 60)).toEqual({ left: 10, total: 60 }));
  it('panjang lagu belum diketahui', () => expect(track(0, 0).left).toBeNull());
});

describe('sleepExpired', () => {
  it('hanya saat waktunya habis', () => {
    expect(sleepExpired(timer(15), after(15, 899))).toBe(false);
    expect(sleepExpired(timer(15), after(15, 900))).toBe(true);
  });
  it('akhir lagu tidak habis lewat waktu', () => expect(sleepExpired(timer('track'), track(60, 60))).toBe(false));
});

describe('sleepVolume', () => {
  const at = (choice: SleepChoice, sec: number) => sleepVolume(timer(choice), after(choice, sec));
  it('penuh sampai 5 menit terakhir', () => { expect(at(15, 0)).toBe(1); expect(at(15, 600)).toBe(1); expect(at(60, 54 * 60)).toBe(1); });
  it('mengecil terus sampai senyap', () => {
    const levels = [600, 660, 720, 780, 840, 900].map((s) => at(15, s));
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
    expect(at(15, 750)).toBeCloseTo(0.25);
    expect(at(15, 900)).toBe(0);
  });
  it('akhir lagu: 30 detik terakhir, lagu pendek sepertiganya', () => {
    const vol = (time: number, duration: number) => sleepVolume(timer('track'), track(time, duration));
    expect(vol(170, 200)).toBe(1); expect(vol(185, 200)).toBeCloseTo(0.25);
    expect(vol(39, 60)).toBe(1); expect(vol(50, 60)).toBeCloseTo(0.25);
  });
  it('panjang lagu belum diketahui: penuh', () => expect(sleepVolume(timer('track'), track(0, 0))).toBe(1));
});

describe('tampilan', () => {
  it('bulan berjalan dari kiri ke kanan', () => {
    expect(sleepProgress(after(30, 0))).toBe(0); expect(sleepProgress(after(30, 21 * 60))).toBeCloseTo(0.7); expect(sleepProgress(after(30, 1800))).toBe(1);
    expect(sleepProgress(track(0, 0))).toBe(0);
  });
  it('label baris Beranda', () => {
    expect(sleepRowLabel(timer(30), after(30, 1))).toBe('30 mnt lagi');
    expect(sleepRowLabel(timer(30), after(30, 1795))).toBe('1 mnt lagi');
    expect(sleepRowLabel(timer('track'), track(10, 60))).toBe('Akhir lagu');
  });
});
