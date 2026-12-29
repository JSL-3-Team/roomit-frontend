import { useId, useRef, useState } from 'react'
import { createSpace, deleteSpace, updateSpace } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { won } from '../lib/format'
import { toast } from '../lib/toast'
import ConfirmButton from './ConfirmButton'
import SpacePhotosDialog from './SpacePhotosDialog'
import { Notice } from './ui'

function SpaceDialog({ branchId, space, auth, onSave, onClose }) {
  const { t } = useLanguage()
  const headingId = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const body = { name: fields.get('name').trim(), capacity: Number(fields.get('capacity')), priceHour: Number(fields.get('priceHour')) }
    setBusy(true)
    setError('')
    try {
      onSave(space ? await updateSpace(branchId, space.id, { ...body, status: space.status }, auth)
        : await createSpace(branchId, body, auth))
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  return <dialog className="account-dialog" aria-labelledby={headingId} ref={(element) => { if (element && !element.open) element.showModal() }}
    onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault() }}>
    <form onSubmit={submit} aria-busy={busy}>
      <h2 id={headingId}>{space ? t('공간 수정') : t('새 공간 등록')}</h2>
      <fieldset disabled={busy}>
        <label>{t('공간 이름')}<input name="name" required maxLength={100} defaultValue={space?.name} /></label>
        <div className="field-pair">
          <label>{t('시간당 요금 (원)')}<input name="priceHour" type="number" min={1} max={Number.MAX_SAFE_INTEGER} required defaultValue={space?.priceHour} /></label>
          <label>{t('최대 인원')}<input name="capacity" type="number" min={1} max={2147483647} required defaultValue={space?.capacity} /></label>
        </div>
      </fieldset>
      {error && <Notice error>{error}</Notice>}
      <div className="action-row">
        <button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('취소')}</button>
        <button type="submit" className="button" disabled={busy}>{busy ? t('저장 중…') : t('저장')}</button>
      </div>
    </form>
  </dialog>
}

export default function BranchSpaces({ branchId, auth, setup }) {
  const { locale, t } = useLanguage()
  const [editing, setEditing] = useState(null)
  const [photoSpaceId, setPhotoSpaceId] = useState(null)
  const [togglingId, setTogglingId] = useState(null)
  const toggling = useRef(false)
  const { spaces = [], saveSpace, removeSpace } = setup
  const photoSpace = spaces.find((space) => space.id === photoSpaceId)

  async function toggle(space) {
    if (toggling.current) return
    toggling.current = true
    setTogglingId(space.id)
    const { name, capacity, priceHour } = space
    const status = space.status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE'
    try {
      saveSpace(await updateSpace(branchId, space.id, { name, capacity, priceHour, status }, auth))
    } catch (error) {
      toast(error.message, { error: true })
    } finally {
      toggling.current = false
      setTogglingId(null)
    }
  }

  return <section className="console-panel">
    <div className="console-panel-head">
      <div><h2>{t('공간·요금')}</h2><p>{t('손님이 예약할 수 있는 방과 시간당 요금이에요.')}</p></div>
      <button type="button" className="button small" onClick={() => setEditing({})}>{t('공간 추가')}</button>
    </div>
    {spaces.length ? <table className="console-table">
      <thead><tr><th>{t('공간 이름')}</th><th>{t('최대 인원')}</th><th>{t('시간당 요금')}</th><th>{t('예약 받기')}</th><th><span className="sr-only">{t('수정')}</span></th></tr></thead>
      <tbody>{spaces.map((space) => <tr key={space.id}>
        <td data-main><strong>{space.name}</strong></td>
        <td data-label={t('최대 인원')}>{t('{count}명', { count: space.capacity })}</td>
        <td data-label={t('시간당 요금')}>{won(space.priceHour, locale)}</td>
        <td data-label={t('예약 받기')}><button type="button" role="switch" className="switch" aria-checked={space.status === 'AVAILABLE'}
          aria-label={t('{name} 예약 받기', { name: space.name })} disabled={togglingId === space.id} onClick={() => toggle(space)} /></td>
        <td data-action><button type="button" className="button small secondary" aria-label={t('{name} 사진', { name: space.name })}
          onClick={() => setPhotoSpaceId(space.id)}>{t('사진 {count}장', { count: space.images?.length ?? 0 })}</button><button type="button" className="button small secondary" aria-label={t('{name} 수정', { name: space.name })}
          onClick={() => setEditing({ space })}>{t('수정')}</button><ConfirmButton label="삭제" title="공간 삭제" ariaLabel={t('{name} 삭제', { name: space.name })}
          description={t("'{name}' 공간을 삭제할까요? 남은 예약이 있으면 삭제할 수 없어요.", { name: space.name })} action={async () => {
            await deleteSpace(branchId, space.id, auth.accessToken)
            removeSpace(space.id)
            toast('공간을 삭제했어요.')
          }} /></td>
      </tr>)}</tbody>
    </table> : <div className="console-empty"><strong>{t('등록된 공간이 없어요.')}</strong><p>{t('공간을 추가해야 예약을 받을 수 있어요.')}</p></div>}
    {photoSpace && <SpacePhotosDialog branchId={branchId} space={photoSpace} accessToken={auth.accessToken} onChange={saveSpace}
      onClose={() => setPhotoSpaceId(null)} onSaved={() => {
        setPhotoSpaceId(null)
        toast('공간 사진을 저장했어요.')
      }} />}
    {editing && <SpaceDialog branchId={branchId} space={editing.space} auth={auth} onClose={() => setEditing(null)} onSave={(space) => {
      saveSpace(space)
      toast(editing.space ? '공간을 수정했어요.' : '공간을 등록했어요.')
      setEditing(null)
    }} />}
  </section>
}
