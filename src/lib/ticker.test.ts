import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createTicker } from './ticker';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('semua pendengar dipanggil oleh satu pewaktu, di detik yang sama', () => {
  const every = createTicker(250), at: string[] = [];
  const offA = every(() => at.push(`a${Date.now() % 1000}`));
  vi.advanceTimersByTime(100);
  const offB = every(() => at.push(`b${Date.now() % 1000}`));
  expect(vi.getTimerCount()).toBe(1);
  at.length = 0;
  vi.advanceTimersByTime(150);
  expect(at).toHaveLength(2);
  expect(at[0].slice(1)).toBe(at[1].slice(1));
  offA(); offB();
});

it('pewaktu berhenti saat pendengar terakhir pergi, dan jalan lagi untuk pendengar baru', () => {
  const every = createTicker(250), a = vi.fn(), b = vi.fn();
  const offA = every(a), offB = every(b);
  offA();
  vi.advanceTimersByTime(250);
  expect(a).not.toHaveBeenCalled();
  expect(b).toHaveBeenCalledTimes(1);
  offB(); offB();
  expect(vi.getTimerCount()).toBe(0);
  const offC = every(a);
  vi.advanceTimersByTime(500);
  expect(a).toHaveBeenCalledTimes(2);
  offC();
});

it('pendengar yang dilepas di tengah putaran tidak dipanggil lagi, dan callback kembar tetap dihitung terpisah', () => {
  const every = createTicker(250), b = vi.fn();
  const offA = every(() => offB());
  const offB = every(b), offC = every(b);
  vi.advanceTimersByTime(250);
  expect(b).toHaveBeenCalledTimes(1);
  offA(); offC();
  expect(vi.getTimerCount()).toBe(0);
});
