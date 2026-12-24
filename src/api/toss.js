let sdkPromise

export const tossPaymentMethods = [
  { id: 'TOSSPAY', label: '토스페이', request: { method: 'CARD', card: { flowMode: 'DIRECT', easyPay: 'TOSSPAY' } } },
  { id: 'CARD', label: '국내 카드·간편결제', request: { method: 'CARD', card: { flowMode: 'DEFAULT' } } },
  { id: 'INTERNATIONAL_CARD', label: '해외 카드', request: { method: 'CARD', card: { useInternationalCardOnly: true } } },
  { id: 'TRANSFER', label: '실시간 계좌이체', request: { method: 'TRANSFER' } },
  { id: 'MOBILE_PHONE', label: '휴대폰 소액결제', request: { method: 'MOBILE_PHONE' } },
  { id: 'CULTURE_GIFT_CERTIFICATE', label: '문화상품권', request: { method: 'CULTURE_GIFT_CERTIFICATE' } },
  { id: 'BOOK_GIFT_CERTIFICATE', label: '도서문화상품권', request: { method: 'BOOK_GIFT_CERTIFICATE' } },
  { id: 'GAME_GIFT_CERTIFICATE', label: '게임문화상품권', request: { method: 'GAME_GIFT_CERTIFICATE' } },
]

function loadSdk() {
  if (window.TossPayments) return Promise.resolve(window.TossPayments)
  // 결제 화면을 쓸 때만 공식 SDK를 내려받고, 로딩 실패 시 버튼으로 재시도할 수 있다.
  sdkPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://js.tosspayments.com/v2/standard'
    script.onload = () => window.TossPayments ? resolve(window.TossPayments) : reject(new Error('결제 SDK를 시작하지 못했어요.'))
    script.onerror = () => {
      script.remove()
      reject(new Error('결제 SDK를 불러오지 못했어요. 연결을 확인해 주세요.'))
    }
    document.head.append(script)
  }).catch((error) => {
    sdkPromise = undefined
    throw error
  })
  return sdkPromise
}

export async function openTossPayment({ orderId, amount, orderName, reservationId, methodId }) {
  const selected = tossPaymentMethods.find(({ id }) => id === methodId)
  if (!selected) throw new Error('결제수단을 선택해 주세요.')
  const clientKey = import.meta.env.VITE_TOSS_CLIENT_KEY
  if (!clientKey) throw new Error('결제창용 토스페이먼츠 클라이언트 키를 설정해 주세요.')
  if (!/^(test|live)_ck_/.test(clientKey)) throw new Error('토스페이먼츠 결제창은 API 개별 연동용 클라이언트 키가 필요해요.')
  const TossPayments = await loadSdk()
  const failUrl = new URL('/payments/fail', window.location.origin)
  failUrl.searchParams.set('reservationId', reservationId)
  return TossPayments(clientKey).payment({ customerKey: TossPayments.ANONYMOUS }).requestPayment({
    ...selected.request,
    amount: { currency: 'KRW', value: amount },
    orderId,
    orderName,
    successUrl: window.location.origin + '/payments/success',
    failUrl: failUrl.href,
  })
}
