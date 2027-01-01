// The app against a (mocked) quotes server.

import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import App from '../../App'
import { LIVE_KEY, serialize, STORAGE_KEY } from '../persist'
import { INITIAL_STATE } from '../state'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)
// the real value is inlined from the environment at build time
jest.mock('../useLiveMarket', () => ({
  ...jest.requireActual('../useLiveMarket'),
  QUOTES_URL: 'https://quotes.test',
}))
jest.mock('expo-font', () => ({ useFonts: () => [true] }))
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
)
jest.setTimeout(30_000)

const fetchMock = jest.fn()
global.fetch = fetchMock
const serve = (price: number) =>
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ usdTwd: 33, quotes: { '2330': { price, change: 1, pct: 1, asOf: 1 } } }),
  })

beforeEach(async () => {
  await AsyncStorage.clear()
  jest.clearAllMocks()
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})

test('trades at live prices in an account separate from the demo one', async () => {
  const demo = serialize({ ...INITIAL_STATE, theme: 'dark', cash: 5 })
  await AsyncStorage.setItem(STORAGE_KEY, demo)
  serve(2150)
  render(<App />)
  fireEvent.press(await screen.findByText('交易'))
  expect(await screen.findByText('NT$ 2,150')).toBeTruthy()
  expect(screen.getByText('目前無持倉')).toBeTruthy()
  await act(async () => fireEvent.press(screen.getByText('送出買進（模擬）')))

  expect(fetchMock).toHaveBeenCalledWith('https://quotes.test/v1/quotes', expect.anything())
  expect(JSON.parse((await AsyncStorage.getItem(LIVE_KEY))!)).toMatchObject({ cash: 997850, theme: 'dark' })
  expect(await AsyncStorage.getItem(STORAGE_KEY)).toBe(demo)
  screen.unmount()
})

test('offline at launch: shows the last known price and says so', async () => {
  serve(2150)
  render(<App />)
  await screen.findByText(/行情更新/)
  screen.unmount()

  fetchMock.mockRejectedValue(new Error('down'))
  render(<App />)
  expect(await screen.findByText(/連不上行情伺服器，沿用/)).toBeTruthy()
  expect(screen.getAllByText('2,150').length).toBeGreaterThan(0)
  screen.unmount()
})

test('offline with nothing cached: no demo prices, no trading', async () => {
  fetchMock.mockRejectedValue(new Error('down'))
  render(<App />)
  expect(await screen.findByText('連不上行情伺服器')).toBeTruthy()
  expect(screen.queryByText('1,035')).toBeNull()
  fireEvent.press(screen.getByText('交易'))
  expect(screen.getByText('尚無行情，暫時無法下單')).toBeTruthy()
  screen.unmount()
})
