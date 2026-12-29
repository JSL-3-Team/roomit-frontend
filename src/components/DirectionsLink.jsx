import { useLanguage } from '../i18n/language'
import { Icon } from './ui'

export default function DirectionsLink({ booking }) {
  const { t } = useLanguage()
  const { branchName, latitude, longitude } = booking
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  return <a className="button small secondary" target="_blank" rel="noreferrer" aria-label={t('{name} 길찾기', { name: branchName })}
    href={`https://map.kakao.com/link/to/${encodeURIComponent(branchName)},${latitude},${longitude}`}><Icon name="pin" size={15} />{t('길찾기')}</a>
}
