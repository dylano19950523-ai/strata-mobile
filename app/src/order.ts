// Order engine — a pure reducer like runCommand, so it is unit-testable and
// keeps App.tsx thin. Rules: no shorting, no negative cash. validateOrder is
// shared by the submit button (to disable + explain) and applyOrder (to guard).

import { assetBySymbol, fxRate, type Asset } from './data'
import type { AppState, OrderLogEntry, Position } from './state'

// Order value in TWD — cash is always TWD, US stocks are quoted in USD.
export function orderCost(a: Asset, qty: number): number {
  return Math.round(a.price * qty * fxRate(a))
}

// Holdings after a (valid) fill. Shared with the report, which replays history.
export function fillPosition(
  positions: Record<string, Position>,
  o: Pick<OrderLogEntry, 'side' | 'symbol' | 'qty' | 'price'>,
): Record<string, Position> {
  const next = { ...positions }
  const pos = next[o.symbol]
  if (o.side === 'buy') {
    const qty = (pos?.qty ?? 0) + o.qty
    const avgPrice = pos ? (pos.qty * pos.avgPrice + o.qty * o.price) / qty : o.price
    next[o.symbol] = { qty, avgPrice }
  } else {
    const qty = pos!.qty - o.qty
    if (qty === 0) delete next[o.symbol]
    else next[o.symbol] = { qty, avgPrice: pos!.avgPrice }
  }
  return next
}

export type OrderResult = { patch: Partial<AppState> } | { error: string }

export function validateOrder(s: AppState): string | null {
  const a = assetBySymbol(s.selected)
  if (s.side === 'buy') {
    return orderCost(a, s.qty) > s.cash ? '可用資金不足' : null
  }
  const held = s.positions[s.selected]?.qty ?? 0
  return s.qty > held ? '持有股數不足' : null
}

export function applyOrder(s: AppState, now: number): OrderResult {
  const error = validateOrder(s)
  if (error) return { error }

  const a = assetBySymbol(s.selected)
  const cost = orderCost(a, s.qty)
  const order: OrderLogEntry = {
    side: s.side,
    name: a.name,
    symbol: a.symbol,
    qty: s.qty,
    price: a.price,
    fx: fxRate(a),
    ts: now,
  }

  return {
    patch: {
      positions: fillPosition(s.positions, order),
      orderLog: [order, ...s.orderLog],
      cash: s.cash + (s.side === 'buy' ? -cost : cost),
    },
  }
}
