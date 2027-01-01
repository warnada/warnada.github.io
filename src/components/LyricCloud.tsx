import { useEffect, useMemo, useState } from 'react';
import { useLyricIndex, useOnline } from '@/audio/hooks';
import { findLyrics } from '@/lib/lrclib';
import type { LyricLine } from '@/lib/lrc';
import { moodOfLyrics } from '@/lib/songMood';
import type { Track } from '@/lib/types';
import { SHIFT_MAX_S, SHIFT_STEP_S, useLyricsStore } from '@/store/lyrics';
import { useMoodStore } from '@/store/mood';
import { Icon } from './Icon';
import { LyricClouds } from './Player';

type Found = LyricLine[] | 'loading' | 'error';

function useFoundLyrics(track: Track): [Found, () => void] {
  const online = useOnline();
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<{ key: string; found: Found } | null>(null);
  const key = `${track.id}#${attempt}#${online}`;
  useEffect(() => {
    const stop = new AbortController();
    findLyrics(track, stop.signal)
      .then((found) => { if (!stop.signal.aborted) setData({ key, found }); })
      .catch(() => { if (!stop.signal.aborted) setData({ key, found: 'error' }); });
    return () => stop.abort();
  }, [track, key]);
  return [data?.key === key ? data.found : 'loading', () => setAttempt((n) => n + 1)];
}

const secs = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1).replace('.', ',')} dtk`;

/** Lirik lagu YouTube: gelembung yang sama dengan lagu biasa, ditambah pengatur waktu karena versi videonya bisa berbeda. Pasang dengan key={track.id}. */
export function LyricCloud({ track }: { track: Track }) {
  const [found, retry] = useFoundLyrics(track);
  const shift = useLyricsStore((s) => s.shifts[track.id] ?? 0);
  const [tuning, setTuning] = useState(false);
  const lines = useMemo(() => (Array.isArray(found) ? found.map((l) => ({ ...l, time: l.time + shift })) : null), [found, shift]);
  const idx = useLyricIndex(lines);
  useEffect(() => { if (Array.isArray(found)) useMoodStore.getState().hear(track.id, moodOfLyrics(found)); }, [found, track.id]);
  const move = (by: number) => useLyricsStore.getState().shift(track.id, by);
  if (!lines?.length) return (
    <div className="clouds">
      <div className="cloud cloud--now clouds__note" role="status">
        {found === 'loading' ? 'Mencari lirik…' : found === 'error' ? 'Lirik gagal dimuat.' : 'Belum ada lirik yang cocok untuk video ini.'}
        {found === 'error' && <button type="button" className="clouds__retry" onClick={retry}>Coba lagi</button>}
      </div>
    </div>
  );
  return (
    <LyricClouds lines={lines} idx={idx}>
      {tuning ? (
        <div className="clouds__tune" role="group" aria-label="Geser waktu lirik">
          <button type="button" aria-label="Lirik lebih awal" disabled={shift <= -SHIFT_MAX_S} onClick={() => move(-SHIFT_STEP_S)}>−</button>
          <output>{secs(shift)}</output>
          <button type="button" aria-label="Lirik lebih lambat" disabled={shift >= SHIFT_MAX_S} onClick={() => move(SHIFT_STEP_S)}><Icon name="plus" /></button>
          <button type="button" className="clouds__done" aria-label="Selesai mengatur waktu" onClick={() => setTuning(false)}><Icon name="check" /></button>
        </div>
      ) : <button type="button" className="clouds__chip" onClick={() => setTuning(true)}>Atur waktu</button>}
    </LyricClouds>
  );
}
