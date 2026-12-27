import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { reducedMotion } from '../store'

const MUTE = '#9eabba'

const Tip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return <div className="glass px-3.5 py-2.5 text-sm"><b className="font-semibold">{d.set}</b><p className="text-mute">{d.about}</p><p className="mt-1">Old {d.old}%, new {d.now}%</p></div>
}

const Tick = ({ x, y, payload }) => <text x={x} y={y + 16} textAnchor="middle" fill="#e8edf3" fontSize="14" fontWeight="600">{payload.value}</text>

export default function RecallChart({ data, oldColor, nowColor }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} barGap={2} barCategoryGap="32%" margin={{ top: 22, right: 0, left: -18, bottom: 8 }}>
        <CartesianGrid vertical={false} stroke="#263140" />
        <XAxis dataKey="set" tickLine={false} axisLine={{ stroke: '#3a4859' }} tick={<Tick />} interval={0} />
        <YAxis domain={[0, 60]} ticks={[0, 20, 40, 60]} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} tick={{ fill: MUTE, fontSize: 13 }} />
        <Tooltip content={<Tip />} cursor={{ fill: 'rgb(190 215 245 / .06)' }} />
        <Bar dataKey="old" fill={oldColor} radius={[4, 4, 0, 0]} maxBarSize={52} isAnimationActive={!reducedMotion}><LabelList dataKey="old" position="top" formatter={(v) => `${v}%`} fill={MUTE} fontSize={14} /></Bar>
        <Bar dataKey="now" fill={nowColor} radius={[4, 4, 0, 0]} maxBarSize={52} isAnimationActive={!reducedMotion}><LabelList dataKey="now" position="top" formatter={(v) => `${v}%`} fill="#e8edf3" fontSize={14} fontWeight={600} /></Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
