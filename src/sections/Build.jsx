import { useRef, useState } from 'react'
import { Boxes, Check, Copy } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Magnetic, Reveal, Slide, Title } from '../ui/bits'
import { go } from '../ui/transition'
import { useStageScroll } from './useStageScroll'
import { Footer } from './Home'

// From the README's wiring section. Pin numbers are physical positions on the 40-pin header.
const WIRES = [
  { id: 'thermal', name: 'MLX90640', bus: 'I²C, 400 kHz', side: 'l', y: 40, pins: [[1, '3.3 V', 'VCC'], [3, 'SDA', 'SDA'], [5, 'SCL', 'SCL'], [6, 'GND', 'GND']], note: 'Set the I²C bus to 400 kHz. At the default 100 kHz the sensor only manages 4 Hz.', cfg: 'dtparam=i2c_arm=on\ndtparam=i2c_arm_baudrate=400000' },
  { id: 'fc', name: 'BotWing F722', bus: 'UART2, 115200 baud', side: 'l', y: 340, pins: [[27, 'GPIO 0, TX', 'R3'], [28, 'GPIO 1, RX', 'T3']], note: 'Also join the grounds, and never the 5 V lines. In iNav, set UART3 telemetry to MAVLink.', cfg: 'dtoverlay=uart2' },
  { id: 'ld2450', name: 'HLK-LD2450', bus: 'UART0, 256000 baud', side: 'r', y: 40, pins: [[2, '5 V', 'VCC'], [8, 'GPIO 14, TX', 'RX'], [10, 'GPIO 15, RX', 'TX'], [14, 'GND', 'GND']], note: 'Turn off Bluetooth to free the port, and remove console=serial0,115200 from cmdline.txt.', cfg: 'dtoverlay=disable-bt' },
  { id: 'c4001', name: 'DFRobot C4001', bus: 'UART5, 9600 baud', side: 'r', y: 330, pins: [[17, '3.3 V', '+'], [32, 'GPIO 12, TX', 'C/R'], [33, 'GPIO 13, RX', 'D/T'], [34, 'GND', '-']], note: 'Power it from 3.3 V, not 5 V. Its output would otherwise put 5 V on a Pi pin.', cfg: 'dtoverlay=uart5' },
]

const pinXY = (n) => ({ x: n % 2 ? 484 : 516, y: 34 + Math.floor((n - 1) / 2) * 27 })

