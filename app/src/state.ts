// App state shape + initial state. Mirrors the prototype component's `state`.

import { USD_TWD, type ColKey } from './data'
import { DEMO_MARKET, type Market } from './market'
import type { ThemeName, AccentName } from './theme'

export type ViewName = 'watch' | 'trade' | 'report'
export type Side = 'buy' | 'sell'

export interface OrderLogEntry {
  side: Side
  name: string
  symbol: string
  qty: number
  price: number // in the asset's own currency
  fx: number // TWD per unit of that currency when the order filled
  ts: number // epoch ms; rendered via formatRelative()
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
}

export interface Position {
  qty: number
  avgPrice: number // in the asset's own currency
  avgFx: number // cost-weighted TWD rate paid, so cost = qty × avgPrice × avgFx
}

export interface Account {
  positions: Record<string, Position>
  cash: number // TWD
}

// Demo mode starts with sample holdings. Their made-up costs would distort a
// live account, so that one starts with cash only.
export function openingAccount(live: boolean): Account {
  return {
    positions: live
      ? {}
      : {
          '2330': { qty: 10, avgPrice: 920, avgFx: 1 },
          AAPL: { qty: 8, avgPrice: 201, avgFx: USD_TWD },
          NVDA: { qty: 15, avgPrice: 142, avgFx: USD_TWD },
        },
    cash: 1000000,
  }
}

export interface AppState {
  market: Market
  view: ViewName
  theme: ThemeName
  accent: AccentName
  fontScale: number
  cols: ColKey[]
  selected: string
  draft: string
  side: Side
  qty: number
  orderLog: OrderLogEntry[] // full history, newest first
  positions: Record<string, Position>
  cash: number // TWD
  aiOpen: boolean
  messages: ChatMessage[]
}

export const INITIAL_STATE: AppState = {
  market: DEMO_MARKET,
  view: 'watch',
  theme: 'light',
  accent: 'teal',
  fontScale: 1,
  cols: ['price', 'changePct', 'rsi'],
  selected: '2330',
  draft: '',
  side: 'buy',
  qty: 1,
  orderLog: [],
  ...openingAccount(false),
  aiOpen: false,
  messages: [
    {
      role: 'assistant',
      text: '嗨，我是介面助理。試試「換深色資訊密集風」「加上市值和本益比欄位」「切換到策略報告」——畫面會即時改變。',
    },
  ],
}
