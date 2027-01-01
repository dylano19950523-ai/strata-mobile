import { liveMarket, mergeQuotes, NO_QUOTES, parseQuotes, type Quotes } from '../market'
import { applyOrder, validateOrder } from '../order'
import { buildReport } from '../report'
import { runCommand } from '../command'
import { INITIAL_STATE, openingAccount, type AppState } from '../state'

const quote = (price: number, asOf = 1) => ({ price, change: 1, pct: 1, asOf })
const quotes = (usdTwd: number, prices: Record<string, number>): Quotes => ({
  usdTwd,
  fetchedAt: 1,
  quotes: Object.fromEntries(Object.entries(prices).map(([s, p]) => [s, quote(p)])),
})
const at = (usdTwd: number, prices: Record<string, number>, s: Partial<AppState> = {}): AppState => ({
  ...INITIAL_STATE,
  ...openingAccount(true),
  ...s,
  market: liveMarket(quotes(usdTwd, prices), false),
})
const fill = (s: AppState): AppState => {
  const res = applyOrder(s, 1)
  if ('error' in res) throw new Error(res.error)
  return { ...s, ...res.patch }
}

describe('parseQuotes', () => {
  test('keeps good quotes and drops malformed or unknown ones', () => {
    const q = parseQuotes(
      {
        usdTwd: 33,
        quotes: { '2330': quote(2150), AAPL: { price: '5' }, BTC: quote(-1), ETH: null, ZZZ: quote(1) },
      },
      7,
    )!
    expect(Object.keys(q.quotes)).toEqual(['2330'])
    expect(q).toMatchObject({ usdTwd: 33, fetchedAt: 7 })
  })

  test.each([null, [], 'x', {}, { quotes: [] }])('%j is rejected', (d) => {
    expect(parseQuotes(d, 1)).toBeNull()
  })
})

test('mergeQuotes keeps the last price of anything missing', () => {
  const m = mergeQuotes(quotes(33, { AAPL: 200, '2330': 1 }), { ...quotes(0, { '2330': 2 }), fetchedAt: 9 })
  expect(m).toMatchObject({ usdTwd: 33, fetchedAt: 9 })
  expect([m.quotes.AAPL.price, m.quotes['2330'].price]).toEqual([200, 2])
})

describe('unpriced assets', () => {
  test('never fall back to demo prices, and cannot be traded', () => {
    const s = at(33, { '2330': 2150 }, { selected: 'NVDA' })
    expect(s.market.assets.find((a) => a.symbol === 'NVDA')!.price).toBe(0)
    expect(validateOrder(s)).toBe('尚無行情，暫時無法下單')
  })

  test('a US stock also needs an exchange rate', () => {
    expect(validateOrder(at(0, { AAPL: 200 }, { selected: 'AAPL' }))).toBe('尚無行情，暫時無法下單')
  })

  test('a holding without a quote counts as unchanged, not as a total loss', () => {
    const held = fill(at(33, { '2330': 2000 }))
    expect(buildReport(held.positions, held.orderLog, liveMarket(NO_QUOTES, true)).total).toBe(0)
  })
})

describe('currency moves', () => {
  test('count toward profit, before and after selling', () => {
    // buy 10@200 at 30, then 10@200 at 34 → average rate 32; now worth 33
    let s = fill(at(30, { AAPL: 200 }, { selected: 'AAPL', qty: 10 }))
    s = fill({ ...s, market: liveMarket(quotes(34, { AAPL: 200 }), false) })
    expect(s.positions.AAPL).toEqual({ qty: 20, avgPrice: 200, avgFx: 32 })

    s = { ...s, market: liveMarket(quotes(33, { AAPL: 200 }), false) }
    expect(buildReport(s.positions, s.orderLog, s.market)).toMatchObject({ unrealized: 4000, total: 4000 })

    s = fill({ ...s, side: 'sell', qty: 20 })
    const r = buildReport(s.positions, s.orderLog, s.market)
    expect(r).toMatchObject({ capital: 1000000, realized: 4000, unrealized: 0 })
    expect(r.closed[0].pct).toBeCloseTo(3.125)
    expect(s.cash).toBe(1004000)
  })
})

test('重置帳戶 in live mode returns to cash only', () => {
  const s = fill(at(33, { '2330': 2000 }))
  expect(runCommand(s, '重置帳戶')!.patch).toEqual({ positions: {}, cash: 1000000, orderLog: [] })
})
