import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { S, useStore, reducedMotion } from '../store'
import { SKY, shared, ACCENT } from './materials'

const { damp } = THREE.MathUtils
const GROUND_Y = -2.5

const viewMode = (st) => (st.route === 'build' ? 'blueprint' : st.section === 'lab' ? st.mode : 'solid')

/** Night sky and mountain ridges. The layers follow the camera at different rates (parallax). */
export function Backdrop() {
  const sky = useRef()
  const layers = useRef([])
  const uni = useMemo(() => ({ uTop: { value: new THREE.Color(SKY.solid[0]) }, uHor: { value: new THREE.Color(SKY.solid[1]) } }), [])
  const target = useMemo(() => new THREE.Color(), [])

  const ridges = useMemo(() => {
    const conf = [
      { r: 88, h: 15, base: 2, col: 0.86, seed: 1.3, follow: 0.97 },
      { r: 66, h: 11, base: 0.2, col: 0.55, seed: 4.1, follow: 0.9 },
      { r: 48, h: 7, base: -1.6, col: 0.26, seed: 8.7, follow: 0.78 },
    ]
    return conf.map((c) => {
      const N = 1400, pos = [], idx = [], hgt = []
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2
        // Periodic, sharp-crested noise so the ring closes without a seam.
        let y = 0, amp = 0.5
        for (const f of [5, 11, 23, 47, 97, 181]) { y += amp * (1 - Math.abs(Math.sin(a * f + c.seed * (1 + (f % 7) * 1.9)))); amp *= 0.5 }
        const top = c.base + (y - 0.35) * c.h
        const x = Math.sin(a) * c.r, z = Math.cos(a) * c.r
        pos.push(x, top, z, x, -30, z)
        hgt.push(top, top)
        if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('aTop', new THREE.Float32BufferAttribute(hgt, 1))
      g.setIndex(idx)
      const m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, transparent: true, depthWrite: false,
        uniforms: { ...uni, uMix: { value: c.col }, uFade: { value: 1 } },
        vertexShader: 'attribute float aTop; varying float vY, vTop; void main(){ vY = position.y; vTop = aTop; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying float vY, vTop; uniform vec3 uTop, uHor; uniform float uMix, uFade;
          void main(){ vec3 c = mix(uTop * 0.7, uHor, uMix); c = mix(uHor * 0.95, c, smoothstep(-7., 4., vY)); c += vec3(0.13, 0.17, 0.22) * uMix * smoothstep(3.0, 13.0, vY); gl_FragColor = vec4(c, uFade); }`,
      })
      return { g, m, ...c }
    })
  }, [uni])

  useFrame(({ camera }, dt) => {
    const mode = viewMode(useStore.getState())
    const [top, hor] = SKY[mode]
    uni.uTop.value.lerp(target.set(top), 1 - Math.exp(-4 * dt))
    uni.uHor.value.lerp(target.set(hor), 1 - Math.exp(-4 * dt))
    sky.current.position.copy(camera.position)
    ridges.forEach((r, i) => {
      const l = layers.current[i]
      l.position.copy(camera.position).multiplyScalar(r.follow)
      l.position.x += S.px * (3 - i) * -0.5
      l.position.y = camera.position.y * r.follow - 3.5
      r.m.uniforms.uFade.value = damp(r.m.uniforms.uFade.value, mode === 'solid' ? 1 : 0, 4, dt)
      l.visible = r.m.uniforms.uFade.value > 0.01
    })
  })

  return (
    <>
      <mesh ref={sky} renderOrder={-10} raycast={() => null}>
        <sphereGeometry args={[120, 32, 24]} />
        <shaderMaterial side={THREE.BackSide} depthWrite={false} uniforms={uni}
          vertexShader="varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
          fragmentShader="varying vec3 vP; uniform vec3 uTop, uHor; void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(uHor, uTop, smoothstep(-0.05, 0.42, h)), 1.); }" />
      </mesh>
      {ridges.map((r, i) => (
        <mesh key={i} ref={(m) => (layers.current[i] = m)} geometry={r.g} material={r.m} renderOrder={-9 + i} frustumCulled={false} raycast={() => null} />
      ))}
    </>
  )
}

/** Shader material built once. (Uniforms passed as JSX props are copied, so later changes to numbers would be lost.) */
const useShader = (uniforms, vertexShader, fragmentShader, extra) =>
  useMemo(() => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, ...extra }), []) // eslint-disable-line

/** Snowfall. */
export function Snow({ count }) {
  const uni = useMemo(() => ({ uTime: shared.uTime, uPx: { value: window.devicePixelRatio }, uFade: { value: 1 } }), [])
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3), s = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 26; p[i * 3 + 1] = Math.random() * 14; p[i * 3 + 2] = (Math.random() - 0.5) * 26
      s[i] = Math.random()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
    return g
  }, [count])
  useFrame((_, dt) => {
    uni.uFade.value = damp(uni.uFade.value, viewMode(useStore.getState()) === 'solid' ? 1 : 0.12, 4, dt)
  })
  const mat = useShader(uni, `attribute float aS; uniform float uTime, uPx; varying float vA;
          void main(){ vec3 p = position; float t = uTime * ${reducedMotion ? '0.0' : '1.0'};
            p.y = mod(p.y - t * (0.25 + aS * 0.45), 14.0) - 5.0;
            p.x += sin(t * 0.4 + aS * 40.0) * 0.5; p.z += cos(t * 0.3 + aS * 60.0) * 0.4;
            vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z;
            gl_PointSize = clamp((10.0 + aS * 16.0) * uPx / d, 1.0, 14.0 * uPx);
            vA = (0.18 + aS * 0.45) * smoothstep(0.6, 2.5, d) * smoothstep(20.0, 8.0, d);
            gl_Position = projectionMatrix * mv; }`, `varying float vA; uniform float uFade; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.82, 0.88, 0.95), vA * uFade * smoothstep(0.5, 0.05, r)); }`)
  return (
    <points geometry={geo} material={mat} frustumCulled={false} raycast={() => null} />
  )
}

/** Snow surface below the drone: moonlit pool, soft drone shadow and the radar sweep. */
export function Ground() {
  const uni = useMemo(() => ({
    uTime: shared.uTime, uYaw: { value: 0 }, uE: { value: 0 }, uFade: { value: 1 }, uAccent: { value: ACCENT }, uSweepOn: { value: 1 }, uGrid: { value: 0 },
  }), [])
  useFrame((_, dt) => {
    const st = useStore.getState()
    const mode = viewMode(st)
    uni.uYaw.value = S.yaw
    uni.uE.value = S.explode + (1 - S.assemble) * 1.5
    uni.uFade.value = damp(uni.uFade.value, mode === 'solid' ? 1 : 0, 4, dt)
    uni.uGrid.value = damp(uni.uGrid.value, mode === 'solid' ? 0 : 1, 4, dt)
    uni.uSweepOn.value = damp(uni.uSweepOn.value, st.section === 'story' ? 0.35 : 1, 3, dt)
  })
  const mat = useShader(uni, 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', `varying vec2 vP; uniform float uTime, uYaw, uE, uFade, uSweepOn, uGrid; uniform vec3 uAccent;
          float blob(vec2 p, vec2 c, float r, float s){ return smoothstep(r + s, r - s, length(p - c)); }
          float line(float d, float w){ return smoothstep(fwidth(d) * w, 0.0, abs(d)); }
          void main(){
            float r = length(vP);
            float pool = exp(-r * r * 0.028);
            vec3 col = vec3(0.20, 0.30, 0.43); float a = pool * 0.62 * uFade;
            // Shadow: body, arms and four prop discs, softer as the parts move apart.
            float c = cos(-uYaw), s = sin(-uYaw); vec2 p = mat2(c, -s, s, c) * vP;
            float o = 1.42 + uE * 0.62, soft = 0.38 + uE * 0.35;
            float sh = blob(p, vec2(0.0), 0.62, soft) + 0.55 * blob(vec2(p.x, p.y * 0.45), vec2(0.0), 0.5, soft);
            vec2 q = abs(p); sh += 0.75 * blob(q, vec2(o), 0.72, soft);
            float arm = abs(q.x - q.y) * 0.707; sh += 0.5 * smoothstep(0.3, 0.0, arm) * smoothstep(o * 1.5, 0.3, length(q));
            col = mix(col, vec3(0.006, 0.010, 0.018), clamp(sh, 0.0, 1.0) * (0.86 - uE * 0.3));
            // Radar: six 1 m rings (the LD2450 sees about 6 m) and a rotating sweep.
            float R = 8.4; float rn = r / R * 6.0;
            float rings = line(fract(rn + 0.5) - 0.5, 1.3) * step(0.5, rn) * step(rn, 6.2);
            float ang = atan(vP.y, vP.x); float sw = fract((ang + uTime * 0.9) / 6.28318);
            float tail = pow(1.0 - sw, 7.0) * ${reducedMotion ? '0.0' : '1.0'} * step(r, R);
            float radar = (rings * (0.10 + tail * 0.9) + tail * 0.16) * uSweepOn * smoothstep(R * 1.05, R * 0.3, r);
            col = mix(col, uAccent, clamp(radar * 1.6, 0.0, 1.0)); a = max(a, radar * uFade);
            // Drafting grid for the other view modes.
            vec2 g = abs(fract(vP + 0.5) - 0.5) / fwidth(vP); float grid = (1.0 - min(min(g.x, g.y), 1.0)) * exp(-r * r * 0.018) * 0.30;
            col = mix(col, vec3(0.55, 0.72, 0.95), uGrid); a = max(a * (1.0 - uGrid), grid * uGrid);
            gl_FragColor = vec4(col, a);
          }`)
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position-y={GROUND_Y} renderOrder={-3} raycast={() => null}>
      <circleGeometry args={[13, 96]} />
    </mesh>
  )
}
