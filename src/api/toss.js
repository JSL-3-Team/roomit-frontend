let sdkPromise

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

export async function openTossPay({ orderId, amount, orderName }) {
  const clientKey = import.meta.env.VITE_TOSS_CLIENT_KEY
  if (!clientKey) throw new Error('결제창용 토스페이먼츠 클라이언트 키를 설정해 주세요.')
  if (!/^(test|live)_ck_/.test(clientKey)) throw new Error('토스페이 자체창은 API 개별 연동용 클라이언트 키가 필요해요.')
  const TossPayments = await loadSdk()
  return TossPayments(clientKey).payment({ customerKey: TossPayments.ANONYMOUS }).requestPayment({
    method: 'CARD',
    amount: { currency: 'KRW', value: amount },
    orderId,
    orderName,
    successUrl: window.location.origin + '/payments/success',
    failUrl: window.location.origin + '/payments/fail',
    card: { flowMode: 'DIRECT', easyPay: 'TOSSPAY' },
  })
}
