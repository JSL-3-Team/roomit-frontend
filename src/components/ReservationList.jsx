import { useLanguage } from '../i18n/language'
import { clockLabel, dayLabel, daysUntil, hoursLabel, won } from '../lib/format'
import { reservationTabs, reviewPeriod } from '../lib/booking'
import BranchPhoto from './BranchPhoto'
import Pagination from './Pagination'
import { Icon, Link, Status } from './ui'

const hourMs = 60 * 60 * 1000
const tabs = {
  upcoming: { label: '예정된 예약', empty: '예정된 예약이 없어요' },
  past: { label: '지난 예약', empty: '지난 예약이 없어요' },
  canceled: { label: '취소·만료', empty: '취소되거나 만료된 예약이 없어요' },
}

function listUrl(tab, page = 0, id) {
  const params = new URLSearchParams()
  if (tab !== 'upcoming') params.set('tab', tab)
  if (page > 0) params.set('page', page + 1)
  return '/mypage/reservations' + (id ? '/' + id : '') + (params.size ? '?' + params : '')
}

function UpcomingCard({ item, now, detailUrl }) {
  const { locale, t } = useLanguage()
  const { displayStatus: status, latitude, longitude } = item
  const name = `${item.branchName} · ${item.roomName}`
  const start = Date.parse(item.startAt)
  const days = daysUntil(item.startAt, now)
  const waitingPayment = status === 'PENDING_PAYMENT'
  const refundUntil = start - 24 * hourMs
  const when = waitingPayment ? t('{time} 남음', { time: clockLabel(Date.parse(item.expiresAt) - now) })
    : start <= now ? t('이용 중') : days === 0 ? t('오늘') : days === 1 ? t('내일') : t('D-{days}', { days })

  return <li className="reservation-card">
    <BranchPhoto src={item.image} loading="lazy" />
    <div className="reservation-card-body">
      <p className={'reservation-when' + (waitingPayment ? ' urgent' : '')}><strong>{when}</strong><Status value={status} /></p>
      <h3>{name}</h3>
      <p className="reservation-time">{dayLabel(item.startAt, locale)} {hoursLabel(item.startAt, item.endAt)}</p>
      <p>{t('{count}시간', { count: Math.round((Date.parse(item.endAt) - start) / hourMs * 10) / 10 })} · {t('{count}명', { count: item.headcount })} · {won(item.totalPrice, locale)}</p>
      {waitingPayment && <p>{t('시간 안에 결제하지 않으면 예약이 취소돼요.')}</p>}
      {status === 'CONFIRMED' && refundUntil > now &&
        <p>{t('{date} {time}까지 전액 환불할 수 있어요.', { date: dayLabel(refundUntil, locale), time: hoursLabel(refundUntil) })}</p>}
      <div className="reservation-actions">
        {waitingPayment && <Link className="button small" to={'/payments/checkout?' + new URLSearchParams({ reservationId: item.id })}>{t('결제하기')}</Link>}
        {status === 'CONFIRMED' && Number.isFinite(latitude) && Number.isFinite(longitude) &&
          <a className="button small secondary" target="_blank" rel="noreferrer" aria-label={t('{name} 길찾기', { name: item.branchName })}
            href={`https://map.kakao.com/link/to/${encodeURIComponent(item.branchName)},${latitude},${longitude}`}><Icon name="pin" size={15} />{t('길찾기')}</a>}
        <Link className="button small secondary" to={detailUrl} aria-label={t('{name} 예약 상세 보기', { name })}>{t('예약 상세')}</Link>
      </div>
    </div>
  </li>
}

function PastRow({ item, now, reviewedIds, detailUrl }) {
  const { locale, t } = useLanguage()
  const { displayStatus: status } = item
  const name = `${item.branchName} · ${item.roomName}`
  const canReview = status === 'COMPLETED' && reviewedIds && !reviewedIds.has(String(item.id)) && now <= Date.parse(item.endAt) + reviewPeriod
  return <li className="reservation-row">
    <div>
      <h3><Link to={detailUrl} aria-label={t('{name} 예약 상세 보기', { name })}>{name}<Icon name="chevron" size={15} /></Link></h3>
      <p>{dayLabel(item.startAt, locale)} {hoursLabel(item.startAt, item.endAt)}</p>
      {status !== 'COMPLETED' && <p><Status value={status} />{item.canceledAt && <> {t('취소일')} {dayLabel(item.canceledAt, locale)}</>}</p>}
    </div>
    <strong>{won(item.totalPrice, locale)}</strong>
    <div className="reservation-actions">
      {canReview && <Link className="button small" to={detailUrl} aria-label={t('{name} 리뷰 쓰기', { name })}>{t('리뷰 쓰기')}</Link>}
      {item.branchId && <Link className="button small secondary" to={'/branches/' + item.branchId} aria-label={t('{name} 다시 예약', { name })}>{t('다시 예약')}</Link>}
    </div>
  </li>
}

export default function ReservationList({ tab, page, items, counts, totalPages, reviewedIds, now }) {
  const { locale, t } = useLanguage()
  const upcoming = tab === 'upcoming'
  return <section className="account-panel account-history">
    <h2>{t('예약 내역')}</h2>
    <nav className="reservation-tabs" aria-label={t('예약 구분')}>
      {reservationTabs.map((key) => <Link key={key} to={listUrl(key)} aria-current={tab === key ? 'page' : undefined}>
        {t(tabs[key].label)} <span>{counts[key].toLocaleString(locale)}</span>
      </Link>)}
    </nav>
    {!items.length ? <div className="account-empty">
      <span className="account-icon"><Icon name="calendar" size={24} /></span>
      <strong>{t(page ? '해당 페이지에 내역이 없어요' : tabs[tab].empty)}</strong>
      {page ? <Link className="button secondary" to={listUrl(tab)}>{t('목록으로 돌아가기')}</Link>
        : <Link to="/search/list" className="button secondary">{t('공간 둘러보기')} <Icon name="arrow" size={16} /></Link>}
    </div> : <ul className={upcoming ? 'reservation-cards' : 'reservation-rows'}>
      {items.map((item) => {
        const detailUrl = listUrl(tab, page, item.id)
        return upcoming ? <UpcomingCard key={item.id} item={item} now={now} detailUrl={detailUrl} />
          : <PastRow key={item.id} item={item} now={now} reviewedIds={reviewedIds} detailUrl={detailUrl} />
      })}
    </ul>}
    {items.length > 0 && <Pagination page={page} totalPages={totalPages} href={(target) => listUrl(tab, target)} />}
  </section>
}
