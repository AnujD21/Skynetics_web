import { AnimatePresence } from 'motion/react'
import { Crosshair, Focus, RotateCw, ScanLine, X } from 'lucide-react'
import { MODES, PARTS, partById } from '../data/parts'
import { selectPart, useStore } from '../store'
import { PartPanel } from '../ui/Hud'
import { Slide, Title } from '../ui/bits'

const NOTE = {
  solid: 'Drag to turn it. Pick a part to fly to it.',
  blueprint: 'Outlines only, as a technical drawing.',
  wire: 'The mesh behind the model.',
  xray: 'The airframe fades so the electronics show.',
  thermal: 'Typical warm and cool parts. Illustrative, not measured.',
}

const Tool = ({ on, label, onClick, children, disabled }) => (
  <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} title={label}
    className={`flex h-11 min-w-11 items-center justify-center gap-2 rounded-[4px] px-3 active:scale-95 md:h-10 text-sm font-medium transition-colors disabled:opacity-40 ${on ? 'bg-osd text-night' : 'text-ink/85 hover:bg-white/10'}`}>
    {children}<span className="hidden lg:inline">{label}</span>
  </button>
)

export default function Lab() {
  const { mode, explode, isolate, selected, hovered, autoRotate, scanId, set } = useStore()
  const active = useStore((s) => s.section === 'lab')
  const veiled = useStore((s) => s.veiled)
  return (
    <section data-stage="lab" id="lab" className="relative h-[170dvh]">
      <div className={`sticky top-0 flex h-[100dvh] flex-col justify-between px-5 pb-5 pt-20 transition-opacity duration-500 md:px-8 md:pb-8 md:pt-24 ${active ? 'opacity-100' : 'opacity-0'}`}>
        <div className={`mx-auto w-full max-w-[1400px] transition-opacity duration-300 ${veiled ? 'opacity-0' : selected ? 'max-md:opacity-0' : ''}`}>
          <Title className="text-[clamp(1.7rem,3vw,2.7rem)]">Take it apart</Title>
          <p className="mt-2 max-w-[34ch] text-ink/80">{NOTE[mode]}</p>
          <ul className="mt-5 hidden w-44 md:block" aria-label="Parts">
            {PARTS.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => (selected === p.id ? set({ selected: null, isolate: false }) : selectPart(p.id))}
                  onPointerEnter={() => set({ hovered: p.id })} onPointerLeave={() => set({ hovered: null })} aria-pressed={selected === p.id}
                  className={`w-full rounded-ui px-2 py-[3px] text-left text-sm font-medium transition-colors [@media(max-height:720px)]:py-0 ${selected === p.id ? 'text-osd' : hovered === p.id ? 'text-ink' : 'text-ink/65'}`}>
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="pointer-events-none absolute inset-x-5 bottom-[148px] flex justify-end md:inset-x-8 md:bottom-auto md:top-24">
          <div className="mx-auto flex w-full max-w-[1400px] justify-end">
            <AnimatePresence mode="wait">
              {selected && active && !veiled && (
                <PartPanel key={selected} part={partById[selected]} className="w-full max-md:max-h-[42dvh] max-md:overflow-y-auto md:w-[340px]">
                  <button type="button" aria-label="Close" onClick={() => set({ selected: null, isolate: false })} className="-mr-2 -mt-1 grid h-9 w-9 place-items-center rounded-ui text-ink/80 hover:bg-white/10"><X size={18} /></button>
                </PartPanel>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="glass spot mx-auto flex w-full max-w-[1020px] flex-wrap items-center justify-between gap-x-5 gap-y-2 p-2">
          <div role="group" aria-label="View" className="flex max-w-full overflow-x-auto">
            {MODES.map((m) => (
              <button key={m.id} type="button" onClick={() => set({ mode: m.id })} aria-pressed={mode === m.id}
                className={`relative isolate h-11 whitespace-nowrap px-3 text-sm font-medium transition-colors duration-300 md:h-10 ${mode === m.id ? 'text-night' : 'text-ink/85 hover:text-ink'}`}>{mode === m.id && <Slide id="mode" />}{m.name}</button>
            ))}
          </div>
          <label className="flex min-w-[130px] flex-1 items-center gap-3 px-2 text-sm font-medium">
            <span className="text-ink/85">Explode</span>
            <input type="range" min="0" max="1" step="0.01" value={explode} style={{ '--v': `${explode * 100}%` }} onChange={(e) => set({ explode: +e.target.value })} />
          </label>
          <div className="flex gap-1">
            <Tool label="Isolate" on={isolate} disabled={!selected} onClick={() => set({ isolate: !isolate })}><Focus size={17} aria-hidden="true" /></Tool>
            <Tool label="Scan" on={false} onClick={() => set({ scanId: scanId + 1 })}><ScanLine size={17} aria-hidden="true" /></Tool>
            <Tool label="Rotate" on={autoRotate} onClick={() => set({ autoRotate: !autoRotate })}><RotateCw size={17} aria-hidden="true" /></Tool>
            <Tool label="Reset" on={false} onClick={() => set({ mode: 'solid', explode: 0, isolate: false, selected: null, autoRotate: true })}><Crosshair size={17} aria-hidden="true" /></Tool>
          </div>
        </div>
      </div>
    </section>
  )
}
