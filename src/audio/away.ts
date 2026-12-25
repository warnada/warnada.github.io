interface AwayDeps {
  /** Jeda video; true = tadinya sedang diputar. */
  pause: () => boolean;
  resume: () => void;
  /** Video masih boleh dilanjutkan: terlihat, belum dilepas, tidak dihentikan timer tidur. */
  canResume: () => boolean;
  /** Video tetap terjeda walau sudah diminta lanjut. */
  isPaused: () => boolean;
  /** Tawarkan tombol Lanjutkan. */
  ask: () => void;
  /** Tarik kembali tawaran itu. */
  unask: () => void;
}

/** Waktu untuk video mulai lagi sebelum dianggap ditolak browser. */
export const RESUME_WAIT_MS = 2500;

/** Aplikasi ditinggalkan lalu dibuka lagi: video YouTube wajib dijeda saat tidak terlihat, jadi dilanjutkan begitu pengguna kembali. */
export function createAway(deps: AwayDeps) {
  let pending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopWaiting = () => { clearTimeout(timer); timer = undefined; };

  return {
    hide: () => { stopWaiting(); if (deps.pause()) pending = true; },
    /** Video baru mulai saat aplikasi tidak terlihat (mis. masih dimuat ketika ditinggalkan), lalu dijeda paksa. */
    startedHidden: () => { pending = true; },
    /** true = video yang tadi dijeda diminta lanjut. */
    show: () => {
      if (!pending) return false;
      pending = false;
      if (!deps.canResume()) return false;
      deps.resume();
      timer = setTimeout(() => { timer = undefined; if (deps.canResume() && deps.isPaused()) deps.ask(); }, RESUME_WAIT_MS);
      return true;
    },
    /** Browser menolak putar otomatis. true = tawaran Lanjutkan sudah ditampilkan. */
    blocked: () => {
      if (timer === undefined) return false;
      stopWaiting();
      deps.ask();
      return true;
    },
    /** Video berputar lagi atau dilepas: tidak ada lagi yang perlu ditawarkan. */
    settle: () => { stopWaiting(); deps.unask(); },
    /** Video pindah jendela: jeda yang lama tidak berlaku lagi. */
    drop: () => { pending = false; stopWaiting(); deps.unask(); }
  };
}
