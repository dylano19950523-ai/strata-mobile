import { Linking, Text } from 'react-native'
import { formatRelative } from '../time'
import type { Market } from '../market'
import type { Theme } from '../theme'
import { sans } from '../fonts'

// One line saying where the prices come from and how current they are.
export function MarketNote({ t, market: m }: { t: Theme; market: Market }) {
  const at = formatRelative(m.fetchedAt, Date.now())
  const text = !m.live
    ? '示範行情 · 價格固定不變'
    : !m.fetchedAt
      ? m.offline
        ? '連不上行情伺服器'
        : '行情載入中…'
      : m.offline
        ? `連不上行情伺服器，沿用最後取得的價格（${at}）`
        : `行情更新：${at} · 台股為每日收盤價`
  return (
    <Text
      style={{
        fontFamily: sans(400),
        fontSize: 11,
        color: m.offline ? t.accent : t.muted,
        marginBottom: 10,
      }}
    >
      {text}
    </Text>
  )
}

const SOURCES = [
  ['臺灣證券交易所', 'https://openapi.twse.com.tw'],
  ['Finnhub', 'https://finnhub.io'],
  ['CoinGecko', 'https://www.coingecko.com'],
  ['Rates By Exchange Rate API', 'https://www.exchangerate-api.com'],
]

// Attribution the free data plans require.
export function MarketSources({ t }: { t: Theme }) {
  return (
    <Text style={{ fontFamily: sans(400), fontSize: 10.5, color: t.muted, marginTop: 14 }}>
      行情來源：
      {SOURCES.map(([name, url], i) => (
        <Text key={url}>
          {i > 0 && '、'}
          <Text
            accessibilityRole="link"
            style={{ textDecorationLine: 'underline' }}
            onPress={() => void Linking.openURL(url)}
          >
            {name}
          </Text>
        </Text>
      ))}
      。K 線、RSI、MACD、市值與本益比仍為示意資料。
    </Text>
  )
}
