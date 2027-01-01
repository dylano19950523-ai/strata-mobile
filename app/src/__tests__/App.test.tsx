// Whole-app persistence: act, unmount (≈ quit), mount again, expect it back.

import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import App from '../../App'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)
jest.mock('expo-font', () => ({ useFonts: () => [true] }))
jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
)

jest.setTimeout(30_000) // the first render compiles the whole app on a cold cache

const setItem = jest.mocked(AsyncStorage.setItem)

beforeEach(async () => {
  await AsyncStorage.clear()
  jest.clearAllMocks()
})

test('an order survives a restart', async () => {
  render(<App />)
  fireEvent.press(await screen.findByText('交易'))
  await act(async () => fireEvent.press(screen.getByText('送出買進（模擬）')))
  expect(screen.getByText('NT$ 998,965')).toBeTruthy()

  screen.unmount()
  render(<App />)
  fireEvent.press(await screen.findByText('交易'))
  expect(screen.getByText('NT$ 998,965')).toBeTruthy()
  expect(screen.getByText(/^11 股/)).toBeTruthy()
  expect(screen.queryByText('尚無模擬委託，送出一筆試試。')).toBeNull()
})

test('launching and switching tabs writes nothing', async () => {
  render(<App />)
  const btn = await screen.findByText('交易')
  await act(async () => fireEvent.press(btn))
  expect(setItem).not.toHaveBeenCalled()
})

test('nothing is overwritten after a failed read', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('disk'))
  render(<App />)
  const btn = await screen.findByText('密集')
  await act(async () => fireEvent.press(btn))
  expect(setItem).not.toHaveBeenCalled()
  warn.mockRestore()
})
