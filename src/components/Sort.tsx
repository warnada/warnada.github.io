import { useEffect, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { dropIndex, edgeSpeed, type Box } from '@/lib/sort';
import { Icon } from './Icon';

const SCROLLERS = '.sheet, .lyricpanel__queue, .shell__main';
/** Gulir otomatis baru mulai setelah jari bergerak ke arah tepi itu, bukan begitu baris di dekat tepi disentuh. */
const PULL_PX = 6;

type OnMove = (id: string, overId: string, place: number, total: number) => void;
interface Drag { list: HTMLElement; pointer: number; rows: HTMLElement[]; boxes: Box[]; from: number; to: number; startY: number; y: number; scroller: HTMLElement; startScroll: number; raf: number }

const idOf = (row: Element) => (row as HTMLElement).dataset.id ?? '';

const listOf = (handle: Element) => handle.closest<HTMLElement>('[data-sortable]');

/** Menyeret baris lewat transform, tanpa render ulang; React baru diberi tahu urutan barunya saat baris dilepas. */
function createSorter() {
  let drag: Drag | null = null;
  let onMove: OnMove = () => {};

  const follow = (d: Drag) => {
    const { boxes, from, rows } = d;
    const own = boxes[from], last = boxes[boxes.length - 1];
    const pulled = d.y - d.startY + d.scroller.scrollTop - d.startScroll;
    const offset = Math.max(boxes[0].top - own.top, Math.min(pulled, last.top + last.height - own.height - own.top));
    rows[from].style.transform = `translateY(${offset}px)`;
    const to = dropIndex(boxes, from, own.top + offset, own.height);
    if (to === d.to) return;
    d.to = to;
    const gap = boxes[1] ? boxes[1].top - boxes[0].top - boxes[0].height : 0;
    rows.forEach((row, i) => {
      if (i === from) return;
      const dir = i > from && i <= to ? -1 : i < from && i >= to ? 1 : 0;
      row.style.transform = dir ? `translateY(${dir * (own.height + gap)}px)` : '';
    });
  };
  const tick = () => {
    const d = drag;
    if (!d) return;
    const box = d.scroller.getBoundingClientRect(), style = getComputedStyle(d.scroller);
    // padding bawah halaman = ruang di balik mini player dan menu, jadi bukan bagian yang terlihat
    const speed = edgeSpeed(d.y, box.top + (parseFloat(style.scrollPaddingTop) || 0), box.bottom - (parseFloat(style.paddingBottom) || 0));
    if ((speed > 0 && d.y > d.startY + PULL_PX) || (speed < 0 && d.y < d.startY - PULL_PX)) d.scroller.scrollTop += speed;
    follow(d);
    d.raf = requestAnimationFrame(tick);
  };
  const cancel = () => {
    const d = drag;
    if (!d) return;
    drag = null;
    cancelAnimationFrame(d.raf);
    d.list.classList.remove('is-sorting');
    d.rows.forEach((row) => { row.style.transform = ''; delete row.dataset.dragging; });
  };

  return {
    connect: (fn: OnMove) => { onMove = fn; },
    cancel,
    /** Pegangan baris ini hilang (mis. lagunya mulai diputar) selagi diseret. */
    release: (id: string) => { if (drag && idOf(drag.rows[drag.from]) === id) cancel(); },
    start: (e: PointerEvent<HTMLElement>) => {
      const handle = e.currentTarget, list = listOf(handle), scroller = list?.closest<HTMLElement>(SCROLLERS);
      if (!list || !scroller || drag || e.button !== 0) return;
      const rows = [...list.children] as HTMLElement[];
      const from = rows.findIndex((row) => row.contains(handle));
      if (from < 0) return;
      const base = list.getBoundingClientRect().top;
      const boxes = rows.map((row) => { const r = row.getBoundingClientRect(); return { top: r.top - base, height: r.height }; });
      handle.setPointerCapture(e.pointerId);
      drag = { list, pointer: e.pointerId, rows, boxes, from, to: from, startY: e.clientY, y: e.clientY, scroller, startScroll: scroller.scrollTop, raf: 0 };
      rows[from].dataset.dragging = 'true';
      list.classList.add('is-sorting');
      drag.raf = requestAnimationFrame(tick);
    },
    move: (e: PointerEvent) => { if (drag?.pointer === e.pointerId) drag.y = e.clientY; },
    drop: (e: PointerEvent) => {
      const d = drag;
      if (!d || d.pointer !== e.pointerId) return;
      d.y = e.clientY;
      follow(d);
      cancel(); // transform dibersihkan dulu, baru urutannya berubah: baris tidak melompat
      if (d.to !== d.from) onMove(idOf(d.rows[d.from]), idOf(d.rows[d.to]), d.to + 1, d.rows.length);
    },
    lost: (e: PointerEvent) => { if (drag?.pointer === e.pointerId) cancel(); },
    step: (e: KeyboardEvent<HTMLElement>) => {
      const dir = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      const handle = e.currentTarget, list = listOf(handle);
      if (!dir || !list) return;
      e.preventDefault(); e.stopPropagation();
      if (drag) return;
      const rows = [...list.children];
      const from = rows.findIndex((row) => row.contains(handle)), over = rows[from + dir];
      if (from < 0 || !over) return;
      onMove(idOf(rows[from]), idOf(over), from + dir + 1, rows.length);
      requestAnimationFrame(() => { handle.focus({ preventScroll: true }); rows[from].scrollIntoView({ block: 'nearest' }); }); // baris yang dipindah di DOM kehilangan fokus
    }
  };
}
type Sorter = ReturnType<typeof createSorter>;

/** Daftar yang bisa diurutkan. Elemen daftarnya diberi `data-sortable` dan setiap anak langsungnya `data-id`; `status` dibacakan pembaca layar. */
export function useSortable(ids: string[], onMove: (id: string, overId: string) => void) {
  const [sorter] = useState(createSorter);
  const [message, setMessage] = useState('');
  useEffect(() => sorter.connect((id, overId, place, total) => { onMove(id, overId); setMessage(`Urutan ${place} dari ${total}`); }), [sorter, onMove]);
  const key = ids.join();
  useEffect(() => sorter.cancel, [sorter, key]); // isi daftar berubah di tengah seretan: letak barisnya sudah tidak berlaku
  return { sorter, status: <span className="sr-only" aria-live="polite">{message}</span> };
}

export function SortHandle({ sorter, id, title }: { sorter: Sorter; id: string; title: string }) {
  useEffect(() => () => sorter.release(id), [sorter, id]);
  return (
    <button type="button" className="icon-btn icon-btn--slim grip" aria-label={`Pindahkan ${title}`} title="Seret, atau tekan panah atas dan bawah"
      onPointerDown={sorter.start} onPointerMove={sorter.move} onPointerUp={sorter.drop} onPointerCancel={sorter.lost} onLostPointerCapture={sorter.lost} onKeyDown={sorter.step}>
      <Icon name="grip" />
    </button>
  );
}
