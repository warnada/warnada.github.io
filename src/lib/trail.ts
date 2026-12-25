import { spokenDuration } from './bekal';
import { SKY, WEATHERS, type Weather } from './sky';

/** Yang didengar: langit sebuah lagu, atau 'youtube' karena suasana lagu YouTube tidak diketahui. */
export type Heard = Weather | 'youtube';
export type DayLog = Partial<Record<Heard, number>>;
/** Detik mendengarkan per hari (kunci YYYY-MM-DD, waktu setempat) dan per langit. */
export type TrailDays = Record<string, DayLog>;

/** Hari baru punya jejak setelah semenit benar-benar mendengarkan. */
export const MIN_SECONDS = 60;
/** Sekitar tiga tahun; hari tertua dilepas lebih dulu. */
export const MAX_DAYS = 1100;
const DAY_SECONDS = 86400;
const HEARD: readonly Heard[] = [...WEATHERS, 'youtube'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const WEEKDAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthOf = (day: string): string => day.slice(0, 7);
/** Tengah hari, supaya pergeseran jam musim panas tidak memindahkan tanggal. */
const dateOf = (day: string): Date => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
/** Senin = 0 */
const weekdayIndex = (d: Date) => (d.getDay() + 6) % 7;

const newest = (days: TrailDays): TrailDays => {
  const keys = Object.keys(days);
  if (keys.length <= MAX_DAYS) return days;
  return Object.fromEntries(keys.sort().slice(-MAX_DAYS).map((k) => [k, days[k]]));
};

export function addHeard(days: TrailDays, day: string, heard: Heard, seconds: number): TrailDays {
  if (!(seconds > 0)) return days;
  const log = days[day] ?? {};
  return newest({ ...days, [day]: { ...log, [heard]: Math.min(DAY_SECONDS, (log[heard] ?? 0) + seconds) } });
}

/** Data dari localStorage tidak tepercaya: ambil hanya tanggal nyata dan detik yang masuk akal. */
export function sanitizeTrail(raw: unknown): TrailDays {
  if (typeof raw !== 'object' || raw === null) return {};
  const out: TrailDays = {};
  for (const [day, log] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || dayKey(dateOf(day)) !== day || typeof log !== 'object' || log === null) continue;
    const clean: DayLog = {};
    for (const h of HEARD) {
      const s = (log as Record<string, unknown>)[h];
      if (typeof s === 'number' && Number.isFinite(s) && s > 0) clean[h] = Math.min(DAY_SECONDS, s);
    }
    if (Object.keys(clean).length) out[day] = clean;
  }
  return newest(out);
}

const skySeconds = (log: DayLog) => WEATHERS.reduce((n, w) => n + (log[w] ?? 0), 0);
const topSky = (log: DayLog): Weather => WEATHERS.reduce((best, w) => ((log[w] ?? 0) > (log[best] ?? 0) ? w : best));

/** Tanda sebuah tanggal: langit terlama, 'youtube' bila lagu berlangitnya belum semenit, null bila belum ada jejak. */
export function markOf(log: DayLog | undefined): Heard | null {
  if (!log) return null;
  const sky = skySeconds(log);
  if (sky + (log.youtube ?? 0) < MIN_SECONDS) return null;
  return sky >= MIN_SECONDS ? topSky(log) : 'youtube';
}

const markedDays = (days: TrailDays) => Object.keys(days).filter((d) => markOf(days[d])).sort();
export const hasTrail = (days: TrailDays): boolean => Object.values(days).some((log) => markOf(log));

export function monthCells(month: string): { blanks: number; days: string[] } {
  const [y, m] = month.split('-').map(Number);
  return {
    blanks: weekdayIndex(new Date(y, m - 1, 1, 12)),
    days: Array.from({ length: new Date(y, m, 0, 12).getDate() }, (_, i) => `${month}-${pad(i + 1)}`)
  };
}

/** Tujuh hari, Senin sampai Minggu, yang memuat `day`. */
export function weekOf(day: string): string[] {
  const d = dateOf(day), monday = d.getDate() - weekdayIndex(d);
  return Array.from({ length: 7 }, (_, i) => dayKey(new Date(d.getFullYear(), d.getMonth(), monday + i, 12)));
}

/** Bulan terdekat yang punya jejak ke arah itu; bulan berjalan selalu bisa dituju. */
export function neighborMonth(days: TrailDays, month: string, today: string, dir: -1 | 1): string | null {
  const months = [...new Set([...markedDays(days).map(monthOf), monthOf(today)])].filter((m) => m <= monthOf(today)).sort();
  return (dir < 0 ? months.filter((m) => m < month).at(-1) : months.find((m) => m > month)) ?? null;
}

export const monthName = (month: string): string => MONTHS[Number(month.slice(5)) - 1];
export const monthLabel = (month: string): string => `${monthName(month)} ${month.slice(0, 4)}`;
export const dayLabel = (day: string): string => { const d = dateOf(day); return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const skyName = (w: Weather): string => SKY[w].title.toLowerCase();
export const markLabel = (mark: Heard): string => (mark === 'youtube' ? 'lagu YouTube' : skyName(mark));

export interface MonthStat { count: number; top: Weather | null; topDays: number }
/** Langit tersering dihitung per hari; bila seri, yang lebih lama didengar menang. */
export function monthStat(days: TrailDays, month: string): MonthStat {
  const marked = markedDays(days).filter((d) => monthOf(d) === month);
  const count = new Map<Weather, number>(), seconds = new Map<Weather, number>();
  for (const d of marked) {
    const mark = markOf(days[d]);
    if (!mark || mark === 'youtube') continue;
    count.set(mark, (count.get(mark) ?? 0) + 1);
    seconds.set(mark, (seconds.get(mark) ?? 0) + (days[d][mark] ?? 0));
  }
  const [top = null] = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || seconds.get(b)! - seconds.get(a)!);
  return { count: marked.length, top, topDays: top ? count.get(top)! : 0 };
}

export function monthSummary(days: TrailDays, month: string, today: string): string {
  const { count, top, topDays } = monthStat(days, month);
  const current = month === monthOf(today);
  const when = current ? 'bulan ini' : `di ${month.slice(0, 4) === today.slice(0, 4) ? monthName(month) : monthLabel(month)}`;
  if (!count) return `Belum ada jejak ${when}.${current ? ' Dengarkan lagu semenit saja untuk memulai.' : ''}`;
  const single = top ? ` Langitnya ${skyName(top)}.` : '';
  if (markedDays(days).length === 1 && current) return `Hari pertamamu bareng Wada.${single}`;
  const often = top && topDays > 1 ? ` Langitmu paling sering ${skyName(top)}, ${topDays} hari.` : count === 1 ? single : '';
  return `${count} hari bareng Wada ${when}.${often}`;
}

export function dayDetail(log: DayLog): string {
  const total = HEARD.reduce((n, h) => n + (log[h] ?? 0), 0);
  if (markOf(log) === 'youtube' && skySeconds(log) < MIN_SECONDS / 2) return `${spokenDuration(total)} lagu YouTube. Langitnya tidak diketahui, jadi Wada yang mengisi.`;
  const parts = HEARD.filter((h) => (log[h] ?? 0) >= MIN_SECONDS / 2).sort((a, b) => log[b]! - log[a]!);
  if (parts.length < 2) return `${spokenDuration(total)}. Langitnya ${markLabel(parts[0] ?? topSky(log))}.`;
  const list = parts.map((h) => `${markLabel(h)} ${spokenDuration(log[h]!)}`).join(', ');
  return `${spokenDuration(total)}. ${list[0].toUpperCase()}${list.slice(1)}.`;
}
