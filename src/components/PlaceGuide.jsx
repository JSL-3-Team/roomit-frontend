import { useLanguage } from '../i18n/language'
import { Icon } from './ui'

const kinds = [
  {
    title: '룸잇 등록 지점', pin: '파란색 핀', badge: '룸잇에서 예약',
    description: '룸잇에 등록된 지점이에요. 빈 시간을 확인하고 바로 예약할 수 있어요.',
    points: ['예약 가능 시간 확인', '온라인 예약·결제', '이용 회원 리뷰'],
  },
  {
    title: '외부 시설', pin: '회색 핀', badge: '시설에 직접 문의', external: true,
    description: '카카오맵에서 찾은 시설이에요. 룸잇에서는 예약할 수 없어요.',
    points: ['위치·길찾기', '카카오맵에서 정보 확인'],
  },
]

// 지도와 목록에 함께 나오는 두 종류의 공간을 처음 이용하는 사람에게 설명한다.
export default function PlaceGuide({ id, onClose }) {
  const { t } = useLanguage()
  return <section className="place-guide" id={id} aria-labelledby={id + '-title'}>
    <div className="place-guide-head">
      <h2 id={id + '-title'}>{t('검색 결과에는 두 종류의 공간이 함께 나와요')}</h2>
      <button type="button" aria-label={t('안내 닫기')} onClick={onClose}>×</button>
    </div>
    <ul>{kinds.map(({ title, pin, badge, description, points, external }) => <li key={title} className={external ? 'external' : undefined}>
      <span className={'map-pin' + (external ? ' external' : '')} aria-hidden="true">●</span>
      <div>
        <h3>{t(title)} <small>{t(pin)}</small><span className={'badge' + (external ? ' gray' : '')}>{t(badge)}</span></h3>
        <p>{t(description)}</p>
        <ul>{points.map((point) => <li key={point}><Icon name="check" size={14} />{t(point)}</li>)}</ul>
      </div>
    </li>)}</ul>
  </section>
}
