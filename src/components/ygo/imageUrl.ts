const ASSET_URL = import.meta.env.VITE_PUBLIC_ASSET_URL

/** The full card scan or the small cropped artwork. Undefined if no bucket is set up. */
export function imageUrl(id: number, kind: 'full' | 'cropped'): string | undefined {
  return ASSET_URL && `${ASSET_URL}/${kind}/${id}.webp`
}

/** Resolves once the image is in the browser's cache, or to null if there is none. */
export function loadImage(id: number, kind: 'full' | 'cropped'): Promise<HTMLImageElement | null> {
  const src = imageUrl(id, kind)
  if (!src) return Promise.resolve(null)
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
}
