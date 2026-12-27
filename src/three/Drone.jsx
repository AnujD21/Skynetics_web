import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { PARTS, LINKS } from '../data/parts'
import { S, useStore, reducedMotion, selectPart } from '../store'
import * as M from './materials'

const MODEL = `${import.meta.env.BASE_URL}models/drone.glb`
useGLTF.preload(MODEL, false, false)

// Live handles other components read: part id -> { obj, pos } (world position, updated per frame).
export const partWorld = {}

const { damp, clamp, lerp } = THREE.MathUtils
const ease = (x) => x * x * (3 - 2 * x)
const outCubic = (x) => 1 - (1 - x) ** 3
const AIRFRAME = new Set(['frame', 'motors', 'props'])

function usePartNodes(scene) {
  return useMemo(() => {
    const root = scene.clone(true)
    const nodes = []
    let order = 0
    const total = PARTS.reduce((n, p) => n + p.nodes.length, 0)
    for (const part of PARTS) {
      const ctx = { id: part.id, heat: part.heat, airframe: AIRFRAME.has(part.id), glow: { value: 0 } }
      const mats = {}
      const shared = {
        blueprint: M.blueprintMaterial(ctx), wire: M.wireMaterial(ctx), xray: M.xrayMaterial(ctx),
        thermal: M.thermalMaterial(ctx), ghost: M.ghostMaterial(ctx),
      }
      part.nodes.forEach((n, i) => {
        const obj = root.getObjectByName(n.name)
        const meshes = []
        obj.traverse((o) => {
          if (!o.isMesh) return
          o.userData = { part: part.id }
          mats[o.material.name] ??= M.solidMaterial(o.material, ctx)
          meshes.push({ mesh: o, solid: mats[o.material.name], shared, edges: null })
        })
        const to = new THREE.Vector3(...n.to)
        nodes.push({
          part: part.id, name: n.name, obj, meshes, ctx, to,
          rest: obj.position.clone(), rot0: obj.rotation.y,
          // Intro: parts fly in from further out, props last.
          from: to.clone().multiplyScalar(2.6).add(new THREE.Vector3(0, 1.2, 0)),
          delay: (order++ / total) * 0.45,
          seed: order * 1.7,
          spin: n.name.startsWith('prop_') ? (/fr|bl/.test(n.name) ? -1 : 1) : 0,
          primary: i === 0,
        })
        if (i === 0) partWorld[part.id] = { obj, anchor: new THREE.Vector3(...part.anchor), pos: new THREE.Vector3() }
      })
    }
    return { root, nodes }
  }, [scene])
}

function useViewMode(nodes) {
  const mode = useStore((s) => (s.route === 'build' ? 'blueprint' : s.section === 'lab' ? s.mode : 'solid'))
  const isolate = useStore((s) => s.section === 'lab' && s.isolate && s.selected)
  useEffect(() => {
    for (const n of nodes)
      for (const m of n.meshes) {
        const ghost = isolate && isolate !== n.part
        m.mesh.material = ghost ? m.shared.ghost : mode === 'solid' ? m.solid : m.shared[mode]
        const lines = mode === 'blueprint' && !ghost
        if (lines && !m.edges) {
          m.edges = new THREE.LineSegments(M.edgesOf(m.mesh.geometry), M.edgeMaterial)
          m.edges.raycast = () => null
          m.mesh.add(m.edges)
        }
        if (m.edges) m.edges.visible = lines
      }
  }, [nodes, mode, isolate])
}

