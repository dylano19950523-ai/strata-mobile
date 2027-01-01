import { View, Text, StyleSheet } from 'react-native'
import EquityChart from './EquityChart'
import { equity } from '../chart'
import { assetBySymbol, fmt, quoteStr } from '../data'
import type { Market } from '../market'
import { MarketNote } from './MarketNote'
import { buildReport } from '../report'
import { formatRelative } from '../time'
import { cardShadow, dirColor, type Theme } from '../theme'
import { serif, sans, mono } from '../fonts'
import type { OrderLogEntry, Position } from '../state'

const RECENT_TRADES = 20

const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '')
const money = (n: number) => sign(n) + fmt(Math.abs(n))
const pct = (n: number, dp: number) => {
  const r = Number(n.toFixed(dp)) // sign follows the rounded value: no "+0.0%"
  return sign(r) + Math.abs(r).toFixed(dp) + '%'
}

// 報告 — simulated-account performance, computed from the user's own orders.
export default function ReportView({
  t,
  market,
  positions,
  orderLog,
}: {
  t: Theme
  market: Market
  positions: Record<string, Position>
  orderLog: OrderLogEntry[]
}) {
  const r = buildReport(positions, orderLog, market)
  const now = Date.now()
  const stats: { label: string; value: string; dir?: number }[] = [
    { label: '總損益 NT$', value: money(r.total), dir: r.total },
    { label: '總報酬', value: pct(r.totalPct, 2), dir: r.total },
    { label: '勝率', value: r.winRate === null ? '—' : r.winRate.toFixed(0) + '%' },
    { label: '已實現 NT$', value: money(r.realized), dir: r.realized },
    { label: '未實現 NT$', value: money(r.unrealized), dir: r.unrealized },
    { label: '委託次數', value: String(r.orderCount) },
  ]
  const empty = (text: string) => (
    <Text style={{ padding: 20, fontSize: 12.5, color: t.muted, textAlign: 'center' }}>{text}</Text>
  )

  return (
    <View>
      <View style={styles.head}>
        <Text style={{ fontFamily: serif(600), fontSize: 15, color: t.text }}>策略報告</Text>
        <View style={[styles.badge, { backgroundColor: t.panel2, borderColor: t.border }]}>
          <Text style={{ fontSize: 10.5, color: t.muted, fontFamily: sans(400) }}>模擬帳戶</Text>
        </View>
      </View>

      <MarketNote t={t} market={market} />

      {/* stat grid */}
      <View style={styles.grid}>
        {stats.map((s) => (
          <View
            key={s.label}
            style={[styles.stat, { backgroundColor: t.panel, borderColor: t.border }, cardShadow(t)]}
          >
            <Text style={{ fontSize: 10, color: t.muted, marginBottom: 6 }}>{s.label}</Text>
            <Text style={{ fontFamily: mono(600), fontSize: 16, color: s.dir ? dirColor(t, s.dir) : t.text }}>
              {s.value}
            </Text>
          </View>
        ))}
      </View>

      {/* cumulative realized P&L */}
      <View
        style={[
          styles.eqCard,
          { backgroundColor: t.panel, borderColor: t.border, borderRadius: t.radius },
          cardShadow(t),
        ]}
      >
        <View style={styles.eqHead}>
          <Text style={{ fontFamily: sans(500), fontSize: 14, color: t.text }}>累計已實現損益</Text>
          <Text style={{ fontSize: 10.5, color: t.muted, fontFamily: sans(400) }}>
            起始資產 NT$ {fmt(r.capital)}
          </Text>
        </View>
        {r.closed.length > 0 ? (
          <EquityChart eq={equity(r.curve)} accent={t.accent} />
        ) : (
          empty('賣出持股後，這裡會畫出損益曲線。')
        )}
      </View>

      {/* closed trades */}
      <View
        style={[
          {
            backgroundColor: t.panel,
            borderColor: t.border,
            borderWidth: 1,
            borderRadius: t.radius,
            overflow: 'hidden',
          },
          cardShadow(t),
        ]}
      >
        <View style={[styles.panelHead, { borderBottomColor: t.border, backgroundColor: t.panel2 }]}>
          <Text style={{ fontFamily: sans(500), color: t.text, fontSize: t.fs }}>
            {'平倉明細' + (r.closed.length > RECENT_TRADES ? `（最近 ${RECENT_TRADES} 筆）` : '')}
          </Text>
        </View>
        {r.closed.length === 0
          ? empty('尚無平倉交易。')
          : r.closed.slice(0, RECENT_TRADES).map((c, i) => {
              const a = assetBySymbol(c.symbol)
              const color = dirColor(t, c.pnl)
              return (
                <View key={i} style={[styles.tradeRow, { borderBottomColor: t.border }]}>
                  <View>
                    <Text style={{ fontFamily: sans(500), fontSize: 13, color: t.text }}>
                      {c.name}
                    </Text>
                    <Text style={{ fontFamily: mono(400), fontSize: 11, color: t.muted }}>
                      {c.qty} 股 · {quoteStr(a, c.entry)} → {quoteStr(a, c.exit)}
                    </Text>
                    <Text style={{ fontFamily: sans(400), fontSize: 11, color: t.muted }}>
                      {formatRelative(c.ts, now)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontFamily: mono(600), fontSize: 13, color }}>
                      {money(Math.round(c.pnl))}
                    </Text>
                    <Text style={{ fontFamily: mono(400), fontSize: 11, color }}>
                      {pct(c.pct, 1)}
                    </Text>
                  </View>
                </View>
              )
            })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  badge: { paddingVertical: 3, paddingHorizontal: 9, borderWidth: 1, borderRadius: 999 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  stat: {
    // three per row accounting for two 8px gaps
    width: '31.7%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  eqCard: { borderWidth: 1, padding: 15, marginBottom: 14 },
  eqHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  panelHead: { padding: 12, paddingHorizontal: 15, borderBottomWidth: 1 },
  tradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
  },
})
