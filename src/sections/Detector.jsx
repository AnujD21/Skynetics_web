import { lazy, Suspense, useEffect, useState } from 'react'
import { Reveal, Title } from '../ui/bits'

const load = () => import('./RecallChart')
const RecallChart = lazy(load)

const DATA = [
  { set: 'VisDrone', about: 'Aerial, 13,969 people', old: 0, now: 26 },
  { set: 'HERIDAL', about: 'Search and rescue in the wild, 612 people', old: 0, now: 30 },
  { set: 'coco128', about: 'Ground level, 114 people', old: 24, now: 47 },
]
const OLD = '#7f8fa3', NOW = '#ff8c1a'
const media = (f) => `${import.meta.env.BASE_URL}media/${f}`

function Compare() {
  const [x, setX] = useState(50)
  return (
    <figure>
      <div className="bezel"><div className="relative overflow-hidden">
        <img src={media('detect-new.jpg')} alt="New model: 20 people boxed in an aerial photo of a plaza" width="956" height="540" loading="lazy" className="block w-full" />
        <img src={media('detect-old.jpg')} alt="Old model: the same photo with nobody found" width="956" height="540" loading="lazy" className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
        <span aria-hidden="true" className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-osd" style={{ left: `${x}%` }}><span className="absolute left-1/2 top-1/2 h-9 w-3 -translate-x-1/2 -translate-y-1/2 rounded-[3px] bg-osd" /></span>
        <input type="range" min="0" max="100" value={x} onChange={(e) => setX(+e.target.value)} aria-label="Compare old and new detector" className="absolute inset-0 !h-full w-full opacity-0" />
      </div></div>
      <figcaption className="mt-3 flex justify-between gap-6 text-sm">
        <span><b className="font-semibold">Old model</b><span className="block text-mute">finds nobody</span></span>
        <span className="text-right"><b className="font-semibold">New model</b><span className="block text-mute">finds 20 of 25 people</span></span>
      </figcaption>
    </figure>
  )
}

export default function Detector() {
  // Fetch the chart library while the visitor is still at the top of the page.
  useEffect(() => { const t = setTimeout(load, 5500); return () => clearTimeout(t) }, [])
  return (
    <section id="detector" className="bg-panel/60">
      <div className="mx-auto max-w-[1464px] px-5 py-20 md:px-8 md:py-32">
        <Reveal>
          <Title className="max-w-[19ch] text-[clamp(2rem,4vw,3.4rem)]">It had to learn what people look like from above.</Title>
          <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-ink/80">Our first model was trained on ground-level photos and missed everyone from the air. The new one learned from 22,014 images, most of them aerial.</p>
        </Reveal>
        <Reveal className="mt-12"><Compare /></Reveal>
        <div className="mt-20 grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
          <Reveal>
            <h3 className="text-xl font-semibold">People found, out of all people in the photos</h3>
            <div className="mt-3 flex gap-6 text-sm text-ink/85">
              <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-[2px]" style={{ background: OLD }} />Old model</span>
              <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-[2px]" style={{ background: NOW }} />New model</span>
            </div>
            <div className="mt-6 h-72" role="img" aria-label="Recall by test set. VisDrone: old 0%, new 26%. HERIDAL: old 0%, new 30%. coco128: old 24%, new 47%.">
              <Suspense fallback={null}><RecallChart data={DATA} oldColor={OLD} nowColor={NOW} /></Suspense>
            </div>
            <p className="mt-4 text-sm text-mute">Recall at confidence 0.35 on images never used for training. On VisDrone, 77% of the new model's detections were real people.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h3 className="text-xl font-semibold">What it still misses</h3>
            <p className="mt-4 text-lg leading-relaxed text-ink/85">People smaller than 16 pixels in the image are nearly always missed. At 32 pixels or taller, about half are found.</p>
            <p className="mt-4 leading-relaxed text-mute">It has not been trained on footage from our own drone yet, so results in the field will depend on altitude, lens and terrain. That is why the camera never works alone.</p>
            <p className="mt-4 leading-relaxed text-mute">Next we want to run it on close-ups around warm spots, so a 15 pixel person becomes 60 pixels tall.</p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
