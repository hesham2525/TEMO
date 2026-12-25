import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Feedback, Field, Icon, PasswordInput, tr } from './ui'
import type { Lang } from './ui'
const logo = '/e22af566-e4e0-408c-bee9-992c350b6cb7.png'

export function Login({ lang, setLang, onLogin }: { lang: Lang; setLang: (lang: Lang) => void; onLogin: (username: string, password: string) => Promise<void> }) {
  const [user, setUser] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (pending.current) return
    pending.current = true; setError(''); setBusy(true)
    try { await onLogin(user, password) }
    catch (err) { setError(err instanceof Error ? err.message : tr(lang, 'تعذر تسجيل الدخول. تحقق من بياناتك.', 'Unable to sign in. Check your credentials.')) }
    finally { pending.current = false; setBusy(false) }
  }
  return <main className="auth-page">
    <section className="auth-content"><div className="auth-content-top"><span className="muted">{tr(lang, 'مساحة عمل الفريق', 'Team workspace')}</span><button className="secondary" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}><Icon name="globe"/>{lang === 'ar' ? 'English' : 'العربية'}</button></div><div className="auth-card"><a className="auth-brand auth-login-brand" href="/" aria-label="ICON.EG"><img src={logo} alt="ICON mobile services"/></a><p className="eyebrow">{tr(lang, 'أهلًا بعودتك', 'WELCOME BACK')}</p><h2>{tr(lang, 'تسجيل الدخول', 'Sign in to your workspace')}</h2><p className="page-description">{tr(lang, 'أدخل بيانات حسابك لمتابعة العمل في ICON.EG.', 'Enter your account details to continue with ICON.EG.')}</p><form onSubmit={submit} className="auth-form"><Field label={tr(lang, 'اسم المستخدم', 'Username')} hint={tr(lang, 'استخدم اسم المستخدم الخاص بحسابك.', 'Use your account username.')}><input required value={user} onChange={e => setUser(e.target.value)} autoComplete="username" placeholder={tr(lang, 'اسم المستخدم', 'Your username')} dir="auto"/></Field><Field label={tr(lang, 'كلمة المرور', 'Password')}><PasswordInput required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••••••"/></Field><Feedback message={error}/><button className="primary full" disabled={busy}>{busy ? tr(lang, 'جارٍ تسجيل الدخول…', 'Signing in…') : tr(lang, 'تسجيل الدخول', 'Sign in')}<span className="directional"><Icon name="arrow"/></span></button></form><p className="auth-security"><Icon name="shield" size={15}/>{tr(lang, 'وصول آمن للمالك وفريق العمل', 'Secure access for owners and their teams')}</p></div><footer className="auth-footer">TEMO <span>·</span> {tr(lang, 'كل تفاصيل متجرك، في مكان واحد.', 'Your store, in focus.')}</footer></section>
  </main>
}
