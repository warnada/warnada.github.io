import type { Track } from '@/lib/types';
import { cleanIds } from '@/lib/history';
import { QUEUE_SAVED_MAX, queueWindow } from '@/lib/queue';
import { parseSavedTracks } from '@/lib/saved';
import { isRemovedId } from '@/lib/library';
import { isYoutube, videoIdOf } from '@/lib/youtube';
import { LICENSE_POLICY } from '@/config';

const KEY = 'warnada:queue';

interface SavedQueue { ids: string[]; tracks: Track[] }

function read(): SavedQueue {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { ids?: unknown; tracks?: unknown } | null;
    return { ids: cleanIds(raw?.ids, QUEUE_SAVED_MAX).filter((id) => !isRemovedId(id)), tracks: parseSavedTracks(raw?.tracks, LICENSE_POLICY) };
  } catch { return { ids: [], tracks: [] }; }
}
const write = (q: SavedQueue) => { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* penyimpanan penuh atau diblokir: antrean tidak diingat */ } };

/**
 * Antrean terakhir saat aplikasi dibuka. Data lagunya sengaja terpisah dari koleksi supaya Pustaka tidak ikut terisi;
 * lagunya baru masuk koleksi saat diputar, disukai, atau masuk playlist (adoptTrack di engine).
 */
let opened = read();
let pool = new Map(opened.tracks.map((t) => [t.id, t]));
if (opened.ids.length) write(opened); // data YouTube yang lewat 30 hari ikut terbuang dari penyimpanan

export const lastQueue = (): string[] => opened.ids;
export const queuedTrack = (id: string): Track | undefined => pool.get(id);

export function saveQueue(queue: string[], currentId: string, find: (id: string) => Track | undefined): void {
  const ids = queueWindow(queue, currentId);
  write({ ids, tracks: ids.flatMap((id) => { const t = find(id); return t ? [t] : []; }) });
}

/** Buang lagu YouTube dari antrean tersimpan (saat pengguna mencabut persetujuan). */
export function forgetYoutubeQueue(): void {
  const saved = read();
  const clean = (q: SavedQueue): SavedQueue => ({ ids: q.ids.filter((id) => !videoIdOf(id)), tracks: q.tracks.filter((t) => !isYoutube(t)) });
  if (saved.ids.length) write(clean(saved));
  opened = clean(opened);
  pool = new Map(opened.tracks.map((t) => [t.id, t]));
}
