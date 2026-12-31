import { clockLabel, quotaResetAt, TERM_MIN, type YoutubeApiErrorKind } from './youtubeApi';

export type BrowseError = YoutubeApiErrorKind | 'offline' | 'offlineMode' | 'link' | 'short';
export interface Notice { title: string; body: string }

const OFFLINE_MODE = 'Matikan dulu Mode offline di halaman Unduhan.';

/** Pesan saat pencarian tidak bisa dijalankan. Tempel link memakai jalur lain, jadi tetap bisa saat jatah habis. */
export function searchNotice(kind: BrowseError, now: number, timeZone?: string): Notice {
  switch (kind) {
    case 'daily': return { title: 'Jatah pencarian hari ini habis', body: `Pencarian YouTube dibuka lagi sekitar ${clockLabel(quotaResetAt(now), now, timeZone)}. Kamu masih bisa menempel link atau memutar daftar populer.` };
    case 'busy': return { title: 'YouTube sedang ramai', body: 'Tunggu sebentar, lalu cari lagi.' };
    case 'denied': return { title: 'Pencarian sedang tidak tersedia', body: 'YouTube menolak permintaan dari Warnada. Kamu masih bisa menempel link.' };
    case 'network': return { title: 'YouTube tidak bisa dihubungi', body: 'Cek koneksi atau pemblokir iklan, lalu cari lagi.' };
    case 'offline': return { title: 'Kamu sedang offline', body: 'Pencarian YouTube perlu internet.' };
    case 'offlineMode': return { title: 'Mode offline aktif', body: OFFLINE_MODE };
    case 'link': return { title: 'Itu link, bukan kata pencarian', body: 'Tempel link satu video di kolom cari, lalu tekan Putar.' };
    case 'short': return { title: 'Kata terlalu pendek', body: `Ketik minimal ${TERM_MIN} huruf.` };
    case 'failed': return { title: 'Pencarian gagal', body: 'YouTube sedang bermasalah. Coba lagi nanti.' };
  }
}

export const emptyNotice = (term: string): Notice => ({ title: 'Tidak ketemu', body: `Tidak ada lagu di YouTube untuk “${term}”. Coba kata lain atau ejaan yang lebih pendek.` });

/** Pesan di bawah hasil yang sudah tampil saat lanjutannya gagal dimuat. */
export function moreNotice(kind: BrowseError, now: number, timeZone?: string): string {
  if (kind === 'daily') return `Jatah pencarian hari ini habis. Hasil lain bisa dimuat lagi sekitar ${clockLabel(quotaResetAt(now), now, timeZone)}.`;
  if (kind === 'busy') return 'YouTube sedang ramai. Tunggu sebentar, lalu coba lagi.';
  if (kind === 'offline') return 'Kamu sedang offline. Hasil lain perlu internet.';
  if (kind === 'offlineMode') return OFFLINE_MODE;
  if (kind === 'network') return 'YouTube tidak bisa dihubungi. Cek koneksi atau pemblokir iklan.';
  return 'Hasil lain belum bisa dimuat.';
}

export function chartNotice(kind: BrowseError): string {
  if (kind === 'offline') return 'Daftar populer perlu internet.';
  if (kind === 'offlineMode') return OFFLINE_MODE;
  if (kind === 'network') return 'YouTube tidak bisa dihubungi. Cek koneksi atau pemblokir iklan.';
  return 'Daftar populer belum bisa dimuat. Coba lagi nanti.';
}
