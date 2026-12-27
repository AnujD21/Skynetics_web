import { useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CHAPTERS } from '../data/parts'
import { S, useStore, reducedMotion } from '../store'
import { scroll } from '../ui/scroll'

export function scrollToChapter(i) {
  const el = document.querySelector('[data-stage="story"]')
  scroll.glide(el.offsetTop + ((el.offsetHeight - innerHeight) * i) / (CHAPTERS.length - 1))
}

/** Connects page scroll to the 3D stage. Elements opt in with data attributes. */
export function useStageScroll(ref) {
  useEffect(() => {
    const { set } = useStore.getState()
    const ctx = gsap.context(() => {
      // Which section owns the camera.
      for (const el of gsap.utils.toArray('[data-stage]')) {
        const id = el.dataset.stage
        ScrollTrigger.create({
          trigger: el, start: 'top 55%', end: 'bottom 55%',
          onToggle: (t) => { if (t.isActive) { S.section = id; set({ section: id, hovered: null, ...(id !== 'lab' ? { selected: null, isolate: false } : {}) }) } },
        })
      }
      for (const el of gsap.utils.toArray('section[id]'))
        ScrollTrigger.create({ trigger: el, start: 'top 45%', end: 'bottom 45%', onToggle: (t) => { if (t.isActive) set({ anchor: el.id }); else if (useStore.getState().anchor === el.id) set({ anchor: null }) } })
      // Stop rendering the canvas while solid sections hide it.
      for (const el of gsap.utils.toArray('[data-cover]')) {
        ScrollTrigger.create({ trigger: el, start: 'top top', end: 'bottom bottom', onToggle: (t) => set({ covered: t.isActive }) })
        // The overlay sits above the page, so it has to go as soon as a solid section slides in.
        ScrollTrigger.create({ trigger: el, start: 'top 97%', end: 'bottom 3%', onToggle: (t) => set({ veiled: t.isActive, hovered: null }) })
      }

      const hero = ref.current.querySelector('[data-stage="hero"]')
      if (hero) gsap.fromTo(S, { hero: 0 }, { hero: 1, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })

      const story = ref.current.querySelector('[data-stage="story"]')
      if (story) {
        const last = CHAPTERS.length - 1
        gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: story, start: 'top top', end: 'bottom bottom', scrub: true,
            onUpdate: () => {
              const c = Math.min(Math.round(S.story), last)
              if (useStore.getState().chapter !== c) set({ chapter: c, focus: CHAPTERS[c].focus ?? null })
            },
          },
        })
          .fromTo(S, { story: 0 }, { story: last, duration: last }, 0)
          .fromTo(S, { storyExplode: 0 }, { storyExplode: 1, duration: 0.95, ease: 'power2.inOut' }, 0.25)
          .to(S, { storyExplode: 0, duration: 0.8, ease: 'power2.inOut' }, last - 0.95)
      }

      if (reducedMotion) return
      // Solid sections widen over the 3D scene. Only the backdrop scales, and it is done before any text is in view.
      for (const el of gsap.utils.toArray('[data-iris]'))
        gsap.fromTo(el, { scaleX: 0.8 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'top 86%', scrub: true } })
      for (const el of gsap.utils.toArray('[data-drift]'))
        gsap.fromTo(el, { yPercent: 7 }, { yPercent: -7, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } })
    }, ref)
    const t = setTimeout(() => ScrollTrigger.refresh(), 400)
    document.fonts?.ready.then(() => ScrollTrigger.refresh())
    return () => { clearTimeout(t); ctx.revert() }
  }, [ref])
}
