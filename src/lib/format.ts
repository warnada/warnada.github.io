export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const s = Math.floor(sec);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** Lama satu daftar lagu: "1 jam 38 menit", paling pendek "1 menit". */
export function formatLong(sec: number): string {
  const total = Math.max(1, Math.round(sec / 60));
  const h = Math.floor(total / 60), m = total % 60;
  return [h && `${h} jam`, m && `${m} menit`].filter(Boolean).join(' ');
}

export function formatSize(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)} MB`;
}
