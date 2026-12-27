import { describe, expect, it } from 'vitest';
import { formatLong, formatSize, formatTime } from './format';

describe('format', () => {
  it('formatTime', () => {
    expect(formatTime(238)).toBe('3:58');
    expect(formatTime(5.9)).toBe('0:05');
    expect(formatTime(NaN)).toBe('0:00');
    expect(formatTime(3599)).toBe('59:59');
    expect(formatTime(3723)).toBe('1:02:03');
  });
  it('formatLong', () => {
    expect(formatLong(98 * 60)).toBe('1 jam 38 menit');
    expect(formatLong(2 * 3600)).toBe('2 jam');
    expect(formatLong(3599)).toBe('1 jam');
    expect(formatLong(754)).toBe('13 menit');
    expect(formatLong(10)).toBe('1 menit');
  });
  it('formatSize', () => {
    expect(formatSize(0)).toBe('0 KB');
    expect(formatSize(1)).toBe('1 KB'); // ada isinya, jadi tidak boleh terbaca kosong
    expect(formatSize(300 * 1024)).toBe('300 KB');
    expect(formatSize(3.5 * 1024 * 1024)).toBe('3,5 MB');
    expect(formatSize(24 * 1024 * 1024)).toBe('24 MB');
  });
});
