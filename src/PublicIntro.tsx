import { useEffect, useState } from 'react'
const logo = '/e22af566-e4e0-408c-bee9-992c350b6cb7.png'
import iphone from './assets/iphone-18-pro-max-cinematic.png'
import type { Lang } from './ui'
import './public-intro.css'

export function PublicIntro({ lang, onComplete }: { lang: Lang; onComplete: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const exit = window.setTimeout(() => setLeaving(true), reducedMotion ? 400 : 2600)
    const finish = window.setTimeout(onComplete, reducedMotion ? 500 : 3000)
    return () => { window.clearTimeout(exit); window.clearTimeout(finish) }
  }, [onComplete])

  return <div className={`intro-screen${leaving ? ' intro-screen--leaving' : ''}`} role="status" aria-label={lang === 'ar' ? 'مرحباً بك في آيكون' : 'Welcome to ICON'}>
    <div className="intro-grid" aria-hidden="true" />
    <div className="intro-glow" aria-hidden="true" />
    <div className="intro-content">
      <div className="intro-scene" aria-hidden="true">
        <div className="intro-orbit intro-orbit--outer" />
        <div className="intro-orbit intro-orbit--inner" />
        <span className="intro-spark intro-spark--one">✦</span>
        <span className="intro-spark intro-spark--two">✦</span>
        <span className="intro-spark intro-spark--three">✧</span>
        {!imageFailed ? <img className="intro-real-phones" src={iphone} alt="" onError={() => setImageFailed(true)} /> : <div className="intro-device-fallback" />}
        <span className="intro-light-line intro-light-line--one" />
        <span className="intro-light-line intro-light-line--two" />
      </div>
      <div className="intro-brand" aria-label="ICON"><span className="intro-logo-piece intro-logo-piece--one"><img src={logo} alt="" /></span><span className="intro-logo-piece intro-logo-piece--two"><img src={logo} alt="" /></span><span className="intro-logo-piece intro-logo-piece--three"><img src={logo} alt="" /></span><span className="intro-logo-piece intro-logo-piece--four"><img src={logo} alt="" /></span></div>
      <p className="intro-tagline">Your Next Phone Starts Here.</p>
      <div className="intro-progress" aria-hidden="true"><span /></div>
    </div>
    <div className="intro-caption" aria-hidden="true">MOBILE SERVICES <span>✦</span> ICON.EG</div>
  </div>
}
