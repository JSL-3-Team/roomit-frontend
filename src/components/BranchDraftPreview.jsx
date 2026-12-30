import { useLanguage } from '../i18n/language'
import { FilePreview } from './BranchImagesField'
import { Icon } from './ui'

// 등록 중인 지점이 손님에게 어떻게 보일지 입력하는 대로 보여준다.
export default function BranchDraftPreview({ name, address, addressDetail, phoneNumber, photo }) {
  const { t } = useLanguage()
  return <section className="branch-draft" aria-labelledby="branch-draft-heading">
    <h2 id="branch-draft-heading">{t('손님 화면 미리보기')}</h2>
    <div className="branch-draft-card">
      <div className="branch-draft-photo">{photo ? <FilePreview file={photo} />
        : <p><Icon name="image" size={26} />{t('사진을 추가하면 여기에 보여요.')}</p>}</div>
      <div className="branch-draft-text">
        <strong data-empty={!name.trim() || undefined}>{name.trim() || t('지점 이름')}</strong>
        <p data-empty={!address || undefined}><Icon name="pin" size={15} /><span>{address ? [address, addressDetail.trim()].filter(Boolean).join(' ') : t('지점 주소')}</span></p>
        {phoneNumber.trim() && <p><Icon name="phone" size={15} /><span>{phoneNumber.trim()}</span></p>}
      </div>
    </div>
  </section>
}
