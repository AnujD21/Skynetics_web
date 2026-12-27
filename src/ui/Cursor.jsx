import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { S, finePointer, reducedMotion, useStore } from '../store'

/** Crosshair cursor whose brackets snap around whatever is clickable, plus a soft spotlight. */
export default function Cursor() {
  const cross = useRef(null), box = useRef(null), light = useRef(null)
  useEffect(() => {
    const track = (e) => { S.px = (e.clientX / innerWidth) * 2 - 1; S.py = (e.clientY / innerHeight) * 2 - 1 }
    if (!finePointer) return
    document.documentElement.classList.add('has-cursor')
    const o = { duration: reducedMotion ? 0 : 0.35, ease: 'power3' }
    const bx = gsap.quickTo(box.current, 'x', o), by = gsap.quickTo(box.current, 'y', o)
    const bw = gsap.quickTo(box.current, 'width', o), bh = gsap.quickTo(box.current, 'height', o)
    const lx = gsap.quickTo(light.current, 'x', { duration: 0.6, ease: 'power3' }), ly = gsap.quickTo(light.current, 'y', { duration: 0.6, ease: 'power3' })
    let shown = false
    const move = (e) => {
      track(e)
      if (!shown) { shown = true; for (const r of [cross, box, light]) r.current.style.opacity = 1 }
      cross.current.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`
      lx(e.clientX); ly(e.clientY)
      const hit = e.target.closest?.('a,button,input,[data-cursor]')
      if (hit && hit.offsetWidth < 520) {
        const r = hit.getBoundingClientRect()
        bx(r.left - 6); by(r.top - 6); bw(r.width + 12); bh(r.height + 12)
      } else {
        const r = useStore.getState().hovered ? 27 : 17 // opens up over a part of the 3D model
        bx(e.clientX - r); by(e.clientY - r); bw(r * 2); bh(r * 2)
      }
      const card = e.target.closest?.('.spot')
      if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--mx', `${e.clientX - r.left}px`); card.style.setProperty('--my', `${e.clientY - r.top}px`) }
    }
    const leave = () => { shown = false; for (const r of [cross, box, light]) r.current.style.opacity = 0 }
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => { removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); document.documentElement.classList.remove('has-cursor') }
  }, [])
  if (!finePointer) return null
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <div ref={light} className="absolute -left-[280px] -top-[280px] h-[560px] w-[560px] opacity-0 mix-blend-screen transition-opacity duration-300" style={{ background: 'radial-gradient(circle, rgb(150 190 240 / .11), transparent 65%)' }} />
      <div ref={box} className="brackets absolute left-0 top-0 h-[34px] w-[34px] opacity-0" style={{ '--b': '8px', '--w': '1.5px' }} />
      <div ref={cross} className="absolute left-0 top-0 opacity-0">
        <span className="absolute -left-[6px] -top-px h-[1.5px] w-3 bg-ink" /><span className="absolute -left-px -top-[6px] h-3 w-[1.5px] bg-ink" />
      </div>
    </div>
  )
}
