// The prices the whole app works from: either the fixed demo ones, or live
// quotes from our server (server/) laid over the same asset list. Pure.

import { ASSETS, USD_TWD, type Asset } from './data'

export interface Quote {
  price: number
  change: number
  pct: number
  volume?: number
  amount?: number
  asOf: number // epoch ms of the price itself
}

export interface Quotes {
  usdTwd: number // 0 = not known yet
  fetchedAt: number // epoch ms of the last successful fetch
  quotes: Record<string, Quote>
}

export interface Market {
  assets: Asset[]
  usdTwd: number
  live: boolean
  fetchedAt: number // 0 = never
  offline: boolean // the latest fetch failed; prices are the last known ones
}

export const DEMO_MARKET: Market = {
  assets: ASSETS,
  usdTwd: USD_TWD,
  live: false,
  fetchedAt: 0,
  offline: false,
}

export const NO_QUOTES: Quotes = { usdTwd: 0, fetchedAt: 0, quotes: {} }

// Assets without a live quote get price 0 ("unpriced"): a demo price here would
// look real and could be traded on.
export function liveMarket(q: Quotes, offline: boolean): Market {
  return {
    assets: ASSETS.map((a) => {
      const { price, change, pct, volume, amount, asOf } = q.quotes[a.symbol] ?? {
        price: 0,
        change: 0,
        pct: 0,
      }
      return { ...a, price, change, pct, volume: volume ?? 0, amount: amount ?? 0, asOf }
    }),
    usdTwd: q.usdTwd,
    live: true,
    fetchedAt: q.fetchedAt,
    offline,
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined

// Reads a server response or our cached copy, dropping any malformed quote.
// Returns null when it isn't a quotes document at all.
export function parseQuotes(d: unknown, fetchedAt: number): Quotes | null {
  if (!isObject(d) || !isObject(d.quotes)) return null
  const quotes: Record<string, Quote> = {}
  for (const { symbol } of ASSETS) {
    const q = d.quotes[symbol]
    if (!isObject(q)) continue
    const price = num(q.price)
    const change = num(q.change)
    const pct = num(q.pct)
    const asOf = num(q.asOf)
    if (!price || price < 0 || change === undefined || pct === undefined || !asOf) continue
    quotes[symbol] = { price, change, pct, asOf, volume: num(q.volume), amount: num(q.amount) }
  }
  return { usdTwd: Math.max(0, num(d.usdTwd) ?? 0), fetchedAt, quotes }
}

// Anything missing from the new response keeps its last known price.
export function mergeQuotes(prev: Quotes, next: Quotes): Quotes {
  return {
    usdTwd: next.usdTwd || prev.usdTwd,
    fetchedAt: next.fetchedAt,
    quotes: { ...prev.quotes, ...next.quotes },
  }
}
