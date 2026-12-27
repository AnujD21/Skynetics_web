import { useEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { PARTS } from '../data/parts'
import { selectPart, useStore } from '../store'
import Live, { hasLive } from './Live'
import { hud } from './hudRefs'

/** Glass card with everything known about one part. */
export function PartPanel({ part, className = '', children }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    hud.panel = ref.current
    const el = ref.current
    return () => { if (hud.panel === el) hud.panel = null }
  }, [part.id])
  const row = reduce ? {} : { hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }
  return (
    <motion.article
      ref={ref}
      className={`glass spot p-5 ${className}`}
      initial={reduce ? false : 'hidden'} animate="show" exit={reduce ? undefined : { opacity: 0, y: -14, transition: { duration: 0.18 } }}
      variants={{ hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1], staggerChildren: 0.05, delayChildren: 0.12 } } }}
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-osd">{part.kind}</p>
          <h3 className="display mt-0.5 text-2xl">{part.name}</h3>
        </div>
        {children}
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-ink/85">{part.text}</p>
      {hasLive(part.live) && (
        <figure className="mt-4 hidden [@media(min-height:640px)]:block">
          <Live type={part.live} className="h-20 md:h-28" />
          <figcaption className="mt-1.5 text-xs text-mute">{part.live === 'camera' ? 'Real aerial frame with the model’s own detections' : part.live === 'attitude' ? 'Follows the 3D model on this page' : 'Simulated readout'}</figcaption>
        </figure>
      )}
      <dl className="mt-4 grid gap-1.5 text-sm">
        {[...part.data, ['Connects to', part.link]].map(([k, v]) => (
          <motion.div key={k} variants={row} className="flex justify-between gap-6">
            <dt className="text-mute">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </motion.div>
        ))}
      </dl>
    </motion.article>
  )
}

/** Overlay above the canvas: part labels, hotspots and the leader line. Positions come from Stage's Projector. */
export function HudOverlay() {
  const veiled = useStore((s) => s.veiled)
  const inLab = useStore((s) => s.loaded && s.route === 'home' && s.section === 'lab' && !s.veiled)
  const selected = useStore((s) => s.selected)
  const hovered = useStore((s) => s.hovered)
  const explode = useStore((s) => s.explode)
  const { set } = useStore.getState()
  return (
    <div className={`pointer-events-none fixed inset-0 z-20 overflow-hidden transition-opacity duration-200 ${veiled ? 'opacity-0' : 'opacity-100'}`}>
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        {PARTS.map((p) => (
          <path key={p.id} ref={(el) => { hud.lines[p.id] = el }} fill="none" stroke="rgb(190 215 245 / .55)" style={{ opacity: 0 }} />
        ))}
        <g className="transition-opacity duration-300" style={{ opacity: 0 }}>
          <path ref={(el) => { hud.leader = el }} className="leader" fill="none" stroke="var(--color-osd)" strokeWidth="1.5" />
          <g ref={(el) => { hud.leaderDot = el }}><circle r="9" fill="none" stroke="var(--color-osd)" strokeWidth="1.5" /><circle r="2.5" fill="var(--color-osd)" /></g>
        </g>
      </svg>
      <div aria-hidden="true">
        {PARTS.map((p) => (
          <span key={p.id} ref={(el) => { hud.labels[p.id] = el }} className="absolute left-0 top-0 whitespace-nowrap rounded-ui bg-night/75 px-2 py-0.5 text-[13px] font-medium" style={{ opacity: 0 }}>
            {p.name}
          </span>
        ))}
      </div>
      {PARTS.map((p) => {
        const on = selected === p.id
        const open = inLab && !on && (hovered === p.id || (!selected && explode > 0.7))
        return (
          <button
            key={p.id} ref={(el) => { hud.spots[p.id] = el }} type="button" tabIndex={-1} aria-hidden="true"
            onClick={() => selectPart(p.id)} onPointerEnter={() => set({ hovered: p.id })} onPointerLeave={() => set({ hovered: null })}
            className={`group absolute left-0 top-0 -ml-4 -mt-4 grid h-8 w-8 place-items-center transition-opacity duration-300 ${inLab && !on ? 'pointer-events-auto opacity-100' : 'opacity-0'}`}
          >
            <span className={`h-3 w-3 rotate-45 border-[1.5px] transition-all ${hovered === p.id ? 'scale-150 border-osd bg-osd/40' : 'border-ink/80 bg-night/50'}`} />
            <span className={`pointer-events-none absolute left-8 whitespace-nowrap rounded-ui bg-night/80 px-2 py-0.5 text-[13px] font-medium transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}>{p.name}</span>
          </button>
        )
      })}
    </div>
  )
}
