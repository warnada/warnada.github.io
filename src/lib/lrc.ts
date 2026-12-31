export interface LyricLine { time: number; text: string }

const TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

/** Parse LRC (mendukung banyak stempel waktu per baris dan pecahan detik). */
export function parseLrc(src: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const raw of src.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(TAG)];
    if (!stamps.length) continue;
    const text = raw.replace(TAG, '').trim();
    for (const m of stamps) {
      const frac = m[3] ? Number(m[3].padEnd(3, '0').slice(0, 3)) / 1000 : 0;
      lines.push({ time: Number(m[1]) * 60 + Number(m[2]) + frac, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

/** Indeks baris aktif untuk waktu t (biner). -1 bila belum ada baris yang dimulai. */
export function activeLine(lines: LyricLine[], t: number): number {
  let lo = 0, hi = lines.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

const LYRIC_POLL_MS = 250;
const LYRIC_MIN_MS = 16;

/** Jeda (ms) sampai baris lirik perlu diperiksa lagi: tepat saat baris berikutnya mulai, paling lama LYRIC_POLL_MS agar tetap benar setelah buffering. */
export function lyricDelay(lines: LyricLine[], t: number): number {
  const next = lines[activeLine(lines, t) + 1];
  if (!next) return LYRIC_POLL_MS;
  return Math.min(LYRIC_POLL_MS, Math.max(LYRIC_MIN_MS, Math.ceil((next.time - t) * 1000)));
}

const WINDOW = 3;
/** Tiga baris di sekitar baris aktif: sebelum, aktif, sesudah. `first` = nomor baris pertamanya. */
export function lyricWindow(lines: LyricLine[], active: number): { first: number; rows: LyricLine[] } {
  const first = Math.max(0, Math.min(active - 1, lines.length - WINDOW));
  return { first, rows: lines.slice(first, first + WINDOW) };
}
