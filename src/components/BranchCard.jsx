import { useLanguage } from '../i18n/language'
import { branchStatuses } from '../lib/branchAdmin'
import { won } from '../lib/format'
import BranchPhoto from './BranchPhoto'
import { Icon, Link } from './ui'

export default function BranchCard({ branch, horizontal = false, query = '' }) {
  const { locale, t } = useLanguage()
  const { rooms = [], image, name, address, rating, walk, external } = branch
  const price = rooms.length ? Math.min(...rooms.map((room) => room.price)) : null
  const capacity = rooms.length ? Math.max(...rooms.map((room) => room.capacity)) : null
  const closed = !external && branch.status === 'CLOSED'
  const className = 'branch-card' + (horizontal ? ' horizontal' : '') + (external ? ' external' : '') + (closed ? ' closed' : '')
  const content = <>
    {horizontal && external && !image ? <span className="branch-location-icon"><Icon name="pin" size={20} /></span> : <div className="branch-photo">
      <BranchPhoto src={image} alt={t('{space} 공간 사진', { space: name })} loading="lazy" />
      {!horizontal && rating && <span className="rating"><span>★</span> {rating.toFixed(1)}</span>}
    </div>}
    <div className="branch-info">
      <div className="branch-title"><h3>{name}</h3>{horizontal && walk && <small>{t('도보 {minutes}분', { minutes: walk })}</small>}</div>
      <p><Icon name="pin" size={15} />{address}</p>
      {horizontal && rating && <p><span className="star">★</span> {rating.toFixed(1)} ({branch.reviews})</p>}
      <div className="branch-meta">
        {closed && <span className="badge amber">{t(branchStatuses.CLOSED)}</span>}
        {capacity && <span><Icon name="users" size={15} /> {t('최대 {count}명', { count: capacity })}</span>}
        {price !== null && <span><Icon name="clock" size={15} /> {t('시간당 {amount}~', { amount: won(price, locale) })}</span>}
        {external && <span className="badge gray">{t(branch.mapsUrl ? '카카오맵에서 보기' : '외부 시설')}</span>}
        {!external && !rooms.length && <span className="badge gray">{t('지점 정보')}</span>}
      </div>
    </div>
    <span className="card-arrow"><Icon name={branch.mapsUrl ? 'externalLink' : 'arrow'} size={19} /></span>
  </>
  return branch.mapsUrl ? <a href={branch.mapsUrl} target="_blank" rel="noreferrer" className={className}>{content}</a>
    : <Link to={'/branches/' + branch.id + query} className={className}>{content}</Link>
}
