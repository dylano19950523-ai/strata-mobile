// Report engine — pure. Replays the order history from the starting account to
// find each sale's cost basis, then values what is still held. All money is TWD.
// Prices have no history yet, so nothing here needs a daily series (annualised
// return, drawdown and Sharpe would).

import { assetBySymbol, fxRate } from './data'
import { fillPosition } from './order'
import { INITIAL_STATE, type OrderLogEntry, type Position } from './state'

export interface ClosedTrade {
  name: string
  symbol: string
  qty: number
  entry: number // average cost, in the asset's own currency
  exit: number
  pnl: number // TWD
  pct: number
  ts: number
}

export interface Report {
  capital: number // starting cash + cost of the seed holdings
  realized: number
  unrealized: number
  total: number
  totalPct: number
  winRate: number | null // null until something has been sold
  orderCount: number
  closed: ClosedTrade[] // newest first
  curve: number[] // cumulative realized P&L, oldest first, starting at 0
}

// cents, so averaging noise can't turn a break-even sale into a win or loss
const cents = (n: number) => Math.round(n * 100) / 100

export function buildReport(
  positions: Record<string, Position>,
  orderLog: OrderLogEntry[],
): Report {
  let held = INITIAL_STATE.positions
  let realized = 0
  const closed: ClosedTrade[] = []
  const curve = [0]

  for (const o of [...orderLog].reverse()) {
    const pos = held[o.symbol]
    if (o.side === 'sell') {
      if (!pos || pos.qty < o.qty) continue // impossible via applyOrder
      const pnl = cents((o.price - pos.avgPrice) * o.qty * o.fx)
      realized += pnl
      curve.push(realized)
      closed.unshift({
        name: o.name,
        symbol: o.symbol,
        qty: o.qty,
        entry: pos.avgPrice,
        exit: o.price,
        pnl,
        pct: (o.price / pos.avgPrice - 1) * 100,
        ts: o.ts,
      })
    }
    held = fillPosition(held, o)
  }

  const unrealized = Object.entries(positions).reduce((sum, [sym, p]) => {
    const a = assetBySymbol(sym)
    return sum + (a.price - p.avgPrice) * p.qty * fxRate(a)
  }, 0)
  const capital = Object.entries(INITIAL_STATE.positions).reduce(
    (sum, [sym, p]) => sum + p.avgPrice * p.qty * fxRate(assetBySymbol(sym)),
    INITIAL_STATE.cash,
  )
  // round the parts first so the displayed figures add up
  const r = Math.round(realized)
  const u = Math.round(unrealized)

  return {
    capital,
    realized: r,
    unrealized: u,
    total: r + u,
    totalPct: ((r + u) / capital) * 100,
    winRate: closed.length ? (closed.filter((c) => c.pnl > 0).length / closed.length) * 100 : null,
    orderCount: orderLog.length,
    closed,
    curve,
  }
}
