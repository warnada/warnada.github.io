import { describe, expect, it } from 'vitest';
import css from '@/styles/split.css?raw';
import { SPLIT_QUERY } from './split';

describe('SPLIT_QUERY', () => {
  it('sama dengan syarat di split.css, supaya markup dan gayanya berganti bersamaan', () => {
    expect(css).toContain(`@media ${SPLIT_QUERY}{`);
  });
});
