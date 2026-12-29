import { useState } from 'react'
import { useLanguage } from '../i18n/language'
import BranchPhoto from './BranchPhoto'
import { Icon } from './ui'
import './PhotoViewer.css'

export default function PhotoViewer({ photos, start = 0, title, onClose }) {
  const { t } = useLanguage()
  const [index, setIndex] = useState(start)
  const many = photos.length > 1
  const move = (step) => setIndex((current) => (current + step + photos.length) % photos.length)

  return <dialog className="photo-viewer" aria-label={t('{name} 사진', { name: title })} onClose={onClose}
    ref={(element) => { if (element && !element.open) element.showModal() }}
    onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}
    onKeyDown={(event) => {
      if (many && event.key === 'ArrowLeft') move(-1)
      if (many && event.key === 'ArrowRight') move(1)
    }}>
    <header><strong>{title}</strong><span aria-live="polite">{index + 1} / {photos.length}</span>
      <button type="button" aria-label={t('닫기')} onClick={(event) => event.currentTarget.closest('dialog').close()}>×</button></header>
    <BranchPhoto key={index} src={photos[index]} alt={t('사진 {number}', { number: index + 1 })} />
    {many && <>
      <button type="button" className="viewer-previous" aria-label={t('이전 사진')} onClick={() => move(-1)}><Icon name="chevron" size={24} /></button>
      <button type="button" className="viewer-next" aria-label={t('다음 사진')} onClick={() => move(1)}><Icon name="chevron" size={24} /></button>
    </>}
  </dialog>
}
