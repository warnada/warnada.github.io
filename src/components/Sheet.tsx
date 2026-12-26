import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useUi } from '@/store/ui';
import { SheetVideo, useSheetVideo } from './Video';

/** Kerangka lembar bawah: ditutup lewat Escape atau ketukan di luar, dan memuat video yang sedang berputar. Pasang hanya selama lembarnya terbuka. `view` diganti saat isinya berganti. `top`: lembar persetujuan, yang bisa terbuka di atas lembar lain. */
export function SheetFrame({ labelId, onClose, view, className = '', top = false, children }: { labelId: string; onClose: () => void; view?: string; className?: string; top?: boolean; children: ReactNode }) {
  const covered = useUi((s) => s.youtubeSheet) && !top;
  const video = useSheetVideo();
  const box = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement); // sebelum isinya sempat mengambil fokus
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !box.current?.closest('[inert]') && onClose(); // tertutup lembar persetujuan: Esc milik lembar itu
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onClose]);
  useEffect(() => { // fokus masuk ke lembar, kecuali isinya sudah mengambilnya (kolom nama)
    const el = box.current;
    if (!el) return;
    el.scrollTo(0, 0);
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
  }, [view]);
  useEffect(() => () => { // saat ditutup, fokus kembali ke tombol yang membukanya
    if (opener instanceof HTMLElement && (!document.activeElement || document.activeElement === document.body)) opener.focus({ preventScroll: true });
  }, [opener]);
  return (
    <div className={`sheet-backdrop ${video ? 'sheet-backdrop--video' : ''}`} inert={covered} onClick={onClose}>
      {video && <SheetVideo />}
      <div ref={box} tabIndex={-1} className={`sheet wd-glass wd-glass--pop ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelId} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
