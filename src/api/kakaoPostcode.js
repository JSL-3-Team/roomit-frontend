const scriptUrl = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js'
let loading

export function loadKakaoPostcode() {
  if (window.kakao?.Postcode) return Promise.resolve(window.kakao.Postcode)

  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const timeout = window.setTimeout(fail, 10000)

    function fail() {
      window.clearTimeout(timeout)
      script.remove()
      reject(new Error('카카오 주소 찾기를 불러오지 못했어요. 다시 시도해 주세요.'))
    }

    script.onload = () => {
      window.clearTimeout(timeout)
      if (window.kakao?.Postcode) resolve(window.kakao.Postcode)
      else fail()
    }
    script.onerror = fail
    script.src = scriptUrl
    document.head.append(script)
  }).catch((error) => {
    loading = undefined
    throw error
  })

  return loading
}

export function selectedPostcodeAddress(data) {
  const preferred = data.userSelectedType === 'J' ? data.jibunAddress : data.roadAddress
  return {
    address: preferred || data.address || '',
    zonecode: data.zonecode,
    roadAddress: data.roadAddress,
    jibunAddress: data.jibunAddress,
    buildingName: data.buildingName,
  }
}
