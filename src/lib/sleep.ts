/** Timer "Tidur bareng Wada": hitungan murni, tanpa pemutar dan tanpa jam sendiri. */
export const SLEEP_MINUTES = [15, 30, 60] as const;
export type SleepChoice = (typeof SLEEP_MINUTES)[number] | 'track';
/** startedAt memakai Date.now(), bukan hitungan mundur: tetap benar saat tab di latar belakang diperlambat browser. */
export interface SleepTimer { choice: SleepChoice; startedAt: number }
export interface SleepStatus { /** detik tersisa; null = panjang lagu belum diketahui */ left: number | null; total: number }

/** Lama lagu mengecil sebelum berhenti. */
export const FADE_SECONDS = 300;
export const TRACK_FADE_SECONDS = 30;
/** Lagu pendek (lagu demo sekitar 1 menit): mengecil paling lama sepertiga lagu. */
const TRACK_FADE_MAX_PART = 1 / 3;

export function sleepStatus(timer: SleepTimer, now: number, track: { time: number; duration: number }): SleepStatus {
  if (timer.choice === 'track') return { total: track.duration, left: track.duration > 0 ? Math.max(0, track.duration - track.time) : null };
  const total = timer.choice * 60;
  return { total, left: Math.max(0, Math.min(total, total - (now - timer.startedAt) / 1000)) };
}

/** "Akhir lagu" selesai lewat peristiwa lagu habis, bukan lewat waktu. */
export const sleepExpired = (timer: SleepTimer, { left }: SleepStatus): boolean => timer.choice !== 'track' && left === 0;

/** Volume 0 sampai 1. Kuadrat karena telinga mendengar volume tidak lurus: turunnya terasa rata. */
export function sleepVolume(timer: SleepTimer, { left, total }: SleepStatus): number {
  if (left === null) return 1;
  const fade = timer.choice === 'track' ? Math.min(TRACK_FADE_SECONDS, total * TRACK_FADE_MAX_PART) : FADE_SECONDS;
  return left >= fade ? 1 : (left / fade) ** 2;
}

/** Perjalanan bulan di busur, 0 sampai 1. */
export const sleepProgress = ({ left, total }: SleepStatus): number => (left === null || total <= 0 ? 0 : 1 - left / total);

export const sleepChoiceLabel = (choice: SleepChoice): string => (choice === 'track' ? 'Akhir lagu' : `${choice} mnt`);

/** Keterangan singkat di baris Beranda. */
export const sleepRowLabel = (timer: SleepTimer, { left }: SleepStatus): string =>
  timer.choice === 'track' || left === null ? 'Akhir lagu' : `${Math.max(1, Math.ceil(left / 60))} mnt lagi`;
