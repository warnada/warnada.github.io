import { useEffect, useReducer, useState, useSyncExternalStore } from 'react';
import { createTicker } from '@/lib/ticker';
import { activeLine, lyricDelay, type LyricLine } from '@/lib/lrc';
import { getTime, onTimeJump, usePlayer } from './engine';

const everyQuarter = createTicker(250);

/** Waktu putar. fast=true memakai rAF (untuk lirik); selain itu ~4x/detik. */
export function useTime(fast = false): number {
  const playing = usePlayer((s) => s.playing);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => onTimeJump(tick), []);
  useEffect(() => {
    if (!playing) return;
    if (!fast) return everyQuarter(tick);
    let raf = 0;
    const loop = () => { tick(); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, fast]);
  return getTime();
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => { addEventListener('online', cb); addEventListener('offline', cb); return () => { removeEventListener('online', cb); removeEventListener('offline', cb); }; },
    () => navigator.onLine
  );
}

/** Indeks baris lirik aktif. Timer bangun tepat saat baris berikutnya mulai; komponen hanya dirender ulang saat barisnya berganti. */
export function useLyricIndex(lines: LyricLine[] | null): number {
  const playing = usePlayer((s) => s.playing);
  const [idx, setIdx] = useState(-1);
  useEffect(() => {
    if (!lines?.length) return;
    let timer = 0;
    const update = () => {
      clearTimeout(timer);
      const t = getTime();
      setIdx(activeLine(lines, t));
      if (playing) timer = window.setTimeout(update, lyricDelay(lines, t));
    };
    update();
    const off = onTimeJump(update);
    return () => { off(); clearTimeout(timer); };
  }, [lines, playing]);
  return lines?.length ? idx : -1;
}
