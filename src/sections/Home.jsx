import { useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, ArrowUpRight, Boxes } from 'lucide-react'
import { CHAPTERS, partById } from '../data/parts'
import { useStore } from '../store'
import { PartPanel } from '../ui/Hud'
import { Counter, Magnetic, REPO, Reveal, Title } from '../ui/bits'
import { go } from '../ui/transition'
import { scrollToChapter, useStageScroll } from './useStageScroll'
import Lab from './Lab'
import Fusion from './Fusion'
import Detector from './Detector'
import Performance from './Performance'

function Hero() {
  const ready = useStore((s) => s.ready)
  const reduce = useReducedMotion()
  const rise = (d) => ({ initial: reduce ? false : { opacity: 0, y: 34 }, animate: ready ? { opacity: 1, y: 0 } : {}, transition: { duration: 1, delay: 0.45 + d, ease: [0.16, 1, 0.3, 1] } })
  return (
    <section data-stage="hero" className="relative flex min-h-[100dvh] items-end px-5 pb-14 md:items-center md:px-8 md:pb-0">
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-gradient-to-t from-night/90 via-night/60 to-transparent md:hidden" />
      <div className="mx-auto w-full max-w-[1400px]">
        <div className="max-w-[680px]">
          <Title as="h1" play={ready} delay={0.45} className="text-[clamp(2.5rem,4.4vw,4.4rem)]">Search the slide from the air.</Title>
          <motion.p {...rise(0.12)} className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink/80">
            Rescue Drone v3 finds people after avalanches and landslides using heat, radar and camera AI. It needs no internet.
          </motion.p>
          <motion.div {...rise(0.24)} className="mt-8 flex flex-wrap gap-3">
            <Magnetic icon={Boxes} onClick={() => go('home', 'lab')}>Take it apart</Magnetic>
            <Magnetic as="a" kind="ghost" icon={ArrowUpRight} href={REPO}>View the code</Magnetic>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section data-stage="problem" className="relative flex min-h-[120dvh] items-end px-5 py-24 md:items-center md:px-8">
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-gradient-to-t from-night/90 via-night/60 to-transparent md:hidden" />
      <div className="mx-auto w-full max-w-[1400px]">
        <Reveal className="max-w-[560px]">
          <Title className="text-[clamp(2rem,4vw,3.4rem)]">The first 35 minutes decide it.</Title>
          <div className="mt-10 flex items-end gap-8 md:gap-12">
            <p><span className="display block text-[clamp(3.6rem,8vw,6.6rem)]"><Counter from={100} value={90} className="!font-sans" />%</span><span className="mt-2 block text-mute">chance of survival<br />at 15 minutes</span></p>
            <p><span className="display block text-[clamp(3.6rem,8vw,6.6rem)] text-osd"><Counter from={90} value={30} className="!font-sans" />%</span><span className="mt-2 block text-mute">chance of survival<br />at 35 minutes</span></p>
          </div>
          <p className="mt-10 max-w-[48ch] text-lg leading-relaxed text-ink/80">Probe lines and dogs take longer than that to cover a debris field, and the ground may still be moving under the rescuers.</p>
          <p className="mt-4 text-sm text-mute">Falk, Brugger and Adler-Kastner, Nature, 1994</p>
        </Reveal>
      </div>
    </section>
  )
}

