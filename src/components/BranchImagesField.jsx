import { useEffect, useId, useRef, useState } from 'react'
import { useLanguage } from '../i18n/language'
import BranchPhoto from './BranchPhoto'
import { Notice } from './ui'

function FilePreview({ file }) {
  const image = useRef(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return <img ref={image} alt="" />
}

export default function BranchImagesField({ files, onChange, savedPhotos = [] }) {
  const { t } = useLanguage()
  const id = useId()
  const [invalid, setInvalid] = useState(false)

  function select(event) {
    const selected = Array.from(event.currentTarget.files)
    const images = selected.filter((file) => file.type.startsWith('image/') && file.size > 0)
    setInvalid(images.length !== selected.length)
    const next = [...files]
    for (const file of images) {
      if (!next.some((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) {
        next.push(file)
      }
    }
    onChange(next)
    event.currentTarget.value = ''
  }

  return <div className="branch-images-field">
    {invalid && <Notice error>{t('비어 있지 않은 이미지 파일을 선택해 주세요.')}</Notice>}
    <ul className="branch-images-list" aria-label={t('지점 사진')}>
      {savedPhotos.map((url, index) => <li key={url}>
        <BranchPhoto src={url} alt={t('사진 {number}', { number: index + 1 })} loading="lazy" />
        {index === 0 && <small className="photo-label">{t('대표')}</small>}
      </li>)}
      {files.map((file) => <li key={JSON.stringify([file.name, file.size, file.lastModified])}>
        <FilePreview file={file} />
        <small className="photo-label pending">{t('저장 전')}</small>
        <button className="photo-remove" type="button" aria-label={t('{name} 선택 해제', { name: file.name })}
          onClick={() => onChange(files.filter((item) => item !== file))}>×</button>
      </li>)}
      <li><label className="photo-add" htmlFor={id}><span aria-hidden="true">+</span>{t('사진 추가')}
        <input id={id} className="sr-only" type="file" accept="image/*" multiple onChange={select} />
      </label></li>
    </ul>
  </div>
}
