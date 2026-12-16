import { won } from '../lib/format'
import { Icon, Link } from './ui'

export default function BranchCard({ branch, horizontal = false, query = '' }) {
  const { rooms = [], image, name, address, rating, walk, external } = branch
  const price = rooms.length ? Math.min(...rooms.map((room) => room.price)) : null
  const capacity = rooms.length ? Math.max(...rooms.map((room) => room.capacity)) : null
  const className = 'branch-card' + (horizontal ? ' horizontal' : '')
  const content = <>
    <div className="branch-photo">
      {image ? <img src={image} alt={name + ' 공간 사진'} loading="lazy" /> : <div className="photo-placeholder"><Icon name="pin" size={27} /></div>}
      {!horizontal && rating && <span className="rating"><span>★</span> {rating.toFixed(1)}</span>}
    </div>
    <div className="branch-info">
      <div className="branch-title"><h3>{name}</h3>{horizontal && walk && <small>도보 {walk}분</small>}</div>
      <p><Icon name="pin" size={15} />{address}</p>
      {horizontal && rating && <p><span className="star">★</span> {rating.toFixed(1)} ({branch.reviews})</p>}
      <div className="branch-meta">
        {capacity && <span><Icon name="users" size={15} /> 최대 {capacity}명</span>}
        {price !== null && <span><Icon name="clock" size={15} /> 시간당 {won(price)}~</span>}
        {external && <span className="badge gray">외부 시설</span>}
        {!external && !rooms.length && <span className="badge gray">지점 정보</span>}
      </div>
    </div>
    <span className="card-arrow"><Icon name="arrow" size={19} /></span>
  </>
  return branch.mapsUrl ? <a href={branch.mapsUrl} target="_blank" rel="noreferrer" className={className}>{content}</a>
    : <Link to={'/branches/' + branch.id + query} className={className}>{content}</Link>
}
