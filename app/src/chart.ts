// Deterministic chart geometry — ported verbatim from the prototype's
// seed/rng/genCandles/chartGeom/equity so every asset renders a stable
// candlestick + MA + volume chart. equity() plots real report data instead.

import type { Asset } from './data'
import { upHex, downHex, type ThemeName } from './theme'

function seed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rng(s: number): () => number {
  let t = s
  return () => {
    t += 0x6d2b79f5
    let x = Math.imul(t ^ (t >>> 15), t | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

interface Candle {
  o: number
  h: number
  l: number
  c: number
  vol: number
}

function genCandles(a: Asset): Candle[] {
  const n = 44
  const r = rng(seed(a.symbol))
  let price = a.price * (0.9 + r() * 0.05)
  const out: Candle[] = []
  for (let i = 0; i < n; i++) {
    const o = price
    const drift = (a.price - price) * 0.02
    const c = o + drift + (r() - 0.5) * a.price * 0.02
    const h = Math.max(o, c) + r() * a.price * 0.01
    const l = Math.min(o, c) - r() * a.price * 0.01
    out.push({ o, h, l, c, vol: 0.4 + r() })
    price = c
  }
  return out
}

export interface CandleRect {
  cx: string
  color: string
  wickTop: string
  wickBot: string
  x: string
  w: string
  y: string
  h: string
}
export interface VolRect {
  x: string
  w: string
  y: string
  h: string
  color: string
}
export interface ChartGeom {
  candles: CandleRect[]
  vols: VolRect[]
  maPoints: string
}

export function chartGeom(a: Asset, theme: ThemeName): ChartGeom {
  const cs = genCandles(a)
  const n = cs.length
  const L = 12
  const R = 988
  const top = 10
  const pBot = 210
  const vTop = 232
  const vBot = 296
  let hi = -Infinity
  let lo = Infinity
  let mv = 0
  cs.forEach((k) => {
    hi = Math.max(hi, k.h)
    lo = Math.min(lo, k.l)
    mv = Math.max(mv, k.vol)
  })
  const pad = (hi - lo) * 0.06
  hi += pad
  lo -= pad
  const step = (R - L) / n
  const bw = step * 0.6
  const yP = (p: number) => top + (1 - (p - lo) / (hi - lo)) * (pBot - top)
  const up = upHex(theme)
  const down = downHex(theme)
  const candles: CandleRect[] = []
  const vols: VolRect[] = []
  cs.forEach((k, i) => {
    const cx = L + step * (i + 0.5)
    const col = k.c >= k.o ? up : down
    const yo = yP(k.o)
    const yc = yP(k.c)
    candles.push({
      cx: cx.toFixed(1),
      color: col,
      wickTop: yP(k.h).toFixed(1),
      wickBot: yP(k.l).toFixed(1),
      x: (cx - bw / 2).toFixed(1),
      w: bw.toFixed(1),
      y: Math.min(yo, yc).toFixed(1),
      h: Math.max(1.5, Math.abs(yo - yc)).toFixed(1),
    })
    const vh = (k.vol / mv) * (vBot - vTop)
    vols.push({
      x: (cx - bw / 2).toFixed(1),
      w: bw.toFixed(1),
      y: (vBot - vh).toFixed(1),
      h: vh.toFixed(1),
      color: col,
    })
  })
  const pts: string[] = []
  for (let i = 0; i < n; i++) {
    if (i < 19) continue
    let sm = 0
    for (let j = i - 19; j <= i; j++) sm += cs[j].c
    const cx = L + step * (i + 0.5)
    pts.push(cx.toFixed(1) + ',' + yP(sm / 20).toFixed(1))
  }
  return { candles, vols, maPoints: pts.join(' ') }
}

export interface Equity {
  eqLine: string
  eqArea: string
}

// Curve through `vals` (at least two), filled toward the zero line.
export function equity(vals: number[]): Equity {
  const L = 6
  const R = 994
  const top = 12
  const bot = 268
  const mn = Math.min(0, ...vals)
  const mx = Math.max(0, ...vals)
  const span = mx - mn
  const x = (i: number) => L + ((R - L) * i) / (vals.length - 1)
  const y = (v: number) => (span === 0 ? (top + bot) / 2 : top + ((mx - v) / span) * (bot - top))
  const line = vals.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')
  const zero = y(0).toFixed(1)
  return { eqLine: line, eqArea: `${L},${zero} ` + line + ` ${R},${zero}` }
}