export function Drone() {
  const { scene } = useGLTF(MODEL, false, false)
  const { root, nodes } = usePartNodes(scene)
  const group = useRef()
  const spin = useRef(0)
  const { set } = useStore.getState()
  useViewMode(nodes)

  // The intro waits for the display font too, so the headline never swaps mid-animation.
  useEffect(() => {
    const go = () => set({ ready: true, loaded: true })
    document.fonts.load('640 40px "Archivo Variable"').then(go, go)
  }, [set])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime
    const st = useStore.getState()
    const { section } = st
    M.shared.uTime.value = t

    // How far apart the drone should be right now.
    const want = st.route === 'build' ? 0.55 : section === 'story' ? S.storyExplode : section === 'lab' ? st.explode : 0
    S.explode = section === 'story' ? damp(S.explode, want, 9, dt) : damp(S.explode, want, 3.6, dt)
    const E = S.explode

    // Rotation: slow idle turn, drag with inertia in the lab, straightened for the story.
    if (section === 'story') {
      const home = Math.round(S.yaw / (Math.PI * 2)) * Math.PI * 2
      S.yaw = damp(S.yaw, home, 4, dt)
      S.pitch = damp(S.pitch, 0, 4, dt)
      S.yawVel = 0
    } else {
      const idle = reducedMotion || (section === 'lab' && (!st.autoRotate || st.selected)) ? 0 : section === 'problem' ? 0.05 : 0.16
      S.yawVel = damp(S.yawVel, 0, 3, dt)
      S.yaw += (S.yawVel + idle) * dt
      if (section !== 'lab') S.pitch = damp(S.pitch, 0, 3, dt)
    }
    const hover = reducedMotion ? 0 : 1 - E * 0.7
    group.current.rotation.set(S.pitch + Math.sin(t * 0.9) * 0.018 * hover, S.yaw, Math.sin(t * 0.7 + 1) * 0.022 * hover)
    group.current.position.y = Math.sin(t * 1.1) * 0.05 * hover

    spin.current += dt * (reducedMotion ? 0 : lerp(15, 0.25, clamp(E * 2.2, 0, 1)) * clamp(S.assemble * 2 - 1, 0, 1))

    const focus = section === 'story' ? st.focus : section === 'lab' ? st.selected : null
    for (const n of nodes) {
      const e = ease(clamp(E * 1.3 - n.delay * 0.6, 0, 1))
      const a = outCubic(clamp((S.assemble - n.delay) / 0.55, 0, 1))
      const o = n.obj.position
      o.copy(n.rest).addScaledVector(n.to, e).addScaledVector(n.from, 1 - a)
      // Floating: each part drifts on its own while the drone is apart.
      if (!reducedMotion && e > 0.01) {
        o.y += Math.sin(t * 0.9 + n.seed) * 0.035 * e
        o.x += Math.cos(t * 0.6 + n.seed * 1.3) * 0.018 * e
      }
      if (n.spin) n.obj.rotation.y = n.rot0 + n.spin * spin.current + (1 - a) * 5
      if (n.primary) {
        const g = st.hovered === n.part ? 1 : focus === n.part && !st.isolate ? 0.05 : 0
        n.ctx.glow.value = damp(n.ctx.glow.value, g, 10, dt)
      }
    }
    group.current.updateMatrixWorld()
    for (const id in partWorld) {
      const p = partWorld[id]
      p.pos.copy(p.anchor).applyMatrix4(p.obj.matrixWorld)
    }
  }, -2)

  const interactive = () => {
    const { section, route } = useStore.getState()
    return route === 'home' && (section === 'lab' || section === 'hero')
  }

  return (
    <group ref={group}>
      <primitive
        object={root}
        onPointerMove={(e) => {
          if (!interactive() || e.buttons) return
          e.stopPropagation()
          const id = e.object.userData.part
          const { isolate, selected } = useStore.getState()
          if (isolate && selected && id !== selected) return
          if (useStore.getState().hovered !== id) set({ hovered: id })
        }}
        onPointerOut={() => useStore.getState().hovered && set({ hovered: null })}
        onClick={(e) => {
          if (e.delta > 6 || useStore.getState().section !== 'lab' || !interactive()) return
          e.stopPropagation()
          selectPart(e.object.userData.part)
        }}
      />
    </group>
  )
}

/** Data links between parts, drawn as moving dashes while the drone is apart.
 *  One shared tube; the vertex shader bends it along a curve given by its end points. */
export function DataLinks() {
  const { geo, links } = useMemo(() => {
    const N = 40, K = 6, pos = [], idx = []
    for (let i = 0; i <= N; i++) for (let k = 0; k < K; k++) pos.push(i / N, (k / K) * Math.PI * 2, 0)
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) {
      const p = i * K + k, q = i * K + ((k + 1) % K)
      idx.push(p, q, p + K, q, q + K, p + K)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    const links = LINKS.map(([a, b]) => ({
      a, b,
      mat: new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime: M.shared.uTime, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uLen: { value: 1 }, uO: { value: 0 } },
        vertexShader: `uniform vec3 uA, uB, uC; varying float vU;
          void main() {
            float u = position.x; vU = u;
            vec3 p = mix(mix(uA, uB, u), mix(uB, uC, u), u);
            vec3 t = normalize(mix(uB - uA, uC - uB, u) + vec3(1e-5));
            vec3 n = normalize(cross(t, vec3(0.31, 0.12, 0.94))), b = cross(t, n);
            p += (n * cos(position.y) + b * sin(position.y)) * 0.0105 * clamp(distance(cameraPosition, p) / 9.0, 0.3, 1.2);
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `uniform float uTime, uLen, uO; varying float vU;
          void main() {
            float d = fract(vU * uLen / 0.17 - uTime * ${reducedMotion ? '0.0' : '2.2'});
            if (d > 0.6) discard;
            gl_FragColor = vec4(1.3, 0.62, 0.16, uO);
          }`,
      }),
    }))
    return { geo, links }
  }, [])
  const refs = useRef([])
  const warm = useRef(0)
  useFrame(() => {
    warm.current++ // drawn invisibly for the first frames, so the shader compiles behind the curtain
    const st = useStore.getState()
    const vis = clamp((S.explode - 0.55) / 0.4, 0, 1)
    const focus = st.section === 'story' ? st.focus : st.selected
    links.forEach(({ a, b, mat }, i) => {
      const u = mat.uniforms
      refs.current[i].visible = (vis > 0.01 || warm.current < 5) && !st.isolate && !!partWorld[a]
      if (!refs.current[i].visible) return
      u.uA.value.copy(partWorld[a].pos)
      u.uC.value.copy(partWorld[b].pos)
      const len = u.uA.value.distanceTo(u.uC.value)
      u.uB.value.addVectors(u.uA.value, u.uC.value).multiplyScalar(0.5)
      u.uB.value.y += 0.25 + len * 0.2
      u.uLen.value = len
      u.uO.value = vis * (focus === a || focus === b ? 1 : focus ? 0.2 : 0.8)
    })
  }, -1)
  return links.map((l, i) => (
    <mesh key={i} ref={(r) => { refs.current[i] = r }} geometry={geo} material={l.mat} frustumCulled={false} raycast={() => null} />
  ))
}
