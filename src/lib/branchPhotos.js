export function getBranchPhotos(branch) {
  const photos = [
    branch.imageUrl,
    branch.image,
    ...(Array.isArray(branch.images) ? branch.images : []),
  ]
  return [...new Set(photos
    .filter((photo) => typeof photo === 'string')
    .map((photo) => photo.trim())
    .filter(Boolean))]
}
