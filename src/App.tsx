import { useCallback, useEffect, useRef, useState } from 'react'
import { Login } from './auth'
import { request } from './api'
import { PublicRequest, Settings } from './forms'
import { PublicIntro } from './PublicIntro'
import { CustomersPage, Dashboard, ModulePage } from './pages'
import { PriceReferencesPage } from './handoff'
import { Icon, tr, fieldLabel } from './ui'
import { PublicDevicePage } from './qr'
import type { Lang, Role, View } from './ui'
import { viewName } from './data'
const logo = '/e22af566-e4e0-408c-bee9-992c350b6cb7.png'
import './design-system.css'

type User = { name: string; role: Role }
const groups: { ar: string; en: string; views: View[] }[] = [
  { ar: 'العمليات اليومية', en: 'WORKSPACE', views: ['dashboard', 'inventory', 'requests'] },
  { ar: 'الشؤون المالية', en: 'FINANCE', views: ['sales', 'commissions', 'expenses', 'financials', 'credit', 'money', 'transfers', 'prices'] },
  { ar: 'إدارة مساحة العمل', en: 'ADMINISTRATION', views: ['employees', 'customers', 'settings'] },
]
const ownerOnly: View[] = ['sales', 'commissions', 'expenses', 'financials', 'employees', 'credit', 'money', 'transfers', 'prices']