/** Progress through the story. Each mark jumps to its chapter. */
function Rail({ chapter }) {
  return (
    <ol className="absolute right-3 top-1/2 hidden -translate-y-1/2 md:block" aria-label="Chapters">
      {CHAPTERS.map((c, i) => {
        const name = c.focus ? partById[c.focus].name : c.title
        return (
          <li key={i}>
            <button type="button" onClick={() => scrollToChapter(i)} aria-label={name} aria-current={i === chapter ? 'step' : undefined} className="group flex h-7 w-10 items-center justify-end">
              <span className="pointer-events-none absolute right-12 whitespace-nowrap rounded-ui bg-night/80 px-2 py-0.5 text-[13px] font-medium opacity-0 transition-opacity duration-300 group-hover:opacity-100">{name}</span>
              <span className={`h-[2px] w-6 origin-right transition-all duration-500 ease-[cubic-bezier(.32,.72,0,1)] ${i === chapter ? 'scale-x-100 bg-osd' : 'scale-x-[.4] bg-ink/60 group-hover:scale-x-75'}`} />
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function Story() {
  const chapter = useStore((s) => s.chapter)
  const c = CHAPTERS[chapter]
  return (
    <section data-stage="story" aria-label="Inside the drone" style={{ height: `${CHAPTERS.length * 95}vh` }}>
      <div className="sticky top-0 flex h-[100dvh] items-end px-5 pb-[8vh] md:items-center md:px-8 md:pb-0">
        <div className="mx-auto w-full max-w-[1400px]">
          <div className="w-full max-w-[400px]">
            <AnimatePresence mode="wait">
              {c.focus ? <PartPanel key={c.focus} part={partById[c.focus]} /> : (
                <motion.div key={chapter} initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18, transition: { duration: 0.18 } }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
                  <Title play className="text-[clamp(2rem,3.7vw,3.3rem)]">{c.title}</Title>
                  <p className="mt-4 max-w-[38ch] text-lg leading-relaxed text-ink/80">{c.text}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <Rail chapter={chapter} />
      </div>
    </section>
  )
}

const TEAM = [
  ['Anuj D', 'Software', 'AnujD21'], ['Asronal', 'Hardware and integrations', 'asronal'],
  ['Vishal', 'Model training', 'vishal6626'], ['Akilan S', 'Hardware assembly', 'Akilan12335'],
  ['Nithishkhanna Solaiyalagu', 'Model testing'], // to add a photo: GitHub name here, plus public/media/<GitHub name>.jpg
]

function Team() {
  return (
    <section data-stage="end" id="team" className="relative flex min-h-[100dvh] flex-col justify-end px-5 pt-[46vh] md:justify-center md:px-8 md:pt-24">
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-gradient-to-t from-night/90 via-night/60 to-transparent md:hidden" />
      <div className="mx-auto w-full max-w-[1400px]">
        <Reveal className="max-w-[560px]">
          <Title className="text-[clamp(2rem,4vw,3.4rem)]">Built by five people. Open to more.</Title>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink/80">All the code is public. Read the wiring, run it without any hardware, or build your own.</p>
          <div className="mt-7"><Magnetic icon={ArrowRight} onClick={() => go('build')}>Build it</Magnetic></div>
          <ul className="mt-12 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
            {TEAM.map(([name, role, gh]) => {
              const Tag = gh ? 'a' : 'div'
              return (
                <li key={name}>
                  <Tag href={gh && `https://github.com/${gh}`} className="group flex items-center gap-4">
                    {gh ? <img src={`${import.meta.env.BASE_URL}media/${gh}.jpg`} alt="" width="52" height="52" loading="lazy" className="h-13 w-13 rounded-ui grayscale transition group-hover:grayscale-0" />
                      : <span aria-hidden="true" className="grid h-13 w-13 shrink-0 place-items-center rounded-ui bg-white/10 font-semibold text-ink/85">{name.split(' ').map((w) => w[0]).join('')}</span>}
                    <span><span className={`block font-semibold transition-colors ${gh ? 'group-hover:text-osd' : ''}`}>{name}</span>{role && <span className="text-sm text-mute">{role}</span>}</span>
                  </Tag>
                </li>
              )
            })}
          </ul>
        </Reveal>
      </div>
      <Footer />
    </section>
  )
}

export function Footer() {
  return (
    <footer className="mx-auto mt-20 w-full max-w-[1400px] pb-8 text-sm leading-relaxed text-mute md:mt-24">
      <p className="max-w-[80ch]">Training data: VisDrone2019-DET (AISKYEYE, Tianjin University), HERIDAL (University of Split, CC BY 3.0) and COCO. Detector: Ultralytics YOLO11. The airframe in the 3D model is illustrative.</p>
    </footer>
  )
}

export default function Home() {
  const ref = useRef(null)
  useStageScroll(ref)
  return (
    <div ref={ref}>
      <Hero />
      <Problem />
      <Story />
      <Lab />
      <div data-cover className="solid relative isolate">
        <div data-iris aria-hidden="true" className="absolute inset-0 -z-10 bg-night" />
        <Fusion />
        <Detector />
        <Performance />
      </div>
      <Team />
    </div>
  )
}
