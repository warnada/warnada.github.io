/**
 * Ganti tema mengubah gaya semua elemen, termasuk tiga menu yang sedang tersembunyi. Panel tersembunyi ditahan
 * (content-visibility di base.css) supaya layar yang terlihat berganti lebih dulu, lalu disusulkan satu per satu.
 */
export type HoldTarget = Pick<Element, 'setAttribute' | 'removeAttribute'>;

export const HELD_ATTR = 'data-held';
/** Setelah transisi warna layar yang terlihat selesai (body .6s). */
export const RELEASE_AFTER_MS = 700;
export const RELEASE_GAP_MS = 150;

let held: HoldTarget[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function releaseNext() {
  held.shift()?.removeAttribute(HELD_ATTR);
  timer = held.length ? setTimeout(releaseNext, RELEASE_GAP_MS) : undefined;
}

export function holdPanes(panes: HoldTarget[]): void {
  releasePanes();
  if (!panes.length) return;
  held = [...panes];
  held.forEach((p) => p.setAttribute(HELD_ATTR, ''));
  timer = setTimeout(releaseNext, RELEASE_AFTER_MS);
}

/** Lepas semuanya sekarang, mis. saat geser menu dimulai. */
export function releasePanes(): void {
  clearTimeout(timer);
  timer = undefined;
  held.forEach((p) => p.removeAttribute(HELD_ATTR));
  held = [];
}
