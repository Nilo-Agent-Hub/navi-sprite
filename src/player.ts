// Portable numeric animation tracks. No DOM, renderer or dependency required.
export interface Tracks<K extends string> {
  frameMs: number
  blendMs: number
  clips: Record<K, readonly (readonly number[])[]>
}

export class ClipPlayer<K extends string> {
  private active?: K
  private epoch = 0
  private timestamp = NaN
  private blending = false
  private readonly origin: number[]
  private readonly pose: number[]

  constructor(
    readonly tracks: Tracks<K>,
    seed?: readonly number[],
  ) {
    const clips = Object.values(tracks.clips) as Tracks<K>['clips'][K][]
    const width = clips[0]?.[0]?.length
    if (
      !width ||
      !Number.isFinite(tracks.frameMs) ||
      tracks.frameMs <= 0 ||
      !Number.isFinite(tracks.blendMs) ||
      tracks.blendMs < 0 ||
      (seed && seed.length !== width) ||
      clips.some((rows) => !rows.length || rows.some((row) => row.length !== width))
    )
      throw new RangeError('Expected non-empty, equal-width tracks and valid timing')
    this.pose = seed ? [...seed] : Array(width).fill(0)
    this.origin = Array(width)
    this.blending = !!seed
  }

  /** Returns a borrowed buffer. Copy it if you need to retain an earlier frame. */
  sample(key: K, now: number): readonly number[] | undefined {
    if (!Number.isFinite(now)) throw new RangeError('Invalid timestamp')
    const { clips, frameMs, blendMs } = this.tracks
    if (key !== this.active) {
      this.blending = this.blending || this.active !== undefined
      if (this.blending) for (let i = 0; i < this.pose.length; i++) this.origin[i] = this.pose[i]
      this.active = key
      this.epoch = now
    } else if (this.timestamp === now) return
    this.timestamp = now
    const elapsed = Math.max(0, now - this.epoch)
    const rows = clips[key]
    const frame = elapsed / frameMs
    const index = Math.floor(frame)
    const a = rows[index % rows.length],
      b = rows[(index + 1) % rows.length]
    this.blending &&= elapsed < blendMs
    const t = this.blending ? elapsed / blendMs : 1
    const weight = t * t * (3 - 2 * t)
    for (let i = 0; i < this.pose.length; i++) {
      const value = a[i] + (frame - index) * (b[i] - a[i])
      this.pose[i] = this.blending ? this.origin[i] + weight * (value - this.origin[i]) : value
    }
    return this.pose
  }
}
