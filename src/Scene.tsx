import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { S } from './timeline'

const rnd = Math.random
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => x * x * (3 - 2 * x)
const PALETTE = ['#7C93E8', '#AEBDF5', '#9B8FE0', '#5B7BA8', '#B9CDE2'].map((c) => new THREE.Color(c))

/** Samples n points from the filled pixels of rendered text → particle targets. */
function sampleText(text: string, font: number, cw: number, ch: number, n: number, wpp: number, ox: number, spacing = 0) {
  const c = document.createElement('canvas'); c.width = cw; c.height = ch
  const x = c.getContext('2d')!
  x.fillStyle = '#000'; x.font = `800 ${font}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`
  x.textAlign = 'center'; x.textBaseline = 'middle'
  ;(x as any).letterSpacing = `${spacing}px`
  x.fillText(text, cw / 2, ch / 2 + font * 0.04)
  const d = x.getImageData(0, 0, cw, ch).data
  const px: number[] = []
  for (let i = 3; i < d.length; i += 4) if (d[i] > 128) px.push((i - 3) / 4)
  const out = new Float32Array(n * 3)
  for (let k = 0; k < n; k++) {
    const p = px[(rnd() * px.length) | 0]
    out[k * 3] = ((p % cw) - cw / 2 + rnd() - 0.5) * wpp + ox
    out[k * 3 + 1] = -(Math.floor(p / cw) - ch / 2 + rnd() - 0.5) * wpp
  }
  return out
}

function buildTargets(N: number) {
  const nI = Math.floor(N * 0.16)
  const I = sampleText('I', 420, 512, 512, nI, 0.0055, -0.95)
  const Q = sampleText('Q', 420, 512, 512, N - nI, 0.0055, 0.8)
  const iq = new Float32Array(N * 3); iq.set(I); iq.set(Q, nI * 3)
  for (let i = 0; i < N; i++) iq[i * 3 + 2] = 1.2 + (rnd() < 0.5 ? -0.15 : 0.15) + (rnd() - 0.5) * 0.05
  const nm = sampleText('IQBAL QURESHI', 140, 1400, 220, N, 0.0062, 0, 10)
  const sc = new Float32Array(N * 3), sp = new Float32Array(N * 3), dir = new Float32Array(N * 3)
  const delay = new Float32Array(N), nx = new Float32Array(N)
  const shell = Math.floor(N * 0.7)
  let mn = 1e9, mx = -1e9
  for (let i = 0; i < N; i++) { mn = Math.min(mn, nm[i * 3]); mx = Math.max(mx, nm[i * 3]) }
  for (let i = 0; i < N; i++) {
    const i3 = i * 3
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 3 + rnd() * 9, q = Math.sqrt(1 - u * u)
    sc[i3] = r * q * Math.cos(a); sc[i3 + 1] = r * u * 0.7; sc[i3 + 2] = -10 + rnd() * 14 - 0
    if (i < shell) {
      const y = 1 - (2 * (i + 0.5)) / shell, rr = Math.sqrt(1 - y * y), phi = i * 2.39996
      sp[i3] = Math.cos(phi) * rr * 1.5; sp[i3 + 1] = y * 1.5; sp[i3 + 2] = Math.sin(phi) * rr * 1.5
    } else {
      const v = rnd() * 2 - 1, b = rnd() * Math.PI * 2, w = Math.sqrt(1 - v * v), rad = Math.cbrt(rnd()) * 1.1
      sp[i3] = w * Math.cos(b) * rad; sp[i3 + 1] = v * rad; sp[i3 + 2] = w * Math.sin(b) * rad
    }
    const e = rnd() * 2 - 1, f = rnd() * Math.PI * 2, g = Math.sqrt(1 - e * e)
    dir[i3] = g * Math.cos(f); dir[i3 + 1] = e; dir[i3 + 2] = g * Math.sin(f)
    delay[i] = rnd(); nx[i] = (nm[i3] - mn) / (mx - mn)
  }
  return { sc, sp, iq, nm, dir, delay, nx, nI }
}

