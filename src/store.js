import { create } from 'zustand'
import { partById } from './data/parts'

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches

// UI state. Anything that changes every frame lives in S below instead, outside React.
export const useStore = create((set) => ({
  route: location.hash.startsWith('#/build') ? 'build' : 'home',
  ready: false, // fonts are in, the curtain may open
  opened: false, // the curtain has opened and the headline is in place, so the 3D scene may start its heavy setup
  loaded: false, // the 3D scene is compiled and drawn, the assembly intro can start
  section: 'hero',
  anchor: null, // section highlighted in the nav
  covered: false, // the canvas is fully hidden, so it stops rendering
  veiled: false, // a solid section is over the 3D scene, so its overlay hides
  chapter: 0,
  mode: 'solid', // solid | blueprint | wire | xray | thermal
  explode: 0,
  isolate: false,
  selected: null,
  focus: null, // part shown by the current story chapter
  hovered: null,
  autoRotate: !reducedMotion,
  scanId: 0,
  set,
}))

// Per-frame state, written by ScrollTrigger and pointer handlers, read in useFrame.
export const S = {
  section: 'hero',
  story: 0, // chapter position, 0..8
  storyExplode: 0,
  hero: 0, // hero scroll-out, 0..1
  assemble: 0, // intro: 0 = parts scattered, 1 = assembled
  yaw: 0.6,
  yawVel: 0,
  pitch: 0,
  explode: 0,
  wake: 0, // time of the last input or state change; the scene redraws less often when idle
  px: 0, // pointer, -1..1
  py: 0,
}

export function selectPart(id) {
  const { set, explode } = useStore.getState()
  // Parts between the plates cannot be seen until the drone is open.
  set({ selected: id, ...(partById[id]?.inner && explode < 0.8 ? { explode: 1 } : {}) })
}
