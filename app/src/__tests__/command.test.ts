// Unit tests for the natural-language command parser. runCommand is a pure
// reducer — (state, text) → { patch, reply } — so no mocks are needed.

import { runCommand } from '../command'
import { INITIAL_STATE, type AppState } from '../state'

const run = (text: string, state: AppState = INITIAL_STATE) => runCommand(state, text)

describe('runCommand — input handling', () => {
  test('empty / whitespace-only input returns null', () => {
    expect(run('')).toBeNull()
    expect(run('   ')).toBeNull()
  })

  test('unrecognized input returns empty patch and a usage-hint reply', () => {
    const res = run('今天天氣如何')!
    expect(res.patch).toEqual({})
    expect(res.reply).toContain('試試')
  })
})

describe('runCommand — theme', () => {
  test('資訊密集 style preset switches to dark', () => {
    expect(run('換資訊密集風')!.patch.theme).toBe('dark')
  })

  test('留白 / 極簡 style preset switches to light', () => {
    const dark = { ...INITIAL_STATE, theme: 'dark' as const }
    expect(run('換極簡留白風', dark)!.patch.theme).toBe('light')
  })

  test('plain dark / light words work, in Chinese and English', () => {
    expect(run('切到深色')!.patch.theme).toBe('dark')
    expect(run('switch to dark')!.patch.theme).toBe('dark')
    const dark = { ...INITIAL_STATE, theme: 'dark' as const }
    expect(run('換淺色', dark)!.patch.theme).toBe('light')
  })

  test('「不要淺色」 does not switch to light', () => {
    const dark = { ...INITIAL_STATE, theme: 'dark' as const }
    expect(run('不要淺色', dark)!.patch.theme).toBeUndefined()
  })
})

describe('runCommand — accent color', () => {
  test('主色換藍 sets blue accent', () => {
    const res = run('主色換藍')!
    expect(res.patch.accent).toBe('blue')
    expect(res.reply).toContain('藍')
  })

  test('玫瑰色系 sets rose accent', () => {
    expect(run('換成玫瑰色系')!.patch.accent).toBe('rose')
  })

  test('mentioning a color without accent intent does not change accent', () => {
    expect(run('天空是藍的')!.patch.accent).toBeUndefined()
  })
})

describe('runCommand — font scale', () => {
  test('字大一點 scales up', () => {
    expect(run('字大一點')!.patch.fontScale).toBe(1.15)
  })

  test('字小一點 scales down', () => {
    expect(run('字小一點')!.patch.fontScale).toBe(0.9)
  })
})

describe('runCommand — view navigation', () => {
  test('切換到模擬交易 navigates to trade', () => {
    expect(run('切換到模擬交易')!.patch.view).toBe('trade')
  })

  test('看策略報告 navigates to report', () => {
    expect(run('看策略報告')!.patch.view).toBe('report')
  })

  test('回到看盤 navigates to watch', () => {
    const s = { ...INITIAL_STATE, view: 'report' as const }
    expect(run('回到看盤', s)!.patch.view).toBe('watch')
  })
})

describe('runCommand — column add/remove', () => {
  // INITIAL_STATE.cols = ['price', 'changePct', 'rsi']

  test('加上市值與本益比 adds both columns', () => {
    const res = run('加上市值與本益比')!
    expect(res.patch.cols).toEqual(expect.arrayContaining(['cap', 'pe']))
    expect(res.reply).toContain('市值')
    expect(res.reply).toContain('本益比')
  })

  test('移除 RSI removes the column', () => {
    const res = run('移除 RSI')!
    expect(res.patch.cols).toEqual(['price', 'changePct'])
  })

  test('「不要 RSI」 removes the column instead of adding it', () => {
    const res = run('不要 RSI')!
    expect(res.patch.cols).toEqual(['price', 'changePct'])
  })

  test('隱藏漲跌幅 removes changePct', () => {
    const res = run('隱藏漲跌幅')!
    expect(res.patch.cols).toEqual(['price', 'rsi'])
  })

  test('adding an already-active column leaves cols untouched', () => {
    const res = run('加上 RSI')!
    expect(res.patch.cols).toBeUndefined()
  })

  test('removing an inactive column leaves cols untouched', () => {
    const res = run('移除 MACD')!
    expect(res.patch.cols).toBeUndefined()
  })

  test('漲跌 matches change, not changePct', () => {
    const res = run('加上漲跌')!
    expect(res.patch.cols).toContain('change')
  })
})

describe('runCommand — compound commands', () => {
  test('theme + columns in one sentence apply both', () => {
    const res = run('換深色資訊密集風，加上市值')!
    expect(res.patch.theme).toBe('dark')
    expect(res.patch.cols).toContain('cap')
  })

  test('all four quick chips produce a non-fallback reply', () => {
    for (const chip of ['換深色資訊密集風', '加上市值與本益比', '移除 RSI', '看策略報告']) {
      expect(run(chip)!.reply).toContain('已為你')
    }
  })
})

describe('runCommand — reset', () => {
  test('重置 restores default ui state', () => {
    const messy: AppState = {
      ...INITIAL_STATE,
      theme: 'dark',
      accent: 'rose',
      fontScale: 1.15,
      cols: ['volume', 'macd'],
    }
    const res = run('重置', messy)!
    expect(res.patch).toMatchObject({
      theme: 'light',
      accent: 'teal',
      fontScale: 1,
      cols: ['price', 'changePct', 'rsi'],
    })
    expect(res.reply).toContain('還原')
  })
})

describe('runCommand — account reset', () => {
  const used: AppState = { ...INITIAL_STATE, theme: 'dark', cash: 5, positions: {} }

  test('重置帳戶 restores the simulated account and leaves the ui alone', () => {
    const res = run('重置模擬帳戶', used)!
    expect(res.patch).toEqual({
      cash: INITIAL_STATE.cash,
      positions: INITIAL_STATE.positions,
      orderLog: [],
    })
  })

  test('重置 alone never touches the account', () => {
    const { patch } = run('重置', used)!
    expect(patch).not.toHaveProperty('cash')
    expect(patch).not.toHaveProperty('positions')
  })

  test('「不要重置帳戶」 changes nothing', () => {
    expect(run('不要重置帳戶', used)!.patch).toEqual({})
  })
})

describe('runCommand — purity', () => {
  test('does not mutate the input state', () => {
    const before = JSON.parse(JSON.stringify(INITIAL_STATE))
    run('移除 RSI，換深色，主色換紫，字大一點')
    expect(INITIAL_STATE).toEqual(before)
  })
})
