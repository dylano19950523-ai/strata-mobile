import { render, screen } from '@testing-library/react-native'
import ReportView from '../components/ReportView'
import { DEMO_MARKET } from '../market'
import { buildTheme } from '../theme'
import { INITIAL_STATE } from '../state'

const t = buildTheme({ theme: 'light', accent: 'teal', fontScale: 1 })

test('a fresh account shows empty states instead of sample trades', () => {
  render(<ReportView t={t} market={DEMO_MARKET} positions={INITIAL_STATE.positions} orderLog={[]} />)
  expect(screen.getByText('尚無平倉交易。')).toBeTruthy()
  expect(screen.getByText('—')).toBeTruthy()
  expect(screen.queryByText('特斯拉')).toBeNull()
})

test('a losing US sale shows TWD loss and USD prices', () => {
  render(
    <ReportView
      t={t}
      market={DEMO_MARKET}
      positions={{}}
      orderLog={[
        { side: 'sell', name: '蘋果', symbol: 'AAPL', qty: 8, price: 191, fx: 32, ts: 1 },
      ]}
    />,
  )
  expect(screen.getByText('8 股 · US$ 201.0 → US$ 191.0')).toBeTruthy()
  expect(screen.getAllByText('−2,560')).toHaveLength(3) // total, realized, the trade
  expect(screen.getByText('−5.0%')).toBeTruthy()
  expect(screen.getByText('0%')).toBeTruthy()
})
