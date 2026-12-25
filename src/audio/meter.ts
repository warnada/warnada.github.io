interface MeterDeps {
  /** id lagu yang sedang benar-benar terdengar, null bila jeda atau memuat */
  listening: () => string | null;
  /** posisi lagu dalam detik */
  position: () => number;
  now: () => number;
  record: (id: string, seconds: number) => void;
}

/**
 * Menghitung detik yang benar-benar didengar. Dipakai yang terkecil antara waktu berlalu dan majunya posisi lagu:
 * lompatan ke depan dan perangkat yang tertidur tidak ikut terhitung. Panggil sync() sebelum lagu atau posisi diubah.
 */
export function createMeter({ listening, position, now, record }: MeterDeps) {
  let mark: { id: string; at: number; pos: number } | null = null;
  const start = () => { const id = listening(); mark = id ? { id, at: now(), pos: position() } : null; };
  return {
    sync() {
      const last = mark;
      const seconds = last ? Math.min((now() - last.at) / 1000, position() - last.pos) : 0;
      start();
      if (last && seconds > 0) record(last.id, seconds);
    },
    /** Setelah posisi dilompati: hitung lagi dari posisi baru. */
    restart: start,
    changed: () => listening() !== (mark?.id ?? null)
  };
}
