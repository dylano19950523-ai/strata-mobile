// Asset universe and column catalog — ported verbatim from the prototype's
// assets() / masterCols(). Prices are illustrative; 紅漲綠跌 (TW convention).

export interface Asset {
  symbol: string
  name: string
  market: string
  price: number // 0 = no live quote yet
  change: number
  pct: number
  volume: number
  amount: number
  cap: number
  rsi: number
  macd: number
  pe: number
  asOf?: number // epoch ms of a live price
}

export const ASSETS: Asset[] = [
  { symbol: '2330', name: '台積電', market: '台股', price: 1035, change: 18, pct: 1.77, volume: 42100, amount: 435, cap: 268000, rsi: 62.4, macd: 8.1, pe: 24.3 },
  { symbol: '2454', name: '聯發科', market: '台股', price: 1390, change: -25, pct: -1.77, volume: 8600, amount: 120, cap: 22200, rsi: 48.1, macd: -3.2, pe: 19.8 },
  { symbol: '0050', name: '元大台灣50', market: 'ETF', price: 198.4, change: 1.2, pct: 0.61, volume: 31200, amount: 62, cap: 0, rsi: 55.0, macd: 1.1, pe: 0 },
  { symbol: '2317', name: '鴻海', market: '台股', price: 212.5, change: -1.5, pct: -0.7, volume: 55800, amount: 118, cap: 29400, rsi: 44.9, macd: -1.8, pe: 13.2 },
  { symbol: 'AAPL', name: '蘋果', market: '美股', price: 234.6, change: 2.84, pct: 1.23, volume: 51200, amount: 120, cap: 3560000, rsi: 58.7, macd: 1.9, pe: 36.1 },
  { symbol: 'NVDA', name: '輝達', market: '美股', price: 178.2, change: 5.61, pct: 3.25, volume: 240500, amount: 430, cap: 4380000, rsi: 71.2, macd: 4.4, pe: 54.0 },
  { symbol: 'TSLA', name: '特斯拉', market: '美股', price: 412.9, change: -8.3, pct: -1.97, volume: 98400, amount: 406, cap: 1320000, rsi: 46.3, macd: -2.6, pe: 88.5 },
  { symbol: 'BTC', name: '比特幣', market: '加密', price: 1182400, change: 21500, pct: 1.85, volume: 18900, amount: 0, cap: 0, rsi: 64.0, macd: 9.2, pe: 0 },
  { symbol: 'ETH', name: '以太幣', market: '加密', price: 78250, change: -940, pct: -1.19, volume: 42300, amount: 0, cap: 0, rsi: 51.4, macd: -1.0, pe: 0 },
]

export function assetBySymbol(sym: string, assets: Asset[] = ASSETS): Asset {
  return assets.find((a) => a.symbol === sym) || assets[0]
}

// Fixed demo rate; live mode uses the server's. Only US stocks are quoted in
// USD; the crypto prices are already TWD.
export const USD_TWD = 32

export const isUsd = (a: Asset): boolean => a.market === '美股'

export function fxRate(a: Asset, usdTwd: number): number {
  return isUsd(a) ? usdTwd : 1
}

export type ColKey =
  | 'price'
  | 'change'
  | 'changePct'
  | 'volume'
  | 'amount'
  | 'cap'
  | 'rsi'
  | 'macd'
  | 'pe'

export interface Col {
  key: ColKey
  label: string
}

export const MASTER_COLS: Col[] = [
  { key: 'price', label: '現價' },
  { key: 'change', label: '漲跌' },
  { key: 'changePct', label: '漲跌幅' },
  { key: 'volume', label: '成交量' },
  { key: 'amount', label: '成交額' },
  { key: 'cap', label: '市值' },
  { key: 'rsi', label: 'RSI' },
  { key: 'macd', label: 'MACD' },
  { key: 'pe', label: '本益比' },
]

export function colLabel(key: ColKey): string {
  const c = MASTER_COLS.find((c) => c.key === key)
  return c ? c.label : key
}

// ---- formatting helpers (ported from fmt / priceStr / cellText) ----

export function fmt(n: number, dp = 0): string {
  if (n === undefined || n === null) return '—'
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  })
}

export function priceStr(p: number): string {
  if (!p) return '—'
  return fmt(p, p < 100 ? 2 : p >= 1000 ? 0 : 1)
}

// a price labelled with its currency when that isn't TWD
export function quoteStr(a: Asset, p: number): string {
  return (isUsd(a) && p ? 'US$ ' : '') + priceStr(p)
}

export function cellText(a: Asset, key: ColKey): string {
  if (!a.price && (key === 'change' || key === 'changePct')) return '—'
  switch (key) {
    case 'price':
      return priceStr(a.price)
    case 'change':
      return (a.change > 0 ? '+' : '') + fmt(a.change, Math.abs(a.change) < 100 ? 2 : 0)
    case 'changePct':
      return (a.pct > 0 ? '+' : '') + a.pct.toFixed(2) + '%'
    case 'volume':
      return a.volume ? fmt(a.volume) : '—'
    case 'amount':
      return a.amount ? fmt(a.amount) : '—'
    case 'cap':
      return a.cap ? fmt(a.cap) : '—'
    case 'rsi':
      return a.rsi.toFixed(1)
    case 'macd':
      return (a.macd > 0 ? '+' : '') + a.macd.toFixed(1)
    case 'pe':
      return a.pe ? a.pe.toFixed(1) : '—'
    default:
      return ''
  }
}
