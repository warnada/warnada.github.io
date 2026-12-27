/**
 * Tombol Back menutup lembar yang terbuka, bukan memindahkan halaman. Selama ada lembar terbuka, riwayat memuat satu
 * entri bayangan dengan alamat yang sama: Back membuang entri itu, dan lembar ditutup lewat tombolnya sendiri ikut membuangnya.
 */
const MARK = 'warnadaSheet';

export interface BackGuardHost {
  history: Pick<History, 'state' | 'pushState' | 'back'>;
  isOpen: () => boolean;
  /** tutup satu lembar, yang paling atas */
  closeTop: () => void;
  /** jalankan setelah penangan ketukan selesai: tautan di dalam lembar bisa berpindah halaman setelah lembarnya ditutup */
  later: (run: () => void) => void;
}

export function createBackGuard({ history, isOpen, closeTop, later }: BackGuardHost) {
  let leaving = false; // back() milik sendiri sedang ditunggu
  let waiting: (() => void)[] = [];
  const onMark = (): boolean => !!(history.state as Record<string, unknown> | null)?.[MARK];

  const settle = () => {
    if (leaving) return;
    if (isOpen()) {
      // state milik router disalin, supaya kembali ke entri ini terbaca sebagai halaman yang sama
      if (!onMark()) history.pushState({ ...(history.state as object | null), [MARK]: true }, '');
    } else if (onMark()) { leaving = true; history.back(); }
  };

  return {
    /** panggil sekali saat aplikasi dibuka: halaman bisa dimuat ulang selagi lembar terbuka */
    settle,
    changed: () => { if (isOpen()) settle(); else later(settle); },
    popped: () => {
      if (leaving) leaving = false;
      else if (isOpen() && !onMark()) closeTop();
      const runs = waiting;
      if (!onMark()) { waiting = []; runs.forEach((run) => run()); }
      settle();
    },
    /** Jalankan setelah entri bayangan dibuang. Berpindah halaman sebelum itu menyisakan entri lama di riwayat. */
    afterSheet: (run: () => void) => { if (onMark()) waiting.push(run); else run(); }
  };
}
