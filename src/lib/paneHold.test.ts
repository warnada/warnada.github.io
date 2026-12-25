import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HELD_ATTR, holdPanes, RELEASE_AFTER_MS, RELEASE_GAP_MS, releasePanes, setSwiping } from './paneHold';

function fakePane() {
  const attrs = new Set<string>();
  return { setAttribute: (n: string) => { attrs.add(n); }, removeAttribute: (n: string) => { attrs.delete(n); }, held: () => attrs.has(HELD_ATTR) };
}

describe('paneHold', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { setSwiping(false); releasePanes(); vi.useRealTimers(); });

  it('menahan semua panel, lalu melepasnya satu per satu', () => {
    const p = [fakePane(), fakePane(), fakePane()];
    holdPanes(p);
    expect(p.map((x) => x.held())).toEqual([true, true, true]);
    vi.advanceTimersByTime(RELEASE_AFTER_MS - 1);
    expect(p.map((x) => x.held())).toEqual([true, true, true]);
    vi.advanceTimersByTime(1);
    expect(p.map((x) => x.held())).toEqual([false, true, true]);
    vi.advanceTimersByTime(RELEASE_GAP_MS);
    expect(p.map((x) => x.held())).toEqual([false, false, true]);
    vi.advanceTimersByTime(RELEASE_GAP_MS);
    expect(p.map((x) => x.held())).toEqual([false, false, false]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('releasePanes melepas semuanya seketika dan membatalkan timer', () => {
    const p = [fakePane(), fakePane()];
    holdPanes(p);
    releasePanes();
    expect(p.some((x) => x.held())).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('mulai geser melepas panel, dan selama digeser tidak ada yang bisa ditahan', () => {
    const p = [fakePane(), fakePane()];
    holdPanes(p);
    setSwiping(true);
    expect(p.some((x) => x.held())).toBe(false);
    holdPanes(p); // lagu baru tiba di tengah geseran
    expect(p.some((x) => x.held())).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    setSwiping(false);
    holdPanes(p);
    expect(p.every((x) => x.held())).toBe(true);
  });

  it('ganti tema beruntun: panel yang tidak lagi tersembunyi dilepas dan hitungan diulang', () => {
    const a = fakePane(), b = fakePane();
    holdPanes([a]);
    vi.advanceTimersByTime(RELEASE_AFTER_MS - 1);
    holdPanes([b]);
    expect([a.held(), b.held()]).toEqual([false, true]);
    vi.advanceTimersByTime(RELEASE_AFTER_MS - 1);
    expect(b.held()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(b.held()).toBe(false);
  });
});
