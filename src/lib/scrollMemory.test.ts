import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createScrollMemory, maxTop, pinnedShift, restoreTop, VISITS_MAX } from './scrollMemory';

const at = (pathname: string, search = '', key = 'k') => ({ pathname, search, key });

describe('createScrollMemory', () => {
  it('menu utama: satu posisi per menu, tidak bergantung pada kunjungan', () => {
    const m = createScrollMemory();
    m.save(at('/pustaka', '', 'a'), 900);
    m.save(at('/', '', 'b'), 200);
    expect(m.read(at('/pustaka', '', 'baru'))).toBe(900);
    expect(m.read(at('/pustaka/', '', 'baru'))).toBe(900);
    expect(m.read(at('/unduhan'))).toBe(0);
  });
  it('Cari dengan saringan lain mulai dari atas; kata yang diketik dan urutan parameter tidak dihitung', () => {
    const m = createScrollMemory();
    m.save(at('/cari', '?genre=pop&sumber=warnada&q=hujan'), 700);
    expect(m.read(at('/cari', '?sumber=warnada&genre=pop'))).toBe(700);
    expect(m.read(at('/cari', '?genre=jazz&sumber=warnada'))).toBe(0);
    expect(m.read(at('/cari'))).toBe(0);
  });
  it('halaman lain: kunjungan baru mulai dari atas, kembali ke kunjungan lama memulihkan', () => {
    const m = createScrollMemory();
    m.save(at('/playlist/x', '', 'lama'), 400);
    expect(m.read(at('/playlist/x', '', 'baru'))).toBe(0);
    expect(m.read(at('/playlist/x', '', 'lama'))).toBe(400);
  });
  it('kunjungan paling lama dibuang supaya tidak menumpuk', () => {
    const m = createScrollMemory();
    for (let i = 0; i <= VISITS_MAX; i++) m.save(at('/privasi', '', `k${i}`), 10 + i);
    expect(m.read(at('/privasi', '', 'k0'))).toBe(0);
    expect(m.read(at('/privasi', '', 'k1'))).toBe(11);
  });
});

describe('maxTop', () => {
  it('gulir terjauh; nol bila isi muat di layar', () => {
    expect(maxTop(2000, 800)).toBe(1200);
    expect(maxTop(500, 800)).toBe(0);
  });
});

describe('pinnedShift', () => {
  it('kepala yang menempel: belum bergeser, menempel, lalu berhenti di ujung wadahnya', () => {
    const head = { natural: 326, stick: 64, limit: 1000 };
    expect(pinnedShift(100, head)).toBe(0);
    expect(pinnedShift(900, head)).toBe(638);
    expect(pinnedShift(5000, head)).toBe(1000);
  });
});

describe('restoreTop', () => {
  let frames: (() => void)[];
  beforeEach(() => { frames = []; vi.useFakeTimers({ toFake: ['performance'] }); vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f)); vi.stubGlobal('cancelAnimationFrame', () => { frames = []; }); });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const frame = () => frames.splice(0).forEach((f) => f());
  /** elemen gulir palsu yang membatasi posisi seperti peramban */
  class FakeScroller extends EventTarget {
    y = 0;
    constructor(public max: number) { super(); }
    get scrollTop() { return this.y; }
    set scrollTop(v: number) { this.y = Math.min(this.max, v); }
  }
  const fake = (max: number) => new FakeScroller(max);

  it('isi sudah cukup tinggi: langsung selesai', () => {
    const el = fake(2000), done = vi.fn();
    restoreTop(el, 900, done);
    expect(el.scrollTop).toBe(900); expect(done).toHaveBeenCalledOnce(); expect(frames).toHaveLength(0);
  });
  it('isi menyusul: ditunggu sampai tercapai', () => {
    const el = fake(300), done = vi.fn();
    restoreTop(el, 900, done); frame();
    expect(done).not.toHaveBeenCalled();
    el.max = 2000; frame();
    expect(el.scrollTop).toBe(900); expect(done).toHaveBeenCalledOnce(); expect(frames).toHaveLength(0);
  });
  it('sentuhan pengguna menghentikan penantian', () => {
    const el = fake(300), done = vi.fn();
    restoreTop(el, 900, done);
    el.dispatchEvent(new Event('pointerdown')); expect(done).toHaveBeenCalledOnce();
    el.max = 2000; frame();
    expect(el.scrollTop).toBe(300);
  });
  it('berhenti sendiri bila isinya memang lebih pendek', () => {
    const el = fake(300), done = vi.fn();
    restoreTop(el, 900, done);
    vi.advanceTimersByTime(2100); frame();
    expect(done).toHaveBeenCalledOnce(); expect(frames).toHaveLength(0);
  });
  it('dibatalkan saat halaman berganti: tidak dilaporkan selesai', () => {
    const el = fake(300), done = vi.fn();
    restoreTop(el, 900, done)(); el.max = 2000; frame();
    expect(done).not.toHaveBeenCalled(); expect(el.scrollTop).toBe(300);
  });
});
