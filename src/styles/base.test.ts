import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TAB_NAMES, TAB_PATHS } from '@/lib/tabs';

// Halaman dibungkus <div class="behind"> (App.tsx), jadi toast dan video bukan saudara .full atau .shell.
it('aturan toast dan video tidak memakai .full atau .shell sebagai saudara', () => {
  const css = readFileSync(new URL('./base.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const outside = css.replace(/:has\([^)]*\)/g, '');
  expect(outside.match(/\.(?:full|shell|lw)[\w.-]*\)?\s*~\s*\.(?:toast|vstage)[^{]*/g) ?? []).toEqual([]);
  expect(css).toContain('.behind:has(.full.lw--video)~.vstage--slot~.toast{');
});

it('ponsel pendek: matahari di ujung busur berada di atas lirik 3 baris', () => {
  const css = readFileSync(new URL('./base.css', import.meta.url), 'utf8');
  const arc = css.match(/\.lw--video \.sky__layer--arc\{top:(\d+)px;height:min\((\d+)% - (\d+)px,\(100% - (\d+)px\)\*([\d.]+)\)\}\s*\.lw--video \.lw__clouds\{bottom:(\d+)px\}/);
  expect(arc).not.toBeNull();
  const [top, pct, off, cut, grow, bottom] = arc!.slice(1).map(Number);
  const LYRICS = 130; // lirik 3 baris + jarak + tombol Atur waktu, terukur di Chrome
  for (let screen = 521; screen <= 620; screen++) {
    const stage = screen - 262; // tinggi .lw--video .lw__stage di layar sependek ini
    const height = Math.min(stage * pct / 100 - off, (stage - cut) * grow);
    const sunBottom = top + height * (210 + 26) / 260; // garis dasar busur 210 dari 260 satuan, jari-jari matahari 26
    expect(sunBottom, `tinggi layar ${screen}`).toBeLessThanOrEqual(stage - bottom - LYRICS);
  }
});

// Alas di bawah diukur dari piksel nyata di Chrome: permukaan kaca paling sulit di tiap tema.
it('kontras teks redup dan judul baris yang sedang diputar minimal 4,5', () => {
  const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
  const lum = (c: number[]) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a: number[], b: number[]) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const themes = [
    { name: 'terang', muted: 0, glass: [243, 179, 200], row: [255, 253, 253], isDark: false },
    { name: 'gelap', muted: 1, glass: [94, 82, 108], row: [66, 57, 86], isDark: true }
  ];
  const muted = [...css.matchAll(/--ink-muted: (#\w{6});/g)].map((m) => m[1]);
  const accents = [...css.matchAll(/^(.*)\{.*--accent-strong: (#\w{6});/gm)];
  expect(muted).toHaveLength(2);
  expect(accents).toHaveLength(12);
  for (const t of themes) {
    expect(contrast(rgb(muted[t.muted]), t.glass), `teks redup, tema ${t.name}`).toBeGreaterThanOrEqual(4.5);
    for (const [, selector, color] of accents.filter((a) => a[1].includes('data-theme="dark"') === t.isDark)) {
      expect(contrast(rgb(color), t.row), selector).toBeGreaterThanOrEqual(4.5);
    }
  }
  const base = readFileSync(new URL('./base.css', import.meta.url), 'utf8');
  expect(base).toContain('.wd-row[aria-current="true"]{background:var(--face-row)');
  expect(base).toContain('.wd-row[aria-current="true"] mark{color:var(--ink)}');
  expect(base.match(/^\.lw__weather small\{[^}]*\}/m)?.[0]).not.toContain('opacity');
  // lembar tema terang di atas video hitam: bagian yang paling tembus pandang
  const sheet = Math.min(...[...css.match(/--face-sheet: linear-gradient\(180deg,rgba\(255,255,255,[^;]*/)![0].matchAll(/255,(\.\d+)\)/g)].map((m) => Number(m[1])));
  const overBlack = Math.round(255 * sheet);
  expect(contrast(rgb(muted[0]), [overBlack, overBlack, overBlack]), 'teks redup di lembar, tema terang').toBeGreaterThanOrEqual(4.5);
});

it('kolom cari beralas pekat hanya saat menempel', () => {
  const css = readFileSync(new URL('./base.css', import.meta.url), 'utf8');
  expect(css.match(/\.searchhead\.is-stuck::before\{content[^}]*\}/)?.[0]).toContain('background:var(--face-solid),var(--surface-base)');
  expect(css).not.toMatch(/\.searchhead::before/);
});

it('panel menu aktif tanpa lapisan sendiri supaya daftar panjang lancar digulir; z-index kolom cari tetap di bawah bilah', () => {
  const css = readFileSync(new URL('./base.css', import.meta.url), 'utf8');
  expect(css).not.toMatch(/\.pane(\.is-active)?\{[^}]*(will-change|isolation|transform)/);
  const z = (name: string) => Number(/z-index:(\d+)/.exec(css.split(/\r?\n/).find((l) => l.startsWith(`.${name}{`)) ?? '')?.[1]);
  expect(z('searchhead')).toBeLessThan(z('topbar'));
  expect(z('searchhead')).toBeLessThan(z('mini'));
});

// appearance:none saja tidak menghilangkannya di WebKit: tombol hapus jadi dua.
it('tombol hapus bawaan browser di kolom cari disembunyikan', () => {
  const css = readFileSync(new URL('./base.css', import.meta.url), 'utf8');
  const rule = css.match(/[^\r\n}]*::-webkit-search-cancel-button[^{]*\{[^}]*\}/)?.[0];
  expect(rule).toContain('::-webkit-search-decoration');
  expect(rule).toContain('display:none');
});

// Aturan dengan * di panel tersembunyi atau variabel turunan lewat :has() menghitung ulang gaya semua elemen tiap ganti menu.
it('panel menu tersembunyi: hanya kelas beranimasi yang dijeda, bukan semua elemen', () => {
  const css = readFileSync(new URL('./base.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(css).not.toMatch(/\.pane:not\(\.is-active\)\s+\*/);
  const split = readFileSync(new URL('./split.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // aria-current juga berganti di menu bawah; satu :has() yang membacanya cukup untuk menghitung ulang seluruh layar
  expect(css + split).not.toMatch(/:has\([^{]*(?:\.is-active|aria-current)[^{]*\)[^{]*\{/);
  for (const [, name] of (css + split).matchAll(/\[data-menu="(\w+)"\]/g)) expect(TAB_NAMES).toContain(name);
  expect(TAB_NAMES).toHaveLength(TAB_PATHS.length);
  const paused = css.match(/\.pane:not\(\.is-active\) :is\(([^)]*)\)\{animation-play-state:paused!important\}/)?.[1].split(',') ?? [];
  const OUTSIDE = ['.vinyl__disc', '.night__zzz i']; // pemutar penuh dan layar tidur, tidak pernah ada di dalam panel
  const endless = [...css.matchAll(/([^{}]+)\{[^{}]*animation(?:-iteration-count)?:[^;}]*infinite/g)].map((m) => m[1].trim().split(/\s*,\s*/)).flat();
  expect(endless.length).toBeGreaterThan(5);
  expect(endless.filter((s) => !paused.includes(s) && !OUTSIDE.includes(s))).toEqual([]);
});
