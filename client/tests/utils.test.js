import { describe, expect, it } from 'vitest';
import { validateRegistration } from '../src/auth/validation';
import { formatCountdown, formatDuration, formatPrice, groupByDay } from '../src/utils/format';
import { seatClass, seatLabel } from '../src/utils/seats';

describe('sign-up form checks', () => {
  const good = { name: 'Amal', email: 'amal@test.com', password: 'password123', confirm: 'password123' };

  it('accepts a complete form', () => {
    expect(validateRegistration(good)).toBe('');
  });

  it.each([
    [{ name: '  ' }, 'Please enter your name'],
    [{ email: 'not-an-email' }, 'Please enter a valid email address'],
    [{ password: 'short', confirm: 'short' }, 'Password must be at least 8 characters'],
    [{ confirm: 'different1' }, 'Passwords do not match'],
  ])('rejects %o', (change, message) => {
    expect(validateRegistration({ ...good, ...change })).toBe(message);
  });
});

describe('formatting', () => {
  it('shows a hold countdown as m:ss', () => {
    expect(formatCountdown(299)).toBe('4:59');
    expect(formatCountdown(5)).toBe('0:05');
  });

  it('shows running times in hours and minutes', () => {
    expect(formatDuration(146)).toBe('2h 26m');
    expect(formatDuration(45)).toBe('45m');
  });

  it('shows prices in rupees', () => {
    expect(formatPrice(3000)).toBe('LKR 3,000');
  });

  it('groups showtimes by Sri Lankan day, not by UTC day', () => {
    // 23:30 and 00:30 in Colombo are on different days, although both are 30 Dec in UTC
    const groups = groupByDay([
      { _id: 'a', startTime: '2026-12-30T18:00:00Z' },
      { _id: 'b', startTime: '2026-12-30T19:00:00Z' },
      { _id: 'c', startTime: '2026-12-31T05:00:00Z' },
    ]);
    expect(groups.map((g) => g.key)).toEqual(['2026-12-30', '2026-12-31']);
    expect(groups[1].showtimes.map((s) => s._id)).toEqual(['b', 'c']);
  });
});

describe('seat appearance', () => {
  it('marks the user\'s own seats differently from other held seats', () => {
    expect(seatClass({ id: 'A1', status: 'held', mine: true })).toBe('seat seat-mine');
    expect(seatClass({ id: 'A1', status: 'held', mine: false })).toBe('seat seat-held');
  });

  it('describes seats for screen readers', () => {
    expect(seatLabel({ id: 'C4', status: 'free' })).toBe('Seat C4, available');
    expect(seatLabel({ id: 'C4', status: 'held', mine: true })).toBe('Seat C4, held by you');
    expect(seatLabel({ id: 'C4', status: 'booked' })).toBe('Seat C4, already booked');
  });
});