function Particles({ s, N, ns, ny, onReady }: { s: S; N: number; ns: number; ny: number; onReady: () => void }) {
  const ref = useRef<THREE.Points>(null!)
  const [T, setT] = useState<ReturnType<typeof buildTargets> | null>(null)
  const pos = useMemo(() => new Float32Array(N * 3), [N])
  const col = useMemo(() => {
    const c = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) { const k = PALETTE[(rnd() * PALETTE.length) | 0]; c.set([k.r, k.g, k.b], i * 3) }
    return c
  }, [N])
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  useEffect(() => {
    let live = true
    ;(async () => {
      try { await Promise.race([document.fonts.load('800 140px "Plus Jakarta Sans"'), new Promise((r) => setTimeout(r, 1500))]) } catch { /* fallback font */ }
      if (!live) return
      setT(buildTargets(N)); onReady()
    })()
    return () => { live = false }
  }, [N])

  useFrame(() => {
    if (!T) return
    const pts = ref.current
    const mat = pts.material as THREE.PointsMaterial
    mat.opacity = s.appear * (1 - s.pfade)
    pts.visible = mat.opacity > 0.01
    if (!pts.visible) return
    pts.geometry.setDrawRange(0, Math.max(1, (N * (0.05 + 0.95 * s.appear)) | 0))
    const d = s.dance, env = Math.sin(Math.PI * d), tw = d * Math.PI * 2
    const burst = Math.sin(Math.PI * s.burst)
    for (let i = 0; i < N; i++) {
      const i3 = i * 3, g = i < T.nI ? 0 : 1
      const e = smooth(clamp(s.gather * 1.25 - T.delay[i] * 0.25))
      let x = T.sc[i3] + (T.sp[i3] - T.sc[i3]) * e
      let y = T.sc[i3 + 1] + (T.sp[i3 + 1] - T.sc[i3 + 1]) * e
      let z = T.sc[i3 + 2] + (T.sp[i3 + 2] - T.sc[i3 + 2]) * e
      const sw = (1 - e) * 1.6, cs = Math.cos(sw), sn = Math.sin(sw)   // curved approach path
      const rx = x * cs + z * sn; z = -x * sn + z * cs; x = rx
      const q = smooth(g ? s.iqQ : s.iqI)
      if (q > 0) {
        const cx = g ? 0.8 : -0.95
        const bx = T.iq[i3] - cx, bz = T.iq[i3 + 2] - 1.2
        const ang = 0.5 * env * Math.sin(tw * 1.5 + g), c = Math.cos(ang), sn2 = Math.sin(ang)
        const dy = (g ? -0.4 * Math.sin(2 * tw + 0.8) : 0.4 * Math.sin(2 * tw)) * env + 0.1 * Math.sin(tw * 3 + g) * env
        const dx = (0.15 * Math.sin(tw * 1.5) + 0.1 * Math.cos(tw * 3)) * env
        const dz = 0.5 * env * Math.sin(tw + g * 1.5) + 0.5 * s.push
        x += (bx * c + bz * sn2 + cx + dx - x) * q
        y += (T.iq[i3 + 1] + dy - y) * q
        z += (-bx * sn2 + bz * c + 1.2 + dz - z) * q
      }
      const nn = smooth(clamp(s.name * 1.7 - T.nx[i] * 0.7))          // left→right reveal
      if (nn > 0) {
        x += (T.nm[i3] * ns - x) * nn
        y += (ny + T.nm[i3 + 1] * ns - y) * nn
        z += (0.8 - z) * nn
      }
      if (burst > 0.001) {
        const k = burst * 1.8 * (1 - nn)
        x += T.dir[i3] * k; y += T.dir[i3 + 1] * k; z += T.dir[i3 + 2] * k
      }
      pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z
    }
    pts.geometry.attributes.position.needsUpdate = true
  })

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[col, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.055} map={tex} vertexColors transparent depthWrite={false} alphaTest={0.01} sizeAttenuation />
    </points>
  )
}

function Ambient({ s, count }: { s: S; count: number }) {
  const ref = useRef<THREE.Points>(null!)
  const pos = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1, p = rnd() * Math.PI * 2, r = 2.4 + rnd() * 5, q = Math.sqrt(1 - u * u)
      a.set([r * q * Math.cos(p), r * u, r * q * Math.sin(p)], i * 3)
    }
    return a
  }, [count])
  useFrame((st, dt) => {
    ref.current.rotation.y += dt * 0.03
    ref.current.position.y = Math.sin(st.clock.elapsedTime * 0.3) * 0.15
    ;(ref.current.material as THREE.PointsMaterial).opacity = 0.55 * s.gather
  })
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} /></bufferGeometry>
      <pointsMaterial size={0.035} color="#9FB2E8" transparent depthWrite={false} sizeAttenuation />
    </points>
  )
}

