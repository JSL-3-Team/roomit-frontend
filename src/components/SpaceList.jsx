import { useState } from 'react'
import { useLanguage } from '../i18n/language'
import { won } from '../lib/format'
import BranchPhoto from './BranchPhoto'
import PhotoViewer from './PhotoViewer'
import { Icon } from './ui'

export default function SpaceList({ rooms, selectedId, onSelect }) {
  const { locale, t } = useLanguage()
  const [viewing, setViewing] = useState(null)
  return <>
    <ul className="space-list">{rooms.map((room) => {
      const photos = room.images ?? []
      const selected = room.id === selectedId
      return <li key={room.id} className={selected ? 'selected' : undefined}>
        {photos.length ? <button type="button" className="space-photo" aria-label={t('{name} 사진', { name: room.name })} onClick={() => setViewing(room)}>
          <BranchPhoto src={photos[0]} loading="lazy" />{photos.length > 1 && <span>{photos.length}</span>}
        </button> : <span className="space-photo empty-photo"><Icon name="image" size={24} /><small>{t('사진 준비 중')}</small></span>}
        <div className="space-info"><h3>{room.name}</h3>
          <p><Icon name="users" size={16} /> {t('최대 {count}명', { count: room.capacity })}</p></div>
        <div className="space-price"><p><strong>{won(room.price, locale)}</strong> / {t('시간')}</p>
          <button type="button" className={'button small' + (selected ? '' : ' secondary')} aria-pressed={selected}
            aria-label={t('{name} 선택', { name: room.name })} onClick={() => onSelect(room.id)}>
            {selected && <Icon name="check" size={14} />}{t(selected ? '선택됨' : '선택')}</button></div>
      </li>
    })}</ul>
    {viewing && <PhotoViewer photos={viewing.images} title={viewing.name} onClose={() => setViewing(null)} />}
  </>
}
