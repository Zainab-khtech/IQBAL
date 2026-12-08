import gsap from 'gsap'

/** Shared animation state. GSAP tweens these numbers; the R3F scene reads them every frame. */
export interface S {
  appear: number; gather: number; shell: number; inner: number
  r1: number; r2: number; r3: number; speed: number
  iqI: number; iqQ: number; dance: number; push: number
  burst: number; name: number; pfade: number; coreUp: number
  wave: number; camZ: number; camX: number
}
export const initialState = (): S => ({
  appear: 0, gather: 0, shell: 0, inner: 0, r1: 0, r2: 0, r3: 0, speed: 1,
  iqI: 0, iqQ: 0, dance: 0, push: 0, burst: 0, name: 0, pfade: 0, coreUp: 0,
  wave: 0, camZ: 11, camX: 0,
})

export interface Els { name: HTMLElement | null; role: HTMLElement | null; tag: HTMLElement | null }

export function buildTimeline(s: S, el: Els, onBrand: () => void) {
  const tl = gsap.timeline()
  const T = (p: Partial<S>, d: number, at: number, ease = 'power2.inOut') =>
    tl.to(s, { ...p, duration: d, ease }, at)
  const wave = (at: number) => { tl.set(s, { wave: 0 }, at); T({ wave: 1 }, 1.0, at, 'power1.out') }

  // Phase 1 — digital awakening (0–2s): particles appear, curve in, camera dollies
  T({ appear: 1 }, 1.2, 0, 'power1.out')
  T({ gather: 1 }, 2.7, 0)
  T({ camZ: 8 }, 4.2, 0, 'power1.inOut')
  // Phase 2 — core formation (2–4.2s)
  T({ shell: 1 }, 0.7, 2.0); T({ inner: 1 }, 0.9, 2.3)
  T({ r1: 1 }, 0.9, 2.7); T({ r2: 1 }, 0.9, 3.0); T({ r3: 1 }, 0.9, 3.4)
  // Phase 3 — IQ monogram (4.2–7.5s)
  wave(4.2); T({ speed: 4 }, 0.6, 4.2)
  T({ camZ: 6.2 }, 3.3, 4.2)
  T({ iqI: 1 }, 0.7, 4.8)
  T({ iqQ: 1 }, 0.7, 5.5)
  wave(6.2)
  T({ dance: 1 }, 1.3, 6.2, 'none')
  T({ camX: 0.6 }, 1.3, 6.2, 'sine.inOut')
  T({ push: 1 }, 0.5, 7.0)
  // Phase 4 — IQ breaks apart and becomes the name (7.5–9.8s)
  wave(7.5)
  T({ speed: 1 }, 1.2, 7.5); T({ camX: 0 }, 2.0, 7.5)
  T({ burst: 1 }, 1.7, 7.5, 'none')
  T({ camZ: 9.2 }, 2.3, 7.5)
  T({ name: 1 }, 1.2, 8.6, 'power1.inOut')
  T({ coreUp: 1 }, 1.4, 9.4)
  // Phase 5 — identity reveal (9.8–12s)
  T({ pfade: 1 }, 0.9, 9.8)
  if (el.name) {
    tl.fromTo(el.name, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power1.out' }, 9.7)
    tl.fromTo(el.name, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration: 1.3, ease: 'power1.inOut' }, 9.8)
  }
  if (el.role) tl.fromTo(el.role, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 10.5)
  if (el.tag) tl.fromTo(el.tag, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 11.2)
  tl.call(onBrand, [], 10.5)
  return tl
}
