/** Degrees per second while the card shows its front. It never stands still. */
const DRIFT = 11
/** The front comes to rest this far before it faces the viewer, then drifts past. */
const REST_ANGLE = -17
const REST_SECONDS = 3
const SPIN_SECONDS = 2.65
/** The first card only turns over from its back, which is half as far. */
const ENTRANCE_SECONDS = 1.9

/** Goes from 0 to 1, speeding up from rest and taking longer to slow down again. */
const ease = (t: number) => t ** 3 * (20 - 45 * t + 36 * t ** 2 - 10 * t ** 3)
/** The slope of `ease`. */
const easeSpeed = (t: number) => 60 * t ** 2 * (1 - t) ** 3

/**
 * The motion of the spinning card. The angle and its speed never jump, because a spin
 * is added on top of the slow drift and starts and ends with no speed of its own.
 */
export class Spin {
  /** In degrees. 0 is the front, 180 the back. */
  angle = 180
  /** Degrees per second. */
  speed = DRIFT
  private phase: 'rest' | 'spin' = 'rest'
  private elapsed = 0
  private duration = Infinity
  private from = 180
  private distance = 0

  /** Turns the card over from its back to its front. */
  enter() {
    this.turnTo(this.turn * 360 + REST_ANGLE, ENTRANCE_SECONDS)
  }

  /** Spins the card around once, unless it is already spinning. */
  start() {
    if (this.phase === 'spin') return
    this.turnTo((this.turn + 1) * 360 + REST_ANGLE, SPIN_SECONDS)
  }

  private turnTo(end: number, seconds: number) {
    this.phase = 'spin'
    this.elapsed = 0
    this.from = this.angle
    this.duration = seconds
    this.distance = end - this.from - DRIFT * this.duration
  }

  advance(seconds: number) {
    this.elapsed += seconds
    if (this.elapsed >= this.duration) {
      // The new phase takes over the time that is left, so no frame is lost.
      const late = this.elapsed - this.duration
      this.angle = this.from + this.distance + DRIFT * this.duration
      if (this.phase === 'rest') {
        this.start()
      } else {
        this.phase = 'rest'
        this.from = this.angle
        this.distance = 0
        this.duration = REST_SECONDS
      }
      this.elapsed = late
    }
    const t = this.elapsed / this.duration
    this.angle = this.from + DRIFT * this.elapsed + this.distance * ease(t)
    this.speed = DRIFT + (this.distance / this.duration) * easeSpeed(t)
  }

  /** Goes up by one each time the back faces the viewer. */
  get turn() {
    return Math.floor((this.angle + 180) / 360)
  }
}
