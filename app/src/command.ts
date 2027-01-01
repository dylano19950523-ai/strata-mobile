// Natural-language command parser — a pure port of the prototype's runCommand.
// Keyword-matches a Chinese/English instruction and returns a state patch plus
// an assistant reply. This is the "第三層 MVP": conversation reshapes the UI.
// (Same keyword-parsing demo as the prototype — not yet wired to a real LLM.)

import { colLabel, type ColKey } from './data'
import { INITIAL_STATE, type AppState } from './state'
import type { AccentName, ThemeName } from './theme'

export interface CommandResult {
  patch: Partial<AppState>
  reply: string
}

const ACCENT_LABELS: Record<AccentName, string> = {
  blue: '藍',
  violet: '紫',
  amber: '琥珀',
  teal: '青',
  rose: '玫瑰',
}

export function runCommand(state: AppState, raw: string): CommandResult | null {
  const text = raw.trim()
  if (!text) return null
  const t = text.toLowerCase()
  const done: string[] = []
  const patch: Partial<AppState> = {}
  const cur = <K extends keyof AppState>(k: K): AppState[K] =>
    patch[k] !== undefined ? (patch[k] as AppState[K]) : state[k]

  // theme — style presets
  if (/資訊密集|密集|專業|terminal|bloomberg|交易員/.test(t)) {
    patch.theme = 'dark'
    done.push('切換為資訊密集深色介面')
  } else if (/留白|簡潔|極簡|簡約|minimal|清爽|清新/.test(t)) {
    patch.theme = 'light'
    done.push('切換為留白簡潔介面')
  }
  if (/深色|暗色|黑色|夜間|dark/.test(t)) {
    patch.theme = 'dark'
    if (!done.length) done.push('切換為深色')
  }
  if (/淺色|亮色|白色|明亮|日間|light/.test(t) && !/不要|別/.test(t)) {
    patch.theme = 'light'
    if (!done.length) done.push('切換為淺色')
  }

  // accent color
  const accents: [AccentName, string][] = [
    ['blue', '藍|blue'],
    ['violet', '紫|violet|purple'],
    ['amber', '琥珀|金黃|橙|橘|amber'],
    ['teal', '青|teal|藍綠'],
    ['rose', '玫瑰|桃紅|rose'],
  ]
  for (const [ac, re] of accents) {
    if (
      new RegExp('(主色|配色|強調|accent|主題色|換成?).{0,4}(' + re + ')|(' + re + ').{0,2}色系').test(t)
    ) {
      patch.accent = ac
      done.push('主色換為' + ACCENT_LABELS[ac])
      break
    }
  }

  // font scale
  if (/字.{0,3}大|放大|大一點|大字/.test(t)) {
    patch.fontScale = 1.15
    done.push('字級放大')
  }
  if (/字.{0,3}小|縮小|小一點/.test(t)) {
    patch.fontScale = 0.9
    done.push('字級縮小')
  }

  // view navigation
  if (/模擬交易|下單|買進|賣出|交易頁|去交易/.test(t)) {
    patch.view = 'trade'
    done.push('切換到模擬交易')
  } else if (/報告|回測|策略成果|績效|成果|報表/.test(t)) {
    patch.view = 'report'
    done.push('切換到策略報告')
  } else if (/看盤|盤面|自選|清單|行情|watch/.test(t)) {
    patch.view = 'watch'
    done.push('切換到看盤')
  }

  // display columns — add / remove
  const syn: [ColKey, RegExp][] = [
    ['rsi', /rsi/],
    ['macd', /macd/],
    ['volume', /成交量|量能|成交張數/],
    ['amount', /成交額|成交值|成交金額|金額/],
    ['cap', /市值|市場價值|market\s?cap/],
    ['pe', /本益比|市盈|pe\b|p\/e/],
    ['changePct', /漲跌幅|幅度|百分比/],
    ['change', /漲跌(?!幅)/],
    ['price', /現價|股價|價格/],
  ]
  const remove = /移除|拿掉|隱藏|刪|去掉|不要|remove|hide|清掉/.test(t)
  // strip 「不要」 first so its 「要」 doesn't read as an add intent
  const add = /加|新增|顯示|增加|要|放上|帶上|show|add|附上/.test(t.replace(/不要/g, ''))
  let cols = [...cur('cols')]
  let touched = false
  for (const [key, re] of syn) {
    if (re.test(t)) {
      if (remove && !add) {
        if (cols.includes(key)) {
          cols = cols.filter((c) => c !== key)
          touched = true
          done.push('移除「' + colLabel(key) + '」欄位')
        }
      } else {
        if (!cols.includes(key)) {
          cols.push(key)
          touched = true
          done.push('加入「' + colLabel(key) + '」欄位')
        }
      }
    }
  }
  if (touched) patch.cols = cols

  // simulated-account reset — separate from the UI reset so neither wipes the other
  const accountReset = /(重置|重設|還原|清空|reset).{0,6}(帳戶|持倉|資金|account)/.test(t)
  if (accountReset) {
    if (!/不要|別|don'?t/.test(t)) {
      patch.positions = INITIAL_STATE.positions
      patch.cash = INITIAL_STATE.cash
      patch.orderLog = INITIAL_STATE.orderLog
      done.push('重置模擬帳戶（持倉、資金與委託紀錄）')
    }
  } else if (/重置|還原|預設|reset|回到原本/.test(t)) {
    patch.theme = 'light' as ThemeName
    patch.accent = 'teal'
    patch.fontScale = 1
    patch.cols = ['price', 'changePct', 'rsi']
    done.length = 0
    done.push('已還原為預設介面')
  }

  const reply = done.length
    ? '好的，已為你' + done.join('、') + '。'
    : '我還不太確定。試試：「換深色資訊密集風」「加上市值和本益比欄位」「移除 RSI」「切換到策略報告」。'

  return { patch, reply }
}
