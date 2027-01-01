import { applyOrder } from '../order'
import { buildReport } from '../report'
import { INITIAL_STATE, type AppState, type Side } from '../state'

// Seeds: 2330 10@920 (now 1035), AAPL 8@201 (234.6), NVDA 15@142 (178.2); USD×32
const trade = (...orders: [Side, string, number][]): AppState =>
  orders.reduce<AppState>((s, [side, selected, qty], i) => {
    const res = applyOrder({ ...s, side, selected, qty }, i + 1)
    if ('error' in res) throw new Error(res.error)
    return { ...s, ...res.patch }
  }, INITIAL_STATE)
const report = (s: AppState) => buildReport(s.positions, s.orderLog, s.market)

// 10×115 + 8×33.6×32 + 15×36.2×32
const SEED_GAIN = Math.round(1150 + 8601.6 + 17376)

describe('buildReport', () => {
  test('a fresh account: only the seed holdings’ unrealized gain', () => {
    expect(report(INITIAL_STATE)).toMatchObject({
      capital: 1000000 + 9200 + 51456 + 68160,
      realized: 0,
      unrealized: SEED_GAIN,
      total: SEED_GAIN,
      winRate: null,
      orderCount: 0,
      closed: [],
      curve: [0],
    })
  })

  test('selling moves gain from unrealized to realized; the total is unchanged', () => {
    const r = report(trade(['sell', '2330', 4], ['sell', 'AAPL', 8]))
    expect(r.realized).toBe(Math.round(460 + 8601.6))
    expect(r.total).toBe(SEED_GAIN)
    expect(r.winRate).toBe(100)
    expect(r.closed.map((c) => c.symbol)).toEqual(['AAPL', '2330'])
    expect(r.curve).toEqual([0, 460, expect.closeTo(9061.6)])
  })

  test('cost basis is the average at the time of the sale', () => {
    // 10@920 + 10@1035 → 977.5; the later buy must not affect this sale
    const r = report(trade(['buy', '2330', 10], ['sell', '2330', 5], ['buy', '2330', 100]))
    expect(r.closed[0]).toMatchObject({ entry: 977.5, exit: 1035, pnl: 287.5 })
  })

  test('a break-even sale is not a win, despite averaging noise', () => {
    const r = report(
      trade(['buy', '0050', 3], ['buy', '0050', 7], ['buy', '0050', 1], ['sell', '0050', 11]),
    )
    expect(r.closed[0].pnl).toBeCloseTo(0)
    expect(r.winRate).toBe(0)
  })

  test('total matches what the account is actually worth', () => {
    const s = trade(['buy', 'NVDA', 7], ['sell', '2330', 3], ['sell', 'NVDA', 20], ['buy', 'ETH', 2])
    const value = s.cash + 7 * 1035 + 8 * 234.6 * 32 + 2 * 178.2 * 32 + 2 * 78250
    const r = report(s)
    expect(Math.abs(r.capital + r.total - value)).toBeLessThan(4) // per-order rounding
  })
})
