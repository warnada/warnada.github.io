import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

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
