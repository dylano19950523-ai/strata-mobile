// Component tests for the trade ticket's quantity input. While typing, the
// draft may be temporarily empty/invalid; the numeric qty commits on blur.

import { render, fireEvent, screen } from '@testing-library/react-native'
import TradeView from '../components/TradeView'
import { DEMO_MARKET } from '../market'
import { buildTheme } from '../theme'
import { INITIAL_STATE } from '../state'

const t = buildTheme({ theme: 'light', accent: 'teal', fontScale: 1 })

function renderTicket(
  overrides: Partial<React.ComponentProps<typeof TradeView>> = {},
) {
  const onQty = jest.fn()
  const onSubmit = jest.fn()
  render(
    <TradeView
      t={t}
      market={DEMO_MARKET}
      selected={INITIAL_STATE.selected}
      side="buy"
      qty={1}
      orderLog={[]}
      positions={INITIAL_STATE.positions}
      orderError={null}
      cash={INITIAL_STATE.cash}
      onSetSide={jest.fn()}
      onQty={onQty}
      onSubmit={onSubmit}
      {...overrides}
    />,
  )
  return { onQty, onSubmit, input: screen.getByTestId('qty-input') }
}

describe('TradeView — quantity input', () => {
  test('clearing the field keeps it empty while editing (no snap back to 1)', () => {
    const { input, onQty } = renderTicket()
    fireEvent.changeText(input, '')
    expect(input.props.value).toBe('')
    expect(onQty).not.toHaveBeenCalled()
  })

  test('typing a number then blurring commits it', () => {
    const { input, onQty } = renderTicket()
    fireEvent.changeText(input, '20')
    fireEvent(input, 'endEditing')
    expect(onQty).toHaveBeenCalledWith(20)
  })

  test('blurring an empty field falls back to minimum 1', () => {
    const { input, onQty } = renderTicket()
    fireEvent.changeText(input, '')
    fireEvent(input, 'endEditing')
    expect(onQty).toHaveBeenCalledWith(1)
  })

  test('non-digits are stripped from the draft', () => {
    const { input } = renderTicket()
    fireEvent.changeText(input, '1a2')
    expect(input.props.value).toBe('12')
  })

  test('stepper buttons still adjust qty directly', () => {
    const { onQty } = renderTicket({ qty: 3 })
    fireEvent.press(screen.getByText('+'))
    expect(onQty).toHaveBeenCalledWith(4)
    fireEvent.press(screen.getByText('−'))
    expect(onQty).toHaveBeenCalledWith(2)
  })
})

describe('TradeView — holdings from state', () => {
  test('renders positions passed via props, not a hard-coded list', () => {
    renderTicket({ positions: { '0050': { qty: 2, avgPrice: 198.4, avgFx: 1 } } })
    expect(screen.getByText('元大台灣50')).toBeTruthy()
    expect(screen.getByText('2 股 · 均 198.4')).toBeTruthy()
    expect(screen.queryByText('輝達')).toBeNull() // seed NVDA not passed in
  })

  test('shows an empty state when there are no positions', () => {
    renderTicket({ positions: {} })
    expect(screen.getByText('目前無持倉')).toBeTruthy()
  })
})

describe('TradeView — order validation feedback', () => {
  test('a valid order keeps submit enabled', () => {
    const { onSubmit } = renderTicket()
    fireEvent.press(screen.getByText('送出買進（模擬）'))
    expect(onSubmit).toHaveBeenCalled()
  })

  test('an invalid order disables submit and shows the reason', () => {
    const { onSubmit } = renderTicket({ orderError: '可用資金不足' })
    expect(screen.getByText('可用資金不足')).toBeTruthy()
    fireEvent.press(screen.getByText('送出買進（模擬）'))
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
