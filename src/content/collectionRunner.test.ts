import { describe, expect, it } from 'vitest';

import { collectionPacing, nextCardDelay } from './collectionRunner';

describe('collection pacing', () => {
  it('uses a short conservative delay after a successful card', () => {
    expect(nextCardDelay(true, 0)).toBe(450);
  });

  it('backs off progressively after parsing errors', () => {
    expect(nextCardDelay(false, 1)).toBe(1_200);
    expect(nextCardDelay(false, 3)).toBe(2_000);
    expect(nextCardDelay(false, 99)).toBe(collectionPacing.errorMaxDelayMs);
  });

  it('keeps scrolling slower than successful card pacing', () => {
    expect(collectionPacing.scrollDelayMs).toBeGreaterThan(collectionPacing.successfulCardDelayMs);
  });
});
