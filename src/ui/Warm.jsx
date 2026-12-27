import { useEffect, useRef, useState } from 'react'
import { brackets, drawRadar, drawThermal } from './Live'

// A 64 x 36 photo, inline so it is there on the first frame.
const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAA7wDwAAD//gAQTGF2YzYyLjE1LjEwMAD/2wBDAAgYGBwYHCEhISEhISckJygoKCcnJycoKCgrKyszMzMrKysoKCsrMDAzMzc5NzQ0MzQ5OTw8PEhIRUVUVFdnZ3z/xAB1AAADAQEBAQEAAAAAAAAAAAAFAwYEAgEABwEBAQEBAAAAAAAAAAAAAAAAAgADARAAAQMCBAQFBAMBAAAAAAAAAQACEQMhQTESkQQioWGxURNx0TIUYjPwwYFCEQEBAQEAAwEAAAAAAAAAAAAAARFRIRIxQf/AABEIACQAQAMBIgACEQADEQD/2gAMAwEAAhEDEQA/ABg4WmP+jsPhObw1I83NJwt8LeE8IZGTGOFo/nuiIpUwIife/iukxLHWDTUB5XkDyy8LdELrcO6s5ji8y3P8kccSBbOR4r5xOHmNpv0WeSXZC0HNIk3FuxM/CZ6bBF3ycJ/tFSkFbee0va9BzU0vAORBM4CEVB7Adhkhvun6ggxwRldShoccugTyH5w7ZI2YVSarm4AN6rXm4G9gR2vCy6Hgk6XCcYSfU5i3EYEIrG4k4LOHh2oC2kwcbxOf+pWpeNiFfo4xGyo6dNrgCb+Cm3fzZV1H6Qu340d1H+kCWgbKV+8ql0Wj2VFxH0lfnw/YjHVl9xU8xsirHl4uBspVUNFdqLdTaZOUXsgecqmwKmhiqJ//2Q=='
let done
/** Resolves once the samples below have been painted. */
export const warmed = new Promise((r) => { done = r })

/** The browser builds GPU programs the first time it paints each kind of element (glass, masks, filtered
 *  photos), which froze the first scroll. Painting one small sample of each behind the opening curtain
 *  moves that work to where nobody notices it. */
export default function Warm() {
  const [on, setOn] = useState(true)
  const view = useRef(null)
  useEffect(() => {
    let n = 0, raf
    const g = view.current.getContext('2d'), buf = Object.assign(document.createElement('canvas'), { width: 32, height: 24 })
    const tick = () => { drawThermal(g, buf, 320, 240, n, 0.4, 0.5); brackets(g, 40, 40, 80, 120, '#ff8c1a'); drawRadar(g, 160, 220, 140, 1); if (++n < 5) raf = requestAnimationFrame(tick); else { setOn(false); done() } }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  if (!on) return null
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[41] overflow-hidden opacity-[0.012]">
      <div className="glass spot absolute left-10 top-10 w-80 p-5" style={{ '--mx': '40px', '--my': '20px' }}>
        <p className="text-sm text-osd">Sensor</p><p className="display text-2xl">Part name</p>
        <p className="text-[15px] text-ink/85">Text</p><p className="text-xs text-mute">Text</p>
        <button type="button" tabIndex={-1} className="rounded-ui bg-white/10 p-2"><svg width="18" height="18" stroke="currentColor" fill="none" strokeWidth="2"><path d="M2 2L16 16" /><circle cx="9" cy="9" r="6" /></svg></button>
      </div>
      <div className="bezel absolute left-96 top-10 w-60"><div className="overflow-hidden"><img src={PHOTO} alt="" decoding="sync" className="block w-full" /></div></div>
      <img src={PHOTO} alt="" decoding="sync" className="absolute left-96 top-80 h-13 w-13 rounded-ui grayscale" />
      <div className="bezel absolute left-[42rem] top-10 w-60">
        <div className="relative overflow-hidden">
          <img src={PHOTO} alt="" decoding="sync" className="block w-full" />
          <img src={PHOTO} alt="" decoding="sync" className="absolute inset-0 h-full w-full" style={{ clipPath: 'inset(0 50% 0 0)' }} />
          <span className="absolute inset-y-0 left-1/2 w-[2px] bg-osd"><span className="absolute left-1/2 top-1/2 h-9 w-3 -translate-x-1/2 -translate-y-1/2 rounded-[3px] bg-osd" /></span>
        </div>
      </div>
      <div className="absolute left-[42rem] top-80 w-60 rounded-ui bg-panel p-1">
        <span className="relative block h-6 w-11 rounded-ui bg-osd"><span className="absolute left-1 top-1 h-4 w-4 translate-x-5 rounded-[3px] bg-night" /></span>
        <input type="range" tabIndex={-1} />
        <span className="display block text-5xl">Title</span>
      </div>
      <canvas ref={view} width="320" height="240" className="absolute bottom-10 right-10" />
      <div className="absolute bottom-0 left-0 h-40 w-full bg-gradient-to-t from-night/90 via-night/60 to-transparent" />
    </div>
  )
}
