import { useEffect, useMemo, useState } from 'react';
import { useLyricIndex, useOnline } from '@/audio/hooks';
import { findLyrics } from '@/lib/lrclib';
import type { LyricLine } from '@/lib/lrc';
import { moodOfLyrics } from '@/lib/songMood';
import type { Track } from '@/lib/types';
import { SHIFT_MAX_S, SHIFT_STEP_S, useLyricsStore } from '@/store/lyrics';
import { useMoodStore } from '@/store/mood';
import { Icon } from './Icon';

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

/** Awan nyanyian Wada: baris yang sedang dinyanyikan besar, baris berikutnya kecil. Ketuk untuk menggeser waktunya. Pasang dengan key={track.id}. */
export function LyricCloud({ track }: { track: Track }) {
  const [found, retry] = useFoundLyrics(track);
  const shift = useLyricsStore((s) => s.shifts[track.id] ?? 0);
  const [tuning, setTuning] = useState(false);
  const lines = useMemo(() => (Array.isArray(found) ? found.map((l) => ({ ...l, time: l.time + shift })) : null), [found, shift]);
  const idx = useLyricIndex(lines);
  useEffect(() => { if (Array.isArray(found)) useMoodStore.getState().hear(track.id, moodOfLyrics(found)); }, [found, track.id]);
  const move = (by: number) => useLyricsStore.getState().shift(track.id, by);
  let body;
  if (found === 'loading') body = <p className="songcloud__note" role="status">Mencari lirik…</p>;
  else if (found === 'error') body = <><p className="songcloud__note" role="status">Lirik gagal dimuat.</p><button type="button" className="songcloud__retry" onClick={retry}>Coba lagi</button></>;
  else if (!lines?.length) body = <p className="songcloud__note" role="status">Belum ada lirik yang cocok untuk video ini.</p>;
  else body = (
    <button type="button" className="songcloud__lines" aria-expanded={tuning} aria-label="Lirik. Ketuk untuk mengatur waktunya" onClick={() => setTuning((v) => !v)}>
      <strong key={idx}>{lines[idx]?.text || '♪'}</strong>
      {!tuning && <span>{lines[idx + 1]?.text || ' '}</span>}
    </button>
  );
  return (
    <div className="songcloud" role="group" aria-label="Lirik">
      <svg className="songcloud__shape" viewBox="0 0 320 120" preserveAspectRatio="none" aria-hidden="true"><path d="M46 108C16 108 6 88 12 70C2 46 24 30 46 34C58 10 92 6 112 20C134 2 176 2 194 18C218 4 254 10 264 32C292 26 314 44 308 68C318 90 300 108 274 108Z" /></svg>
      <div className="songcloud__body">
        {body}
        {tuning && !!lines?.length && (
          <div className="songcloud__tune" role="group" aria-label="Geser waktu lirik">
            <button type="button" aria-label="Lirik lebih awal" disabled={shift <= -SHIFT_MAX_S} onClick={() => move(-SHIFT_STEP_S)}>−</button>
            <output>{secs(shift)}</output>
            <button type="button" aria-label="Lirik lebih lambat" disabled={shift >= SHIFT_MAX_S} onClick={() => move(SHIFT_STEP_S)}><Icon name="plus" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
