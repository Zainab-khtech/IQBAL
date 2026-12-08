import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import Scene from './Scene'
import { buildTimeline, initialState } from './timeline'

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

export default function App() {
  const s = useRef(initialState()).current
  const [gl] = useState(hasWebGL)
  const [ready, setReady] = useState(false)
  const [brand, setBrand] = useState(false)
  const nameR = useRef<HTMLHeadingElement>(null)
  const roleR = useRef<HTMLParagraphElement>(null)
  const tagR = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (gl && !ready) return
    const tl = buildTimeline(s, { name: nameR.current, role: roleR.current, tag: tagR.current }, () => setBrand(true))
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !gl) tl.progress(1)
    return () => { tl.kill() }
  }, [ready, gl, s])

  return (
    <div className="fixed inset-0 overflow-hidden">
      {gl && <Scene s={s} onReady={() => setReady(true)} />}
      <motion.div
        className="absolute left-6 top-5 text-xs font-extrabold tracking-[0.3em]"
        initial={{ opacity: 0 }} animate={{ opacity: brand ? 0.85 : 0 }} transition={{ duration: 1 }}>IQ</motion.div>
      <div className="pointer-events-none absolute inset-x-0 px-4 text-center" style={{ top: 'calc(79.5% - 1.6rem)' }}>
        <h1 ref={nameR} className="m-0 whitespace-nowrap font-extrabold"
          style={{
            opacity: 0, fontSize: 'clamp(1.35rem, 6.4vw, 4rem)', letterSpacing: '0.07em',
            backgroundImage: 'linear-gradient(100deg,#243B53 0%,#243B53 38%,#9FB2F0 50%,#243B53 62%,#243B53 100%)',
            backgroundSize: '250% 100%', backgroundPosition: '100% 0',
            WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
          }}>IQBAL QURESHI</h1>
        <p ref={roleR} className="mt-3 font-medium" style={{ opacity: 0, fontSize: 'clamp(0.65rem, 2.2vw, 1rem)', letterSpacing: '0.5em' }}>TECHNOLOGY ENTHUSIAST</p>
        <p ref={tagR} className="mt-3 font-normal text-[#486581]" style={{ opacity: 0, fontSize: 'clamp(0.8rem, 2.4vw, 1.1rem)' }}>Building Ideas Into Digital Experiences.</p>
      </div>
    </div>
  )
}
