import { tabIndex, TAB_PATHS } from '@/lib/tabs';

export interface ScrollPlace { pathname: string; search: string; key: string }

export const VISITS_MAX = 50;
/** Batas menunggu isi yang menyusul (daftar panjang dirender di sela-sela). */
const WAIT_MS = 2000;
const USER_EVENTS = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;

/** Saringan yang menentukan isi halaman. Kata yang diketik (q) tidak dihitung: ia ditulis ke URL belakangan. */
function filterOf(search: string): string {
  const params = new URLSearchParams(search);
  params.delete('q');
  params.sort();
  return params.toString();
}

/**
 * Posisi gulir selama aplikasi terbuka. Menu utama punya satu posisi per menu, dipakai lagi bila saringan di URL-nya sama.
 * Halaman lain diingat per kunjungan (key riwayat): dibuka lagi mulai dari atas, Back memulihkan.
 */
export function createScrollMemory() {
  const tabs = new Map<string, { filter: string; top: number }>();
  const visits = new Map<string, number>();
  return {
    save({ pathname, search, key }: ScrollPlace, top: number) {
      const tab = tabIndex(pathname);
      if (tab >= 0) { tabs.set(TAB_PATHS[tab], { filter: filterOf(search), top }); return; }
      visits.delete(key); // supaya urutannya menurut pemakaian terakhir
      visits.set(key, top);
      if (visits.size > VISITS_MAX) visits.delete(visits.keys().next().value as string);
    },
    read({ pathname, search, key }: ScrollPlace): number {
      const tab = tabIndex(pathname);
      if (tab < 0) return visits.get(key) ?? 0;
      const saved = tabs.get(TAB_PATHS[tab]);
      return saved && saved.filter === filterOf(search) ? saved.top : 0;
    }
  };
}
export const scrollMemory = createScrollMemory();

export const maxTop = (contentHeight: number, viewHeight: number): number => Math.max(0, contentHeight - viewHeight);

/** Seberapa jauh kepala `position:sticky` bergeser dari tempat aslinya pada posisi gulir tertentu. */
export const pinnedShift = (top: number, { natural, stick, limit }: { natural: number; stick: number; limit: number }): number => Math.min(limit, Math.max(0, top + stick - natural));

/**
 * Pasang posisi gulir. Bila isinya belum cukup tinggi, coba lagi tiap frame sampai tercapai, pengguna menyentuh layar,
 * atau waktunya habis; `done` dipanggil sekali saat selesai. Mengembalikan pembatal (tidak memanggil `done`).
 */
export function restoreTop(el: Pick<HTMLElement, 'scrollTop' | 'addEventListener' | 'removeEventListener'>, top: number, done: () => void): () => void {
  const reached = () => { el.scrollTop = top; return el.scrollTop >= top - 1; };
  if (reached()) { done(); return () => undefined; }
  const until = performance.now() + WAIT_MS;
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); USER_EVENTS.forEach((e) => el.removeEventListener(e, finish)); };
  const finish = () => { stop(); done(); };
  const step = () => { if (reached() || performance.now() > until) finish(); else raf = requestAnimationFrame(step); };
  USER_EVENTS.forEach((e) => el.addEventListener(e, finish, { passive: true }));
  raf = requestAnimationFrame(step);
  return stop;
}
