import { View, Text, Pressable, StyleSheet } from 'react-native'
import CandleChart from './CandleChart'
import {
  MASTER_COLS,
  assetBySymbol,
  cellText,
  priceStr,
  type ColKey,
} from '../data'
import { chartGeom } from '../chart'
import type { Market } from '../market'
import { formatRelative } from '../time'
import { MarketNote, MarketSources } from './MarketNote'
import { cardShadow, dirColor, type Theme } from '../theme'
import { serif, sans, mono } from '../fonts'

// 看盤 — hero card (selected asset + candlestick chart + key badges),
// display-field chips, and a card-per-asset watchlist. Extra active columns
// render as tag rows beneath each card.
export default function WatchView({
  t,
  market,
  selected,
  cols,
  onSelectAsset,
  onToggleCol,
}: {
  t: Theme
  market: Market
  selected: string
  cols: ColKey[]
  onSelectAsset: (sym: string) => void
  onToggleCol: (key: ColKey) => void
}) {
  const a = assetBySymbol(selected, market.assets)
  const changeTxt = a.price ? cellText(a, 'change') + '　' + cellText(a, 'changePct') : '尚無行情'
  const badges = [
    { k: 'RSI', v: a.rsi.toFixed(1) },
    { k: 'MACD', v: (a.macd > 0 ? '+' : '') + a.macd.toFixed(1) },
    { k: '本益比', v: a.pe ? a.pe.toFixed(1) : '—' },
  ]

  // active columns in master order; extras exclude the two shown in the card head
  const active = MASTER_COLS.filter((c) => cols.includes(c.key))
  const extraCols = active.filter((c) => c.key !== 'price' && c.key !== 'changePct')

  return (
    <View>
      <MarketNote t={t} market={market} />
      {/* hero card */}
      <View
        style={[
          styles.hero,
          { backgroundColor: t.panel, borderColor: t.border, borderRadius: t.radius },
          cardShadow(t),
        ]}
      >
        <View style={styles.heroTop}>
          <View>
            <Text style={{ fontFamily: serif(600), fontSize: 17, color: t.text }}>{a.name}</Text>
            <Text style={{ fontFamily: mono(400), fontSize: 10.5, color: t.muted, marginTop: 2 }}>
              {a.symbol} · {a.market}
              {a.asOf ? ' · ' + formatRelative(a.asOf, Date.now()) : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontFamily: mono(600), fontSize: 23, color: t.text }}>
              {priceStr(a.price)}
            </Text>
            <Text
              style={{
                fontFamily: mono(600),
                fontSize: 13,
                marginTop: 2,
                color: dirColor(t, a.change),
              }}
            >
              {changeTxt}
            </Text>
          </View>
        </View>

        <View style={{ marginTop: 12 }}>
          {a.price > 0 && <CandleChart geom={chartGeom(a, t.name)} accent={t.accent} />}
          {market.live && a.price > 0 && (
            <Text style={{ fontFamily: sans(400), fontSize: 10, color: t.muted }}>
              示意走勢與指標，非真實數據
            </Text>
          )}
        </View>

        <View style={styles.badgeRow}>
          {badges.map((b) => (
            <View
              key={b.k}
              style={[styles.badge, { backgroundColor: t.panel2, borderColor: t.border }]}
            >
              <Text style={{ color: t.muted, fontSize: 10 }}>{b.k}</Text>
              <Text style={{ fontFamily: mono(600), fontSize: 13, color: t.text }}>{b.v}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* column chips header */}
      <View style={styles.colsHead}>
        <Text style={{ fontSize: 12, color: t.muted, fontFamily: sans(400) }}>自選 · 顯示欄位</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
      </View>
      <View style={styles.chipWrap}>
        {MASTER_COLS.map((c) => {
          const on = cols.includes(c.key)
          return (
            <Pressable
              key={c.key}
              onPress={() => onToggleCol(c.key)}
              style={[
                styles.pill,
                { borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accent : 'transparent' },
              ]}
            >
              <Text style={{ fontSize: 11.5, color: on ? '#fff' : t.muted, fontFamily: sans(400) }}>
                {c.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {/* watchlist cards */}
      <View style={{ gap: 8 }}>
        {market.assets.map((ast) => {
          const isSel = ast.symbol === selected
          const extra = extraCols.map((c) => {
            let color = t.text
            if (c.key === 'change' || c.key === 'macd')
              color = dirColor(t, c.key === 'macd' ? ast.macd : ast.change)
            return { k: c.label, v: cellText(ast, c.key), color }
          })
          return (
            <Pressable
              key={ast.symbol}
              onPress={() => onSelectAsset(ast.symbol)}
              style={[
                styles.card,
                { backgroundColor: t.panel, borderColor: isSel ? t.accent : t.border },
                cardShadow(t),
              ]}
            >
              <View style={styles.cardTop}>
                <View style={{ flexShrink: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: sans(500), fontSize: 14, color: t.text }}
                  >
                    {ast.name}
                  </Text>
                  <Text style={{ fontFamily: mono(400), fontSize: 10.5, color: t.muted }}>
                    {ast.symbol}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontFamily: mono(600), fontSize: 15, color: t.text }}>
                    {priceStr(ast.price)}
                  </Text>
                  <Text
                    style={{ fontFamily: mono(600), fontSize: 12, color: dirColor(t, ast.pct) }}
                  >
                    {cellText(ast, 'changePct')}
                  </Text>
                </View>
              </View>

              {extra.length > 0 && (
                <View style={[styles.extraWrap, { borderTopColor: t.border }]}>
                  {extra.map((e) => (
                    <View key={e.k} style={[styles.extraTag, { backgroundColor: t.panel2 }]}>
                      <Text style={{ fontSize: 10, color: t.muted }}>{e.k}</Text>
                      <Text style={{ fontFamily: mono(500), fontSize: 11.5, color: e.color }}>
                        {e.v}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </Pressable>
          )
        })}
      </View>
      {market.live && <MarketSources t={t} />}
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { padding: 15, paddingHorizontal: 16, borderWidth: 1, marginBottom: 14 },
  heroTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  badge: {
    flex: 1,
    gap: 2,
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderRadius: 9,
  },
  colsHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 13 },
  pill: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1 },
  card: { borderWidth: 1, borderRadius: 14, padding: 13, paddingHorizontal: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  extraWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 9,
    paddingTop: 9,
    borderTopWidth: 1,
  },
  extraTag: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'baseline',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
})