function Core({ s }: { s: S }) {
  const g = useRef<THREE.Group>(null!), o = useRef<THREE.Mesh>(null!), m = useRef<THREE.Mesh>(null!)
  const w1 = useRef<THREE.Mesh>(null!), w2 = useRef<THREE.Mesh>(null!), glow = useRef<THREE.Mesh>(null!)
  const paths = useRef<THREE.Group>(null!), ep = useRef<THREE.Points>(null!)
  const epPos = useMemo(() => new Float32Array(160 * 3), [])
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime, br = 1 + 0.12 * Math.sin(t * 1.1)
    g.current.position.y = Math.sin(t * 0.8) * 0.12 + s.coreUp * 0.9
    g.current.scale.setScalar(1 - 0.22 * s.coreUp)
    o.current.rotation.y += dt * 0.12                         // outer shell: one direction
    m.current.rotation.y -= dt * 0.2
    w1.current.rotation.y -= dt * 0.35; w1.current.rotation.x += dt * 0.1   // inner: opposite
    w2.current.rotation.y += dt * 0.5; w2.current.rotation.z -= dt * 0.2
    paths.current.children.forEach((c, i) => { c.rotation.z += dt * (0.4 + i * 0.25) * (i % 2 ? -1 : 1) })
    ;(o.current.material as THREE.MeshPhysicalMaterial).opacity = 0.2 * s.shell * br
    ;(m.current.material as THREE.MeshPhysicalMaterial).opacity = 0.16 * s.inner * br
    ;(w1.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * s.inner
    ;(w2.current.material as THREE.MeshBasicMaterial).opacity = 0.4 * s.inner
    ;(glow.current.material as THREE.MeshBasicMaterial).opacity = (0.35 + 0.15 * Math.sin(t * 1.1)) * s.inner
    paths.current.children.forEach((c) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 * s.inner)
    for (let i = 0; i < 160; i++) {                            // energy particles on internal orbits
      const a = t * (0.4 + (i % 7) * 0.12) + i * 0.7, r = 0.35 + (i % 11) * 0.06, tl = (i % 5) * 0.6
      epPos[i * 3] = r * Math.cos(a); epPos[i * 3 + 1] = r * Math.sin(a) * Math.cos(tl); epPos[i * 3 + 2] = r * Math.sin(a) * Math.sin(tl)
    }
    ep.current.geometry.attributes.position.needsUpdate = true
    ;(ep.current.material as THREE.PointsMaterial).opacity = 0.9 * s.inner
  })
  return (
    <group ref={g}>
      <mesh ref={o}><sphereGeometry args={[1.5, 48, 48]} />
        <meshPhysicalMaterial color="#DCEBFA" transparent opacity={0} roughness={0.04} clearcoat={1} iridescence={1} envMapIntensity={1.4} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      <mesh ref={m}><sphereGeometry args={[1.2, 40, 40]} />
        <meshPhysicalMaterial color="#DCD7F5" transparent opacity={0} roughness={0.1} clearcoat={1} depthWrite={false} /></mesh>
      <mesh ref={w1}><icosahedronGeometry args={[0.85, 1]} /><meshBasicMaterial color="#8FA6E8" wireframe transparent opacity={0} /></mesh>
      <mesh ref={w2}><octahedronGeometry args={[0.6, 0]} /><meshBasicMaterial color="#9B8FE0" wireframe transparent opacity={0} /></mesh>
      <mesh ref={glow}><sphereGeometry args={[0.28, 24, 24]} /><meshBasicMaterial color="#AEBDF5" transparent opacity={0} depthWrite={false} /></mesh>
      <group ref={paths}>
        {[1.0, 0.82, 0.66].map((r, i) => (
          <mesh key={i} rotation={[i * 0.9 + 0.4, i * 0.6, 0]}><torusGeometry args={[r, 0.006, 8, 120]} />
            <meshBasicMaterial color="#7C93E8" transparent opacity={0} /></mesh>))}
      </group>
      <points ref={ep}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[epPos, 3]} /></bufferGeometry>
        <pointsMaterial size={0.05} color="#7C93E8" transparent depthWrite={false} sizeAttenuation />
      </points>
    </group>
  )
}

