import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useStore } from '../store'

const BOOT_DURATION_MS = 9200

const STAGES = [
  { at: 0, name: 'CORE IGNITION', detail: 'Waking the intelligence core' },
  { at: 2300, name: 'NEURAL LINK', detail: 'Establishing a secure connection' },
  { at: 4800, name: 'SYSTEM SYNC', detail: 'Bringing your capabilities online' },
  { at: 7100, name: 'READY FOR LIFTOFF', detail: 'Your world, in a new light' },
]

export function Boot() {
  const phase = useStore((s) => s.phase)
  const reduced = useReducedMotion()
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (phase !== 'boot') {
      setElapsed(0)
      return
    }

    const startedAt = Date.now()
    setElapsed(0)
    const timer = setInterval(
      () => setElapsed(Date.now() - startedAt),
      50,
    )
    return () => clearInterval(timer)
  }, [phase])

  if (phase !== 'boot') return null

  const stageIndex = STAGES.reduce(
    (active, stage, index) => (elapsed >= stage.at ? index : active),
    0,
  )
  const progress = Math.min(1, elapsed / BOOT_DURATION_MS)
  const stage = STAGES[stageIndex]

  return (
    <AnimatePresence>
      <motion.div
        className={`boot boot-stage-${stageIndex}${reduced ? ' boot-reduced' : ''}`}
        initial={{ opacity: 1 }}
        exit={{ opacity: 0, filter: 'blur(10px)' }}
        transition={{ duration: 0.8 }}
      >
        <div className="boot-atmosphere" aria-hidden="true">
          <div className="boot-stars" />
          <div className="boot-grid" />
          <div className="boot-aurora" />
          <div className="boot-scan" />
          <div className="boot-energy">
            <span className="boot-energy-ring boot-energy-ring-outer" />
            <span className="boot-energy-ring boot-energy-ring-middle" />
            <span className="boot-energy-ring boot-energy-ring-inner" />
            <span className="boot-energy-cross boot-energy-cross-x" />
            <span className="boot-energy-cross boot-energy-cross-y" />
            <span className="boot-energy-core" />
            <span className="boot-energy-flare" />
          </div>
        </div>

        <header className="boot-header">
          <div className="boot-brand">
            <span className="boot-brand-mark">M.A.X.I.</span>
            <span className="boot-brand-caption">PERSONAL INTELLIGENCE</span>
          </div>
          <span className="boot-sequence">POWER-UP SEQUENCE <b>01—04</b></span>
        </header>

        <main className="boot-center">
          <motion.div
            className="boot-identity"
            initial={reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: reduced ? 0 : 0.35 }}
          >
            <span className="boot-kicker">A NEW KIND OF ASSISTANT</span>
            <h1>M.A.X.I.</h1>
            <span className="boot-tagline">Intelligence in motion.</span>
          </motion.div>
        </main>

        <div className="boot-readout" aria-live="polite" aria-atomic="true">
          <span className="boot-readout-index">0{stageIndex + 1}</span>
          <span className="boot-readout-copy">
            <b>{stage.name}</b>
            <span>{stage.detail}</span>
          </span>
          <span className="boot-live-dot" />
        </div>

        <div className="boot-footer">
          <div className="boot-progress-track"
            role="progressbar"
            aria-label="M.A.X.I. startup progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <span style={{ transform: `scaleX(${progress})` }} />
          </div>
          <div className="boot-footer-meta">
            <span>VOICE <i /> VISION <i /> WEB <i /> DESKTOP</span>
            <span>{Math.round(progress * 100).toString().padStart(3, '0')}%</span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
