import { cleanIds } from './history';

export const PLAYLIST_MAX = 100;
export const PLAYLIST_TRACKS_MAX = 500;
export const PLAYLIST_NAME_MAX = 60;

export interface Playlist { id: string; name: string; ids: string[] }

/** Spasi dirapikan dan panjangnya dibatasi; kosong = nama tidak sah. */
export const cleanName = (raw: unknown): string => (typeof raw === 'string' ? [...raw.replace(/\s+/g, ' ').trim()].slice(0, PLAYLIST_NAME_MAX).join('').trim() : '');

/** Tanpa crypto.randomUUID: fungsi itu tidak ada saat aplikasi dibuka lewat http di jaringan lokal. */
export const newPlaylistId = (now: number, random: number): string => `pl-${now.toString(36)}${Math.floor(random * 36 ** 5).toString(36)}`;

const update = (lists: Playlist[], id: string, change: (p: Playlist) => Playlist): Playlist[] => {
  const old = lists.find((p) => p.id === id);
  if (!old) return lists;
  const next = change(old);
  return next === old ? lists : lists.map((p) => (p === old ? next : p));
};

/** Sisipkan playlist di posisi tertentu (0 = paling depan). Penuh, nama kosong, atau id sudah ada = array yang sama. */
export function insertPlaylist(lists: Playlist[], p: Playlist, at = 0): Playlist[] {
  const name = cleanName(p.name);
  if (!name || lists.length >= PLAYLIST_MAX || lists.some((x) => x.id === p.id)) return lists;
  return [...lists.slice(0, at), { id: p.id, name, ids: cleanIds(p.ids, PLAYLIST_TRACKS_MAX) }, ...lists.slice(at)];
}

export const renamePlaylist = (lists: Playlist[], id: string, raw: string): Playlist[] =>
  update(lists, id, (p) => { const name = cleanName(raw); return name && name !== p.name ? { ...p, name } : p; });

/** Tambah lagu yang belum ada, di akhir atau di posisi `at`. Playlist penuh = array yang sama. */
export const addToPlaylist = (lists: Playlist[], id: string, trackId: string, at = Infinity): Playlist[] =>
  update(lists, id, (p) => (p.ids.includes(trackId) || p.ids.length >= PLAYLIST_TRACKS_MAX ? p : { ...p, ids: [...p.ids.slice(0, at), trackId, ...p.ids.slice(at)] }));

export const removeFromPlaylist = (lists: Playlist[], id: string, trackId: string): Playlist[] =>
  update(lists, id, (p) => (p.ids.includes(trackId) ? { ...p, ids: p.ids.filter((x) => x !== trackId) } : p));

export const reorderPlaylist = (lists: Playlist[], id: string, trackId: string, overId: string): Playlist[] =>
  update(lists, id, (p) => { const ids = moveTo(p.ids, trackId, overId); return ids === p.ids ? p : { ...p, ids }; });

/** Buang lagu yang cocok dari semua playlist (mis. semua lagu YouTube saat izinnya dicabut). */
export function dropTracks(lists: Playlist[], match: (id: string) => boolean): Playlist[] {
  return lists.some((p) => p.ids.some(match)) ? lists.map((p) => (p.ids.some(match) ? { ...p, ids: p.ids.filter((id) => !match(id)) } : p)) : lists;
}

/** Pindahkan `id` ke tempat `overId`. Berdasarkan id, bukan nomor baris: baris yang datanya hilang tidak selalu tampil. */
export function moveTo(list: string[], id: string, overId: string): string[] {
  const from = list.indexOf(id), to = list.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return list;
  const rest = list.filter((x) => x !== id);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}

/** Data dari localStorage tidak tepercaya: ambil hanya yang bentuknya benar. */
export function sanitizePlaylists(raw: unknown): Playlist[] {
  const seen = new Set<string>();
  const out: Playlist[] = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    if (typeof x !== 'object' || x === null) continue;
    const { id, name, ids } = x as Record<string, unknown>;
    const clean = cleanName(name);
    if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id) || !clean || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name: clean, ids: cleanIds(ids, PLAYLIST_TRACKS_MAX) });
  }
  return out.slice(0, PLAYLIST_MAX);
}

/** Lagu di `first` (disukai, lalu riwayat) lebih dulu, sisanya sesuai urutan koleksi. */
export function suggestOrder<T extends { id: string }>(tracks: T[], first: string[]): T[] {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  const wanted = [...new Set(first)].flatMap((id) => byId.get(id) ?? []);
  const taken = new Set(wanted);
  return [...wanted, ...tracks.filter((t) => !taken.has(t))];
}
