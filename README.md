# Iqbal Qureshi — Cinematic Identity Hero

React + Vite + TypeScript + Tailwind + React Three Fiber + drei + GSAP (+ Framer Motion for the brand mark).

    npm install
    npm run dev        # http://localhost:5173
    npm run build      # production build in dist/
    npm run typecheck  # optional

Structure: `src/timeline.ts` is the ~12 s GSAP master timeline (it tweens a shared state object),
`src/Scene.tsx` reads that state each frame (particles, glass core, rings, camera), `src/App.tsx` holds the HTML text reveal.
Particle counts scale with screen width (7000 / 4500 / 2800). Reduced-motion jumps to the final state; no-WebGL shows the text only.
