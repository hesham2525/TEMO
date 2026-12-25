import { cairoToday, tr } from './ui'

const API_BASE = import.meta.env.DEV ? '/backend' : (import.meta.env.VITE_API_BASE_URL || 'https://temo.runasp.net').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  details: unknown
  constructor(status: number, message: string, details: unknown = null) { super(message); this.status = status; this.details = details }
}

export async function request<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem('icon_token')
  const lang = document.documentElement.lang === 'en' ? 'en' : 'ar'
  const anonymous = path === '/api/auth/login' || path === '/api/public/customer-requests'
  if (path.startsWith('/api/requests/')) path = path.replace('/api/requests/', '/api/customer-requests/')
  if (path.split('?')[0] === '/api/financials/overview' && (!options.method || options.method === 'GET')) {
    const [pathname, query] = path.split('?')
    const params = new URLSearchParams(query)
    const hasStart = [...params.keys()].some(key => key.toLowerCase() === 'startdate')
    const hasEnd = [...params.keys()].some(key => key.toLowerCase() === 'enddate')
    if (!hasStart && !hasEnd) { params.set('startDate', cairoToday()); params.set('endDate', cairoToday()) }
    path = `${pathname}?${params}`
  }
  if (import.meta.env.DEV && token === 'demo-local' && path !== '/api/auth/login') {
    if (options.method && options.method !== 'GET') return { demo: true } as T
    if (path.includes('/financials/')) return {} as T
    return { items: [], totalCount: 0, pageNumber: 1, pageSize: 20 } as T
  }
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 20_000)
  try {
    const response = await fetch(`${API_BASE}${path}`, { ...options, signal: controller.signal, headers: { Accept: 'application/json', ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(!anonymous && token && token !== 'demo-local' ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } })
    const raw = response.status === 204 ? null : await response.json().catch(() => null)
    if (response.status === 401 && !anonymous && token) { sessionStorage.removeItem('icon_token'); sessionStorage.removeItem('icon_user'); window.location.reload() }
    if (!response.ok) {
      const validation = raw?.errors && typeof raw.errors === 'object' ? Object.values(raw.errors).flat().join(' · ') : ''
      const message = validation || raw?.detail || raw?.message || (response.status === 401 ? tr(lang, 'بيانات الدخول غير صحيحة أو الحساب موقوف أو مقفل مؤقتًا.', 'Invalid credentials, or the account is disabled or temporarily locked.') : raw?.title || (response.status === 403 ? tr(lang, 'ليس لديك صلاحية لهذا الإجراء.', 'You do not have permission for this action.') : response.status === 429 ? tr(lang, 'محاولات كثيرة. حاول بعد قليل.', 'Too many attempts. Please try again shortly.') : tr(lang, `فشل الطلب (${response.status})`, `Request failed (${response.status})`)))
      throw new ApiError(response.status, message, raw)
    }
    return raw as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new ApiError(408, tr(lang, 'انتهت مهلة الاتصال. تحقق من اتصالك وحاول مجددًا.', 'The request timed out. Check your connection and try again.'))
    if (error instanceof TypeError) throw new ApiError(0, tr(lang, 'تعذر الاتصال بالخدمة. تحقق من اتصالك بالإنترنت وحاول مجددًا.', 'Unable to connect. Check your internet connection and try again.'))
    throw error
  } finally { window.clearTimeout(timer) }
}