function Wiring() {
  const [on, setOn] = useState('thermal')
  const w = WIRES.find((k) => k.id === on)
  const used = Object.fromEntries(WIRES.flatMap((k) => k.pins.map((p) => [p[0], k.id])))
  return (
    <div className="grid gap-10 lg:grid-cols-[1.7fr_1fr] lg:gap-14">
      <div className="min-w-0 overflow-x-auto">
        <svg viewBox="0 0 1000 580" className="block w-full min-w-[640px]" role="img" aria-label="Wiring of the four modules to the Raspberry Pi 40-pin header">
          <rect x="456" y="8" width="88" height="564" rx="6" fill="#111821" stroke="#3a4859" />
          {WIRES.map((k) => {
            const active = k.id === on, left = k.side === 'l', bx = left ? 4 : 756
            return (
              <g key={k.id} opacity={active ? 1 : 0.42} className="transition-opacity duration-300">
                {k.pins.map(([n, , lab], i) => {
                  const p = pinXY(n), y0 = k.y + 78 + i * 30, x0 = left ? 244 : 756
                  // Outer pins connect directly; pins in the far column are reached between two rows.
                  const near = left === (n % 2 === 1), lane = left ? 420 - i * 22 : 580 + i * 22
                  const yIn = near ? p.y : p.y + 13.5
                  const d = `M${x0},${y0}H${lane}V${yIn}H${p.x}${near ? '' : `V${p.y}`}`
                  return (
                    <g key={n}>
                      <path d={d} fill="none" stroke={active ? '#ff8c1a' : '#7f8fa3'} strokeWidth={active ? 2 : 1.25} className={active ? 'flow' : ''} />
                      <text x={left ? 232 : 768} y={y0} dominantBaseline="middle" textAnchor={left ? 'end' : 'start'} fill="#e8edf3" fontSize="15" fontFamily="var(--font-mono)">{lab}</text>
                    </g>
                  )
                })}
                <g onPointerEnter={() => setOn(k.id)} onClick={() => setOn(k.id)} style={{ pointerEvents: 'auto' }} data-cursor>
                  <rect x={bx} y={k.y} width="240" height={78 + k.pins.length * 30} rx="6" fill="transparent" stroke={active ? '#ff8c1a' : '#3a4859'} strokeWidth="1.5" />
                  <text x={bx + 18} y={k.y + 30} fill="#e8edf3" fontSize="19" fontWeight="650">{k.name}</text>
                  <text x={bx + 18} y={k.y + 52} fill="#9eabba" fontSize="14">{k.bus}</text>
                </g>
              </g>
            )
          })}
          {Array.from({ length: 40 }, (_, i) => {
            const n = i + 1, p = pinXY(n), hot = used[n] === on
            return (
              <g key={n}>
                <rect x={p.x - 9} y={p.y - 9} width="18" height="18" rx={n === 1 ? 0 : 9} fill={hot ? '#ff8c1a' : used[n] ? '#7f8fa3' : '#263140'} className="transition-colors duration-300" />
                <text x={p.x} y={p.y + 0.5} textAnchor="middle" dominantBaseline="middle" fontSize="10" fontWeight="600" fill={hot || used[n] ? '#0a0e14' : '#9eabba'}>{n}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="min-w-0">
        <div role="group" aria-label="Module" className="flex flex-wrap gap-1">
          {WIRES.map((k) => <button key={k.id} type="button" aria-pressed={on === k.id} onClick={() => setOn(k.id)} className={`relative isolate px-3 py-2.5 text-sm font-semibold transition-colors duration-300 ${on === k.id ? 'text-night' : 'text-ink/80 hover:text-ink'}`}>{on === k.id && <Slide id="wire" className="bg-osd" />}{k.name}</button>)}
        </div>
        <table className="mt-6 w-full text-left text-[15px]">
          <thead><tr className="text-sm text-mute"><th className="pb-2 font-medium">Module</th><th className="pb-2 font-medium">Pi pin</th><th className="pb-2 font-medium">Function</th></tr></thead>
          <tbody>{w.pins.map(([n, fn, lab]) => <tr key={n}><td className="num py-1.5">{lab}</td><td className="num py-1.5">{n}</td><td className="py-1.5">{fn}</td></tr>)}</tbody>
        </table>
        <p className="mt-5 leading-relaxed text-ink/85">{w.note}</p>
        <Code label="/boot/firmware/config.txt" code={w.cfg} className="mt-5" />
      </div>
    </div>
  )
}

function Code({ code, label, className = '' }) {
  const [done, setDone] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(code); setDone(true); setTimeout(() => setDone(false), 1600) } catch { /* clipboard blocked: the text can still be selected */ } }
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex items-center justify-between gap-4 text-sm text-mute"><span>{label}</span>
        <button type="button" onClick={copy} className="flex items-center gap-1.5 rounded-ui px-2 py-1 font-medium text-ink/85 hover:text-osd">{done ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{done ? 'Copied' : 'Copy'}</button>
      </div>
      <pre className="num mt-1.5 overflow-x-auto rounded-ui bg-panel p-4 text-[14px] leading-relaxed">{code}</pre>
    </div>
  )
}

export default function Build() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  useStageScroll(ref)
  return (
    <div ref={ref}>
      <section data-stage="build" className="flex min-h-[86dvh] items-end px-5 pb-16 md:items-center md:px-8 md:pb-0">
        <div className="mx-auto w-full max-w-[1400px]">
          <motion.div className="max-w-[560px]" initial={reduce ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <Title as="h1" play delay={0.5} className="text-[clamp(2.5rem,5.4vw,4.6rem)]">Build your own.</Title>
            <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-ink/85">Everything plugs into one Raspberry Pi 4. No parts yet? Demo mode runs the full pipeline on synthetic data.</p>
          </motion.div>
        </div>
      </section>
      <div data-cover data-iris className="solid relative bg-night">
        <section className="mx-auto max-w-[1464px] px-5 py-24 md:px-8 md:py-32">
          <Title className="mb-12 text-[clamp(2rem,4vw,3.4rem)]">Wire it up</Title>
          <Wiring />
          <div className="mt-20 grid gap-10 md:grid-cols-2 md:gap-16">
            <Reveal><h3 className="text-xl font-semibold">Camera Module 3</h3><p className="mt-3 leading-relaxed text-ink/80">Ribbon cable into the CAM port, silver contacts facing the HDMI ports. Ours hangs upside down, so camera_rotate_180 is on in config.py. Turn it off if yours is upright.</p></Reveal>
            <Reveal delay={0.08}><h3 className="text-xl font-semibold">Video transmitter</h3><p className="mt-3 leading-relaxed text-ink/80">Use the Pi's 3.5 mm jack: sleeve to Video-IN, second ring to ground. Composite output is off by default and turning it on disables HDMI.</p><Code label="/boot/firmware/config.txt" code="dtoverlay=vc4-kms-v3d,composite" className="mt-4" /></Reveal>
          </div>
        </section>
        <section className="bg-panel/60">
          <div className="mx-auto max-w-[900px] px-5 py-24 md:px-8 md:py-32">
            <Title className="text-[clamp(2rem,4vw,3.4rem)]">Run it</Title>
            <Reveal className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 [&_pre]:!bg-night">
              <Code label="Get the code" code={'git clone https://github.com/asronal/SkyNetics-RAS-drone\ncd SkyNetics-RAS-drone\npip3 install -r requirements.txt'} />
              <Code label="No hardware: synthetic sensors" code="python3 main.py --demo" />
              <Code label="In flight, with telemetry" code="python3 main.py --fc-enabled" />
              <Code label="Also stream to a laptop, then open http://<pi-address>:5600/ in VLC" code="python3 main.py --fc-enabled --stream" />
            </Reveal>
            <div className="mt-12"><Magnetic icon={Boxes} onClick={() => go('home', 'lab')}>Take it apart</Magnetic></div>
          </div>
        </section>
        <div className="px-5 md:px-8"><Footer /></div>
      </div>
    </div>
  )
}
