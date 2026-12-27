import { useState } from 'react'
import { brackets, drawRadar, drawThermal, useCanvas } from '../ui/Live'
import { Reveal, Slide, Title } from '../ui/bits'

const HEAT = '#4fd4e6', HUMAN = '#ff8c1a', WHITE = '#e8edf3'

// Same decisions as pipeline/radar_modes.py and display/osd.py.
function decide({ thermal, camera, presence, state }) {
  const trusted = state !== 'FLIGHT'
  const still = presence && trusted
  const label = camera ? 'HUMAN' : thermal ? 'HEAT' : null
  const alert = camera ? (still ? 'HUMAN - NOT MOVING' : 'HUMAN DETECTED!') : still ? 'POSSIBLE CASUALTY' : thermal ? 'HEAT SIGNATURE' : null
  const color = camera || still ? HUMAN : thermal ? HEAT : WHITE
  let why = 'Nothing to report. The search goes on.'
  if (camera && still) why = 'The camera AI sees a person and the radar has felt them lying still for 8 seconds.'
  else if (camera) why = 'The camera AI confirmed a person. That raises the alert, saves a snapshot and adds to the count.'
  else if (still) why = 'Nobody is visible, but something has been breathing below for 8 seconds. The pilot is told to look closer.'
  else if (thermal) why = 'Something warm that the camera has not confirmed. It could be a person under cover, an animal or a rock in the sun.'
  if (presence && !trusted) why += ' Radar is ignored in flight, because a moving drone makes the ground look like a target.'
  return { trusted, still, label, alert, color, why }
}

const Toggle = ({ on, title, text, onClick }) => (
  <button type="button" role="switch" aria-checked={on} onClick={onClick} className="group flex w-full items-center justify-between gap-5 py-3.5 text-left">
    <span><span className="block font-semibold">{title}</span><span className="text-sm text-mute">{text}</span></span>
    <span className={`relative h-6 w-11 shrink-0 rounded-ui transition-colors ${on ? 'bg-osd' : 'bg-line'}`}><span className={`absolute left-1 top-1 h-4 w-4 rounded-[3px] bg-ink transition-transform ${on ? 'translate-x-5 !bg-night' : ''}`} /></span>
  </button>
)

export default function Fusion() {
  const [s, setS] = useState({ thermal: true, camera: false, presence: false, state: 'HOVER' })
  const r = decide(s)
  const flip = (k) => () => setS((v) => ({ ...v, [k]: !v[k] }))

  const view = useCanvas((g, w, h, t, m) => {
    m.buf ??= Object.assign(document.createElement('canvas'), { width: 32, height: 24 })
    m.heat = (m.heat ?? 0) + ((s.thermal ? 1 : 0) - (m.heat ?? 0)) * 0.08
    const u = 0.42 + Math.sin(t * 0.3) * 0.02, v = 0.47
    drawThermal(g, m.buf, w, h, t, u, v, m.heat)
    const font = (px) => { g.font = `600 ${px}px "Geist Mono Variable", monospace` }
    if (r.label) {
      const bw = w * 0.24, bh = h * 0.6
      brackets(g, u * w - bw / 2, v * h - bh / 2, bw, bh, r.label === 'HUMAN' ? HUMAN : HEAT, 18)
      font(14); g.textAlign = 'center'; g.fillStyle = r.label === 'HUMAN' ? HUMAN : HEAT; g.fillText(r.label, u * w, v * h - bh / 2 - 8)
    }
    font(13); g.textAlign = 'left'; g.fillStyle = r.trusted ? '#7fe08a' : '#8b98a8'; g.fillText(`RDR ${s.state}${r.still ? '  C4 8' : ''}`, 14, 24)
    if (r.alert) { font(Math.min(22, w / 22)); g.textAlign = 'center'; g.fillStyle = r.color; g.fillText(r.alert, w / 2, h - 18) }
  })
  const scope = useCanvas((g, w, h, t) => {
    g.globalAlpha = r.trusted ? 1 : 0.35
    drawRadar(g, w / 2, h - 8, Math.min(w / 2, h) - 12, t, [])
    g.globalAlpha = 1
  })

  return (
    <section id="fusion" className="mx-auto max-w-[1464px] px-5 pb-20 pt-24 md:px-8 md:pb-32 md:pt-28">
      <Reveal>
        <Title className="max-w-[17ch] text-[clamp(2rem,4vw,3.4rem)]">When does the pilot get an alert?</Title>
        <p className="mt-4 max-w-[58ch] text-lg leading-relaxed text-ink/80">Switch the sensors on and off. The screen follows the same rules the drone uses.</p>
      </Reveal>
      <div className="mt-12 grid gap-10 lg:grid-cols-[1.55fr_1fr] lg:gap-16">
        <Reveal>
          <figure>
            <div className="bezel"><canvas ref={view} className="block aspect-[4/3] w-full bg-[#02010a]" role="img" aria-label={`Simulated pilot view: ${r.alert ?? 'no alert'}`} /></div>
            <figcaption className="mt-3 text-sm text-mute">Simulated thermal view with the drone's own labels</figcaption>
          </figure>
        </Reveal>
        <Reveal delay={0.1} className="flex flex-col">
          <Toggle on={s.thermal} onClick={flip('thermal')} title="Thermal sees a warm shape" text="MLX90640" />
          <Toggle on={s.camera} onClick={flip('camera')} title="Camera AI sees a person" text="YOLO11n, once per second" />
          <Toggle on={s.presence} onClick={flip('presence')} title="Radar feels someone lying still" text="C4001, for 8 seconds" />
          <div role="radiogroup" aria-label="What the drone is doing" className="mt-4 grid grid-cols-3 gap-1 rounded-ui bg-panel p-1">
            {['GROUND', 'HOVER', 'FLIGHT'].map((k) => (
              <button key={k} type="button" role="radio" aria-checked={s.state === k} onClick={() => setS((v) => ({ ...v, state: k }))}
                className={`relative isolate py-3 text-sm font-semibold transition-colors duration-300 ${s.state === k ? 'text-night' : 'text-ink/75 hover:text-ink'}`}>{s.state === k && <Slide id="state" />}{k[0] + k.slice(1).toLowerCase()}</button>
            ))}
          </div>
          <p className="mt-6 min-h-[7.5em] text-lg leading-relaxed" aria-live="polite">{r.why}</p>
          <canvas ref={scope} className="mt-auto block h-40 w-full" role="img" aria-label="Radar scope, 6 metre range" />
        </Reveal>
      </div>
    </section>
  )
}
