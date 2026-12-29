import { useRef, useState } from 'react'
import { useLanguage } from '../i18n/language'
import BranchPhoto from './BranchPhoto'
import PhotoViewer from './PhotoViewer'
import { Icon } from './ui'

export default function PhotoGallery({ photos, name }) {
  const { t } = useLanguage()
  const track = useRef(null)
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(null)
  if (!photos.length) return <div className="gallery"><BranchPhoto alt={name} /></div>

  function move(step) {
    const element = track.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollTo({ left: (index + step) * element.clientWidth, behavior: reduced ? 'auto' : 'smooth' })
  }

  return <>
    <div className="gallery">
      <div className="gallery-track" ref={track} onScroll={({ currentTarget }) => setIndex(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))}>
        {photos.map((src, item) => <button type="button" key={src} tabIndex={item === index ? undefined : -1}
          aria-label={t('사진 {number} 크게 보기', { number: item + 1 })} onClick={() => setOpen(item)}>
          <BranchPhoto src={src} alt={t('{space} 공간 사진 {number}', { space: name, number: item + 1 })} loading={item ? 'lazy' : undefined} /></button>)}
      </div>
      {photos.length > 1 && <>
        <button type="button" className="gallery-move previous" aria-label={t('이전 사진')} disabled={index === 0} onClick={() => move(-1)}><Icon name="chevron" size={22} /></button>
        <button type="button" className="gallery-move next" aria-label={t('다음 사진')} disabled={index === photos.length - 1} onClick={() => move(1)}><Icon name="chevron" size={22} /></button>
        <span className="gallery-count">{index + 1} / {photos.length}</span>
      </>}
    </div>
    {open !== null && <PhotoViewer photos={photos} start={open} title={name} onClose={() => setOpen(null)} />}
  </>
}
