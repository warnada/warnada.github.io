import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Kolom cari yang menempel di atas saat digulir. Alas pekatnya baru tampil ketika menempel (.is-stuck), supaya langit tetap terlihat di posisi awal.
 * Dipisah dari halamannya: pergantian status di tengah guliran tidak ikut merender ulang daftar lagu.
 */
export function SearchHead({ active, children }: { active: boolean; children: ReactNode }) {
  const head = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [stuck, setStuck] = useState(false);

  // Diperiksa ulang tiap panelnya aktif: posisi gulir bisa dipulihkan tanpa pergantian status yang terlihat pengamat.
  useEffect(() => {
    const el = head.current, mark = probe.current;
    if (!active || !el || !mark) return;
    let io: IntersectionObserver | undefined, last = '';
    const watch = () => {
      // garis tempelnya berbeda di HP rebah dan layar terpisah: di sana yang digulir .shell__main, dan paddingnya ikut dihitung
      let root = el.parentElement;
      while (root && !/auto|scroll/.test(getComputedStyle(root).overflowY)) root = root.parentElement;
      if (root === document.body || root === document.documentElement) root = null;
      const line = (parseFloat(getComputedStyle(el).top) || 0) + (root ? parseFloat(getComputedStyle(root).paddingTop) || 0 : 0);
      const now = `${line} ${!!root}`;
      if (now === last) return;
      last = now;
      io?.disconnect();
      // penanda kecil di atas kolom: melewati garis tempel hanya ketika kolomnya menempel
      io = new IntersectionObserver((entries) => {
        const e = entries[entries.length - 1], x = e.boundingClientRect.left;
        if (x >= 0 && x < innerWidth) setStuck(!e.isIntersecting); // di luar sisi layar: panelnya sedang digeser, status lama dipertahankan
      }, { root, rootMargin: `${-line}px 0px 0px` });
      io.observe(mark);
    };
    // saat HP diputar, resize datang beruntun: dibaca sekali setelah tenang
    let timer = 0;
    const later = () => { clearTimeout(timer); timer = window.setTimeout(watch, 100); };
    watch();
    addEventListener('resize', later);
    return () => { io?.disconnect(); clearTimeout(timer); removeEventListener('resize', later); };
  }, [active]);

  return (
    <div ref={head} className={stuck ? 'searchhead is-stuck' : 'searchhead'}>
      <span ref={probe} className="searchhead__probe" aria-hidden="true" />
      {children}
    </div>
  );
}
