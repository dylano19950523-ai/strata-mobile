// Unit tests for the deterministic chart geometry. Determinism matters: the
// README promises stable charts per asset (and it enables screenshot diffing).

import { chartGeom, equity } from '../chart'
import { assetBySymbol } from '../data'

describe('chartGeom', () => {
  const tsmc = assetBySymbol('2330')

  test('is deterministic — same asset, same geometry every call', () => {
    expect(chartGeom(tsmc, 'light')).toEqual(chartGeom(tsmc, 'light'))
  })

  test('produces 44 candles with matching volume bars', () => {
    const g = chartGeom(tsmc, 'light')
    expect(g.candles).toHaveLength(44)
    expect(g.vols).toHaveLength(44)
  })

  test('MA(20) polyline has one point per candle from index 19 on', () => {
    const g = chartGeom(tsmc, 'light')
    expect(g.maPoints.split(' ')).toHaveLength(44 - 19)
  })

  test('different assets produce different charts', () => {
    const a = chartGeom(assetBySymbol('2330'), 'light')
    const b = chartGeom(assetBySymbol('AAPL'), 'light')
    expect(a.candles[0]).not.toEqual(b.candles[0])
  })

  test('uses theme-correct 紅漲綠跌 colors (TW convention)', () => {
    const g = chartGeom(tsmc, 'light')
    const colors = new Set(g.candles.map((c) => c.color))
    expect([...colors].sort()).toEqual(['#1f9d57', '#c0392b']) // down green, up red
  })

  test('geometry stays inside the 0..1000 × 0..300 viewBox', () => {
    for (const sym of ['2330', 'BTC', 'AAPL']) {
      const g = chartGeom(assetBySymbol(sym), 'dark')
      for (const c of g.candles) {
        expect(parseFloat(c.wickTop)).toBeGreaterThanOrEqual(0)
        expect(parseFloat(c.wickBot)).toBeLessThanOrEqual(300)
        expect(parseFloat(c.x)).toBeGreaterThanOrEqual(0)
        expect(parseFloat(c.x) + parseFloat(c.w)).toBeLessThanOrEqual(1000)
      }
    }
  })
})

describe('equity', () => {
  test('plots the values and fills to the zero line', () => {
    expect(equity([0, 10, -10])).toEqual({
      eqLine: '6.0,140.0 500.0,12.0 994.0,268.0',
      eqArea: '6,140.0 6.0,140.0 500.0,12.0 994.0,268.0 994,140.0',
    })
  })

  test('an all-zero curve is a flat line, not NaN', () => {
    expect(equity([0, 0]).eqLine).toBe('6.0,140.0 994.0,140.0')
  })
})
