/** Letak satu baris di dalam daftarnya, dalam px. */
export interface Box { top: number; height: number }

/**
 * Nomor akhir baris yang sedang diseret. Tetangga dilewati begitu tepi baris yang diseret melewati titik tengahnya,
 * jadi baris pendek dan tinggi (lagu biasa dan video) bisa bercampur.
 */
export function dropIndex(boxes: Box[], from: number, top: number, height: number): number {
  return boxes.filter((b, i) => i !== from && b.top + b.height / 2 < (i < from ? top : top + height)).length;
}

const EDGE_PX = 72;
const EDGE_SPEED = 14;
/** Kecepatan gulir otomatis (px per bingkai) saat jari berada di dekat tepi: negatif = ke atas, 0 = diam. */
export function edgeSpeed(y: number, top: number, bottom: number): number {
  const edge = Math.min(EDGE_PX, (bottom - top) / 4);
  const pull = y < top + edge ? y - top - edge : y > bottom - edge ? y - bottom + edge : 0;
  return Math.round(Math.max(-1, Math.min(1, pull / edge)) * EDGE_SPEED);
}
