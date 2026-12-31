import { describe, expect, it } from 'vitest';
import { chartNotice, emptyNotice, moreNotice, searchNotice, type BrowseError } from './youtubeMessages';

const NOON_WIB = Date.UTC(2026, 11, 24, 5); // 12.00 WIB
const KINDS: BrowseError[] = ['daily', 'busy', 'denied', 'network', 'failed', 'offline', 'offlineMode', 'link', 'short'];

describe('searchNotice', () => {
  it('jatah habis: menyebut jam buka setempat dan jalan lain', () => {
    const { title, body } = searchNotice('daily', NOON_WIB, 'Asia/Jakarta');
    expect(title).toBe('Jatah pencarian hari ini habis');
    expect(body).toContain('pukul 15.00 WIB.');
    expect(body).toContain('menempel link');
  });
  it('jatah habis setelah jam buka: besok', () => expect(searchNotice('daily', NOON_WIB + 4 * 3600_000, 'Asia/Jakarta').body).toContain('pukul 15.00 WIB besok'));
  it('setiap jenis punya judul sendiri', () => expect(new Set(KINDS.map((k) => searchNotice(k, NOON_WIB).title)).size).toBe(KINDS.length));
});

describe('chartNotice dan emptyNotice', () => {
  it('membedakan offline, Mode offline, dan jaringan', () => expect(new Set((['offline', 'offlineMode', 'network', 'failed'] as const).map(chartNotice)).size).toBe(4));
  it('hasil kosong menyebut katanya', () => expect(emptyNotice('dan').body).toContain('“dan”'));
});

describe('moreNotice', () => {
  it('jatah habis menyebut jam dibuka, dan tidak menyuruh mencari ulang', () => {
    const now = Date.UTC(2026, 11, 31, 3);
    expect(moreNotice('daily', now, 'Asia/Jakarta')).toBe('Jatah pencarian hari ini habis. Hasil lain bisa dimuat lagi sekitar pukul 15.00 WIB.');
    for (const kind of ['busy', 'denied', 'network', 'failed', 'offline', 'offlineMode'] as const) expect(moreNotice(kind, now)).not.toMatch(/cari lagi/);
  });
});
