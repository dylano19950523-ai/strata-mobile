// App state shape + initial state. Mirrors the prototype component's `state`.

import type { ColKey } from './data'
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
}

export interface AppState {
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
  // seed holdings (formerly hard-coded in TradeView); orders update these
  positions: {
    '2330': { qty: 10, avgPrice: 920 },
    AAPL: { qty: 8, avgPrice: 201 },
    NVDA: { qty: 15, avgPrice: 142 },
  },
  cash: 1000000,
  aiOpen: false,
  messages: [
    {
      role: 'assistant',
      text: '嗨，我是介面助理。試試「換深色資訊密集風」「加上市值和本益比欄位」「切換到策略報告」——畫面會即時改變。',
    },
  ],
}
