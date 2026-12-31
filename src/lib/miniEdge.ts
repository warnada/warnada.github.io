/** Letak isi jendela mini dan layarnya, dalam piksel CSS. */
export interface MiniPlace { left: number; width: number; screenLeft: number; screenWidth: number }
/** Bagian yang masih terlihat; `side` = sisi jendela tempat bagian itu berada. */
export interface MiniStrip { width: number; side: 'left' | 'right' }

/** Tiga tombol masih muat berjajar. Lebih sempit dari ini, sebagian tombol memang ikut terpotong. */
export const STRIP_MIN = 88;
/** Bingkai jendela bisa lewat beberapa piksel dari tepi layar tanpa digeser keluar. */
const SLACK = 8;

/** null = terlihat penuh (atau terpotong di dua sisi), menunya memakai lebar jendela. */
export function visibleStrip({ left, width, screenLeft, screenWidth }: MiniPlace): MiniStrip | null {
  const cutLeft = Math.max(0, screenLeft - left);
  const cutRight = Math.max(0, left + width - (screenLeft + screenWidth));
  if ((cutLeft > SLACK) === (cutRight > SLACK)) return null;
  const strip = Math.round(Math.max(STRIP_MIN, width - cutLeft - cutRight));
  return strip < width ? { width: strip, side: cutRight > cutLeft ? 'left' : 'right' } : null;
}
