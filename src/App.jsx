import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion, useScroll } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { useStore } from './store'
import { scroll } from './ui/scroll'
import Cursor from './ui/Cursor'
import Curtain, { curtain, go } from './ui/transition'
import { HudOverlay } from './ui/Hud'
import Warm, { warmed } from './ui/Warm'
import { REPO } from './ui/bits'
import Home from './sections/Home'
import Build from './sections/Build'

const stage = import('./three/Stage') // starts downloading right away, not on first render
const Stage = lazy(() => stage)

/** If WebGL is unavailable the page still works, just without the model. */
class StageGuard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { useStore.getState().set({ ready: true }) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="fixed inset-0 z-0 bg-gradient-to-b from-[#05080d] to-[#1d2a3a]">
        <p className="absolute bottom-6 right-6 max-w-64 text-right text-sm text-mute">The 3D model needs WebGL, which this browser has turned off.</p>
      </div>
    )
  }
}

const LINKS = [['Take it apart', 'home', 'lab'], ['Fusion', 'home', 'fusion'], ['Detector', 'home', 'detector'], ['Performance', 'home', 'performance'], ['Build it', 'build', null]]

function Nav() {
  const route = useStore((s) => s.route)
  const anchor = useStore((s) => s.anchor)
  const [open, setOpen] = useState(false)
  const { scrollYProgress } = useScroll()
  const isOn = (r, id) => (r === 'build' ? route === 'build' : route === 'home' && anchor === id)
  const visit = (r, id) => (e) => { e.preventDefault(); toggle(false); go(r, id) }
  const toggle = (v) => { setOpen(v); scroll.pause(v) }
  useEffect(() => {
    if (!open) return
    const esc = (e) => e.key === 'Escape' && toggle(false)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [open])
  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div id="menu" className="fixed inset-0 z-[28] flex flex-col justify-end bg-night/85 px-5 pb-14 backdrop-blur-2xl md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
            <motion.ul initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } } }}>
              {LINKS.map(([name, r, id]) => (
                <li key={name} className="overflow-hidden">
                  <motion.a href={r === 'build' ? '#/build' : `#${id}`} onClick={visit(r, id)} variants={{ hidden: { y: '110%' }, show: { y: 0, transition: { type: 'spring', stiffness: 110, damping: 20 } } }}
                    className={`display block py-2.5 text-[2.4rem] ${isOn(r, id) ? 'text-osd' : ''}`}>{name}</motion.a>
                </li>
              ))}
            </motion.ul>
            <a href={REPO} className="mt-8 flex items-center gap-1.5 py-2 text-lg font-medium text-ink/80">GitHub<ArrowUpRight size={18} strokeWidth={2} aria-hidden="true" /></a>
          </motion.div>
        )}
      </AnimatePresence>
      <header className="fixed inset-x-0 top-0 z-30 h-16 bg-gradient-to-b from-night/85 to-transparent px-5 md:px-8">
        <motion.span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] origin-left bg-osd" style={{ scaleX: scrollYProgress }} />
        <nav aria-label="Main" className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-6">
          <a href="#/" onClick={visit('home', null)} className="flex items-center gap-2.5 py-2 text-[17px] font-bold tracking-tight">
            <span className="brackets h-5 w-5" style={{ '--b': '6px' }} aria-hidden="true" />SkyNetics
          </a>
          <ul className="-mr-3 hidden items-center gap-1 text-[15px] font-medium md:flex">
            {LINKS.map(([name, r, id]) => (
              <li key={name}>
                <a href={r === 'build' ? '#/build' : `#${id}`} aria-current={isOn(r, id) ? (r === 'build' ? 'page' : 'true') : undefined} onClick={visit(r, id)}
                  className="relative block px-3 py-2 text-ink/80 transition-colors duration-300 hover:text-ink aria-[current]:text-ink">
                  {name}
                  {isOn(r, id) && <motion.span layoutId="nav" aria-hidden="true" className="absolute inset-x-3 bottom-0.5 h-[2px] bg-osd" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
                </a>
              </li>
            ))}
            <li><a href={REPO} className="flex items-center gap-1 px-3 py-2 text-ink/80 transition-colors duration-300 hover:text-ink">GitHub<ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" /></a></li>
          </ul>
          <button type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => toggle(!open)} className="relative -mr-2.5 h-11 w-11 md:hidden">
            {[-1, 1].map((d) => <motion.span key={d} aria-hidden="true" className="absolute left-2.5 top-1/2 -mt-px h-[2px] w-6 bg-ink" animate={open ? { rotate: d * 45, y: 0 } : { rotate: 0, y: d * 4 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }} />)}
          </button>
        </nav>
      </header>
    </>
  )
}

/** Cinema bars that close in while the scroll story plays. */
function Letterbox() {
  const on = useStore((s) => s.route === 'home' && s.section === 'story')
  return ['top-0 origin-top', 'bottom-0 origin-bottom'].map((c) => (
    <div key={c} aria-hidden="true" className={`pointer-events-none fixed inset-x-0 z-[25] h-[5.5vh] bg-[#020407] transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] ${c} ${on ? 'scale-y-100' : 'scale-y-0'}`} />
  ))
}

export default function App() {
  const route = useStore((s) => s.route)
  const opened = useStore((s) => s.opened)
  useEffect(() => scroll.start(), [])
  useEffect(() => {
    history.scrollRestoration = 'manual'
    // Open once the display font is in, so the headline never swaps mid-animation. Do not wait long for it.
    const open = () => useStore.getState().set({ ready: true })
    Promise.all([document.fonts.load('640 40px "Archivo Variable"'), warmed]).then(open, open)
    const late = setTimeout(open, 3000)
    const pop = () => {
      const r = location.hash.startsWith('#/build') ? 'build' : 'home'
      if (r !== useStore.getState().route)
        curtain(() => { useStore.getState().set({ route: r, section: r === 'build' ? 'build' : 'hero', covered: false, veiled: false, selected: null, focus: null }); return new Promise((ok) => setTimeout(() => { scroll.to(0); ok() }, 60)) })
    }
    addEventListener('popstate', pop)
    return () => { clearTimeout(late); removeEventListener('popstate', pop) }
  }, [])
  return (
    <>
      <a href="#content" onClick={(e) => { e.preventDefault(); document.getElementById('content').focus() }} className="fixed left-4 top-3 z-[45] -translate-y-20 rounded-ui bg-osd px-4 py-2 font-semibold text-night focus:translate-y-0">Skip to content</a>
      <div aria-hidden="true" className="fixed inset-0 bg-gradient-to-b from-[#03060a] to-[#16283a]" />
      {opened && <StageGuard><Suspense fallback={null}><Stage /></Suspense></StageGuard>}
      <main key={route} id="content" tabIndex={-1} className="through relative z-10 outline-none">{route === 'build' ? <Build /> : <Home />}</main>
      <HudOverlay />
      <Letterbox />
      <Nav />
      <div aria-hidden="true" className="grain pointer-events-none fixed inset-0 z-[26]" />
      <Curtain />
      <Warm />
      <Cursor />
    </>
  )
}
