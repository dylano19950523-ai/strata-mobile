// Unit tests for formatting helpers and asset lookup — pure functions.

import { ASSETS, assetBySymbol, cellText, colLabel, fmt, priceStr } from '../data'

describe('fmt', () => {
  test('formats with thousands separators', () => {
    expect(fmt(1000000)).toBe('1,000,000')
  })

  test('respects decimal places', () => {
    expect(fmt(1234.567, 2)).toBe('1,234.57')
  })

  test('zero is a real number, not a dash (cash can legitimately hit 0)', () => {
    expect(fmt(0)).toBe('0')
    expect(fmt(0, 2)).toBe('0.00')
  })
})

describe('priceStr', () => {
  test('two decimals below 100', () => {
    expect(priceStr(23.456)).toBe('23.46')
  })

  test('one decimal from 100 to 999', () => {
    expect(priceStr(198.4)).toBe('198.4')
  })

  test('no decimals at 1000 and above', () => {
    expect(priceStr(1035)).toBe('1,035')
  })
})

describe('assetBySymbol', () => {
  test('finds an asset by symbol', () => {
    expect(assetBySymbol('2330').name).toBe('台積電')
  })

  test('falls back to the first asset for unknown symbols', () => {
    expect(assetBySymbol('NOPE')).toBe(ASSETS[0])
  })
})

describe('cellText', () => {
  const tsmc = assetBySymbol('2330') // price 1035, change +18, pct +1.77
  const mtk = assetBySymbol('2454') // change -25, pct -1.77
  const btc = assetBySymbol('BTC') // cap 0, pe 0, amount 0

  test('positive change and pct get a + sign', () => {
    expect(cellText(tsmc, 'change')).toBe('+18.00')
    expect(cellText(tsmc, 'changePct')).toBe('+1.77%')
  })

  test('negative values keep their minus sign', () => {
    expect(cellText(mtk, 'change')).toBe('-25.00')
    expect(cellText(mtk, 'changePct')).toBe('-1.77%')
  })

  test('a change of exactly zero renders as 0.00, not a dash', () => {
    const flat = { ...tsmc, change: 0, pct: 0 }
    expect(cellText(flat, 'change')).toBe('0.00')
    expect(cellText(flat, 'changePct')).toBe('0.00%')
  })

  test('zero cap / pe / amount still render as em dash (n/a semantics live in cellText)', () => {
    expect(cellText(btc, 'cap')).toBe('—')
    expect(cellText(btc, 'pe')).toBe('—')
    expect(cellText(btc, 'amount')).toBe('—')
  })

  test('rsi and macd use one decimal', () => {
    expect(cellText(tsmc, 'rsi')).toBe('62.4')
    expect(cellText(tsmc, 'macd')).toBe('+8.1')
  })
})

describe('colLabel', () => {
  test('maps a key to its Chinese label', () => {
    expect(colLabel('pe')).toBe('本益比')
  })
})
