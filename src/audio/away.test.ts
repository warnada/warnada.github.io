import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAway, RESUME_WAIT_MS } from './away';

function setup({ playing = true, canResume = true, paused = true } = {}) {
  const s = { playing, canResume, paused };
  const deps = { pause: vi.fn(() => s.playing), resume: vi.fn(), canResume: () => s.canResume, isPaused: () => s.paused, ask: vi.fn(), unask: vi.fn() };
  return { s, deps, away: createAway(deps) };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('pindah jendela', () => {
  it('jeda lama dilupakan: kembali ke aplikasi tidak memutar apa pun', () => {
    const { deps, away } = setup();
    away.hide(); away.drop();
    expect(away.show()).toBe(false);
    expect(deps.resume).not.toHaveBeenCalled();
  });
});

describe('kembali ke aplikasi', () => {
  it('memberi tahu apakah video diminta lanjut', () => {
    const { away } = setup();
    expect(away.show()).toBe(false);
    away.hide();
    expect(away.show()).toBe(true);
  });
  it('tadinya diputar: dilanjutkan, dan tidak bertanya bila berhasil', () => {
    const { deps, away } = setup();
    away.hide(); away.show();
    expect(deps.resume).toHaveBeenCalledTimes(1);
    away.settle(); vi.advanceTimersByTime(RESUME_WAIT_MS * 2);
    expect(deps.ask).not.toHaveBeenCalled();
  });
  it('tadinya dijeda pengguna: tidak diputar', () => {
    const { deps, away } = setup({ playing: false });
    away.hide(); away.show(); vi.advanceTimersByTime(RESUME_WAIT_MS);
    expect(deps.resume).not.toHaveBeenCalled(); expect(deps.ask).not.toHaveBeenCalled();
  });
  it('timer tidur habis selama ditinggalkan: tetap berhenti, juga di kunjungan berikutnya', () => {
    const { s, deps, away } = setup();
    away.hide(); s.canResume = false; away.show();
    s.canResume = true; s.playing = false; away.hide(); away.show();
    expect(deps.resume).not.toHaveBeenCalled();
  });
  it('tetap terjeda setelah diminta lanjut: tawarkan Lanjutkan', () => {
    const { deps, away } = setup();
    away.hide(); away.show(); vi.advanceTimersByTime(RESUME_WAIT_MS - 1);
    expect(deps.ask).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(deps.ask).toHaveBeenCalledTimes(1);
  });
  it('masih memuat karena jaringan lambat: tidak bertanya', () => {
    const { deps, away } = setup({ paused: false });
    away.hide(); away.show(); vi.advanceTimersByTime(RESUME_WAIT_MS);
    expect(deps.ask).not.toHaveBeenCalled();
  });
  it('browser menolak: bertanya sekali saja', () => {
    const { deps, away } = setup();
    away.hide(); away.show();
    expect(away.blocked()).toBe(true); vi.advanceTimersByTime(RESUME_WAIT_MS);
    expect(deps.ask).toHaveBeenCalledTimes(1);
  });
  it('penolakan di luar momen kembali bukan urusan modul ini', () => {
    const { deps, away } = setup();
    expect(away.blocked()).toBe(false); expect(deps.ask).not.toHaveBeenCalled();
  });
  it('ditinggalkan lagi sebelum sempat mulai: tidak bertanya di latar belakang', () => {
    const { deps, away } = setup();
    away.hide(); away.show(); away.hide(); vi.advanceTimersByTime(RESUME_WAIT_MS);
    expect(deps.ask).not.toHaveBeenCalled();
    away.show(); expect(deps.resume).toHaveBeenCalledTimes(2);
  });
  it('video baru mulai saat tersembunyi: dilanjutkan saat kembali', () => {
    const { deps, away } = setup({ playing: false });
    away.startedHidden(); away.show();
    expect(deps.resume).toHaveBeenCalledTimes(1);
  });
});
