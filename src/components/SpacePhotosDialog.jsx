import { useId, useState } from 'react'
import { deleteSpaceImage, uploadSpaceImages } from '../api/roomit'
import { useLanguage } from '../i18n/language'
import { savePhotos } from '../lib/imageFiles'
import BranchImagesField from './BranchImagesField'
import { Notice } from './ui'

export default function SpacePhotosDialog({ branchId, space, accessToken, onChange, onSaved, onClose }) {
  const { t } = useLanguage()
  const headingId = useId()
  const [files, setFiles] = useState([])
  const [removed, setRemoved] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const photos = space.images ?? []

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await savePhotos({
      photos, removed, files,
      remove: (imageId) => deleteSpaceImage(branchId, space.id, imageId, accessToken),
      upload: (images) => uploadSpaceImages(branchId, space.id, images, accessToken),
    })
    onChange({ ...space, images: result.photos })
    if (!result.error) {
      onSaved()
      return
    }
    setRemoved((previous) => previous.filter((url) => result.photos.includes(url)))
    setError(result.error)
    setBusy(false)
  }

  return <dialog className="account-dialog photo-dialog" aria-labelledby={headingId} ref={(element) => { if (element && !element.open) element.showModal() }}
    onClose={onClose} onCancel={(event) => { if (busy && event.target === event.currentTarget) event.preventDefault() }}>
    <form onSubmit={submit} aria-busy={busy}>
      <h2 id={headingId}>{t('{name} 사진', { name: space.name })}</h2>
      <fieldset disabled={busy}>
        <BranchImagesField label={t('공간 사진')} files={files} onChange={setFiles}
          savedPhotos={photos.filter((url) => !removed.includes(url))} onRemoveSaved={(url) => setRemoved((previous) => [...previous, url])} />
      </fieldset>
      {error && <Notice error>{error}</Notice>}
      <div className="action-row">
        <button type="button" className="button secondary" disabled={busy} onClick={onClose}>{t('취소')}</button>
        <button type="submit" className="button" disabled={busy || (!files.length && !removed.length)}>{busy ? t('저장 중…') : t('저장')}</button>
      </div>
    </form>
  </dialog>
}
