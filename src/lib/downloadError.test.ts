import { describe, expect, it } from 'vitest';
import { downloadErrorMessage } from './downloadError';

const failedFetch = new TypeError('Failed to fetch');

describe('downloadErrorMessage', () => {
  it('lagu Jamendo saat online: menyebut server dan koneksi', () => {
    const msg = downloadErrorMessage(failedFetch, { source: 'jamendo', online: true });
    expect(msg).toContain('Server Jamendo menolak');
    expect(msg).toContain('koneksi terputus');
  });
  it('sedang offline: tidak menyalahkan Jamendo', () => {
    expect(downloadErrorMessage(failedFetch, { source: 'jamendo', online: false })).toBe('Kamu sedang offline. Sambungkan internet lalu coba lagi.');
  });
  it('penyimpanan penuh didahulukan dari sebab lain', () => {
    const full = new DOMException('penuh', 'QuotaExceededError');
    expect(downloadErrorMessage(full, { source: 'jamendo', online: true })).toContain('Penyimpanan perangkat penuh');
    expect(downloadErrorMessage(full, { source: 'jamendo', online: false })).toContain('Penyimpanan perangkat penuh');
  });
  it('lagu bawaan dan error tak dikenal memakai pesan umum', () => {
    for (const e of [failedFetch, null, undefined, 'x']) expect(downloadErrorMessage(e, { source: 'youtube', online: true })).toBe('Gagal mengunduh. Cek koneksi lalu coba lagi.');
  });
});
