import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const files = ['Gradients', 'Icon', 'Sky', 'Scenery', 'Wada', 'SceneCat'].map((n) => readFileSync(new URL(`./${n}.tsx`, import.meta.url), 'utf8'));

// id yang salah tidak memunculkan galat: bentuknya hanya hilang atau kembali datar.
it('setiap url(#id) di ikon, pemandangan, dan Wada ada di Gradients', () => {
  const ids = [...files[0].matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const used = new Set(files.flatMap((f) => [...f.matchAll(/url\(#([\w-]+)\)/g)].map((m) => m[1])));
  expect(new Set(ids).size).toBe(ids.length);
  expect([...used].sort()).toEqual([...ids].sort());
});
