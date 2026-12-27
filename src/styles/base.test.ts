import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Halaman dibungkus <div class="behind"> (App.tsx), jadi toast dan video bukan saudara .full atau .shell.
it('aturan toast dan video tidak memakai .full atau .shell sebagai saudara', () => {
  const css = readFileSync(new URL('./base.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const outside = css.replace(/:has\([^)]*\)/g, '');
  expect(outside.match(/\.(?:full|shell|lw)[\w.-]*\)?\s*~\s*\.(?:toast|vstage)[^{]*/g) ?? []).toEqual([]);
  expect(css).toContain('.behind:has(.full.lw--video)~.vstage--slot~.toast{');
});
