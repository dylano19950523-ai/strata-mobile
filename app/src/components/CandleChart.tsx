import Svg, { Rect, Line, Polyline, G } from 'react-native-svg'
import type { ChartGeom } from '../chart'

// Candlestick + 20-period MA + volume histogram. viewBox is 0..1000 × 0..300
// (matches the prototype); preserveAspectRatio="none" stretches it to the card
// width just like the web CSS width:100% height:118px.
export default function CandleChart({
  geom,
  accent,
  height = 118,
}: {
  geom: ChartGeom
  accent: string
  height?: number
}) {
  return (
    <Svg
      width="100%"
      height={height}
      viewBox="0 0 1000 300"
      preserveAspectRatio="none"
    >
      {geom.vols.map((v, i) => (
        <Rect
          key={'v' + i}
          x={v.x}
          y={v.y}
          width={v.w}
          height={v.h}
          fill={v.color}
          fillOpacity={0.35}
        />
      ))}
      <Polyline points={geom.maPoints} fill="none" stroke={accent} strokeWidth={2.4} />
      {geom.candles.map((c, i) => (
        <G key={'c' + i}>
          <Line x1={c.cx} y1={c.wickTop} x2={c.cx} y2={c.wickBot} stroke={c.color} strokeWidth={1.4} />
          <Rect x={c.x} y={c.y} width={c.w} height={c.h} fill={c.color} />
        </G>
      ))}
    </Svg>
  )
}
