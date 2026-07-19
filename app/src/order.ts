// Order engine — a pure reducer like runCommand, so it is unit-testable and
// keeps App.tsx thin. Rules: no shorting, no negative cash. validateOrder is
// shared by the submit button (to disable + explain) and applyOrder (to guard).

import { assetBySymbol } from './data'
import type { AppState } from './state'

export type OrderResult = { patch: Partial<AppState> } | { error: string }

export function validateOrder(s: AppState): string | null {
  const a = assetBySymbol(s.selected)
  if (s.side === 'buy') {
    return Math.round(a.price * s.qty) > s.cash ? '可用資金不足' : null
  }
  const held = s.positions[s.selected]?.qty ?? 0
  return s.qty > held ? '持有股數不足' : null
}

export function applyOrder(s: AppState, now: number): OrderResult {
  const error = validateOrder(s)
  if (error) return { error }

  const a = assetBySymbol(s.selected)
  const cost = Math.round(a.price * s.qty)
  const positions = { ...s.positions }
  const pos = positions[s.selected]

  if (s.side === 'buy') {
    const qty = (pos?.qty ?? 0) + s.qty
    const avgPrice = pos ? (pos.qty * pos.avgPrice + s.qty * a.price) / qty : a.price
    positions[s.selected] = { qty, avgPrice }
  } else {
    const qty = pos!.qty - s.qty
    if (qty === 0) delete positions[s.selected]
    else positions[s.selected] = { qty, avgPrice: pos!.avgPrice }
  }

  const orderLog = [
    { side: s.side, name: a.name, symbol: a.symbol, qty: s.qty, price: a.price, ts: now },
    ...s.orderLog,
  ].slice(0, 6)

  return {
    patch: { positions, orderLog, cash: s.cash + (s.side === 'buy' ? -cost : cost) },
  }
}
