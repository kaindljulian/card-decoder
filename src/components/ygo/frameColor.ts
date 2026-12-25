const cache = new Map<string, string>()

/** The color that ygo.css gives a frame. */
export function frameColor(frame: string): string {
  let color = cache.get(frame)
  if (!color) {
    const probe = document.createElement('div')
    probe.dataset.frame = frame
    document.body.append(probe)
    color = getComputedStyle(probe).getPropertyValue('--frame').trim()
    probe.remove()
    cache.set(frame, color)
  }
  return color
}

/** "#c39c55" as red, green and blue from 0 to 1. */
export function toRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16)
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}
