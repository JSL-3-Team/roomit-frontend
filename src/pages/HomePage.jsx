import BranchCard from '../components/BranchCard'
import SearchHero from '../components/SearchHero'
import { Empty, Link, Notice } from '../components/ui'
import { useBranches } from '../data/useBranches'
import { demoMode } from '../lib/sessionData'

export default function HomePage() {
  const { branches, loading, error } = useBranches()
  return <>
    <SearchHero />
    <section className="container popular" id="popular">
      <div className="section-head">
        <div><h2 className="accent-heading">{demoMode ? '인기 스터디룸' : '등록된 스터디룸'}</h2><p>지금 예약할 공간을 살펴보세요.</p></div>
        <Link className="button secondary small" to="/search/list">전체 보기 ›</Link>
      </div>
      {error ? <Notice error>{error}</Notice> : loading ? <Notice>지점을 불러오는 중이에요.</Notice>
        : branches.length ? <div className="card-grid">{branches.slice(0, 4).map((branch) => <BranchCard key={branch.id} branch={branch} />)}</div>
          : <Empty title="등록된 스터디룸이 없어요." />}
    </section>
  </>
}
