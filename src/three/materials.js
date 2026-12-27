import * as THREE from 'three'

export const ACCENT = new THREE.Color('#ff8c1a')

// Shared by every shader on the drone.
export const shared = {
  uTime: { value: 0 },
  uSweep: { value: -9 }, // position of the light sweep along its axis
  uScan: { value: 9 }, // height of the scan plane
  uAccent: { value: ACCENT },
}

function weaveTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  // 2x2 twill
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const warp = (x + y) % 4 < 2
      const gr = warp ? g.createLinearGradient(x * 8, 0, x * 8 + 8, 0) : g.createLinearGradient(0, y * 8, 0, y * 8 + 8)
      const [a, b] = warp ? ['#8d8d8d', '#ffffff'] : ['#3a3a3a', '#727272']
      gr.addColorStop(0, a); gr.addColorStop(0.5, b); gr.addColorStop(1, a)
      g.fillStyle = gr
      g.fillRect(x * 8, y * 8, 8, 8)
    }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(7, 7)
  t.anisotropy = 8
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
let weave

const VARY = 'varying vec3 vWPos;\n'
const WPOS = '\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'

/** The real look: the GLB's material plus light sweep, scan band and hover glow. */
export function solidMaterial(src, part) {
  const m = src.clone()
  m.envMapIntensity = 1.15
  if (src.name === 'carbon') {
    weave ??= weaveTexture()
    m.map = weave
    m.color.setRGB(0.075, 0.082, 0.095)
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uGlow: part.glow })
    s.vertexShader = VARY + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + WPOS)
    s.fragmentShader =
      VARY + 'uniform float uSweep, uScan, uGlow; uniform vec3 uAccent;\n' +
      s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.2);
        float axis = dot(vWPos, vec3(0.62, 0.55, 0.30));
        float band = smoothstep(0.42, 0.0, abs(axis - uSweep));
        float scan = smoothstep(0.05, 0.0, abs(vWPos.y - uScan)) + 0.25 * smoothstep(0.5, 0.0, vWPos.y - uScan) * step(uScan, vWPos.y);
        totalEmissiveRadiance += vec3(0.75, 0.85, 1.0) * band * (0.05 + fr * 0.55);
        totalEmissiveRadiance += uAccent * (scan * 0.9 + uGlow * (fr * 1.5 + 0.045));`)
  }
  m.customProgramCacheKey = () => 'solid-v1'
  return m
}

const VERT = `
  varying vec3 vN, vV, vWPos;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWPos = w.xyz;
    vec4 mv = viewMatrix * w;
    vN = normalMatrix * normal; vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`
const FRES = `
  varying vec3 vN, vV, vWPos;
  uniform float uScan, uGlow, uTime; uniform vec3 uAccent;
  float fres(float p) { return pow(1.0 - abs(dot(normalize(vN), normalize(vV))), p); }
  float scanBand() { return smoothstep(0.05, 0.0, abs(vWPos.y - uScan)); }`

const shader = (frag, uniforms, extra) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRES + frag, uniforms: { ...shared, ...uniforms }, ...extra })

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }

/** X-ray: see through the airframe, electronics stay bright. */
export const xrayMaterial = (part) =>
  shader(`uniform float uDense;
    void main() {
      vec3 c = mix(vec3(0.20, 0.42, 0.62), vec3(0.62, 0.86, 1.0), uDense);
      c = mix(c, uAccent, uGlow);
      gl_FragColor = vec4(c, (0.025 + fres(1.7) * 0.6) * (0.35 + uDense * 0.65) + scanBand() * 0.6 + uGlow * 0.1);
    }`, { uGlow: part.glow, uDense: { value: part.airframe ? 0 : 1 } }, ADD)

/** Everything that is not the isolated part. */
export const ghostMaterial = (part) =>
  shader(`void main() { gl_FragColor = vec4(vec3(0.45, 0.55, 0.68), fres(2.0) * 0.16 + uGlow * 0.12); }`, { uGlow: part.glow }, ADD)

/** Thermal: per-part heat through the inferno colour map the drone's own display uses. */
export const thermalMaterial = (part) =>
  shader(`uniform float uHeat;
    vec3 inferno(float t) {
      const vec3 c0 = vec3(0.0002, 0.0016, -0.0194), c1 = vec3(0.1065, 0.5639, 3.9327), c2 = vec3(11.6024, -3.9728, -15.9423),
        c3 = vec3(-41.7039, 17.4363, 44.3541), c4 = vec3(77.1629, -33.4023, -81.8073), c5 = vec3(-71.3194, 32.6260, 73.2095), c6 = vec3(25.1311, -12.2426, -23.0703);
      return c0 + t * (c1 + t * (c2 + t * (c3 + t * (c4 + t * (c5 + t * c6)))));
    }
    void main() {
      float facing = 1.0 - fres(1.0);
      float n = sin(vWPos.x * 9.0 + uTime * 0.7) * sin(vWPos.z * 8.0 - uTime * 0.5) * 0.03;
      float t = clamp(uHeat * (0.55 + 0.45 * facing) + n + uGlow * 0.1, 0.04, 0.98);
      vec3 c = inferno(t);
      gl_FragColor = vec4(c * c * 1.25 + scanBand() * 0.5, 1.0);
    }`, { uGlow: part.glow, uHeat: { value: part.heat } })

export const wireMaterial = (part) => {
  const m = shader(`void main() { gl_FragColor = vec4(mix(vec3(0.50, 0.60, 0.72), uAccent * 1.4, max(uGlow, scanBand())), 0.11 + uGlow * 0.35 + scanBand() * 0.6); }`,
    { uGlow: part.glow }, { transparent: true, depthWrite: false, wireframe: true })
  return m
}

/** Blueprint: flat fill that hides back lines; the drawn lines are separate edge geometry. */
export const blueprintMaterial = (part) =>
  shader(`void main() { gl_FragColor = vec4(mix(vec3(0.010, 0.058, 0.175), uAccent * 0.5, uGlow * 0.55) + scanBand() * vec3(0.3, 0.5, 0.8), 1.0); }`,
    { uGlow: part.glow }, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })

export const edgeMaterial = new THREE.LineBasicMaterial({ color: '#a9cdf5', transparent: true, opacity: 0.8 })

const edgeCache = new Map()
export function edgesOf(geometry) {
  if (!edgeCache.has(geometry.uuid)) edgeCache.set(geometry.uuid, new THREE.EdgesGeometry(geometry, 30))
  return edgeCache.get(geometry.uuid)
}

// Sky (zenith, horizon) and particle strength for each view mode.
export const SKY = {
  solid: ['#05080d', '#1d2a3a'],
  blueprint: ['#04183f', '#0a2f6e'],
  wire: ['#05070b', '#0b1017'],
  xray: ['#03060b', '#0a1622'],
  thermal: ['#02010a', '#0d0626'],
}
