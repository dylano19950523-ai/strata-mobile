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
  price: number
  time: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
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
  orderLog: OrderLogEntry[]
  cash: number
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
  cash: 1000000,
  aiOpen: false,
  messages: [
    {
      role: 'assistant',
      text: '嗨，我是介面助理。試試「換深色資訊密集風」「加上市值和本益比欄位」「切換到策略報告」——畫面會即時改變。',
    },
  ],
}