interface RingP { s: S; k: 'r1' | 'r2' | 'r3'; R: number; rot: [number, number, number]; dir: number; speed: number; beads: number; entry: [number, number, number]; color: string; bead: string }
function Ring({ s, k, R, rot, dir, speed, beads, entry, color, bead }: RingP) {
  const g = useRef<THREE.Group>(null!), spin = useRef<THREE.Group>(null!), bd = useRef<THREE.Group>(null!), mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame((st, dt) => {
    const e = smooth(clamp(s[k])), t = st.clock.elapsedTime
    g.current.position.set(entry[0] * (1 - e), entry[1] * (1 - e), entry[2] * (1 - e) + Math.sin(t * 0.5 + R) * 0.15)  // enters, then drifts in depth
    g.current.visible = e > 0.001
    spin.current.rotation.z += dt * dir * (speed * s.speed + (1 - e) * 6)
    mat.current.opacity = e
    bd.current.children.forEach((c, i) => {
      const a = t * (0.5 + i * 0.17) * -dir + (i * Math.PI * 2) / beads
      const rr = R * (1 + 0.1 * Math.max(0, Math.sin(t * 0.7 + i * 3)))      // beads leave the ring and return
      c.position.set(rr * Math.cos(a), rr * Math.sin(a), 0)
    })
  })
  return (
    <group ref={g} rotation={rot}>
      <group ref={spin}>
        <mesh><torusGeometry args={[R, 0.018, 16, 200]} />
          <meshStandardMaterial ref={mat} color={color} metalness={0.9} roughness={0.25} transparent /></mesh>
        <group ref={bd}>
          {Array.from({ length: beads }).map((_, i) => (
            <mesh key={i}><sphereGeometry args={[i === 0 ? 0.08 : 0.04, 12, 12]} /><meshBasicMaterial color={bead} /></mesh>))}
        </group>
      </group>
    </group>
  )
}

function Wave({ s }: { s: S }) {
  const ref = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    const w = s.wave, m = ref.current
    m.visible = w > 0.001 && w < 0.999
    m.scale.setScalar(0.5 + w * 5)
    ;(m.material as THREE.MeshBasicMaterial).opacity = (1 - w) * 0.5
  })
  return <mesh ref={ref} position={[0, 0, 0.6]}><torusGeometry args={[1, 0.012, 8, 120]} /><meshBasicMaterial color="#9FB2F0" transparent depthWrite={false} /></mesh>
}

function World({ s, N, amb, onReady }: { s: S; N: number; amb: number; onReady: () => void }) {
  const { size, camera } = useThree()
  const vw = 2 * 9 * Math.tan(THREE.MathUtils.degToRad(22.5)) * (size.width / size.height)
  const ws = Math.min(1, vw / 6.4)
  const ns = Math.min(1, (0.9 * vw) / ws / 7)
  useFrame(() => { camera.position.set(s.camX, 0.15, s.camZ); camera.lookAt(0, 0, 0) })
  return (
    <group scale={ws}>
      <Ambient s={s} count={amb} />
      <Core s={s} />
      <Ring s={s} k="r1" R={2.2} rot={[0.44, 0.3, 0]} dir={-1} speed={0.3} beads={1} entry={[-8, 0, 0]} color="#B9CDE2" bead="#7C93E8" />
      <Ring s={s} k="r2" R={1.85} rot={[1.13, 0, 0.6]} dir={1} speed={0.45} beads={6} entry={[7, 6, 0]} color="#AEBDF5" bead="#7C93E8" />
      <Ring s={s} k="r3" R={1.55} rot={[1.45, 0, 0]} dir={1} speed={0.7} beads={2} entry={[0, 0, -8]} color="#DCD7F5" bead="#9B8FE0" />
      <Wave s={s} />
      <Particles s={s} N={N} ns={ns} ny={-2.2 / ws} onReady={onReady} />
    </group>
  )
}

export default function Scene({ s, onReady }: { s: S; onReady: () => void }) {
  const w = window.innerWidth
  const N = w < 640 ? 2800 : w < 1024 ? 4500 : 7000
  const amb = w < 640 ? 120 : w < 1024 ? 200 : 320
  return (
    <Canvas className="!absolute inset-0" dpr={[1, w < 640 ? 1.5 : 2]} camera={{ fov: 45, position: [0, 0.15, 11], near: 0.1, far: 60 }} gl={{ alpha: true, antialias: true }}>
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 4, 5]} intensity={0.8} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 5, -5]} scale={[10, 4, 1]} />
        <Lightformer form="ring" color="#AEBDF5" intensity={3} position={[-5, 1, -1]} scale={4} />
        <Lightformer form="rect" intensity={2} position={[5, -1, 2]} scale={[6, 6, 1]} />
      </Environment>
      <World s={s} N={N} amb={amb} onReady={onReady} />
    </Canvas>
  )
}
