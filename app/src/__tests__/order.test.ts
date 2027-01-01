// Unit tests for the order engine — a pure reducer like runCommand.
// Rules: no shorting, no negative cash; invalid orders return an error.

import { applyOrder, validateOrder } from '../order'
import { INITIAL_STATE, type AppState } from '../state'

const NOW = 1751812320000

// 2330 台積電 @1035, AAPL @234.6 — seeded positions: 2330×10@920, AAPL×8@201
const base: AppState = { ...INITIAL_STATE }

const withOrder = (o: Partial<AppState>): AppState => ({ ...base, ...o })

describe('validateOrder', () => {
  test('buy within cash is valid', () => {
    expect(validateOrder(withOrder({ side: 'buy', qty: 1 }))).toBeNull()
  })

  test('buy exceeding cash reports insufficient funds', () => {
    // 966 × 1035 = 999,810 ok; 967 × 1035 = 1,000,845 > 1,000,000
    expect(validateOrder(withOrder({ side: 'buy', qty: 967 }))).toBe('可用資金不足')
    expect(validateOrder(withOrder({ side: 'buy', qty: 966 }))).toBeNull()
  })

  test('sell within holdings is valid', () => {
    expect(validateOrder(withOrder({ side: 'sell', qty: 10 }))).toBeNull()
  })

  test('sell beyond holdings reports insufficient shares (no shorting)', () => {
    expect(validateOrder(withOrder({ side: 'sell', qty: 11 }))).toBe('持有股數不足')
  })

  test('selling an unowned asset is invalid', () => {
    expect(validateOrder(withOrder({ side: 'sell', qty: 1, selected: 'BTC' }))).toBe(
      '持有股數不足',
    )
  })
})

describe('applyOrder — buy', () => {
  test('buying more of a held asset updates qty and weighted average price', () => {
    const res = applyOrder(withOrder({ side: 'buy', qty: 10 }), NOW)
    if ('error' in res) throw new Error(res.error)
    // 10@920 + 10@1035 → 20 @ 977.5
    expect(res.patch.positions!['2330']).toEqual({ qty: 20, avgPrice: 977.5, avgFx: 1 })
    expect(res.patch.cash).toBe(1000000 - 10350)
  })

  test('buying a new asset opens a position at market price', () => {
    const res = applyOrder(withOrder({ side: 'buy', qty: 2, selected: '0050' }), NOW)
    if ('error' in res) throw new Error(res.error)
    expect(res.patch.positions!['0050']).toEqual({ qty: 2, avgPrice: 198.4, avgFx: 1 })
  })

  test('the order is logged newest-first with a timestamp', () => {
    const res = applyOrder(withOrder({ side: 'buy', qty: 3 }), NOW)
    if ('error' in res) throw new Error(res.error)
    expect(res.patch.orderLog![0]).toMatchObject({
      side: 'buy',
      symbol: '2330',
      qty: 3,
      price: 1035,
      ts: NOW,
    })
  })

  test('the log keeps the full history, newest first', () => {
    const full = withOrder({
      side: 'buy',
      qty: 1,
      orderLog: Array.from({ length: 6 }, (_, i) => ({
        side: 'buy' as const,
        name: 'x',
        symbol: 'x',
        qty: 1,
        price: 1,
        fx: 1,
        ts: i,
      })),
    })
    const res = applyOrder(full, NOW)
    if ('error' in res) throw new Error(res.error)
    expect(res.patch.orderLog).toHaveLength(7)
    expect(res.patch.orderLog![0].ts).toBe(NOW)
  })

  test('an over-budget buy returns an error and no patch', () => {
    const res = applyOrder(withOrder({ side: 'buy', qty: 967 }), NOW)
    expect(res).toEqual({ error: '可用資金不足' })
  })
})

describe('US stocks settle in TWD', () => {
  const aapl = (o: Partial<AppState>) => withOrder({ selected: 'AAPL', ...o })

  test('buying converts at the demo rate; avg price stays in USD', () => {
    const res = applyOrder(aapl({ side: 'buy', qty: 8 }), NOW)
    if ('error' in res) throw new Error(res.error)
    expect(res.patch.cash).toBe(1000000 - Math.round(8 * 234.6 * 32))
    expect(res.patch.positions!.AAPL.avgPrice).toBeCloseTo(217.8)
    expect(res.patch.orderLog![0]).toMatchObject({ price: 234.6, fx: 32 })
  })

  test('the cash check uses the converted cost', () => {
    // 133 × 234.6 × 32 = 998,458; 134 → 1,005,965
    expect(validateOrder(aapl({ side: 'buy', qty: 133 }))).toBeNull()
    expect(validateOrder(aapl({ side: 'buy', qty: 134 }))).toBe('可用資金不足')
  })

  test('crypto is already quoted in TWD', () => {
    const res = applyOrder(withOrder({ selected: 'ETH', qty: 1 }), NOW)
    if ('error' in res) throw new Error(res.error)
    expect(res.patch.cash).toBe(1000000 - 78250)
  })
})

describe('applyOrder — sell', () => {
  test('selling part of a position reduces qty, keeps avg price, adds cash', () => {
    const res = applyOrder(withOrder({ side: 'sell', qty: 4 }), NOW)
    if ('error' in res) throw new Error(res.error)
    expect(res.patch.positions!['2330']).toEqual({ qty: 6, avgPrice: 920, avgFx: 1 })
    expect(res.patch.cash).toBe(1000000 + 4 * 1035)
  })

  test('selling the whole position removes it', () => {
    const res = applyOrder(withOrder({ side: 'sell', qty: 10 }), NOW)
    if ('error' in res) throw new Error(res.error)
    expect(res.patch.positions!['2330']).toBeUndefined()
  })

  test('overselling returns an error', () => {
    const res = applyOrder(withOrder({ side: 'sell', qty: 999 }), NOW)
    expect(res).toEqual({ error: '持有股數不足' })
  })
})

describe('applyOrder — purity', () => {
  test('does not mutate the input state', () => {
    const s = withOrder({ side: 'buy', qty: 5 })
    const snapshot = JSON.parse(JSON.stringify(s))
    applyOrder(s, NOW)
    expect(s).toEqual(snapshot)
  })
})
