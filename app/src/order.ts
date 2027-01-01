// Order engine — a pure reducer like runCommand, so it is unit-testable and
// keeps App.tsx thin. Rules: no shorting, no negative cash. validateOrder is
// shared by the submit button (to disable + explain) and applyOrder (to guard).

import { assetBySymbol, fxRate, type Asset } from './data'
import type { AppState, OrderLogEntry, Position } from './state'

// Order value in TWD — cash is always TWD, US stocks are quoted in USD.
export function orderCost(a: Asset, qty: number, usdTwd: number): number {
  return Math.round(a.price * qty * fxRate(a, usdTwd))
}

// What a holding cost, in TWD.
export const positionCost = (p: Position): number => p.qty * p.avgPrice * p.avgFx

// Unrealized gain in TWD, currency moves included. Zero while there's no quote.
export function unrealizedPnl(a: Asset, p: Position, usdTwd: number): number {
  const value = a.price * p.qty * fxRate(a, usdTwd)
  return value ? value - positionCost(p) : 0
}

// Holdings after a (valid) fill. Shared with the report, which replays history.
export function fillPosition(
  positions: Record<string, Position>,
  o: Pick<OrderLogEntry, 'side' | 'symbol' | 'qty' | 'price' | 'fx'>,
): Record<string, Position> {
  const next = { ...positions }
  const pos = next[o.symbol]
  if (o.side === 'buy') {
    const qty = (pos?.qty ?? 0) + o.qty
    const spent = (pos ? pos.qty * pos.avgPrice : 0) + o.qty * o.price
    const spentTwd = (pos ? positionCost(pos) : 0) + o.qty * o.price * o.fx
    next[o.symbol] = { qty, avgPrice: spent / qty, avgFx: spentTwd / spent }
  } else {
    const qty = pos!.qty - o.qty
    if (qty === 0) delete next[o.symbol]
    else next[o.symbol] = { ...pos!, qty }
  }
  return next
}

export type OrderResult = { patch: Partial<AppState> } | { error: string }

export function validateOrder(s: AppState): string | null {
  const a = assetBySymbol(s.selected, s.market.assets)
  if (orderCost(a, 1, s.market.usdTwd) <= 0) return '尚無行情，暫時無法下單'
  if (s.side === 'buy') {
    return orderCost(a, s.qty, s.market.usdTwd) > s.cash ? '可用資金不足' : null
  }
  const held = s.positions[s.selected]?.qty ?? 0
  return s.qty > held ? '持有股數不足' : null
}

export function applyOrder(s: AppState, now: number): OrderResult {
  const error = validateOrder(s)
  if (error) return { error }

  const a = assetBySymbol(s.selected, s.market.assets)
  const cost = orderCost(a, s.qty, s.market.usdTwd)
  const order: OrderLogEntry = {
    side: s.side,
    name: a.name,
    symbol: a.symbol,
    qty: s.qty,
    price: a.price,
    fx: fxRate(a, s.market.usdTwd),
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
