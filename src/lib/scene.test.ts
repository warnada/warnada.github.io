import { describe, expect, it } from 'vitest';
import { CAT_MOTION, SCENE, SONG_MOODS, moodOfWeather } from './scene';
import { SKY, WEATHERS } from './sky';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('adegan video', () => {
  it('tiap langit punya suasana, dan semua suasana terpakai', () => {
    expect(new Set(WEATHERS.map(moodOfWeather))).toEqual(new Set(SONG_MOODS));
  });

  it.each(WEATHERS)('tulisan di atas langit %s tetap terbaca (4.5:1)', (w) => {
    expect(contrast(SKY[w].ink, SCENE[w].sky[0])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(SKY[w].ink, SCENE[w].sky[1])).toBeGreaterThanOrEqual(4.5);
  });

  it('lagu sedih dan tenang lebih pelan daripada lagu ceria', () => {
    for (const slow of ['sad', 'calm'] as const) for (const fast of ['happy', 'hype', 'electro'] as const) expect(CAT_MOTION[slow].beat).toBeGreaterThan(CAT_MOTION[fast].beat);
  });
});
