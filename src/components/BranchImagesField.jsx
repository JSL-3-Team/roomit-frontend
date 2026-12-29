import { useEffect, useId, useRef, useState } from 'react'
import { useLanguage } from '../i18n/language'
import { addImageFiles, maxPhotos } from '../lib/imageFiles'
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

const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

// limit은 새로 고를 수 있는 사진 수다. onRemoveSaved를 넘기면 저장된 사진에도 삭제 버튼을 보여준다.
export default function BranchImagesField({ files, onChange, savedPhotos = [], onRemoveSaved, label, limit = maxPhotos, allowGif = true, showCover = true }) {
  const { t } = useLanguage()
  const id = useId()
  const [problem, setProblem] = useState(null)
  const types = allowGif ? [...photoTypes, 'image/gif'] : photoTypes

  function select(event) {
    const next = addImageFiles(files, Array.from(event.currentTarget.files), { types, limit })
    setProblem(next.problem)
    onChange(next.files)
    event.currentTarget.value = ''
  }

  return <div className="branch-images-field">
    {problem && <Notice error>{problem === 'size' ? t('사진은 한 장에 5MB까지 올릴 수 있어요.')
      : problem === 'count' ? t('사진은 최대 {count}장까지 추가할 수 있어요.', { count: limit })
        : allowGif ? t('비어 있지 않은 JPG, PNG, GIF, WEBP 사진을 선택해 주세요.') : t('비어 있지 않은 JPG, PNG, WEBP 사진을 선택해 주세요.')}</Notice>}
    <ul className="branch-images-list" aria-label={label ?? t('지점 사진')}>
      {savedPhotos.map((url, index) => <li key={url}>
        <BranchPhoto src={url} alt={t('사진 {number}', { number: index + 1 })} loading="lazy" />
        {showCover && index === 0 && <small className="photo-label">{t('대표')}</small>}
        {onRemoveSaved && <button className="photo-remove" type="button" aria-label={t('사진 {number} 삭제', { number: index + 1 })}
          onClick={() => { setProblem(null); onRemoveSaved(url) }}>×</button>}
      </li>)}
      {files.map((file) => <li key={JSON.stringify([file.name, file.size, file.lastModified])}>
        <FilePreview file={file} />
        <small className="photo-label pending">{t('저장 전')}</small>
        <button className="photo-remove" type="button" aria-label={t('{name} 선택 해제', { name: file.name })}
          onClick={() => { setProblem(null); onChange(files.filter((item) => item !== file)) }}>×</button>
      </li>)}
      {files.length < limit && <li><label className="photo-add" htmlFor={id}><span aria-hidden="true">+</span>{t('사진 추가')}
        <input id={id} className="sr-only" type="file" accept={types.join(',')} multiple onChange={select} />
      </label></li>}
    </ul>
  </div>
}
