import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { reducedMotion } from '../store'

gsap.registerPlugin(ScrollTrigger)

let lenis = null
export const scroll = {
  start() {
    if (reducedMotion) return () => {}
    lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 1.1 }) // a longer glide than the default 0.1
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (t) => lenis?.raf(t * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => { gsap.ticker.remove(tick); lenis.destroy(); lenis = null }
  },
  glide(y) {
    if (lenis) lenis.scrollTo(y, { duration: 1.4 })
    else window.scrollTo(0, y)
  },
  pause(on) { if (lenis) on ? lenis.stop() : lenis.start() },
  to(target) {
    ScrollTrigger.refresh()
    if (lenis) { lenis.resize(); lenis.scrollTo(target, { immediate: true, force: true }) }
    else if (target === 0) window.scrollTo(0, 0)
    else document.querySelector(target)?.scrollIntoView()
    ScrollTrigger.update()
  },
}
