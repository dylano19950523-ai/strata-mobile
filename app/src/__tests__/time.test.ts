// Relative-time formatting for the order log. State stores a timestamp (fact);
// the display string (perishable) is derived at render time.

import { formatRelative } from '../time'

// 2026-07-06 14:32 local time
const NOW = new Date(2026, 6, 6, 14, 32, 0).getTime()

describe('formatRelative', () => {
  test('under a minute ago → 剛剛', () => {
    expect(formatRelative(NOW - 10_000, NOW)).toBe('剛剛')
    expect(formatRelative(NOW, NOW)).toBe('剛剛')
  })

  test('under an hour ago → N 分前', () => {
    expect(formatRelative(NOW - 5 * 60_000, NOW)).toBe('5 分前')
    expect(formatRelative(NOW - 59 * 60_000, NOW)).toBe('59 分前')
  })

  test('an hour or more ago → zero-padded HH:MM clock time', () => {
    const at0905 = new Date(2026, 6, 6, 9, 5, 0).getTime()
    expect(formatRelative(at0905, NOW)).toBe('09:05')
  })

  test('another day → includes the date, and the year when it differs', () => {
    expect(formatRelative(new Date(2026, 6, 5, 9, 5).getTime(), NOW)).toBe('7/5 09:05')
    expect(formatRelative(new Date(2025, 11, 31, 9, 5).getTime(), NOW)).toBe('2025/12/31 09:05')
  })
})
