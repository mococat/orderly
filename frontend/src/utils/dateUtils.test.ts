import { describe, it, expect } from 'vitest';
import { formatDate, getMonday } from './dateUtils';

describe('formatDate', () => {
  it('formats a normal date', () => {
    expect(formatDate(new Date(2026, 2, 18))).toBe('2026-03-18');
  });

  it('pads single-digit month and day', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('handles year boundary (Dec 31)', () => {
    expect(formatDate(new Date(2025, 11, 31))).toBe('2025-12-31');
  });

  it('handles year boundary (Jan 1)', () => {
    expect(formatDate(new Date(2026, 0, 1))).toBe('2026-01-01');
  });

  it('handles leap year date', () => {
    expect(formatDate(new Date(2024, 1, 29))).toBe('2024-02-29');
  });
});

describe('getMonday', () => {
  it('returns same date if already Monday', () => {
    // 2026-03-16 is Monday
    const mon = getMonday(new Date(2026, 2, 16));
    expect(formatDate(mon)).toBe('2026-03-16');
  });

  it('returns Monday for a Wednesday', () => {
    // 2026-03-18 is Wednesday
    const mon = getMonday(new Date(2026, 2, 18));
    expect(formatDate(mon)).toBe('2026-03-16');
  });

  it('returns Monday for a Sunday', () => {
    // 2026-03-22 is Sunday
    const mon = getMonday(new Date(2026, 2, 22));
    expect(formatDate(mon)).toBe('2026-03-16');
  });

  it('returns Monday for a Saturday', () => {
    // 2026-03-21 is Saturday
    const mon = getMonday(new Date(2026, 2, 21));
    expect(formatDate(mon)).toBe('2026-03-16');
  });

  it('handles cross-month boundary', () => {
    // 2026-03-01 is Sunday → Monday is 2026-02-23
    const mon = getMonday(new Date(2026, 2, 1));
    expect(formatDate(mon)).toBe('2026-02-23');
  });

  it('handles cross-year boundary', () => {
    // 2026-01-01 is Thursday → Monday is 2025-12-29
    const mon = getMonday(new Date(2026, 0, 1));
    expect(formatDate(mon)).toBe('2025-12-29');
  });

  it('does not mutate the input date', () => {
    const original = new Date(2026, 2, 18);
    const originalTime = original.getTime();
    getMonday(original);
    expect(original.getTime()).toBe(originalTime);
  });
});
