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
    <label htmlFor={id}>{t('지점 사진 추가 (선택)')}
      <input id={id} type="file" accept="image/*" multiple onChange={select} />
    </label>
    {invalid && <Notice error>{t('비어 있지 않은 이미지 파일을 선택해 주세요.')}</Notice>}
    {savedPhotos.length > 0 && <ul className="branch-images-list" aria-label={t('저장된 지점 사진')}>
      {savedPhotos.map((url, index) => <li key={url}>
        <BranchPhoto src={url} alt={t('사진 {number}', { number: index + 1 })} loading="lazy" />
      </li>)}
    </ul>}
    {files.length > 0 && <ul className="branch-images-list" aria-label={t('선택한 지점 사진')}>
      {files.map((file) => <li key={JSON.stringify([file.name, file.size, file.lastModified])}>
        <FilePreview file={file} />
        <small>{file.name}</small>
        <button className="button small secondary" type="button" aria-label={t('{name} 선택 해제', { name: file.name })}
          onClick={() => onChange(files.filter((item) => item !== file))}>{t('선택 해제')}</button>
      </li>)}
    </ul>}
  </div>
}
