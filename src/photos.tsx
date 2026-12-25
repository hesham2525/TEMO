/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from 'react'
import { request } from './api'
import { Feedback, Icon, Modal, formatValue, tr } from './ui'
import type { Lang, Row } from './ui'

type Photo = { id: string; productId: string; secureUrl: string; position: number; createdAtUtc: string }
const base = (id: string) => `/api/products/${encodeURIComponent(id)}/photos`
export async function readPhotos(id: string): Promise<Photo[]> {
  const result = await request<Photo[]>(base(id))
  if (!Array.isArray(result)) throw new Error('Invalid photo response')
  return result.slice().sort((a, b) => a.position - b.position)
}
export async function sendPhoto(id: string, file: File, photoId?: string) {
  const body = new FormData(); body.append('file', file)
  return request(`${base(id)}${photoId ? `/${encodeURIComponent(photoId)}` : ''}`, { method: photoId ? 'PUT' : 'POST', body })
}
export function publicPhotoUrls(photos: unknown): string[] {
  if (!Array.isArray(photos)) return []
  const validUrl = (url: unknown): url is string => { if (typeof url !== 'string' || !url.trim()) return false; if (/^\/(?![/\\])/.test(url)) return true; try { return new URL(url).protocol === 'https:' } catch { return false } }
  const safe = photos.filter((p): p is Photo => !!p && typeof p === 'object').slice().sort((a, b) => Number(a.position) - Number(b.position)).map(p => p.secureUrl).filter(validUrl)
  return [...new Set(safe)].slice(0, 2)
}
function fileError(file: File, lang: Lang) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return tr(lang, 'اختر صورة JPEG أو PNG أو WebP.', 'Choose a JPEG, PNG or WebP image.')
  if (file.size > 5 * 1024 * 1024) return tr(lang, 'حجم الصورة يجب ألا يتجاوز 5 MB.', 'Each image must be 5 MB or smaller.')
  return ''
}
export function PhotoPicker({ files, setFiles, lang }: { files: File[]; setFiles: (files: File[]) => void; lang: Lang }) {
  const [error, setError] = useState('')
  const [urls, setUrls] = useState<string[]>([])
  // Object URLs must be created and revoked with the selected files.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { const next = files.map(file => URL.createObjectURL(file)); setUrls(next); return () => next.forEach(URL.revokeObjectURL) }, [files])
  return <div className="photo-picker">
    <p className="photo-picker-hint">{tr(lang, 'أضف صورًا واضحة للهاتف — اختيارية', 'Add clear photos of the phone — optional')}</p>
    <div className="photo-slots">{[0, 1].map(index => <div className={`photo-slot${urls[index] ? ' has-photo' : ''}`} key={index}>
      {urls[index] ? <><img src={urls[index]} alt={tr(lang, `معاينة الصورة ${index + 1}`, `Photo ${index + 1} preview`)}/><div className="photo-slot-overlay"><span>{index === 0 ? tr(lang, 'الصورة الرئيسية', 'Main photo') : tr(lang, 'الصورة الثانية', 'Second photo')}</span><button type="button" aria-label={tr(lang, `إزالة الصورة ${index + 1}`, `Remove photo ${index + 1}`)} onClick={() => setFiles(files.filter((_, i) => i !== index))}><Icon name="trash" size={16}/></button></div></> : <label className="photo-slot-label"><input type="file" accept="image/jpeg,image/png,image/webp" aria-label={index === 0 ? tr(lang, 'إضافة الصورة الرئيسية', 'Add main photo') : tr(lang, 'إضافة الصورة الثانية', 'Add second photo')} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; const problem = fileError(file, lang); if (problem) { setError(problem); return } setError(''); setFiles([...files, file]) }}/><span className="photo-slot-icon"><Icon name="plus" size={21}/></span><strong>{index === 0 ? tr(lang, 'الصورة الرئيسية', 'Main photo') : tr(lang, 'الصورة الثانية', 'Second photo')}</strong><small>{tr(lang, 'اضغط لإضافة صورة', 'Click to add a photo')}</small></label>}
    </div>)}</div>
    <p className="photo-picker-format">JPEG, PNG, WebP · {tr(lang, 'حتى 5 MB للصورة', 'up to 5 MB per photo')}</p>
    {error && <Feedback tone="error" message={error}/>}
  </div>
}
export function PhotoGallery({ photos, lang }: { photos: unknown; lang: Lang }) {
  const urls = publicPhotoUrls(photos)
  const [failed, setFailed] = useState<string[]>([])
  const [current, setCurrent] = useState<string | null>(null)
  const usable = urls.filter(url => !failed.includes(url))
  const hide = (url: string) => { setFailed(prev => [...prev, url]); if (current === url) setCurrent(null) }
  return <><button type="button" className="photo-thumb" aria-label={tr(lang, 'عرض صور الجهاز', 'View device photos')} disabled={!usable.length} onClick={() => setCurrent(usable[0])}>{usable[0] ? <img src={usable[0]} alt="" onError={() => hide(usable[0])}/> : <Icon name="inventory" size={22}/>}</button>{current && <Modal title={tr(lang, 'صور الجهاز', 'Device photos')} onClose={() => setCurrent(null)}><div className="photo-gallery"><img src={current} alt={tr(lang, 'صورة الجهاز', 'Device photo')} onError={() => hide(current)}/>{usable.length > 1 && <div className="photo-gallery-tabs">{usable.map((url, index) => <button type="button" key={url} className={current === url ? 'primary' : 'secondary'} onClick={() => setCurrent(url)}>{index + 1}</button>)}</div>}</div></Modal>}</>
}
export function ProductPhoto({ id, lang }: { id: string; lang: Lang }) {
  const [photos, setPhotos] = useState<Photo[]>([])
  useEffect(() => { if (!id) return; let active = true; readPhotos(id).then(value => { if (active) setPhotos(value) }).catch(() => undefined); return () => { active = false } }, [id])
  return <PhotoGallery photos={photos} lang={lang}/>
}
export function PhotoManager({ id, lang, onClose, initialMessage }: { id: string; lang: Lang; onClose: () => void; initialMessage?: string }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [error, setError] = useState(initialMessage || '')
  const [busy, setBusy] = useState(false)
  const [needsRefresh, setNeedsRefresh] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const refresh = async () => { setBusy(true); try { setPhotos(await readPhotos(id)); setNeedsRefresh(false) } catch { setNeedsRefresh(true); setError(tr(lang, 'تعذر تحديث الصور. حاول التحديث قبل أي تعديل.', 'Could not refresh photos. Refresh before making changes.')) } finally { setBusy(false) } }
  useEffect(() => { let active = true; readPhotos(id).then(value => { if (active) { setPhotos(value); setNeedsRefresh(false) } }).catch(() => { if (active) { setNeedsRefresh(true); setError(tr(lang, 'تعذر تحديث الصور. حاول التحديث قبل أي تعديل.', 'Could not refresh photos. Refresh before making changes.')) } }); return () => { active = false } }, [id, lang])
  const mutate = async (work: () => Promise<unknown>) => { setBusy(true); setError(''); try { await work() } catch (e) { setError(`${e instanceof Error ? e.message : ''} ${tr(lang, 'راجع الصور المحدثة قبل المحاولة مجددًا.', 'Review the refreshed photos before trying again.')}`) } finally { try { setPhotos(await readPhotos(id)); setNeedsRefresh(false) } catch { setNeedsRefresh(true); setError(tr(lang, 'تعذر تحديث الصور. حدّث القائمة قبل المحاولة مجددًا.', 'Could not refresh photos. Refresh the list before trying again.')) } setBusy(false) } }
  const choose = (file: File | undefined, photoId?: string) => { if (!file) return; const problem = fileError(file, lang); if (problem) { setError(problem); return } void mutate(() => sendPhoto(id, file, photoId)) }
  return <Modal title={tr(lang, 'إدارة صور الجهاز', 'Manage device photos')} onClose={onClose} busy={busy} wide><div className="photo-manager">{error && <Feedback tone="error" message={error}/>}<button type="button" className="secondary" disabled={busy} onClick={() => void refresh()}><Icon name="refresh"/>{tr(lang, 'تحديث الصور', 'Refresh photos')}</button>{!photos ? <p role="status">{needsRefresh ? tr(lang, 'الصور غير متاحة. استخدم زر التحديث للمحاولة مجددًا.', 'Photos are unavailable. Use refresh to try again.') : tr(lang, 'جارٍ تحميل الصور…', 'Loading photos…')}</p> : <><div className="photo-manager-grid">{photos.map((photo, i) => <div className="photo-manager-card" key={photo.id}><PhotoGallery photos={[photo]} lang={lang}/><strong>{i === 0 ? tr(lang, 'الصورة الرئيسية', 'Main photo') : tr(lang, 'الصورة الثانية', 'Second photo')}</strong><label className="secondary photo-file-button">{tr(lang, 'استبدال الصورة', 'Replace photo')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || needsRefresh} onChange={e => { choose(e.target.files?.[0], photo.id); e.target.value = '' }}/></label><button type="button" className="secondary" disabled={busy || needsRefresh} onClick={() => setConfirmDelete(photo.id)}>{tr(lang, 'حذف الصورة', 'Delete photo')}</button>{confirmDelete === photo.id && <div><p>{tr(lang, 'هل تريد حذف هذه الصورة؟', 'Delete this photo?')}</p><button type="button" className="danger" disabled={busy} onClick={() => { setConfirmDelete(null); void mutate(() => request(`${base(id)}/${encodeURIComponent(photo.id)}`, { method: 'DELETE' })) }}>{tr(lang, 'تأكيد الحذف', 'Confirm delete')}</button><button type="button" className="secondary" onClick={() => setConfirmDelete(null)}>{tr(lang, 'رجوع', 'Back')}</button></div>}</div>)}</div>{photos.length < 2 && <label className="secondary photo-file-button">{tr(lang, 'إضافة صورة', 'Add photo')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || needsRefresh} onChange={e => { choose(e.target.files?.[0]); e.target.value = '' }}/></label>}</>}</div></Modal>
}
export function PublicMatchCard({ match, lang }: { match: Row; lang: Lang }) {
  const [open, setOpen] = useState(false)
  const details = [
    ['productId', 'كود الهاتف', 'Phone ID'], ['brand', 'العلامة التجارية', 'Brand'],
    ['model', 'الموديل', 'Model'], ['sellingPrice', 'السعر', 'Price'],
    ['condition', 'الحالة', 'Condition'], ['storageGB', 'المساحة', 'Storage'],
    ['batteryHealth', 'البطارية', 'Battery'], ['color', 'اللون', 'Color'],
  ].filter(([key]) => match[key] != null && match[key] !== '')
    .map(([key, ar, en]) => `${tr(lang, ar, en)}: ${formatValue(match[key], key, lang)}`)
  const message = [tr(lang, 'مرحباً، أريد الاستفسار عن هذا الهاتف:', 'Hello, I would like to ask about this phone:'), ...details].join('\n')
  return <article className="public-match-card"><PhotoGallery photos={match.photos} lang={lang}/><div><strong>{[match.brand, match.model].filter(Boolean).join(' ')}</strong><p>{formatValue(match.sellingPrice, 'sellingPrice', lang)}</p><button type="button" className="secondary" onClick={() => setOpen(true)}>{tr(lang, 'تفاصيل الهاتف', 'Phone details')}</button><div className="public-match-contact"><a className="public-match-whatsapp" href={`https://wa.me/201012750953?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={16}/>{tr(lang, 'واتساب', 'WhatsApp')}</a><a className="public-match-call" href="tel:+201012750953"><Icon name="phone" size={16}/>{tr(lang, 'اتصال', 'Call')}</a></div></div>{open && <Modal title={[match.brand, match.model].filter(Boolean).join(' ')} onClose={() => setOpen(false)}><div className="public-match-detail"><PhotoGallery photos={match.photos} lang={lang}/><dl>{['productId', 'sellingPrice', 'condition', 'storageGB', 'batteryHealth', 'color'].filter(key => match[key] != null).map(key => <div key={key}><dt>{tr(lang, ({productId:'كود الهاتف',sellingPrice:'السعر',condition:'الحالة',storageGB:'المساحة',batteryHealth:'البطارية',color:'اللون'} as Record<string,string>)[key], ({productId:'Phone ID',sellingPrice:'Price',condition:'Condition',storageGB:'Storage',batteryHealth:'Battery',color:'Color'} as Record<string,string>)[key])}</dt><dd><bdi>{formatValue(match[key], key, lang)}</bdi></dd></div>)}</dl></div></Modal>}</article>
}
