import { poseAt, type Course } from './motion.js'
import type { Point } from './flight.js'

/** Keep one wing clock through pursuit, reversals and settling. The normal
 * avatar player continues underneath so its wings also move during blends. */
export class Airborne {
  private last?: number
  private beat = 0
  private facing = 0
  private weight = 0
  private hover = 0
  private lift = 0
  private pose: number[] = []
  private course: Course = { heading: 0, climb: 0, thrust: 0, brake: 0 }

  sample(now: number, underlying: readonly number[], travel?: Course, look?: Point): readonly number[] {
    const delta = this.last === undefined ? 0 : Math.min(100, Math.max(0, now - this.last))
    this.last = now
    const active = !!(travel || look)
    this.weight = active
      ? Math.min(1, this.weight + delta / 105)
      : Math.max(0, this.weight - delta / 145)
    if (!this.weight && !active) {
      this.facing = 0
      this.lift = 0
      this.hover = 0
      return underlying
    }
    // A turn takes a few frames, even when two focus events arrive together.
    const follow = 1 - Math.exp(-delta / 65)
    if (travel) this.course = travel
    const { heading, climb, thrust, brake } = this.course
    this.facing += ((travel ? heading : (look?.x ?? this.facing)) - this.facing) * follow
    this.lift += ((travel ? climb : look ? -look.y : this.lift) - this.lift) * follow
    this.hover += (Number(!!look && !travel) - this.hover) * follow
    const rate = 4.1 + (1 - this.hover) * (1.2 * thrust + 0.55 * Math.max(0, this.lift) + 0.45 * brake)
    this.beat = (this.beat + (delta * rate) / 1000) % 1
    const controls = { heading: this.facing, climb: this.lift, thrust, brake }
    const flight = poseAt('fly-right', now / 960, this.beat, controls)
    const hover = this.hover > 0.001 ? poseAt('focus', now / 2010, this.beat, controls) : flight
    const mix = this.weight * this.weight * (3 - 2 * this.weight)
    for (let i = 0; i < flight.length; i++) {
      const live = flight[i] + (hover[i] - flight[i]) * this.hover
      this.pose[i] = underlying[i] + (live - underlying[i]) * mix
    }
    return this.pose
  }
}
