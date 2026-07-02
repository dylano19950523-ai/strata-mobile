import { View, Text, StyleSheet } from 'react-native'
import EquityChart from './EquityChart'
import { equity } from '../chart'
import { cardShadow, type Theme } from '../theme'
import { serif, sans, mono } from '../fonts'

type Dir = 1 | 0 | -1

const STATS: { label: string; value: string; dir: Dir }[] = [
  { label: '總報酬', value: '+23.8%', dir: 1 },
  { label: '年化', value: '+19.2%', dir: 1 },
  { label: '勝率', value: '58%', dir: 0 },
  { label: '最大回撤', value: '−11.4%', dir: -1 },
  { label: '夏普值', value: '1.42', dir: 0 },
  { label: '交易次數', value: '47', dir: 0 },
]

const TRADES: { name: string; dir: string; in: string; out: string; ret: string; d: Dir }[] = [
  { name: '台積電', dir: '多', in: '948', out: '1035', ret: '+9.2%', d: 1 },
  { name: '輝達', dir: '多', in: '151', out: '178', ret: '+17.9%', d: 1 },
  { name: '特斯拉', dir: '空', in: '438', out: '413', ret: '+5.7%', d: 1 },
  { name: '聯發科', dir: '多', in: '1422', out: '1390', ret: '−2.3%', d: -1 },
  { name: '鴻海', dir: '多', in: '205', out: '212', ret: '+3.4%', d: 1 },
]

// 報告 — strategy performance: stat grid, equity curve, and trade detail.
export default function ReportView({ t }: { t: Theme }) {
  const eq = equity()
  const statColor = (d: Dir) => (d > 0 ? t.up : d < 0 ? t.down : t.text)

  return (
    <View>
      <View style={styles.head}>
        <Text style={{ fontFamily: serif(600), fontSize: 15, color: t.text }}>策略報告</Text>
        <View style={[styles.badge, { backgroundColor: t.panel2, borderColor: t.border }]}>
          <Text style={{ fontSize: 10.5, color: t.muted, fontFamily: sans(400) }}>均線交叉 · 12M</Text>
        </View>
      </View>

      {/* stat grid */}
      <View style={styles.grid}>
        {STATS.map((s) => (
          <View
            key={s.label}
            style={[styles.stat, { backgroundColor: t.panel, borderColor: t.border }, cardShadow(t)]}
          >
            <Text style={{ fontSize: 10, color: t.muted, marginBottom: 6 }}>{s.label}</Text>
            <Text style={{ fontFamily: mono(600), fontSize: 16, color: statColor(s.dir) }}>
              {s.value}
            </Text>
          </View>
        ))}
      </View>

      {/* equity curve */}
      <View
        style={[
          styles.eqCard,
          { backgroundColor: t.panel, borderColor: t.border, borderRadius: t.radius },
          cardShadow(t),
        ]}
      >
        <View style={styles.eqHead}>
          <Text style={{ fontFamily: sans(500), fontSize: 14, color: t.text }}>權益曲線</Text>
          <Text style={{ fontSize: 10.5, color: t.muted, fontFamily: sans(400) }}>
            起始 NT$1,000,000
          </Text>
        </View>
        <EquityChart eq={eq} accent={t.accent} />
      </View>

      {/* trade detail */}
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
          <Text style={{ fontFamily: sans(500), color: t.text, fontSize: t.fs }}>交易明細</Text>
        </View>
        {TRADES.map((tr, i) => (
          <View key={i} style={[styles.tradeRow, { borderBottomColor: t.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <View style={[styles.dirBadge, { backgroundColor: t.panel2, borderColor: t.border }]}>
                <Text
                  style={{
                    fontSize: 12,
                    fontFamily: sans(600),
                    color: tr.dir === '多' ? t.up : t.down,
                  }}
                >
                  {tr.dir}
                </Text>
              </View>
              <View>
                <Text style={{ fontFamily: sans(500), fontSize: 13, color: t.text }}>{tr.name}</Text>
                <Text style={{ fontFamily: mono(400), fontSize: 11, color: t.muted }}>
                  {tr.in} → {tr.out}
                </Text>
              </View>
            </View>
            <Text
              style={{ fontFamily: mono(600), fontSize: 13, color: tr.d > 0 ? t.up : t.down }}
            >
              {tr.ret}
            </Text>
          </View>
        ))}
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
  dirBadge: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
