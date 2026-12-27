import { useEffect, useRef } from 'react'
import { S, reducedMotion } from '../store'

// Small canvases that show what each sensor's output looks like. All of them are simulated,
// and the panel that holds them says so.

const ORANGE = '#ff8c1a', DIM = 'rgba(190,215,245,.22)', INK = '#e8edf3', MUTE = '#9eabba'
const STOPS = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]]
export const inferno = (t) => {
  t = Math.min(Math.max(t, 0), 0.999) * 7
  const i = t | 0, f = t - i
  return STOPS[i].map((c, k) => c + (STOPS[i + 1][k] - c) * f)
}

const thermalBuf = () => { const c = document.createElement('canvas'); c.width = 32; c.height = 24; return c }

/** Draws a 32×24 thermal frame with one warm body at (u, v), scaled up without smoothing. */
export function drawThermal(g, buf, w, h, t, u, v, strength = 1) {
  const b = buf.getContext('2d', { willReadFrequently: true }), img = b.createImageData(32, 24)
  for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
    const dx = (x - u * 32) / 2.6, dy = (y - v * 24) / 4.6
    const n = Math.sin(x * 12.9 + y * 78.2 + Math.floor(t * 4) * 3.1) * 43758.5
    const val = 0.10 + (n - Math.floor(n)) * 0.05 + strength * 0.86 * Math.exp(-(dx * dx + dy * dy))
    const [r, gg, bl] = inferno(val), i = (y * 32 + x) * 4
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = bl; img.data[i + 3] = 255
  }
  b.putImageData(img, 0, 0)
  g.imageSmoothingEnabled = false
  g.drawImage(buf, 0, 0, w, h)
}

export function brackets(g, x, y, w, h, col, b = 10) {
  g.strokeStyle = col; g.lineWidth = 2; g.beginPath()
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    g.moveTo(cx + sx * b, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * b)
  }
  g.stroke()
}

const text = (g, s, x, y, col = INK, size = 11, align = 'left') => {
  g.font = `500 ${size}px "Geist Mono Variable", monospace`; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y)
}

const DRAW = {
  thermal(g, w, h, t, m) {
    m.buf ??= thermalBuf()
    const u = 0.5 + Math.sin(t * 0.35) * 0.16, v = 0.52 + Math.cos(t * 0.28) * 0.08
    const s = Math.min(w / 32, h / 24), W = 32 * s, H = 24 * s
    g.save(); g.translate((w - W) / 2, 0); drawThermal(g, m.buf, W, H, t, u, v)
    brackets(g, u * W - 0.13 * W, v * H - 0.34 * H, 0.26 * W, 0.68 * H, '#4fd4e6')
    text(g, 'HEAT', u * W, v * H - 0.34 * H - 5, '#4fd4e6', 11, 'center'); g.restore()
  },
  camera(g, w, h, t, m) {
    if (!m.img) { m.img = new Image(); m.img.src = `${import.meta.env.BASE_URL}media/osd.jpg` }
    if (!m.img.complete || !m.img.naturalWidth) return
    const k = 0.62 + Math.sin(t * 0.12) * 0.05, sw = 1280 * k * 0.55, sh = (sw * h) / w
    g.imageSmoothingEnabled = true
    g.drawImage(m.img, 470 + Math.sin(t * 0.1) * 20, 60, sw, sh, 0, 0, w, h)
  },
  radar(g, w, h, t) { drawRadar(g, w / 2, h - 10, Math.min(w / 2, h) - 14, t) },
  presence(g, w, h, t) {
    const hold = (t % 14), sec = Math.max(0, Math.min(8, hold - 3))
    g.strokeStyle = sec >= 8 ? ORANGE : INK; g.lineWidth = 1.5; g.beginPath()
    for (let x = 0; x <= w; x += 2) {
      const p = t - (w - x) * 0.022
      const y = h * 0.46 - Math.sin(p * 1.65) * h * 0.17 - Math.sin(p * 7.4) * h * 0.02
      x ? g.lineTo(x, y) : g.moveTo(x, y)
    }
    g.stroke()
    text(g, sec >= 8 ? 'POSSIBLE CASUALTY' : hold < 3 ? 'settling' : `present for ${sec.toFixed(1)} s`, 0, h - 8, sec >= 8 ? ORANGE : MUTE, 12)
    text(g, 'needs 8 s', w, h - 8, MUTE, 12, 'right')
  },
  cpu(g, w, h, t, m) {
    // Four cores; the detector takes one of them for 358 ms, once a second.
    m.v ??= [0.3, 0.3, 0.3, 0.2]
    const yolo = t % 1 < 0.358
    const goal = [0.42 + Math.sin(t * 2) * 0.05, 0.34 + Math.sin(t * 1.4) * 0.05, 0.28 + Math.cos(t) * 0.06, yolo ? 0.96 : 0.1]
    const names = ['video', 'sensors', 'fusion', 'YOLO']
    goal.forEach((v, i) => {
      m.v[i] += (v - m.v[i]) * 0.2
      const y = 8 + i * ((h - 8) / 4), n = 28, bw = (w - 62) / n
      text(g, names[i], 0, y + 11, i === 3 && yolo ? ORANGE : MUTE, 11)
      for (let k = 0; k < n; k++) { g.fillStyle = k / n < m.v[i] ? (i === 3 ? ORANGE : INK) : DIM; g.fillRect(62 + k * bw, y + 1, bw - 2, 11) }
    })
  },
  attitude(g, w, h) {
    // Horizon driven by the 3D model's real attitude on this page.
    const roll = S.yawVel * 0.12, pitch = S.pitch
    g.save(); g.translate(w / 2, h / 2); g.rotate(roll); g.translate(0, pitch * 70)
    g.fillStyle = 'rgba(111,155,208,.16)'; g.fillRect(-w, -h * 2, w * 2, h * 2)
    g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.stroke()
    g.strokeStyle = DIM; g.beginPath()
    for (const p of [-2, -1, 1, 2]) { g.moveTo(-22, p * 18); g.lineTo(22, p * 18) }
    g.stroke(); g.restore()
    g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath()
    g.moveTo(w / 2 - 34, h / 2); g.lineTo(w / 2 - 10, h / 2); g.moveTo(w / 2 + 10, h / 2); g.lineTo(w / 2 + 34, h / 2); g.stroke()
    const hd = ((((-S.yaw * 180) / Math.PI) % 360) + 360) % 360
    text(g, `HDG ${String(Math.round(hd) % 360).padStart(3, '0')}`, 6, 14); text(g, `P ${((pitch * 180) / Math.PI).toFixed(0)}`, w - 6, 14, INK, 11, 'right')
  },
  battery(g, w, h, t) {
    const n = 6, gap = 8, bw = (w - gap * (n - 1)) / n
    for (let i = 0; i < n; i++) {
      const v = 3.86 + Math.sin(i * 2.1) * 0.015 + Math.sin(t * 0.8 + i) * 0.004, x = i * (bw + gap), f = (v - 3.3) / 0.9, H = h - 26
      g.fillStyle = DIM; g.fillRect(x, 0, bw, H); g.fillStyle = INK; g.fillRect(x, H * (1 - f), bw, H * f)
      text(g, v.toFixed(2), x + bw / 2, h - 8, MUTE, 11, 'center')
    }
  },
}

