import { describe, expect, it } from 'vitest';
import { createBackGuard, hasPreviousPage } from './backGuard';

/** Riwayat tiruan: back() baru berpindah saat flush(), seperti di peramban. */
function setup(sheets: string[] = []) {
  const entries: { url: string; state: unknown }[] = [{ url: '/', state: { key: 'a' } }, { url: '/pustaka', state: { key: 'b', idx: 1 } }];
  let at = 1, backs = 0;
  const tasks: (() => void)[] = [];
  const history = {
    get state() { return entries[at].state; },
    pushState: (state: unknown) => { const { url } = entries[at]; entries.splice(at + 1); entries.push({ url, state }); at++; },
    back: () => { backs++; }
  };
  const guard = createBackGuard({ history, isOpen: () => sheets.length > 0, closeTop: () => { sheets.pop(); guard.changed(); }, later: (run) => { tasks.push(run); } });
  const flush = () => {
    while (tasks.length || backs) {
      if (tasks.length) { tasks.shift()!(); continue; }
      backs--; at--; guard.popped();
    }
  };
  return {
    guard, entries, flush,
    url: () => entries[at].url,
    depth: () => at,
    sheets,
    open: (name: string) => { sheets.push(name); guard.changed(); },
    close: () => { sheets.pop(); guard.changed(); },
    pressBack: () => { at--; guard.popped(); flush(); },
    go: (url: string, replace = false) => { if (!replace) { entries.splice(at + 1); at++; } entries[at] = { url, state: { key: url } }; }
  };
}

describe('halaman sebelumnya di aplikasi', () => {
  it('halaman pertama di tab tetap tanpa pendahulu setelah lembar dibuka lalu ditutup', () => {
    const t = setup();
    t.entries.splice(0, 1, { url: '/putar', state: { key: 'a', idx: 0 } });
    t.pressBack();
    t.open('antrean');
    expect(hasPreviousPage(t.entries[t.depth()].state)).toBe(false);
    t.close(); t.flush();
    expect(t.depth()).toBe(0);
    expect(t.entries.length).toBe(2); // entri maju tersisa, jadi history.length > 1 salah dibaca sebagai "ada pendahulu"
    expect(hasPreviousPage(t.entries[t.depth()].state)).toBe(false);
  });
  it('halaman yang dibuka dari halaman lain punya pendahulu, juga selagi lembar terbuka', () => {
    const t = setup();
    expect(hasPreviousPage(t.entries[t.depth()].state)).toBe(true);
    t.open('antrean');
    expect(hasPreviousPage(t.entries[t.depth()].state)).toBe(true);
  });
  it('tanpa state dari router dianggap halaman pertama', () => {
    expect(hasPreviousPage(null)).toBe(false);
    expect(hasPreviousPage({ key: 'a' })).toBe(false);
  });
});

describe('tombol Back saat lembar terbuka', () => {
  it('menutup lembar dan tetap di halaman yang sama; Back berikutnya baru pindah', () => {
    const t = setup();
    t.open('tema');
    t.pressBack();
    expect(t.sheets).toEqual([]);
    expect(t.url()).toBe('/pustaka');
    t.pressBack();
    expect(t.url()).toBe('/');
  });
  it('lembar yang ditutup lewat tombolnya tidak menyisakan langkah Back kosong', () => {
    const t = setup();
    t.open('tema'); t.close(); t.flush();
    expect(t.depth()).toBe(1);
    t.pressBack();
    expect(t.url()).toBe('/');
  });
  it('state router ikut disalin', () => {
    const t = setup();
    t.open('tema');
    expect(t.entries[2].state).toMatchObject({ key: 'b', idx: 1 });
  });
  it('berganti isi lembar tetap satu entri', () => {
    const t = setup();
    t.open('menu'); t.sheets[0] = 'suasana'; t.guard.changed();
    expect(t.entries).toHaveLength(3);
  });
  it('dua lembar bertumpuk ditutup satu per satu', () => {
    const t = setup();
    t.open('surat'); t.open('izin');
    t.pressBack();
    expect(t.sheets).toEqual(['surat']);
    t.pressBack();
    expect(t.sheets).toEqual([]);
    expect(t.url()).toBe('/pustaka');
  });
  it('tautan di dalam lembar (replace) menggantikan entri bayangan', () => {
    const t = setup();
    t.open('tema'); t.close(); t.go('/privasi', true); t.flush();
    expect(t.url()).toBe('/privasi');
    t.pressBack();
    expect(t.url()).toBe('/pustaka');
  });
  it('lembar yang dibuka lagi selagi entri lama dibuang tetap dijaga', () => {
    const t = setup();
    t.open('tema'); t.close(); t.guard.settle(); // back() sudah diminta, belum tiba
    t.open('menu'); t.flush();
    expect(t.sheets).toEqual(['menu']);
    t.pressBack();
    expect(t.sheets).toEqual([]);
    expect(t.url()).toBe('/pustaka');
  });
  it('ditutup lalu dibuka lagi dalam satu ketukan: tidak ada yang dibuang', () => {
    const t = setup();
    t.open('antrean'); t.close(); t.open('nama'); t.flush();
    expect(t.sheets).toEqual(['nama']);
    expect(t.depth()).toBe(2);
  });
  it('dimuat ulang selagi lembar terbuka: entri bayangan dibuang saat aplikasi dibuka', () => {
    const t = setup();
    t.open('tema'); t.sheets.length = 0;
    t.guard.settle(); t.flush();
    expect(t.depth()).toBe(1);
  });
  it('afterSheet menunggu entri bayangan dibuang, atau langsung bila tidak ada', () => {
    const t = setup();
    const ran: number[] = [];
    t.guard.afterSheet(() => ran.push(t.depth()));
    t.open('menu'); t.close();
    t.guard.afterSheet(() => ran.push(t.depth()));
    expect(ran).toEqual([1]);
    t.flush();
    expect(ran).toEqual([1, 1]);
  });
});
