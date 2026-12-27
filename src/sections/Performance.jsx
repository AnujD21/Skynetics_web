import { useRef, useState } from 'react'
import { useInView } from 'motion/react'
import { Play } from 'lucide-react'
import { Counter, Reveal, Title } from '../ui/bits'
import { reducedMotion } from '../store'

const media = (f) => `${import.meta.env.BASE_URL}media/${f}`
const X = (s) => 110 + s * 850

/** One second on the Pi, to scale: 30 video frames, 4 thermal frames, one 358 ms detector run. */
function Timeline() {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.4 })
  const row = (y, name) => <text x="0" y={y} fill="#e8edf3" fontSize="15" fontWeight="600" dominantBaseline="middle">{name}</text>
  return (
    <figure ref={ref} className="overflow-x-auto">
      <svg viewBox="0 0 980 226" className="block w-full min-w-[640px]" role="img" aria-label="One second on the Raspberry Pi: 30 video frames, 4 thermal frames and one detector run lasting 358 milliseconds">
        {[0, 0.25, 0.5, 0.75, 1].map((s) => (
          <g key={s}><line x1={X(s)} x2={X(s)} y1="12" y2="190" stroke="#263140" /><text x={X(s)} y="214" fill="#9eabba" fontSize="13" textAnchor={s === 1 ? 'end' : 'middle'}>{s * 1000} ms</text></g>
        ))}
        {row(40, 'Video')}{row(100, 'Thermal')}{row(160, 'Detector')}
        {Array.from({ length: 30 }, (_, i) => <rect key={i} x={X(i / 30) + 1.5} y="24" width="25" height="32" rx="2" fill="#e8edf3" style={{ opacity: seen ? 0.85 : 0, transition: `opacity .3s ${i * 0.03}s` }} />)}
        {Array.from({ length: 4 }, (_, i) => <rect key={i} x={X(i / 4) + 1.5} y="84" width="209" height="32" rx="2" fill="#7f8fa3" style={{ opacity: seen ? 1 : 0, transition: `opacity .4s ${0.2 + i * 0.2}s` }} />)}
        <rect x={X(0) + 1.5} y="144" width={850 * 0.358} height="32" rx="2" fill="#ff8c1a" style={{ transformOrigin: `${X(0)}px 0`, transform: `scaleX(${seen ? 1 : 0})`, transition: 'transform .9s .3s cubic-bezier(.16,1,.3,1)' }} />
        <text x={X(0) + 14} y="160" fill="#0a0e14" fontSize="14" fontWeight="600" dominantBaseline="middle">358 ms on one core</text>
        {!reducedMotion && <line y1="12" y2="190" stroke="#ff8c1a" strokeWidth="1.5"><animate attributeName="x1" values={`${X(0)};${X(1)}`} dur="4s" repeatCount="indefinite" /><animate attributeName="x2" values={`${X(0)};${X(1)}`} dur="4s" repeatCount="indefinite" /></line>}
      </svg>
    </figure>
  )
}

/** Poster first: the browser's video player is slow to appear, so it loads only when someone presses play. */
function Demo() {
  const [on, setOn] = useState(false)
  if (on) return <video ref={(v) => v?.focus({ preventScroll: true })} controls autoPlay muted playsInline poster={media('demo-poster.jpg')} width="1280" height="720" className="block w-full bg-night"><source src={media('demo.mp4')} type="video/mp4" /></video>
  return (
    <button type="button" onClick={() => setOn(true)} aria-label="Play the demo video" className="group relative block w-full overflow-hidden">
      <img src={media('demo-poster.jpg')} alt="" width="1280" height="720" loading="lazy" className="block w-full" />
      <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-ui bg-osd text-night transition-transform duration-300 group-hover:scale-105 group-active:scale-95"><Play size={26} strokeWidth={2} fill="currentColor" aria-hidden="true" /></span>
    </button>
  )
}

const Stat = ({ value, unit, text, pre = '' }) => (
  <div><p className="display text-[clamp(2.4rem,4vw,3.6rem)]">{pre}<Counter value={value} className="!font-sans" /><span className="text-[0.5em] font-medium text-mute"> {unit}</span></p><p className="mt-2 max-w-[26ch] text-mute">{text}</p></div>
)

export default function Performance() {
  return (
    <section id="performance" className="mx-auto max-w-[1464px] px-5 py-20 md:px-8 md:py-32">
      <Reveal>
        <p className="display text-[clamp(5rem,17vw,14rem)] leading-[0.82]"><Counter value={30} className="!font-sans" /><span className="text-[0.32em] text-mute"> fps</span></p>
        <Title className="mt-8 max-w-[22ch] text-[clamp(1.8rem,3.2vw,2.8rem)]">The pilot's video never waits for the AI.</Title>
        <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-ink/80">One process only draws video. A second, lower-priority one does the detecting. If detection slows down, the boxes update less often and the picture stays smooth.</p>
      </Reveal>
      <Reveal className="mt-14"><Timeline /></Reveal>
      <Reveal className="mt-16 grid grid-cols-1 gap-10 sm:grid-cols-3">
        <Stat value={40} unit="% CPU" pre="~" text="of the whole Pi 4 with every sensor and the AI running" />
        <Stat value={35} unit="ms" pre="~" text="from camera to video output in the goggles layout" />
        <Stat value={8} unit="Hz" text="thermal refresh, which gives about 4 full frames a second" />
      </Reveal>

      <div className="mt-24 md:mt-36">
        <Title className="text-[clamp(2rem,4vw,3.4rem)]">What the pilot sees</Title>
        <Reveal className="mt-10">
          <figure className="bezel"><div className="overflow-hidden"><img data-drift src={media('osd.jpg')} alt="Pilot overlay on an aerial photo of a park path, with 11 people in orange brackets, a thermal inset and flight telemetry" width="1280" height="720" loading="lazy" className="block w-full scale-[1.15]" /></div></figure>
          <p className="mt-3 max-w-[75ch] text-sm text-mute">A real aerial photo through the on-board model, drawn by the drone's own overlay code. The boxes are real detections. The thermal inset and telemetry are simulated for this still.</p>
        </Reveal>
        <div className="mt-10 grid gap-10 md:grid-cols-[1.5fr_1fr]">
          <Reveal>
            <div className="bezel"><Demo /></div>
            <p className="mt-3 text-sm text-mute">Demo mode: the full pipeline running on synthetic sensor data</p>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="bezel"><img src={media('goggles.jpg')} alt="The same overlay in 4:3 with larger text for analog goggles" width="720" height="576" loading="lazy" className="block w-full" /></div>
            <p className="mt-3 text-sm text-mute">Goggles layout: bigger text and no thin lines, so nothing flickers on analog video</p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
