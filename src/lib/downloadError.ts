import type { Track } from './types';

export const isQuotaError = (error: unknown): boolean => (error as { name?: unknown } | null)?.name === 'QuotaExceededError';

/**
 * Pesan untuk unduhan yang gagal. Peramban melaporkan penolakan CORS dan koneksi putus sebagai error yang sama,
 * jadi untuk lagu Jamendo kedua kemungkinan disebut, bukan ditebak salah satu.
 */
export function downloadErrorMessage(error: unknown, { source, online }: { source: Track['source']; online: boolean }): string {
  if (isQuotaError(error)) return 'Penyimpanan perangkat penuh. Hapus beberapa unduhan lalu coba lagi.';
  if (!online) return 'Kamu sedang offline. Sambungkan internet lalu coba lagi.';
  if (source === 'jamendo') return 'Server Jamendo menolak unduhan ini, atau koneksi terputus. Coba lagi nanti.';
  return 'Gagal mengunduh. Cek koneksi lalu coba lagi.';
}
