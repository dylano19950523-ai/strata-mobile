import Svg, { Polyline } from 'react-native-svg'
import type { Equity } from '../chart'

// Equity curve with a soft filled area under the line. viewBox 0..1000 × 0..280,
// stretched to the card width (matches the prototype's height:150px).
export default function EquityChart({
  eq,
  accent,
  height = 150,
}: {
  eq: Equity
  accent: string
  height?: number
}) {
  return (
    <Svg
      width="100%"
      height={height}
      viewBox="0 0 1000 280"
      preserveAspectRatio="none"
    >
      <Polyline points={eq.eqArea} fill={accent} fillOpacity={0.12} stroke="none" />
      <Polyline points={eq.eqLine} fill="none" stroke={accent} strokeWidth={2.4} />
    </Svg>
  )
}