function roleFromToken(token: string): Role {
  try {
    const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')))
    return (payload.role || payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role']) === 'Owner' ? 'Owner' : 'Employee'
  } catch { return 'Employee' }
}

function readUser(): User | null {
  try {
    const token = sessionStorage.getItem('icon_token')
    const stored = JSON.parse(sessionStorage.getItem('icon_user') || 'null')
    const expiresAt = Number(sessionStorage.getItem('icon_expires_at') || 0)
    if (expiresAt > 0 && expiresAt <= Date.now()) { sessionStorage.clear(); return null }
    if (!token || !stored || typeof stored.name !== 'string') return null
    if (token === 'demo-local' && !import.meta.env.DEV) return null
    return { name: stored.name, role: stored.role === 'Owner' ? 'Owner' : 'Employee' }
  } catch { return null }
}

function App() {
  const [lang, setLang] = useState<Lang>(() => localStorage.getItem('icon_lang') === 'en' ? 'en' : 'ar')
  const [showPublicIntro, setShowPublicIntro] = useState(() => new URLSearchParams(location.search).has('public'))
  const finishPublicIntro = useCallback(() => setShowPublicIntro(false), [])
  const [view, setView] = useState<View>('dashboard')
  const [user, setUser] = useState<User | null>(readUser)
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuRef = useRef<HTMLButtonElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const viewRef = useRef<View>('dashboard')
  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.lang = lang
    localStorage.setItem('icon_lang', lang)
  }, [lang])
    useEffect(() => { document.title = `${viewName(view, lang)} · TEMO` }, [view, lang])
  useEffect(() => {
    viewRef.current = view
    if (!history.state?.iconView) history.replaceState({ iconView: true, view }, '', location.href)
  }, [view])
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const next = event.state?.iconView && event.state.view ? event.state.view as View : null
      if (next && (user?.role === 'Owner' || !ownerOnly.includes(next))) {
        setView(next)
        setMobileOpen(false)
        return
      }
      const leave = window.confirm(tr(lang, 'ستغادر مساحة العمل. هل تريد المتابعة؟', 'You are about to leave the workspace. Continue?'))
      if (!leave) {
        history.pushState({ iconView: true, view: viewRef.current }, '', location.href)
        return
      }
      viewRef.current = 'dashboard'
    }
    window.addEventListener('popstate', onPopState)
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (viewRef.current !== 'dashboard') return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [lang, user])
  if (new URLSearchParams(location.search).has('device')) return <PublicDevicePage lang={lang} setLang={setLang}/>
  useEffect(() => {
    if (!mobileOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const first = sidebarRef.current?.querySelector<HTMLButtonElement>('button')
    first?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMobileOpen(false); menuRef.current?.focus() }
      if (event.key !== 'Tab') return
      const buttons = sidebarRef.current?.querySelectorAll<HTMLButtonElement>('button')
      if (!buttons?.length) return
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); last.focus() }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); buttons[0].focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKey) }
  }, [mobileOpen])

  const login = async (username: string, password: string) => {
    const data = await request<{ accessToken: string; expiresAt?: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ userName: username, password }) })
    if (typeof data?.accessToken !== 'string' || !data.accessToken) throw new Error(tr(lang, 'لم يرجع السيرفر جلسة صالحة. حاول مجددًا.', 'The server did not return a valid session. Please try again.'))
    const current: User = { name: username, role: roleFromToken(data.accessToken) }
    sessionStorage.setItem('icon_token', data.accessToken)
    sessionStorage.setItem('icon_user', JSON.stringify(current))
    const tokenPayload = (() => { try { const encoded = data.accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '='))) } catch { return {} } })()
    const expiry = data.expiresAt ? Date.parse(data.expiresAt) : Number(tokenPayload.exp || 0) * 1000
    if (Number.isFinite(expiry) && expiry > Date.now()) sessionStorage.setItem('icon_expires_at', String(expiry))
    setUser(current)
  }
  const navigate = (next: View) => {
    if (user?.role !== 'Owner' && ownerOnly.includes(next)) return
    if (next === viewRef.current) return
    viewRef.current = next
    history.pushState({ iconView: true, view: next }, '', location.href)
    setView(next); setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (mobileOpen) menuRef.current?.focus()
  }
  const signOut = () => {
    sessionStorage.removeItem('icon_token'); sessionStorage.removeItem('icon_user'); sessionStorage.removeItem('icon_expires_at')
    setUser(null); setView('dashboard'); setMobileOpen(false)
  }
  useEffect(() => {
    if (!user) return
    const expiresAt = Number(sessionStorage.getItem('icon_expires_at') || 0)
    if (!expiresAt) return
    const timer = window.setTimeout(signOut, Math.max(0, expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [user])
  if (new URLSearchParams(location.search).has('public')) return showPublicIntro ? <PublicIntro lang={lang} onComplete={finishPublicIntro}/> : <PublicRequest lang={lang} setLang={setLang}/>
  if (!user) return <Login lang={lang} setLang={setLang} onLogin={login}/>

  return <div className="app">
    <a className="skip-link" href="#main-content">{tr(lang, 'انتقل إلى المحتوى', 'Skip to content')}</a>
    {mobileOpen && <button className="sidebar-overlay" onClick={() => { setMobileOpen(false); menuRef.current?.focus() }} aria-label={tr(lang, 'إغلاق القائمة', 'Close navigation')} tabIndex={-1}/>}
    <aside ref={sidebarRef} id="workspace-navigation" className={`sidebar${mobileOpen ? ' is-open' : ''}`}>
      <div className="sidebar-top"><button className="brand" aria-label={tr(lang, 'TEMO — نظرة عامة', 'TEMO — Overview')} onClick={() => navigate('dashboard')}><img src={logo} alt="TEMO mobile services"/></button><button className="icon-button mobile-close" aria-label={tr(lang, 'إغلاق القائمة', 'Close navigation')} onClick={() => { setMobileOpen(false); menuRef.current?.focus() }}><Icon name="close"/></button></div>
      <div className="workspace"><span className="workspace-emblem"><Icon name="inventory" size={18}/></span><div><strong>TEMO Store</strong><small>{tr(lang, 'مساحة عمل المتجر', 'Retail workspace')}</small></div><span className="workspace-indicator"/></div>
      <nav aria-label={tr(lang, 'التنقل الرئيسي', 'Main navigation')}>{groups.map(group => {
        const allowed = group.views.filter(item => user.role === 'Owner' || !ownerOnly.includes(item))
        return allowed.length ? <div className="nav-group" key={group.en}><p className="nav-label">{tr(lang, group.ar, group.en)}</p>{allowed.map(item => <button className={`nav-item${view === item ? ' active' : ''}`} aria-current={view === item ? 'page' : undefined} key={item} onClick={() => navigate(item)}><span className="nav-icon"><Icon name={item}/></span><span>{viewName(item, lang)}</span>{view === item && <span className="nav-active-dot"/>}</button>)}</div> : null
      })}</nav>
      <div className="sidebar-footer"><div className="sidebar-note"><Icon name="shield" size={17}/><div><strong>{tr(lang, 'شغلك، تحت السيطرة', 'Your store, in focus')}</strong><p>{tr(lang, 'مساحة واحدة لكل تفاصيل متجرك', 'One place for your daily operations')}</p></div></div><div className="sidebar-profile"><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{fieldLabel(user.role, lang)}</small></div><button className="icon-button" onClick={signOut} aria-label={tr(lang, 'تسجيل الخروج', 'Sign out')} title={tr(lang, 'تسجيل الخروج', 'Sign out')}><Icon name="logout" size={17}/></button></div></div>
    </aside>
    <div className="content">
      <header className="topbar"><div className="header-location"><button ref={menuRef} className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-expanded={mobileOpen} aria-controls="workspace-navigation" aria-label={tr(lang, 'فتح القائمة', 'Open navigation')}><Icon name="menu"/></button><div className="breadcrumb"><span>ICON.EG</span><span className="breadcrumb-divider">/</span><strong>{viewName(view, lang)}</strong></div></div><div className="header-actions"><span className="header-workspace"><span className="status-dot"/>{tr(lang, 'مساحة عمل المتجر', 'Store workspace')}</span><button className="language-button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}><Icon name="globe" size={16}/>{lang === 'ar' ? 'EN' : 'عربي'}</button><span className="header-divider"/><button className="user-chip" onClick={() => navigate('settings')} aria-label={tr(lang, 'إعدادات الحساب', 'Account settings')}><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><span>{user.name}</span></button></div></header>
      <main className="page" id="main-content" key={view}>
        {view === 'dashboard' ? <Dashboard lang={lang} role={user.role} setView={navigate}/> : view === 'settings' ? <Settings lang={lang} setLang={setLang} role={user.role}/> : view === 'customers' ? <CustomersPage lang={lang}/> : view === 'prices' ? <PriceReferencesPage lang={lang}/> : <ModulePage path={view} lang={lang} role={user.role}/>} 
      </main>
    </div>
  </div>
}
export default App
