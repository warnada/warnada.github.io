import { describe, expect, it } from 'vitest';
import { appendLast, insertNext, pickNext, queueWindow, removeFromQueue, upcoming } from './queue';

const base = { queue: ['a', 'b', 'c'], currentId: 'b', shuffle: false, repeat: 'off' as const, auto: false, isPlayable: () => true, random: () => 0 };

describe('pickNext', () => {
  it('maju dan mundur secara melingkar', () => {
    expect(pickNext({ ...base }, 1)).toEqual({ type: 'play', id: 'c' });
    expect(pickNext({ ...base, currentId: 'c' }, 1)).toEqual({ type: 'play', id: 'a' });
    expect(pickNext({ ...base, currentId: 'a' }, -1)).toEqual({ type: 'play', id: 'c' });
  });
  it('melewati lagu yang tidak bisa diputar (mode offline)', () => {
    expect(pickNext({ ...base, isPlayable: (id) => id !== 'c' }, 1)).toEqual({ type: 'play', id: 'a' });
  });
  it('berhenti bila tidak ada yang bisa diputar atau antrean kosong', () => {
    expect(pickNext({ ...base, isPlayable: () => false }, 1)).toEqual({ type: 'stop' });
    expect(pickNext({ ...base, queue: [] }, 1)).toEqual({ type: 'stop' });
  });
  it('lagu selesai: repeat one mengulang, repeat off berhenti di akhir, repeat all kembali ke awal', () => {
    expect(pickNext({ ...base, auto: true, repeat: 'one' }, 1)).toEqual({ type: 'restart' });
    expect(pickNext({ ...base, auto: true, currentId: 'c' }, 1)).toEqual({ type: 'stop' });
    expect(pickNext({ ...base, auto: true, currentId: 'c', repeat: 'all' }, 1)).toEqual({ type: 'play', id: 'a' });
  });
  it('acak tidak memilih lagu yang sedang diputar', () => {
    for (const r of [0, 0.4, 0.99]) {
      const res = pickNext({ ...base, shuffle: true, random: () => r }, 1);
      expect(res).toMatchObject({ type: 'play' });
      expect((res as { id: string }).id).not.toBe('b');
    }
  });
  it('acak: "Putar berikutnya" menang atas pilihan acak, kecuali tidak bisa diputar atau sudah keluar dari antrean', () => {
    const ctx = { ...base, shuffle: true, random: () => 0 };
    expect(pickNext({ ...ctx, upNext: ['c', 'a'] }, 1)).toEqual({ type: 'play', id: 'c' });
    expect(pickNext({ ...ctx, upNext: ['c', 'a'], auto: true }, 1)).toEqual({ type: 'play', id: 'c' });
    expect(pickNext({ ...ctx, upNext: ['c'], isPlayable: (id) => id !== 'c' }, 1)).toEqual({ type: 'play', id: 'a' });
    expect(pickNext({ ...ctx, upNext: ['zzz', 'b'] }, 1)).toEqual({ type: 'play', id: 'a' });
    expect(pickNext({ ...ctx, upNext: ['c'] }, -1)).toEqual({ type: 'play', id: 'a' });
  });
  it('ulangi satu lagu tetap menang atas "Putar berikutnya"', () => {
    expect(pickNext({ ...base, shuffle: true, auto: true, repeat: 'one', upNext: ['c'] }, 1)).toEqual({ type: 'restart' });
  });
});

describe('insertNext dan appendLast', () => {
  it('lagu baru masuk, lagu lama dipindah tanpa kembar', () => {
    expect(insertNext(['a', 'b', 'c'], 'a', 'x')).toEqual(['a', 'x', 'b', 'c']);
    expect(insertNext(['a', 'b', 'c'], 'a', 'c')).toEqual(['a', 'c', 'b']);
    expect(insertNext(['a', 'b', 'c'], 'c', 'a')).toEqual(['b', 'c', 'a']);
    expect(appendLast(['a', 'b', 'c'], 'a', 'b')).toEqual(['a', 'c', 'b']);
    expect(appendLast(['a'], 'a', 'x')).toEqual(['a', 'x']);
  });
  it('lagu yang sedang diputar tidak dipindah', () => {
    const q = ['a', 'b'];
    expect(insertNext(q, 'a', 'a')).toBe(q);
    expect(appendLast(q, 'a', 'a')).toBe(q);
  });
});

describe('upcoming', () => {
  const base = { queue: ['a', 'b', 'c', 'd'], currentId: 'b', shuffle: false, repeat: 'off' as const, upNext: [] as string[] };
  it('berisi lagu sesudah yang sedang diputar', () => expect(upcoming(base)).toEqual(['c', 'd']));
  it('ulangi semua: berputar ke awal, tanpa lagu yang sedang diputar', () => expect(upcoming({ ...base, repeat: 'all' })).toEqual(['c', 'd', 'a']));
  it('di ujung antrean kosong', () => expect(upcoming({ ...base, currentId: 'd' })).toEqual([]));
  it('acak: hanya "Putar berikutnya" yang masih ada di antrean', () => expect(upcoming({ ...base, shuffle: true, upNext: ['b', 'd', 'x'] })).toEqual(['d']));
  it('tanpa lagu, atau lagunya tidak ada di antrean: kosong', () => {
    expect(upcoming({ ...base, currentId: null })).toEqual([]);
    expect(upcoming({ ...base, currentId: 'x' })).toEqual([]);
  });
});

describe('queueWindow', () => {
  const q = Array.from({ length: 10 }, (_, i) => `t${i}`);
  it('antrean pendek utuh; yang panjang dipotong dengan lagu aktif tetap di dalam', () => {
    expect(queueWindow(q, 't3', 10)).toBe(q);
    for (const id of q) { const w = queueWindow(q, id, 4); expect(w).toHaveLength(4); expect(w).toContain(id); }
  });
});

describe('removeFromQueue', () => {
  it('menghapus item selain lagu yang sedang diputar', () => {
    expect(removeFromQueue(['a', 'b', 'c'], 'b', 'c')).toEqual(['a', 'b']);
  });
  it('lagu yang sedang diputar tidak bisa dihapus', () => {
    const q = ['a', 'b'];
    expect(removeFromQueue(q, 'a', 'a')).toBe(q);
  });
  it('id yang tidak ada mengembalikan array yang sama', () => {
    const q = ['a'];
    expect(removeFromQueue(q, 'a', 'zzz')).toBe(q);
  });
});
