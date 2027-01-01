import AsyncStorage from '@react-native-async-storage/async-storage'
import { deserialize, loadState, serialize, STORAGE_KEY, V1_KEY } from '../persist'
import { NO_QUOTES } from '../market'
import { INITIAL_STATE, type AppState } from '../state'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)

const used: AppState = {
  ...INITIAL_STATE,
  theme: 'dark',
  accent: 'violet',
  fontScale: 1.15,
  cols: ['pe', 'price'],
  selected: 'AAPL',
  positions: { AAPL: { qty: 3, avgPrice: 200.5, avgFx: 32 } },
  cash: 1234,
  orderLog: [{ side: 'buy', name: '蘋果', symbol: 'AAPL', qty: 3, price: 200.5, fx: 32, ts: 1 }],
}
const withStored = (patch: object) =>
  deserialize(JSON.stringify({ ...JSON.parse(serialize(used)), ...patch }))

describe('serialize / deserialize', () => {
  test('round-trips every durable field', () => {
    expect(deserialize(serialize(used))).toEqual(used)
  })

  test('session-only fields are not stored', () => {
    const json = serialize({ ...used, draft: 'secret', view: 'trade', aiOpen: true })
    expect(json).toBe(serialize(used))
  })

  test.each([null, '', '{oops', 'null', '[]', '42'])('%p → defaults', (raw) => {
    expect(deserialize(raw)).toEqual(INITIAL_STATE)
  })

  test('a bad preference falls back alone', () => {
    const s = withStored({ theme: 'neon', fontScale: 99, selected: 'GONE', cols: ['pe', 'x', 'pe'] })
    expect(s).toEqual({ ...used, theme: 'light', fontScale: 1, selected: '2330', cols: ['pe'] })
  })

  test('an empty column list and an empty portfolio are valid', () => {
    const s = withStored({ cols: [], positions: {}, orderLog: [] })
    expect(s.cols).toEqual([])
    expect(s.positions).toEqual({})
  })

  test.each([
    { cash: -1 },
    { cash: '9' },
    { positions: { GONE: { qty: 1, avgPrice: 1 } } },
    { positions: { AAPL: { qty: 0, avgPrice: 1 } } },
    { positions: null },
    { orderLog: [{ side: 'hold' }] },
  ])('bad account data %j resets the whole account, not the preferences', (bad) => {
    const s = withStored(bad)
    expect(s).toEqual({
      ...used,
      positions: INITIAL_STATE.positions,
      cash: INITIAL_STATE.cash,
      orderLog: [],
    })
  })
})

describe('loadState', () => {
  test('reads what was stored', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, serialize(used))
    expect(await loadState(false)).toEqual({ state: used, canSave: true, quotes: NO_QUOTES })
  })

  describe('v1 data', () => {
    beforeEach(() => AsyncStorage.clear())
    const v1 = (symbol: string) => {
      const order = { side: 'buy', name: 'x', symbol, qty: 1, price: 5, ts: 1 }
      const positions = { [symbol]: { qty: 1, avgPrice: 5 } }
      return JSON.stringify({ ...used, positions, orderLog: [order] })
    }

    test('an account without US orders carries over', async () => {
      await AsyncStorage.setItem(V1_KEY, v1('2330'))
      const { state } = await loadState(false)
      expect(state).toMatchObject({ theme: 'dark', cash: 1234, orderLog: [{ fx: 1 }] })
    })

    test('an account with US orders is reset, keeping preferences', async () => {
      await AsyncStorage.setItem(V1_KEY, v1('AAPL'))
      const { state } = await loadState(false)
      expect(state).toMatchObject({ theme: 'dark', cash: INITIAL_STATE.cash, orderLog: [] })
      expect(state.positions).toEqual(INITIAL_STATE.positions)
    })

    test('v2 wins once it exists', async () => {
      await AsyncStorage.setItem(V1_KEY, v1('2330'))
      await AsyncStorage.setItem(STORAGE_KEY, serialize(used))
      expect((await loadState(false)).state).toEqual(used)
    })
  })

  test('a read failure yields defaults and blocks saving', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('disk'))
    expect(await loadState(false)).toEqual({ state: INITIAL_STATE, canSave: false, quotes: NO_QUOTES })
    warn.mockRestore()
  })
})
