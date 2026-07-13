import { describe, expect, it } from 'vitest';

import { normalizePhone, normalizeUrl, parseLocalizedNumber } from './normalization';

describe('normalizePhone', () => {
  it.each([
    ['+38 (050) 123-45-67', '+380501234567'],
    ['050 123 45 67 доб. 99', '0501234567'],
    ['1-202-555-0123 ext. 4', '12025550123'],
    ['abc', null],
  ])('normalizes %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });
});

describe('normalizeUrl', () => {
  it('normalizes host, tracking parameters and fragment', () => {
    expect(normalizeUrl('WWW.Example.COM/path/?utm_source=x&b=2&a=1#top')).toBe(
      'https://www.example.com/path?a=1&b=2',
    );
  });

  it('rejects unsupported protocols', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('parseLocalizedNumber', () => {
  it.each([
    ['4,7', 4.7],
    ['1 234', 1234],
    ['1,234 reviews', 1234],
    ['1.234,5', 1234.5],
  ])('parses %s', (input, expected) => {
    expect(parseLocalizedNumber(input)).toBe(expected);
  });
});
