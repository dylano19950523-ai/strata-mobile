import { View, Text, Pressable, TextInput, StyleSheet } from 'react-native'
import { assetBySymbol, priceStr, fmt } from '../data'
import { cardShadow, dirColor, type Theme } from '../theme'
import { sans, mono } from '../fonts'
import type { OrderLogEntry, Side } from '../state'

const SIDE_BTNS: [Side, string][] = [
  ['buy', '買進'],
  ['sell', '賣出'],
]

const POSITION_DEFS = [
  { sym: '2330', qty: 10, avg: 920 },
  { sym: 'AAPL', qty: 8, avg: 201 },
  { sym: 'NVDA', qty: 15, avg: 142 },
]

// 交易 — buy/sell order ticket (side toggle, qty stepper, estimated cost,
// submit), holdings, and the recent simulated-order log.
export default function TradeView({
  t,
  selected,
  side,
  qty,
  orderLog,
  cash,
  onSetSide,
  onQty,
  onSubmit,
}: {
  t: Theme
  selected: string
  side: Side
  qty: number
  orderLog: OrderLogEntry[]
  cash: number
  onSetSide: (s: Side) => void
  onQty: (q: number) => void
  onSubmit: () => void
}) {
  const a = assetBySymbol(selected)
  const estCost = 'NT$ ' + fmt(Math.round(a.price * qty))
  const stepBtn = { borderColor: t.border, backgroundColor: t.panel2 }

  return (
    <View>
      {/* order ticket */}
      <View
        style={[
          styles.card,
          { backgroundColor: t.panel, borderColor: t.border, borderRadius: t.radius, padding: 16 },
          cardShadow(t),
        ]}
      >
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 15 }}>
          {SIDE_BTNS.map(([k, label]) => {
            const on = side === k
            const bg = on ? (k === 'buy' ? t.up : t.down) : t.panel2
            return (
              <Pressable
                key={k}
                onPress={() => onSetSide(k)}
                style={[
                  styles.sideBtn,
                  { backgroundColor: bg, borderColor: on ? 'transparent' : t.border },
                ]}
              >
                <Text style={{ fontFamily: sans(500), fontSize: 14, color: on ? '#fff' : t.muted }}>
                  {label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        <View
          style={[styles.selRow, { backgroundColor: t.panel2, borderColor: t.border }]}
        >
          <Text style={{ fontFamily: sans(500), fontSize: 15, color: t.text }}>{a.name}</Text>
          <Text style={{ fontFamily: mono(400), fontSize: 14, color: t.text }}>
            {priceStr(a.price)}
          </Text>
        </View>

        <Text style={{ fontSize: 12, color: t.muted, marginBottom: 7, fontFamily: sans(400) }}>
          數量
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <Pressable onPress={() => onQty(Math.max(1, qty - 1))} style={[styles.stepBtn, stepBtn]}>
            <Text style={{ color: t.text, fontSize: 22 }}>−</Text>
          </Pressable>
          <TextInput
            value={String(qty)}
            onChangeText={(v) => onQty(Math.max(1, parseInt(v.replace(/[^0-9]/g, ''), 10) || 1))}
            keyboardType="number-pad"
            style={[
              styles.qtyInput,
              { borderColor: t.border, backgroundColor: t.panel2, color: t.text, fontFamily: mono(400) },
            ]}
          />
          <Pressable onPress={() => onQty(qty + 1)} style={[styles.stepBtn, stepBtn]}>
            <Text style={{ color: t.text, fontSize: 22 }}>+</Text>
          </Pressable>
        </View>

        <View style={[styles.estRow, { borderTopColor: t.border }]}>
          <Text style={{ color: t.muted, fontSize: 13, fontFamily: sans(400) }}>預估金額</Text>
          <Text style={{ fontFamily: mono(600), fontSize: 13, color: t.text }}>{estCost}</Text>
        </View>

        <Pressable
          onPress={onSubmit}
          style={[styles.submit, { backgroundColor: side === 'buy' ? t.up : t.down }]}
        >
          <Text style={{ fontFamily: sans(600), fontSize: 15, color: '#fff' }}>
            {(side === 'buy' ? '送出買進' : '送出賣出') + '（模擬）'}
          </Text>
        </Pressable>

        <View style={styles.cashRow}>
          <Text style={{ color: t.muted, fontSize: 12, fontFamily: sans(400) }}>可用資金</Text>
          <Text style={{ fontFamily: mono(400), fontSize: 12, color: t.muted }}>
            NT$ {fmt(cash)}
          </Text>
        </View>
      </View>

      {/* holdings */}
      <Panel t={t} title="持倉">
        {POSITION_DEFS.map((p) => {
          const ast = assetBySymbol(p.sym)
          const pnl = ((ast.price - p.avg) / p.avg) * 100
          return (
            <View key={p.sym} style={[styles.listRow, { borderBottomColor: t.border }]}>
              <View>
                <Text style={{ fontFamily: sans(500), fontSize: 14, color: t.text }}>{ast.name}</Text>
                <Text style={{ fontFamily: mono(400), fontSize: 11, color: t.muted }}>
                  {p.qty} 股 · 均 {priceStr(p.avg)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontFamily: mono(400), fontSize: 14, color: t.text }}>
                  {priceStr(ast.price)}
                </Text>
                <Text style={{ fontFamily: mono(600), fontSize: 12, color: dirColor(t, pnl) }}>
                  {(pnl > 0 ? '+' : '') + pnl.toFixed(1) + '%'}
                </Text>
              </View>
            </View>
          )
        })}
      </Panel>

      {/* order log */}
      <Panel t={t} title="近期模擬委託" last>
        {orderLog.length === 0 ? (
          <Text style={{ padding: 20, fontSize: 12.5, color: t.muted, textAlign: 'center' }}>
            尚無模擬委託，送出一筆試試。
          </Text>
        ) : (
          orderLog.map((o, i) => (
            <View key={i} style={[styles.logRow, { borderBottomColor: t.border }]}>
              <View
                style={[styles.tag, { backgroundColor: o.side === 'buy' ? t.up : t.down }]}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontFamily: sans(600) }}>
                  {o.side === 'buy' ? '買' : '賣'}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: sans(500), fontSize: 13, color: t.text }}>{o.name}</Text>
                <Text style={{ fontFamily: mono(400), fontSize: 11, color: t.muted }}>
                  {o.qty} 股 @ {priceStr(o.price)}
                </Text>
              </View>
              <Text style={{ color: t.muted, fontSize: 11, fontFamily: sans(400) }}>{o.time}</Text>
            </View>
          ))
        )}
      </Panel>
    </View>
  )
}

// Shared titled panel with a header strip.
function Panel({
  t,
  title,
  last,
  children,
}: {
  t: Theme
  title: string
  last?: boolean
  children: React.ReactNode
}) {
  return (
    <View
      style={[
        {
          backgroundColor: t.panel,
          borderColor: t.border,
          borderWidth: 1,
          borderRadius: t.radius,
          overflow: 'hidden',
          marginBottom: last ? 0 : 14,
        },
        cardShadow(t),
      ]}
    >
      <View style={{ padding: 12, paddingHorizontal: 15, borderBottomWidth: 1, borderBottomColor: t.border, backgroundColor: t.panel2 }}>
        <Text style={{ fontFamily: sans(500), color: t.text, fontSize: t.fs }}>{title}</Text>
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, marginBottom: 14 },
  sideBtn: {
    flex: 1,
    height: 46,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 13,
  },
  stepBtn: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    flex: 1,
    height: 48,
    textAlign: 'center',
    borderWidth: 1,
    borderRadius: 10,
    fontSize: 18,
  },
  estRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    marginBottom: 14,
  },
  submit: {
    width: '100%',
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 13 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
  },
  tag: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
