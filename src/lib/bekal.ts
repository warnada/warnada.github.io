import { isYoutube } from './youtube';
import { weatherFor, WEATHERS, type Weather } from './sky';
import { isQuotaError } from './downloadError';
import { canDownload } from './offline';
import type { Track } from './types';

export const BEKAL_MINUTES = [30, 60, 120] as const;
export type BekalMinutes = (typeof BEKAL_MINUTES)[number];
/** Lagu yang melewati pilihan durasi lebih dari ini tidak diambil (mis. rekaman satu jam untuk bekal 30 menit). */
const OVERSHOOT_SECONDS = 600;
/** Gagal berturut-turut sebanyak ini dianggap server atau koneksi bermasalah, bukan lagunya. */
export const MAX_MISSES = 5;

export type StopReason = 'full' | 'offline' | 'failed' | 'cancelled';
export type BekalPhase = 'idle' | 'busy' | 'done' | 'stopped';
export type BekalView = 'start' | 'busy' | 'done' | 'stopped' | 'offline' | 'empty';

export const canPack = (t: Track): boolean => canDownload(t) && !isYoutube(t);
export const totalSeconds = (tracks: Track[]): number => tracks.reduce((n, t) => n + t.duration, 0);
export const totalBytes = (tracks: Track[]): number => tracks.reduce((n, t) => n + t.size, 0);

/** Langit yang sering didengar, dari lagu di riwayat dan favorit. Yang tidak pernah didengar tidak ikut. */
export function favoriteSkies(tracks: Track[], heard: string[]): Weather[] {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  const count = new Map<Weather, number>();
  for (const id of heard) {
    const t = byId.get(id);
    if (t && !isYoutube(t)) count.set(weatherFor(t.genre), (count.get(weatherFor(t.genre)) ?? 0) + 1); // langit lagu YouTube hanya hiasan
  }
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || WEATHERS.indexOf(a) - WEATHERS.indexOf(b));
}

/** Urutan lagu untuk dibawa: langit yang sering didengar dulu (yang disukai di depan), sisanya campuran semua langit bergiliran. */
export function bekalOrder(tracks: Track[], { favorites, history, downloaded }: { favorites: string[]; history: string[]; downloaded: ReadonlySet<string> }): Track[] {
  const liked = new Set(favorites);
  const skies = favoriteSkies(tracks, [...favorites, ...history]);
  const candidates = tracks.filter((t) => canPack(t) && !downloaded.has(t.id));
  const under = (w: Weather) => {
    const list = candidates.filter((t) => weatherFor(t.genre) === w);
    return [...list.filter((t) => liked.has(t.id)), ...list.filter((t) => !liked.has(t.id))];
  };
  const others = WEATHERS.filter((w) => !skies.includes(w)).map(under);
  const longest = Math.max(0, ...others.map((l) => l.length));
  const mixed = Array.from({ length: longest }, (_, i) => others.flatMap((l) => l.slice(i, i + 1))).flat();
  return [...skies.flatMap(under), ...mixed];
}

/** Ambil lagu berurutan sampai durasinya cukup. Hasilnya lebih pendek bila lagunya memang kurang. */
export function pickBekal(order: Track[], seconds: number): Track[] {
  const out: Track[] = [];
  let left = seconds;
  for (const t of order) {
    if (left <= 0) break;
    if (t.duration - left > OVERSHOOT_SECONDS) continue;
    out.push(t);
    left -= t.duration;
  }
  return out;
}

/** null = lewati lagu ini dan coba lagu berikutnya. */
export function stopReason(error: unknown, { online, aborted, misses }: { online: boolean; aborted: boolean; misses: number }): StopReason | null {
  if (isQuotaError(error)) return 'full';
  if (!online) return 'offline';
  if (aborted) return 'cancelled';
  return misses >= MAX_MISSES ? 'failed' : null;
}

/** `packed`: lagu bekal ini yang masih ada di perangkat; bisa berkurang karena dihapus pengguna. */
export function bekalView({ phase, packed, online, loading, available }: { phase: BekalPhase; packed: number; online: boolean; loading: boolean; available: number }): BekalView {
  if (phase === 'busy') return 'busy';
  if (phase === 'done' && packed) return 'done';
  if (phase === 'stopped' && (packed || online)) return 'stopped';
  if (!online) return 'offline';
  return loading || available ? 'start' : 'empty';
}

/** 3720 -> "1 jam 2 menit" */
export function spokenDuration(seconds: number): string {
  const all = Math.max(1, Math.round(seconds / 60)), h = Math.floor(all / 60), m = all % 60;
  return [h && `${h} jam`, m && `${m} menit`].filter(Boolean).join(' ');
}
