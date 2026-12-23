import { isTrustedMediaUrl, parseLicense, type LicensePolicy } from './jamendo';
import { parseSavedYoutube } from './youtube';
import { GENRES, type Genre, type Track } from './types';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === 'string' && v.trim() && v.length <= 200 ? v : '');
const positive = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

function parseSavedTrack(raw: unknown, policy: LicensePolicy): Track | null {
  if (!isRecord(raw) || !isRecord(raw.license)) return null;
  const id = text(raw.id), title = text(raw.title), artist = text(raw.artist), album = text(raw.album);
  const duration = positive(raw.duration), size = positive(raw.size);
  const genre = GENRES.find((g) => g === raw.genre);
  const license = parseLicense(raw.license.url);
  if (!/^jm-\d+$/.test(id) || !title || !artist || !album || !duration || !size || !genre || !license || !isTrustedMediaUrl(raw.audio)) return null;
  if (policy === 'commercial' && !license.commercial) return null;
  return {
    id, title, artist, album, genre, duration, size, audio: raw.audio as string, lyrics: null, source: 'jamendo',
    license: { label: license.label, url: license.url }, downloadable: raw.downloadable !== false,
    artwork: isTrustedMediaUrl(raw.artwork) ? (raw.artwork as string) : undefined
  };
}

/** Data dari localStorage tidak tepercaya: periksa ulang seperti respons Jamendo, entri rusak dilewati. */
export function parseSavedTracks(raw: unknown, policy: LicensePolicy, now = Date.now()): Track[] {
  const byId = new Map<string, Track>();
  for (const item of Array.isArray(raw) ? raw : []) {
    const t = parseSavedTrack(item, policy) ?? parseSavedYoutube(item, now);
    if (t && !byId.has(t.id)) byId.set(t.id, t);
  }
  return [...byId.values()];
}

/**
 * Lagu Jamendo dan YouTube yang datanya perlu disimpan: yang masih dipakai (keep). Entri lama yang tidak dikenal
 * sesi ini dipertahankan, karena bisa jadi baru disimpan oleh tab lain.
 */
export function tracksToSave(stored: Track[], tracks: Track[], keep: ReadonlySet<string>): Track[] {
  const known = new Set(tracks.map((t) => t.id));
  return [...tracks.filter((t) => t.source !== 'demo' && keep.has(t.id)), ...stored.filter((t) => !known.has(t.id))];
}

/** Hasil pencarian tanpa filter bergenre perkiraan; daftar populer per genre lebih akurat. Data lain (termasuk URL audio unduhan) tidak diubah. */
export function adoptGenres(current: Track[], featured: Track[]): Track[] {
  const genres = new Map<string, Genre>();
  for (const t of featured) if (!genres.has(t.id)) genres.set(t.id, t.genre);
  return current.map((t) => { const genre = genres.get(t.id); return genre && genre !== t.genre ? { ...t, genre } : t; });
}
