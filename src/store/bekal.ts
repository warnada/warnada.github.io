import { create } from 'zustand';
import { bekalOrder, pickBekal, spokenDuration, stopReason, totalSeconds, type BekalMinutes, type BekalPhase, type StopReason } from '@/lib/bekal';
import type { Track } from '@/lib/types';
import { useLibrary } from './library';
import { useSession } from './session';
import { toast } from './ui';

interface BekalState {
  phase: BekalPhase;
  minutes: BekalMinutes;
  /** lagu yang sudah masuk, urut masuknya */
  ids: string[];
  /** perkiraan sisa lagu, termasuk yang sedang diunduh */
  left: number;
  title: string;
  reason: StopReason | null;
}
export const useBekal = create<BekalState>(() => ({ phase: 'idle', minutes: 60, ids: [], left: 0, title: '', reason: null }));

let running: AbortController | null = null;
/** Lagu yang gagal di sesi ini dicoba paling akhir, supaya "Lanjutkan" tidak tersangkut di lagu yang sama. */
const failed = new Set<string>();

/** Lagu bekal yang masih ada di perangkat. */
export function packedTracks(ids: string[], { tracks, downloaded }: { tracks: Track[]; downloaded: ReadonlySet<string> }): Track[] {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  return ids.flatMap((id) => (downloaded.has(id) ? byId.get(id) ?? [] : []));
}
const packedNow = () => packedTracks(useBekal.getState().ids, useLibrary.getState());

/** Di halaman Unduhan kartunya sudah memberi tahu; di halaman lain pakai pesan singkat. */
const notify = (text: string) => { if (!location.pathname.endsWith('/unduhan')) toast(text); };

function finish(reason: StopReason | null) {
  const packed = packedNow();
  if (!packed.length && (reason === null || reason === 'cancelled')) { useBekal.setState({ phase: 'idle', ids: [], reason: null }); return; }
  useBekal.setState({ phase: reason ? 'stopped' : 'done', reason });
  if (!reason) notify(`Bekalmu siap: ${packed.length} lagu, ${spokenDuration(totalSeconds(packed))}`);
  else if (reason !== 'cancelled') notify('Bekal belum lengkap. Lihat di Unduhan.');
}

async function pack(minutes: BekalMinutes, ids: string[]) {
  if (running) return;
  const run = running = new AbortController();
  const abort = () => run.abort();
  addEventListener('offline', abort);
  useBekal.setState({ phase: 'busy', minutes, ids, left: 0, title: '', reason: null });
  try { finish(await fill(minutes * 60, run.signal)); }
  finally { removeEventListener('offline', abort); running = null; }
}

/** Unduh satu per satu sampai durasinya cukup atau lagunya habis. null = selesai. */
async function fill(seconds: number, signal: AbortSignal): Promise<StopReason | null> {
  const { tracks, downloaded } = useLibrary.getState();
  const order = bekalOrder(tracks, { ...useSession.getState(), downloaded });
  const queue = [...order.filter((t) => !failed.has(t.id)), ...order.filter((t) => failed.has(t.id))];
  const tried = new Set<string>();
  let misses = 0, saved = 0;
  for (;;) {
    const lib = useLibrary.getState(); // pengguna bisa mengunduh atau menghapus lagu selama bekal disiapkan
    const plan = pickBekal(queue.filter((t) => !tried.has(t.id) && !lib.downloaded.has(t.id) && !lib.busy.has(t.id)), seconds - totalSeconds(packedNow()));
    const next = plan.at(0);
    if (!next) return misses && !saved ? 'failed' : null;
    if (signal.aborted) return navigator.onLine ? 'cancelled' : 'offline';
    useBekal.setState({ title: next.title, left: plan.length });
    tried.add(next.id);
    try {
      await lib.save(next, signal);
      failed.delete(next.id);
      misses = 0; saved++;
      useBekal.setState((s) => ({ ids: [...s.ids, next.id], left: s.left - 1 }));
    } catch (e) {
      const reason = stopReason(e, { online: navigator.onLine, aborted: signal.aborted, misses: ++misses });
      if (!reason || reason === 'failed') failed.add(next.id); // batal, putus, atau penuh bukan salah lagunya
      if (reason) return reason;
    }
  }
}

export const chooseBekal = (minutes: BekalMinutes) => useBekal.setState({ minutes });
export const startBekal = () => pack(useBekal.getState().minutes, []);
/** Teruskan sampai durasi pilihan semula; yang sudah masuk ikut dihitung. */
export const resumeBekal = () => pack(useBekal.getState().minutes, packedNow().map((t) => t.id));
export const cancelBekal = () => running?.abort();
/** Kembali ke pilihan durasi; lagu yang sudah masuk tetap di perangkat. */
export const newBekal = () => { if (!running) useBekal.setState({ phase: 'idle', ids: [], reason: null }); };
