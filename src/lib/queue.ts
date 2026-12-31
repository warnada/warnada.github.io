export type Repeat = 'off' | 'all' | 'one';

export interface QueueContext {
  queue: string[];
  currentId: string | null;
  shuffle: boolean;
  repeat: Repeat;
  /** true bila dipicu oleh lagu yang selesai (bukan tombol berikutnya/sebelumnya) */
  auto: boolean;
  isPlayable: (id: string) => boolean;
  random: () => number;
  /** lagu dari "Putar berikutnya", yang terdekat di depan: saat acak, ini menang atas pilihan acak */
  upNext?: string[];
}

export type QueueDecision = { type: 'play'; id: string } | { type: 'restart' } | { type: 'stop' };

/** Aturan pemilihan lagu berikutnya — murni, tanpa <audio>, supaya mudah dites. */
export function pickNext(ctx: QueueContext, dir: 1 | -1): QueueDecision {
  const { currentId, shuffle, repeat, auto } = ctx;
  const playable = ctx.queue.filter(ctx.isPlayable);
  if (!currentId || !playable.length) return { type: 'stop' };
  if (auto && repeat === 'one') return { type: 'restart' };

  if (shuffle && playable.length > 1) {
    const chosen = dir === 1 ? ctx.upNext?.find((id) => id !== currentId && playable.includes(id)) : undefined;
    if (chosen) return { type: 'play', id: chosen };
    const pool = playable.filter((id) => id !== currentId);
    return { type: 'play', id: pool[Math.floor(ctx.random() * pool.length)] };
  }
  const i = playable.indexOf(currentId);
  if (auto && repeat === 'off' && dir === 1 && i === playable.length - 1) return { type: 'stop' };
  return { type: 'play', id: playable[(i + dir + playable.length) % playable.length] };
}

/** Lagu sesudah yang sedang diputar, berurutan. Saat acak hanya yang dari "Putar berikutnya" yang sudah pasti. */
export function upcoming({ queue, currentId, shuffle, repeat, upNext }: Pick<QueueContext, 'queue' | 'currentId' | 'shuffle' | 'repeat'> & { upNext: string[] }): string[] {
  const i = currentId ? queue.indexOf(currentId) : -1;
  if (i < 0) return [];
  if (shuffle) return upNext.filter((id) => id !== currentId && queue.includes(id));
  return repeat === 'all' ? [...queue.slice(i + 1), ...queue.slice(0, i)] : queue.slice(i + 1);
}

/** Hapus satu item dari antrean. Lagu yang sedang diputar tidak boleh dihapus; tanpa perubahan = array yang sama. */
export function removeFromQueue(queue: string[], currentId: string | null, id: string): string[] {
  if (id === currentId || !queue.includes(id)) return queue;
  return queue.filter((x) => x !== id);
}

/** Letakkan lagu tepat setelah yang sedang diputar; yang sudah ada di antrean dipindah, bukan digandakan. */
export function insertNext(queue: string[], currentId: string, id: string): string[] {
  if (id === currentId) return queue;
  const rest = queue.filter((x) => x !== id);
  const at = rest.indexOf(currentId) + 1;
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** Letakkan lagu di akhir antrean; yang sudah ada dipindah, bukan digandakan. */
export const appendLast = (queue: string[], currentId: string, id: string): string[] => (id === currentId ? queue : [...queue.filter((x) => x !== id), id]);

export const QUEUE_SAVED_MAX = 1000;
/** Bagian antrean yang disimpan: selalu memuat lagu yang sedang diputar. */
export function queueWindow(queue: string[], currentId: string, max = QUEUE_SAVED_MAX): string[] {
  if (queue.length <= max) return queue;
  const start = Math.min(Math.max(0, queue.indexOf(currentId) - Math.floor(max / 2)), queue.length - max);
  return queue.slice(start, start + max);
}
