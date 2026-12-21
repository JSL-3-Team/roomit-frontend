import { confirmPayment, failPayment, getReservation, listPayments, preparePayment } from './roomit'

const pending = new Map()

// StrictMode에서 같은 화면의 결제 요청을 공유한다.
function once(key, task) {
  if (!pending.has(key)) {
    const operation = Promise.resolve().then(task).finally(() => pending.delete(key))
    pending.set(key, operation)
  }
  return pending.get(key)
}

export function prepare(id, accessToken) {
  return once(JSON.stringify([accessToken, 'prepare', id]), async () => {
    const payment = await preparePayment({ reservationId: Number(id) }, accessToken)
    if (!payment?.orderId || !Number.isSafeInteger(payment.amount) || payment.amount <= 0) {
      throw new Error('서버에서 결제 주문을 확인하지 못했어요.')
    }
    return payment
  })
}

async function findPayment(orderId, accessToken) {
  const payments = await listPayments(accessToken)
  return payments.find((payment) => payment.orderId === orderId)
}

export function resolvePaymentReturn({ payload, success, accessToken }) {
  return once(JSON.stringify([accessToken, success, payload]), async () => {
    let payment = await findPayment(payload.orderId, accessToken)
    if (!payment) throw new Error('결제 주문을 찾지 못했어요.')
    if (success && payment.amount !== payload.amount) throw new Error('결제 금액이 일치하지 않아요.')

    let message = success ? '' : payload.message
    if (payment.status === 'READY') {
      try {
        if (success) await confirmPayment(payload, accessToken)
        else await failPayment(payload, accessToken)
        payment = { ...payment, status: success ? 'DONE' : 'FAILED' }
      } catch (error) {
        message = error.message
        payment = await findPayment(payload.orderId, accessToken)
        if (!payment) throw error
      }
    }

    if (payment.status === 'DONE' || payment.status === 'FAILED' || payment.status === 'EXPIRED') {
      const reservation = await getReservation(payment.reservationId, accessToken)
      if (payment.status === 'DONE' && reservation.status === 'CONFIRMED') {
        return { id: reservation.id, confirmed: true }
      }
      const canRetry = payment.status !== 'DONE' && reservation.status === 'PENDING_PAYMENT' &&
        Date.parse(reservation.expiresAt) > Date.now()
      return { canRetry, id: reservation.id, message, status: payment.status }
    }

    return { message, status: payment.status }
  })
}
