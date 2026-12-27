import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, advance, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, DepthOfField, Vignette, ToneMapping, SMAA } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import gsap from 'gsap'
import { CHAPTERS, PARTS, partById } from '../data/parts'
import { S, finePointer, useStore, reducedMotion } from '../store'
import { Drone, DataLinks, partWorld } from './Drone'
import { Backdrop, Ground, Snow } from './World'
import { shared } from './materials'
import { hud } from '../ui/hudRefs'

const { damp, clamp, lerp } = THREE.MathUtils
const V = (...a) => new THREE.Vector3(...a)
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10) }

const focusPose = (id, out, zoom = 1) => {
  const { dir, dist } = partById[id].view
  out.target.copy(partWorld[id].pos)
  out.pos.set(...dir).normalize().multiplyScalar(dist * zoom).add(out.target)
  out.focus = 1
}

/** One camera rig for the whole site: picks the pose for the current section and glides to it. */
function CameraRig({ dof }) {
  const { camera, size } = useThree()
  const cur = useMemo(() => ({ pos: V(7, 3.4, 10), target: V(0, 0.4, 0), sx: 0, sy: 0, focus: 0 }), [])
  const a = useMemo(() => ({ pos: V(), target: V(), focus: 0 }), [])
  const b = useMemo(() => ({ pos: V(), target: V(), focus: 0 }), [])

  useFrame((_, rawDt) => {
    if (!partWorld.pi4) return
    const dt = Math.min(rawDt, 0.05)
    const st = useStore.getState()
    const portrait = size.width / size.height < 1
    let sx = 0, sy = 0, speed = 3
    a.focus = 0

    if (st.route === 'build') {
      a.pos.set(5.9, 4.0, 8.2); a.target.set(0, 0.5, 0); sx = 0.22
    } else if (st.section === 'problem') {
      a.pos.set(-7.5, 1.1, 12.5); a.target.set(0, -0.3, 0); sx = 0.2; speed = 1.8
    } else if (st.section === 'story') {
      const i = Math.min(Math.floor(S.story), CHAPTERS.length - 2)
      const resolve = (c, out) => {
        out.focus = 0
        if (c.focus) focusPose(c.focus, out)
        else { out.pos.set(...c.pos); out.target.set(...c.target) }
      }
      resolve(CHAPTERS[i], a); resolve(CHAPTERS[i + 1], b)
      // Settle around each part, fly in between. The linear share keeps the camera answering every bit of scroll.
      const x = S.story - i
      const f = lerp(smooth((x - 0.12) / 0.76), x, 0.16)
      const arc = Math.sin(f * Math.PI) * (a.focus && b.focus ? 0.9 : 0.2)
      a.pos.lerp(b.pos, f).addScaledVector(V().subVectors(a.pos, a.target).normalize(), arc)
      a.target.lerp(b.target, f)
      a.focus = lerp(a.focus, b.focus, f)
      sx = 0.17; speed = 6
    } else if (st.section === 'lab') {
      if (st.selected) { focusPose(st.selected, a, 1.12); sx = 0 } else {
        sx = 0.03
        const d = 8.1 + S.explode * 3.4
        a.pos.set(0.52, 0.30, 0.8).normalize().multiplyScalar(d); a.target.set(0, S.explode * 0.7 - 0.1, 0)
      }
      speed = 3.2
    } else if (st.section === 'end') {
      a.pos.set(-3.4, -0.9, 7.4); a.target.set(0, 0.25, 0); sx = 0.2; speed = 2
    } else {
      a.pos.set(4.3 + S.hero * 1.5, 1.95 + S.hero * 1.6, 7.0 + S.hero * 2.5); a.target.set(0, 0.12, 0); sx = 0.2
    }

    if (portrait) { sy = a.focus > 0.5 ? -0.25 : st.route === 'build' ? -0.2 : st.section === 'lab' ? -0.03 : -0.15; sx = 0 }
    const wide = portrait ? clamp(1.05 / (size.width / size.height), 1, 2) * (a.focus > 0.5 ? 0.78 : 0.92) : 1
    if (wide !== 1) a.pos.sub(a.target).multiplyScalar(wide).add(a.target)

    const k = reducedMotion ? 60 : speed
    for (const ax of ['x', 'y', 'z']) {
      cur.pos[ax] = damp(cur.pos[ax], a.pos[ax], k, dt)
      cur.target[ax] = damp(cur.target[ax], a.target[ax], k, dt)
    }
    cur.sx = damp(cur.sx, sx, 3, dt); cur.sy = damp(cur.sy, sy, 3, dt); cur.focus = damp(cur.focus, a.focus, 4, dt)

    camera.position.copy(cur.pos)
    if (!reducedMotion) {
      const amp = 0.22 * (1 - cur.focus * 0.7)
      camera.position.x += S.px * amp; camera.position.y -= S.py * amp * 0.6
    }
    camera.lookAt(cur.target)
    // Shift the picture sideways (up on phones) so copy and model never fight for the same space.
    camera.setViewOffset(size.width, size.height, -cur.sx * size.width, -cur.sy * size.height, size.width, size.height)

    if (dof.current) {
      dof.current.target = cur.target
      // The airframe fills the view, so blurring around its centre would only soften it.
      dof.current.bokehScale = st.selected === 'frame' || (st.section === 'lab' && (st.mode !== 'solid' || st.isolate)) ? 0 : cur.focus * 4.2
    }
  }, -1.5)
  return null
}

