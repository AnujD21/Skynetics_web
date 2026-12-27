import { useEffect, useRef } from 'react'
import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { finePointer } from '../store'

export const REPO = 'https://github.com/asronal/SkyNetics-RAS-drone'

/** Button or link that leans toward the pointer. */
export function Magnetic({ as = 'button', kind = 'primary', icon: Icon, className = '', children, ...props }) {
  const Tag = motion[as]
  const reduce = useReducedMotion()
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 })
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 })
  const look = kind === 'primary'
    ? 'bg-osd text-night hover:bg-[#ffa143]'
    : 'bg-night/50 text-ink ring-1 ring-inset ring-white/25 hover:ring-white/60'
  return (
    <Tag
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduce || !finePointer) return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * 0.28); y.set((e.clientY - r.top - r.height / 2) * 0.35)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
      whileTap={{ scale: 0.97 }}
      className={`inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-ui py-2 text-[15px] font-semibold transition-colors ${Icon ? 'pl-5 pr-2' : 'px-5 py-3.5'} group ${look} ${className}`}
      {...props}
    >
      {children}
      {Icon && (
        <span className={`grid h-9 w-9 place-items-center overflow-hidden rounded-[4px] ${kind === 'primary' ? 'bg-night/12' : 'bg-white/10'}`}>
          <Icon size={17} strokeWidth={2} aria-hidden="true" className="transition-transform duration-500 ease-[cubic-bezier(.32,.72,0,1)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:scale-110" />
        </span>
      )}
    </Tag>
  )
}

/** Fades content up once, when it scrolls into view. */
export function Reveal({ delay = 0, className = '', children }) {
  const reduce = useReducedMotion()
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }} transition={{ duration: 0.75, delay, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.div>
  )
}

/** Counts up from `from` when it first becomes visible. */
export function Counter({ value, from = 0, decimals = 0, className = '' }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const fmt = (v) => v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  useEffect(() => {
    if (!seen || reduce) return
    const c = animate(from, value, { duration: 1.6, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => { if (ref.current) ref.current.textContent = fmt(v) } })
    return () => c.stop()
  }, [seen, reduce, value, from])
  return <span ref={ref} className={`num ${className}`}>{fmt(reduce ? value : from)}</span>
}

const RISE = { hidden: { y: '112%' }, show: { y: 0, transition: { type: 'spring', stiffness: 90, damping: 19 } } }

/** Heading whose words rise out of a mask, one after another. `play` overrides the scroll trigger. */
export function Title({ as = 'h2', play, delay = 0, className = '', children }) {
  const Tag = motion[as]
  const reduce = useReducedMotion()
  if (reduce) { const Plain = as; return <Plain className={`display ${className}`}>{children}</Plain> }
  const trigger = play === undefined ? { whileInView: 'show', viewport: { once: true, amount: 0.5 } } : { animate: play ? 'show' : 'hidden' }
  return (
    <Tag className={`display ${className}`} aria-label={children} initial="hidden" {...trigger} variants={{ show: { transition: { staggerChildren: 0.055, delayChildren: delay } } }}>
      {children.split(' ').map((w, i, all) => (
        <span key={i} aria-hidden="true">
          <span className="-mb-[0.16em] inline-block overflow-hidden pb-[0.16em] align-top"><motion.span className="inline-block" variants={RISE}>{w}</motion.span></span>
          {i < all.length - 1 && ' '}
        </span>
      ))}
    </Tag>
  )
}

/** Highlight that slides between the options of a segmented control. */
export const Slide = ({ id, className = 'bg-ink' }) => (
  <motion.span layoutId={id} aria-hidden="true" className={`absolute inset-0 -z-10 rounded-[4px] ${className}`} transition={{ type: 'spring', stiffness: 420, damping: 36 }} />
)
