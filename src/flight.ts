import { actions, type Action } from './motion.js'

export interface Point {
  x: number
  y: number
}
export interface Rect extends Point {
  width: number
  height: number
}
export interface Location extends Point {
  scale: number
}
export type Command = { v: 1 } & (
  | { type: 'play'; action: Action; once?: boolean }
  | { type: 'fly'; point: Point; scale?: number }
  | { type: 'focus'; rect: Rect }
  | { type: 'home' | 'patrol' }
)

function number(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 1e7
}
export function isPoint(p: unknown): p is Point {
  return !!p && typeof p === 'object' && 'x' in p && 'y' in p && number(p.x) && number(p.y)
}
export function isRect(r: unknown): r is Rect {
  return (
    isPoint(r) &&
    'width' in r &&
    'height' in r &&
    number(r.width) &&
    number(r.height) &&
    r.width >= 0 &&
    r.height >= 0
  )
}
export function accepts(value: unknown): value is Command {
  if (!value || typeof value !== 'object' || !('v' in value) || value.v !== 1) return false
  const cmd = value as Command
  switch (cmd.type) {
    case 'play':
      return actions.includes(cmd.action) && (cmd.once === undefined || typeof cmd.once === 'boolean')
    case 'fly':
      return (
        isPoint(cmd.point) &&
        (cmd.scale === undefined || (number(cmd.scale) && cmd.scale >= 0.15 && cmd.scale <= 2))
      )
    case 'focus':
      return isRect(cmd.rect)
    case 'patrol':
    case 'home':
      return true
    default:
      return false
  }
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function fit(p: Location, area: Rect, size: number): Location {
  const scale = Math.max(0, Math.min(p.scale, area.width / size, area.height / size))
  const r = (scale * size) / 2
  return {
    x: clamp(p.x, area.x + r, area.x + area.width - r),
    y: clamp(p.y, area.y + r, area.y + area.height - r),
    scale,
  }
}

/** Prefer the side of a control. Slide along edges before considering an overlap. */
export function beside(target: Rect, area: Rect, size: number, scale = 0.42): Location {
  const { x, y, width: w, height: h } = target
  const gap = (size * scale) / 2 + 9
  const cx = x + w / 2,
    cy = y + h / 2
  const candidates = [
    [x + w + gap, cy],
    [x - gap, cy],
    [cx, y - gap],
    [cx, y + h + gap],
  ]
  let best: Location | undefined,
    cost = Infinity
  for (const [px, py] of candidates) {
    const p = fit({ x: px, y: py, scale }, area, size)
    const edge = { x: clamp(p.x, x, x + w), y: clamp(p.y, y, y + h) }
    const score = Math.max(0, gap - distance(p, edge) - 1e-6) * 1e4 + distance(p, { x: px, y: py })
    if (score < cost) {
      best = p
      cost = score
    }
  }
  return best!
}

type Travel = Exclude<Command, { type: 'play' }>
interface Leg {
  start: number
  duration: number
  from: Location
  to: Location
  arc: number
}

export class Flight {
  private leg?: Leg
  private destination: Travel = { v: 1, type: 'home' }
  private right = true
  private next = Infinity
  private current: Location
  private area: Rect
  private origin: Point
  private reduced = false
  constructor(
    area: Rect,
    home: Point,
    readonly size: number,
  ) {
    if (!isRect(area) || !isPoint(home) || !number(size) || size <= 0)
      throw new RangeError('Invalid stage')
    this.area = { ...area }
    this.origin = { ...home }
    this.current = fit({ ...this.origin, scale: 1 }, area, size)
  }

  get mode() {
    return this.destination.type
  }
  get direction() {
    return this.leg ? (this.leg.to.x >= this.leg.from.x ? 1 : -1) : 0
  }
  get look() {
    const dest = this.destination
    if (this.leg || dest.type !== 'focus') return
    const { x, y, width, height } = dest.rect
    const dx = x + width / 2 - this.current.x,
      dy = y + height / 2 - this.current.y
    const d = Math.hypot(dx, dy) || 1
    return { x: dx / d, y: dy / d }
  }

  resize(area: Rect, home: Point, now: number) {
    if (!isRect(area) || !isPoint(home)) throw new RangeError('Invalid bounds')
    this.current = fit(this.sample(now), area, this.size)
    this.area = { ...area }
    this.origin = { ...home }
    this.plan(now, true)
  }
  reduce(value: boolean, now: number) {
    if (this.reduced === value) return
    this.sample(now)
    this.reduced = value
    this.plan(now, true)
  }
  send(cmd: Travel, now: number) {
    if (!accepts(cmd)) return false
    this.sample(now)
    this.destination = structuredClone(cmd)
    if (cmd.type === 'patrol') this.right = this.current.x < this.area.x + this.area.width / 2
    this.plan(now)
    return true
  }
  private plan(now: number, instant = false) {
    const area = this.area,
      cmd = this.destination
    const patrol = cmd.type === 'patrol' && !this.reduced
    let to: Location
    if (cmd.type === 'focus') to = beside(cmd.rect, area, this.size)
    else if (cmd.type === 'fly') to = fit({ ...cmd.point, scale: cmd.scale ?? 1 }, area, this.size)
    else if (patrol)
      to = fit(
        {
          x: area.x + area.width * (this.right ? 0.84 : 0.16),
          y: area.y + area.height * (this.right ? 0.57 : 0.45),
          scale: 0.82,
        },
        area,
        this.size,
      )
    else to = fit({ ...this.origin, scale: 1 }, area, this.size)
    if (!instant && this.leg && distance(to, this.leg.to) < 0.5 && to.scale === this.leg.to.scale) return
    // A scrolling target should not restart the ease-in on every frame.
    if (
      !instant &&
      this.leg &&
      cmd.type === 'focus' &&
      this.leg.to.scale === to.scale &&
      distance(to, this.leg.to) < Math.max(40, this.size * 0.35)
    ) {
      this.leg.to = to
      return
    }
    const from = this.current
    const d = distance(from, to)
    this.next = Infinity
    if (this.reduced || instant || (d < 0.5 && from.scale === to.scale)) {
      this.leg = undefined
      this.current = to
      if (patrol) this.next = now + 700
      return
    }
    const duration =
      d < 40 && to.scale === from.scale
        ? 110
        : patrol
          ? clamp(d * 2.8, 1200, 4300)
          : clamp(220 + d * 0.76, 240, 1050)
    const height = d < 80 ? 0 : Math.min(140, d * 0.22)
    const arc = Math.min(from.y, to.y) - area.y < height + this.size / 2 ? height : -height
    this.leg = { start: now, from, to, arc, duration }
  }

  sample(now: number): Location {
    if (now >= this.next) {
      this.right = !this.right
      this.plan(now)
    }
    const leg = this.leg
    if (!leg) return this.current
    const u = clamp((now - leg.start) / leg.duration, 0, 1)
    if (u === 1) {
      this.leg = undefined
      if (this.mode === 'patrol') this.next = now + 700
      return (this.current = leg.to)
    }
    // Smooth tangents at both ends, including the vertical part of the arc.
    const t = u * u * (3 - 2 * u),
      a = leg.from,
      b = leg.to
    return (this.current = fit(
      {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t + leg.arc * 4 * t * (1 - t),
        scale: a.scale + (b.scale - a.scale) * t,
      },
      this.area,
      this.size,
    ))
  }
}