/** Writes part positions to the DOM overlay: labels, hotspots and the leader line. */
function Projector() {
  const { camera, size } = useThree()
  const v = useMemo(() => V(), [])
  useFrame(() => {
    if (!partWorld.pi4) return
    const st = useStore.getState()
    const inLab = st.route === 'home' && st.section === 'lab'
    const inOverview = st.section === 'story' && CHAPTERS[st.chapter]?.labels
    const show = inOverview ? clamp((S.explode - 0.7) / 0.25, 0, 1) : 0
    const list = []
    for (const { id } of PARTS) {
      v.copy(partWorld[id].pos).project(camera)
      list.push({ id, x: (v.x * 0.5 + 0.5) * size.width, y: (-v.y * 0.5 + 0.5) * size.height, ok: v.z < 1 })
    }
    for (const p of list) {
      const spot = hud.spots[p.id]
      if (spot) {
        const free = !(st.selected && size.width < 768) && p.y > 70 && p.y < size.height - (size.width < 768 ? 170 : 105)
        spot.style.visibility = free ? 'visible' : 'hidden'
        spot.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0)`
      }
    }
    // Labels: one column on each side of the parts, spread so they never overlap.
    const cx = list.reduce((s, p) => s + p.x, 0) / list.length
    const minX = size.width >= 768 ? size.width * 0.3 : 0
    for (const side of [-1, 1]) {
      const col = list.filter((p) => (p.x >= cx ? 1 : -1) === side).sort((m, n) => m.y - n.y)
      let last = -99
      for (const p of col) {
        p.ly = Math.max(p.y, last + 27); last = p.ly
        const el = hud.labels[p.id], ln = hud.lines[p.id]
        const w = show && el ? el.offsetWidth + 8 : 0
        p.lx = side < 0 ? Math.max(p.x - 62, w) : Math.min(p.x + 62, size.width - w)
        const o = p.lx > minX ? show : 0
        if (el) { el.style.opacity = o; el.style.transform = `translate3d(${p.lx.toFixed(1)}px,${p.ly.toFixed(1)}px,0) translate(${side < 0 ? '-100%' : '0'},-50%)` }
        if (ln) { ln.style.opacity = o; ln.setAttribute('d', `M${p.x},${p.y}L${p.lx - side * 16},${p.ly}L${p.lx - side * 4},${p.ly}`) }
      }
    }
    // Leader from the focused part to its panel.
    const focus = inLab ? st.selected : st.section === 'story' ? st.focus : null
    const panel = hud.panel
    const path = hud.leader
    if (path) {
      const on = focus && panel && panel.isConnected
      path.parentElement.style.opacity = on ? 1 : 0
      if (on) {
        const p = list.find((q) => q.id === focus)
        const r = panel.getBoundingClientRect()
        const below = r.top > p.y + 20 && size.width < 768
        const left = r.left > p.x
        const ex = below ? clamp(p.x, r.left + 20, r.right - 20) : left ? r.left : r.right
        const ey = below ? r.top : clamp(p.y, r.top + 34, r.bottom - 34)
        const mx = below ? p.x : lerp(p.x, ex, 0.55)
        path.setAttribute('d', `M${p.x},${p.y}L${mx},${ey}L${ex},${ey}`)
        hud.leaderDot?.setAttribute('transform', `translate(${p.x},${p.y})`)
      }
    }
  }, -1)
  return null
}

function Intro() {
  const loaded = useStore((s) => s.loaded)
  useEffect(() => {
    if (!loaded) return
    if (reducedMotion) { S.assemble = 1; return }
    const tl = gsap.timeline({ delay: 0.35 })
      .to(S, { assemble: 1, duration: 3.1, ease: 'power1.inOut' })
      .fromTo(shared.uSweep, { value: -3.4 }, { value: 3.8, duration: 1.7, ease: 'power1.inOut' }, 2.7)
    // A light sweep every few seconds after that.
    const loop = gsap.fromTo(shared.uSweep, { value: -3.4 }, { value: 3.8, duration: 1.9, ease: 'power1.inOut', repeat: -1, repeatDelay: 6.5, delay: 11 })
    return () => { tl.kill(); loop.kill() }
  }, [loaded])
  // Scan: a plane passes down through the drone.
  const scanId = useStore((s) => s.scanId)
  useEffect(() => {
    if (!scanId) return
    const t = gsap.fromTo(shared.uScan, { value: 3.6 }, { value: -2.4, duration: 2.6, ease: 'power1.inOut', onComplete: () => { shared.uScan.value = 9 } })
    return () => { t.kill(); shared.uScan.value = 9 }
  }, [scanId])
  return null
}

function ScanPlane() {
  const ref = useRef()
  useFrame(() => { ref.current.position.y = shared.uScan.value; ref.current.visible = shared.uScan.value < 5 })
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} visible={false} raycast={() => null}>
      <planeGeometry args={[7, 7]} />
      <shaderMaterial transparent depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} uniforms={{ uAccent: shared.uAccent }}
        vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
        fragmentShader="varying vec2 vUv; uniform vec3 uAccent; void main(){ vec2 e = abs(vUv - .5) * 2.; float edge = smoothstep(.985, 1., max(e.x, e.y)); vec2 g = abs(fract(vUv * 28.) - .5) / fwidth(vUv * 28.); float grid = 1. - min(min(g.x, g.y), 1.); gl_FragColor = vec4(uAccent, edge * .8 + grid * .10 + .035); }" />
    </mesh>
  )
}

// Depth of field stays mounted (at zero strength) because adding it later recompiles shaders mid-scroll.
function Effects({ dofRef, tier }) {
  if (tier === 0) return <EffectComposer multisampling={0}><Vignette offset={0.25} darkness={0.62} /><ToneMapping mode={ToneMappingMode.AGX} /></EffectComposer>
  return (
    <EffectComposer multisampling={0}>
      {tier === 2 ? <DepthOfField ref={dofRef} target={[0, 0, 0]} worldFocusRange={1.9} bokehScale={0} resolutionScale={0.5} /> : <></>}
      <Bloom mipmapBlur intensity={0.32} luminanceThreshold={1.1} luminanceSmoothing={0.2} radius={0.6} />
      <Vignette offset={0.25} darkness={0.62} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <SMAA />
    </EffectComposer>
  )
}

/** Steps down to a lighter setup if the scene stays below 40 fps. Pauses and single hitches do not count. */
function QualityGuard({ onSlow }) {
  const w = useRef({ n: 0, t: 0, slow: 0 })
  useFrame((_, dt) => {
    const m = w.current
    if (dt > 0.25 || performance.now() - S.wake > 1000 || !useStore.getState().loaded || S.assemble < 1) { m.n = m.t = 0; return }
    m.n++; m.t += dt
    if (m.t < 1.5) return
    m.slow = m.n / m.t < 40 ? m.slow + 1 : 0
    m.n = m.t = 0
    if (m.slow >= 3) { m.slow = 0; onSlow() }
  })
  return null
}

// Quality: 2 = everything, 1 = no depth of field and fewer pixels, 0 = no glow or smoothing either.
const firstTier = () => (window.innerWidth < 768 || !finePointer || (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 4 ? 1 : 2)
const gpuTier = (gl) => {
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
  if (/swiftshader|llvmpipe|basic render/i.test(name)) return 0
  return /intel(?!.*\barc\b)|mali-[t4]|adreno \(tm\) [3-5]/i.test(name) ? 1 : 2
}

/** Compiles every shader in the background, then draws one hidden frame before the scene is shown. */
function Warmup() {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let live = true
    // Compile for the target the effects render into; for the screen the programs would differ.
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
    gl.setRenderTarget(rt)
    const done = gl.compileAsync(scene, camera)
    gl.setRenderTarget(null)
    const show = () => { rt.dispose(); if (live) useStore.getState().set({ loaded: true }) }
    done.then(show, show)
    return () => { live = false }
  }, [gl, scene, camera])
  return null
}

/** Draws the scene from the same ticker as the smooth scroll, so both move in the same frame.
 *  When nobody touches the page it drops to 30 fps, and with reduced motion it stops. */
function Loop({ tier }) {
  const on = useStore((s) => s.loaded && !s.covered)
  useEffect(() => {
    if (!on) return
    const wake = () => { S.wake = performance.now() }
    const stop = useStore.subscribe(wake)
    const events = ['pointermove', 'pointerdown', 'wheel', 'touchmove', 'keydown', 'resize']
    for (const e of events) addEventListener(e, wake, { passive: true })
    wake()
    let last = 0, y = -1
    const tick = () => {
      const now = performance.now()
      if (scrollY !== y) { y = scrollY; S.wake = now }
      const idle = now - S.wake > (tier === 2 ? 10000 : 2500) && S.assemble === 1
      if (idle && (reducedMotion || now - last < 30)) return
      last = now
      advance(now / 1000)
    }
    gsap.ticker.add(tick)
    return () => { gsap.ticker.remove(tick); stop(); for (const e of events) removeEventListener(e, wake) }
  }, [on, tier])
  return null
}

export default function Stage() {
  const loaded = useStore((s) => s.loaded)
  const [tier, setTier] = useState(firstTier)
  const dofRef = useRef()
  const drag = useRef(null)

  // Drag to rotate, in the lab only. Horizontal drags turn the drone; vertical ones still scroll on touch.
  const down = (e) => {
    if (useStore.getState().section !== 'lab' || e.button) return
    drag.current = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, on: false }
  }
  const move = (e) => {
    if (!drag.current) return
    const d = drag.current
    // Only a real drag captures the pointer; capturing on press would swallow clicks on parts.
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return
      d.on = true
      e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    d.x = e.clientX; d.y = e.clientY
    S.yaw += dx * 0.0065; S.yawVel = dx * 0.22
    if (e.pointerType === 'mouse') S.pitch = clamp(S.pitch + dy * 0.004, -0.6, 0.9)
  }
  const up = () => { drag.current = null }

  return (
    <div className="fixed inset-0 z-0" style={{ touchAction: 'pan-y' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true">
      <Canvas
        dpr={[1, [1, 1.25, 1.75][tier]]}
        frameloop="never" // Loop draws the frames
        onCreated={({ gl }) => setTier((t) => Math.min(t, gpuTier(gl.getContext())))}
        camera={{ fov: 32, near: 0.1, far: 260, position: [7, 3.4, 10] }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        style={{ touchAction: 'pan-y', opacity: loaded ? 1 : 0, transition: 'opacity .9s ease-out' }}
      >
        <Loop tier={tier} />
        {tier > 0 && <QualityGuard onSlow={() => setTier((t) => Math.max(t - 1, 0))} />}
        <Backdrop />
        <Ground />
        <Snow count={[250, 500, 1100][tier]} />
        <ambientLight intensity={0.25} color="#9db8d8" />
        <directionalLight position={[4, 7, 5]} intensity={2.2} color="#dfeaff" />
        <directionalLight position={[3, -5, 4]} intensity={0.9} color="#a9c0de" />
        <directionalLight position={[-6, 2, -5]} intensity={1.3} color="#6f9bd0" />
        <Environment resolution={256} frames={1}>
          <Lightformer intensity={3.2} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[8, 5, 1]} color="#e6efff" />
          <Lightformer intensity={2.2} position={[-6, 1.5, 2]} rotation-y={Math.PI / 2} scale={[7, 2.5, 1]} color="#87aee0" />
          <Lightformer intensity={2.0} position={[6, 1, 3]} rotation-y={-Math.PI / 2} scale={[6, 1.2, 1]} color="#ffd2a1" />
          <Lightformer intensity={1.4} position={[0, -3, 5]} scale={[9, 2, 1]} color="#7f9cc4" />
          <Lightformer intensity={1.5} position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[9, 9, 1]} color="#8ea6c6" />
        </Environment>
        <Suspense fallback={null}>
          <Drone />
          <DataLinks />
          <Warmup />
        </Suspense>
        <ScanPlane />
        <CameraRig dof={dofRef} />
        <Projector />
        <Intro />
        <Effects dofRef={dofRef} tier={tier} />
      </Canvas>
    </div>
  )
}