/** LD2450 style scope: forward half plane, 6 m, one walking target. */
export function drawRadar(g, cx, cy, R, t, targets = null) {
  if (R < 20) return
  g.strokeStyle = DIM; g.lineWidth = 1
  for (let i = 1; i <= 6; i++) { g.beginPath(); g.arc(cx, cy, (R * i) / 6, Math.PI, 0); g.stroke() }
  g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy); g.lineTo(cx, cy - R); g.stroke()
  text(g, '6 m', cx + R - 2, cy - 5, MUTE, 10, 'right'); text(g, '3 m', cx + R / 2 - 2, cy - 5, MUTE, 10, 'right')
  const a = Math.PI + ((t * 0.9) % Math.PI)
  for (let k = 0; k < 14; k++) {
    const b = a - k * 0.045; if (b < Math.PI) break
    g.strokeStyle = `rgba(255,140,26,${0.5 * (1 - k / 14)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R); g.stroke()
  }
  const list = targets ?? [{ x: Math.sin(t * 0.32) * 2.6, y: 3.4 + Math.cos(t * 0.5) * 1.1 }]
  for (const p of list) {
    const x = cx + (p.x / 6) * R, y = cy - (p.y / 6) * R
    g.fillStyle = ORANGE; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill()
    text(g, `${Math.hypot(p.x, p.y).toFixed(1)} m`, x + 9, y + 4)
  }
}

export function useCanvas(draw) {
  const ref = useRef(null)
  const fn = useRef(draw)
  fn.current = draw
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d')
    let raf = 0, visible = true
    const mem = {}
    const fit = () => { const d = Math.min(window.devicePixelRatio, 2); c.width = c.clientWidth * d; c.height = c.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0) }
    const ro = new ResizeObserver(fit); ro.observe(c); fit()
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }); io.observe(c)
    const tick = (ms) => {
      raf = requestAnimationFrame(tick)
      if (!visible) return
      g.clearRect(0, 0, c.clientWidth, c.clientHeight)
      fn.current(g, c.clientWidth, c.clientHeight, reducedMotion ? 9 : ms / 1000, mem)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [])
  return ref
}

export default function Live({ type, className = 'h-28' }) {
  const ref = useCanvas(DRAW[type])
  return <canvas ref={ref} className={`block w-full ${className}`} role="img" aria-label="Simulated sensor readout" />
}
export const hasLive = (type) => !!DRAW[type]
