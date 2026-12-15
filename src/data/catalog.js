const images = '/images/'

export const gallery = [images + 'gangnam.jpg', images + 'gallery-hall.jpg', images + 'gallery-side.jpg']

// 데모 전용 지점과 공간이다. 백엔드 ID와 섞이지 않도록 문자열 ID를 사용한다.
export const sampleBranches = [
  { id: 'gangnam', name: '강남 스터디룸센터', address: '서울 강남구 역삼로 123', phoneNumber: '02-555-0123', district: '강남구', rating: 4.8, reviews: 124, walk: 5, latitude: 37.499, longitude: 127.034, image: gallery[0], images: gallery, rooms: [
    { id: 'gangnam-a', name: '스터디룸 A', capacity: 8, price: 8000 },
    { id: 'gangnam-b', name: '스터디룸 B', capacity: 4, price: 6000 },
  ] },
  { id: 'yeoksam', name: '역삼 스터디룸', address: '서울 강남구 역삼로 456', district: '강남구', rating: 4.7, reviews: 89, walk: 7, latitude: 37.503, longitude: 127.041, image: images + 'yeoksam.jpg', rooms: [{ id: 'yeoksam-a', name: '스터디룸 A', capacity: 6, price: 7000 }] },
  { id: 'hongdae', name: '홍대 스터디룸', address: '서울 마포구 홍익로 789', district: '마포구', rating: 4.9, reviews: 95, walk: 8, latitude: 37.554, longitude: 126.924, image: images + 'hongdae.jpg', rooms: [{ id: 'hongdae-a', name: '스터디룸 A', capacity: 10, price: 9000 }] },
  { id: 'sinchon', name: '신촌 스터디룸', address: '서울 서대문구 연세로 321', district: '서대문구', rating: 4.6, reviews: 62, walk: 9, latitude: 37.559, longitude: 126.939, image: images + 'sinchon.jpg', rooms: [{ id: 'sinchon-a', name: '스터디룸 A', capacity: 6, price: 7500 }] },
  { id: 'samsung', name: '삼성 스터디룸', address: '서울 강남구 삼성로 96', district: '강남구', rating: 4.6, reviews: 73, walk: 10, latitude: 37.508, longitude: 127.057, image: images + 'gallery-side.jpg', external: true, rooms: [] },
]

export function fromBranchApi(branch) {
  return { ...branch, id: String(branch.id), district: branch.address?.split(' ')[1], image: images + 'gangnam.jpg', rooms: [] }
}
