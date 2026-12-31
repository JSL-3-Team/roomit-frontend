import { useLanguage } from '../i18n/language'
import BranchCard from '../components/BranchCard'
import SearchHero from '../components/SearchHero'
import { Empty, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'

export default function HomePage() {
  const { t } = useLanguage()
  const { branches, loading, error } = useBranches('main')
  return <>
    <SearchHero />
    <section className="container popular">
      <div className="section-head">
        <div><h2 className="accent-heading">{t('등록된 대여 공간')}</h2><p>{t('지금 예약할 공간을 살펴보세요.')}</p></div>
        <Link className="button secondary small" to="/search/map">{t('전체 보기 ›')}</Link>
      </div>
      {error ? <Notice error>{error}</Notice> : loading ? <Notice>{t('지점을 불러오는 중이에요.')}</Notice>
        : branches.length ? <div className="card-grid">{branches.slice(0, 4).map((branch) => <BranchCard key={branch.id} branch={branch} />)}</div>
          : <Empty title={t('등록된 대여 공간이 없어요.')} />}
    </section>
  </>
}
