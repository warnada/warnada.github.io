import { useEffect, useRef, type ReactNode } from 'react';
import { SheetVideo, useSheetVideo } from './Video';

/** Kerangka lembar bawah: ditutup lewat Escape atau ketukan di luar, dan memuat video yang sedang berputar. Pasang hanya selama lembarnya terbuka. */
export function SheetFrame({ labelId, onClose, children }: { labelId: string; onClose: () => void; children: ReactNode }) {
  const video = useSheetVideo();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onClose]);
  useEffect(() => { // fokus masuk ke lembar, lalu kembali ke tombol yang membukanya
    const opener = document.activeElement;
    box.current?.focus({ preventScroll: true });
    return () => { if (opener instanceof HTMLElement && (!document.activeElement || document.activeElement === document.body)) opener.focus({ preventScroll: true }); };
  }, []);
  return (
    <div className={`sheet-backdrop ${video ? 'sheet-backdrop--video' : ''}`} onClick={onClose}>
      {video && <SheetVideo />}
      <div ref={box} tabIndex={-1} className="sheet wd-glass wd-glass--pop" role="dialog" aria-modal="true" aria-labelledby={labelId} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
