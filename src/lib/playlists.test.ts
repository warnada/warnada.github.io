import { describe, expect, it } from 'vitest';
import { addToPlaylist, cleanName, dropTracks, insertPlaylist, moveTo, newPlaylistId, PLAYLIST_MAX, PLAYLIST_NAME_MAX, PLAYLIST_TRACKS_MAX, removeFromPlaylist, renamePlaylist, reorderPlaylist, sanitizePlaylists, suggestOrder, type Playlist } from './playlists';

const lists: Playlist[] = [{ id: 'p1', name: 'Pagi', ids: ['a', 'b', 'c'] }, { id: 'p2', name: 'Malam', ids: ['yt-x', 'a'] }];
const ids = (l: Playlist[], id = 'p1') => l.find((p) => p.id === id)?.ids;

describe('nama dan id playlist', () => {
  it('merapikan spasi, membatasi panjang, dan tidak membelah emoji', () => {
    expect(cleanName('  Lagu   kerja \n')).toBe('Lagu kerja');
    expect(cleanName('   ')).toBe('');
    expect(cleanName(7)).toBe('');
    expect(cleanName('\u{1F319}'.repeat(PLAYLIST_NAME_MAX + 5))).toBe('\u{1F319}'.repeat(PLAYLIST_NAME_MAX));
  });
  it('id-nya lolos pemeriksaan sendiri saat dibaca lagi', () => {
    for (const r of [0, 0.5, 0.999999]) {
      const p = { id: newPlaylistId(1_800_000_000_000, r), name: 'x', ids: [] };
      expect(sanitizePlaylists([p])).toEqual([p]);
    }
  });
});

describe('ubah playlist', () => {
  it('yang baru di depan, dan urungkan hapus kembali ke tempatnya', () => {
    expect(insertPlaylist(lists, { id: 'p3', name: ' Baru ', ids: ['a', 'a'] })[0]).toEqual({ id: 'p3', name: 'Baru', ids: ['a'] });
    expect(insertPlaylist([lists[0]], lists[1], 1)).toEqual(lists);
  });
  it('nama kosong, id kembar, atau penuh: tidak berubah', () => {
    expect(insertPlaylist(lists, { id: 'p3', name: ' ', ids: [] })).toBe(lists);
    expect(insertPlaylist(lists, { id: 'p1', name: 'x', ids: [] })).toBe(lists);
    const full = Array.from({ length: PLAYLIST_MAX }, (_, i) => ({ id: `p${i}`, name: 'x', ids: [] }));
    expect(insertPlaylist(full, { id: 'baru', name: 'x', ids: [] })).toBe(full);
  });
  it('ganti nama', () => {
    expect(renamePlaylist(lists, 'p1', ' Siang ')[0].name).toBe('Siang');
    expect(renamePlaylist(lists, 'p1', '  ')).toBe(lists);
    expect(renamePlaylist(lists, 'p9', 'x')).toBe(lists);
  });
  it('lagu tidak pernah kembar, bisa disisipkan, dan berhenti saat penuh', () => {
    expect(ids(addToPlaylist(lists, 'p1', 'd'))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(addToPlaylist(lists, 'p1', 'd', 1))).toEqual(['a', 'd', 'b', 'c']);
    expect(addToPlaylist(lists, 'p1', 'a')).toBe(lists);
    const full = [{ id: 'p1', name: 'x', ids: Array.from({ length: PLAYLIST_TRACKS_MAX }, (_, i) => `t${i}`) }];
    expect(addToPlaylist(full, 'p1', 'baru')).toBe(full);
  });
  it('keluarkan dan pindahkan hanya di playlist itu', () => {
    const out = removeFromPlaylist(lists, 'p1', 'a');
    expect(ids(out)).toEqual(['b', 'c']);
    expect(out[1]).toBe(lists[1]);
    expect(removeFromPlaylist(lists, 'p1', 'z')).toBe(lists);
    expect(ids(reorderPlaylist(lists, 'p1', 'c', 'a'))).toEqual(['c', 'a', 'b']);
    expect(reorderPlaylist(lists, 'p1', 'c', 'c')).toBe(lists);
  });
  it('membuang lagu YouTube dari semua playlist, playlistnya tetap ada', () => {
    expect(dropTracks(lists, (id) => id.startsWith('yt-')).map((p) => p.ids)).toEqual([['a', 'b', 'c'], ['a']]);
    expect(dropTracks(lists, () => false)).toBe(lists);
  });
});

describe('moveTo', () => {
  it('ke bawah dan ke atas menempati baris tujuan', () => {
    expect(moveTo(['a', 'b', 'c', 'd'], 'a', 'c')).toEqual(['b', 'c', 'a', 'd']);
    expect(moveTo(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
    expect(moveTo(['a', 'b'], 'a', 'b')).toEqual(['b', 'a']);
  });
  it('id yang tidak dikenal tidak mengubah apa pun', () => {
    const l = ['a', 'b'];
    expect(moveTo(l, 'z', 'a')).toBe(l);
    expect(moveTo(l, 'a', 'z')).toBe(l);
  });
});

describe('sanitizePlaylists', () => {
  it('melewati entri rusak dan id kembar', () => {
    const raw = [null, 5, { id: 'p1' }, { id: 'a/b', name: 'x', ids: [] }, { id: 'p1', name: 'Ok', ids: ['a', 3, 'a', ''] }, { id: 'p1', name: 'Kembar', ids: [] }, { id: 'p2', name: 'Tanpa lagu', ids: 'rusak' }];
    expect(sanitizePlaylists(raw)).toEqual([{ id: 'p1', name: 'Ok', ids: ['a'] }, { id: 'p2', name: 'Tanpa lagu', ids: [] }]);
    expect(sanitizePlaylists('rusak')).toEqual([]);
  });
});

describe('suggestOrder', () => {
  it('disukai dan riwayat dulu tanpa kembar, id yang tidak dikenal dilewati', () => {
    const t = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    expect(suggestOrder(t, ['c', 'x', 'b', 'c']).map((x) => x.id)).toEqual(['c', 'b', 'a', 'd']);
    expect(suggestOrder(t, [])).toEqual(t);
  });
});
