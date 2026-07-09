/**
 * Compress receipt photos before upload (t3.micro/nginx friendly).
 * Only processes image files; PDFs pass through unchanged.
 */
const MAX_BYTES = 400_000 // ~400 KB target
const MAX_DIMENSION = 1200

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality)
  })
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not load image'))
    }
    img.src = url
  })
}

export async function compressReceiptImage(file) {
  if (!file) return null
  if (!file.type.startsWith('image/')) return file

  // Skip if already small
  if (file.size <= MAX_BYTES) return file

  const img = await loadImageFromFile(file)
  let width = img.naturalWidth
  let height = img.naturalHeight

  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height))
  width = Math.max(1, Math.round(width * scale))
  height = Math.max(1, Math.round(height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)

  let quality = 0.82
  let blob = await canvasToBlob(canvas, 'image/jpeg', quality)

  while (blob && blob.size > MAX_BYTES && quality > 0.45) {
    quality -= 0.08
    blob = await canvasToBlob(canvas, 'image/jpeg', quality)
  }

  // Shrink further if still too large
  if (blob && blob.size > MAX_BYTES) {
    const smaller = document.createElement('canvas')
    smaller.width = Math.round(width * 0.75)
    smaller.height = Math.round(height * 0.75)
    smaller.getContext('2d').drawImage(canvas, 0, 0, smaller.width, smaller.height)
    blob = await canvasToBlob(smaller, 'image/jpeg', 0.72)
  }

  if (!blob) return file

  const baseName = (file.name || 'receipt').replace(/\.[^.]+$/, '')
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() })
}

export function formatFileSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
