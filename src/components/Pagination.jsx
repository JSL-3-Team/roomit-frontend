import { useLanguage } from '../i18n/language'
import { Link } from './ui'

export default function Pagination({ page, totalPages, href }) {
  const { t } = useLanguage()
  if (!(totalPages > 1)) return null
  const start = Math.max(0, Math.min(page - 2, totalPages - 5))
  return <nav className="pagination" aria-label={t('내역 페이지')}>
    {page > 0 && <Link to={href(page - 1)} aria-label={t('이전 페이지')}>‹</Link>}
    {Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
      const target = start + index
      return <Link key={target} to={href(target)} aria-current={target === page ? 'page' : undefined}>{target + 1}</Link>
    })}
    {page + 1 < totalPages && <Link to={href(page + 1)} aria-label={t('다음 페이지')}>›</Link>}
  </nav>
}
