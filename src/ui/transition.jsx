import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useStore, reducedMotion } from '../store'
import { scroll } from './scroll'

const COLS = 7
let runner = null

/** Closes the shutters, runs `mid` while the screen is covered, opens them again. */
export const curtain = (mid) => (runner ? runner(mid) : mid())

/** Go to a page ('home' | 'build') and optionally a section on it. */
export function go(route, hash = null) {
  curtain(() => {
    const st = useStore.getState()
    if (st.route !== route) {
      st.set({ route, section: route === 'build' ? 'build' : 'hero', covered: false, veiled: false, selected: null, focus: null })
      history.pushState(null, '', route === 'build' ? '#/build' : '#/')
    }
    return new Promise((r) => setTimeout(() => { scroll.to(hash ? `#${hash}` : 0); r() }, 60))
  })
}

export default function Curtain() {
  const root = useRef(null)
  const ready = useStore((s) => s.ready)
  useEffect(() => {
    const bars = root.current.querySelectorAll('[data-bar]')
    const line = root.current.querySelector('[data-line]')
    let busy = false
    runner = async (mid) => {
      if (busy) return
      busy = true
      if (reducedMotion) { await mid(); busy = false; return }
      root.current.style.visibility = 'visible'
      await gsap.timeline()
        .fromTo(bars, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.55, ease: 'power4.inOut', stagger: { each: 0.045, from: 'center' } })
        .fromTo(line, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.4, ease: 'power2.inOut' }, 0.35)
      await mid()
      await gsap.timeline()
        .to(line, { opacity: 0, duration: 0.2 })
        .set(bars, { transformOrigin: '50% 0%' })
        .to(bars, { scaleY: 0, duration: 0.65, ease: 'power4.inOut', stagger: { each: 0.045, from: 'edges' } }, 0.05)
      root.current.style.visibility = 'hidden'
      busy = false
    }
    return () => { runner = null }
  }, [])

  // First load: bars cover the page until the text can be shown. The 3D scene fades in later, on its own.
  useEffect(() => {
    const bars = root.current.querySelectorAll('[data-bar]')
    const line = root.current.querySelector('[data-line]')
    if (!ready) { gsap.set(bars, { scaleY: 1 }); const t = gsap.fromTo(line, { scaleX: 0 }, { scaleX: 0.8, duration: 2, ease: 'power2.out' }); return () => t.kill() }
    const opened = () => useStore.getState().set({ opened: true })
    if (reducedMotion) { root.current.style.visibility = 'hidden'; opened(); return }
    // Web Animations run on the compositor, so they stay smooth while the 3D scene is being prepared.
    gsap.set(line, { opacity: 0 })
    gsap.set(bars, { transformOrigin: '50% 0%' })
    const moves = [...bars].map((b, i) => b.animate({ transform: ['scaleY(1)', 'scaleY(0)'] }, { duration: 800, delay: Math.abs(i - (COLS - 1) / 2) * 60, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'both' }))
    Promise.all(moves.map((m) => m.finished)).then(() => {
      root.current.style.visibility = 'hidden'
      gsap.set(bars, { scaleY: 0 })
      moves.forEach((m) => m.cancel())
    }, () => {})
    const t = setTimeout(opened, 1200)
    return () => { clearTimeout(t); moves.forEach((m) => m.cancel()) }
  }, [ready])

  return (
    <div ref={root} aria-hidden="true" className="fixed inset-0 z-40 flex">
      {Array.from({ length: COLS }, (_, i) => <span key={i} data-bar className="-mx-px h-full flex-1 bg-[#0d131b]" />)}
      <span data-line className="absolute left-0 top-1/2 h-[2px] w-full origin-left bg-osd" />
    </div>
  )
}
