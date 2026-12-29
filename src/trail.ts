import type { Point } from './flight.js'
import type { Palette } from './paint.js'

export type TrailStyle = 'ribbon' | 'dust' | 'comet'

interface Knot extends Point {
  at: number
  distance: number
}

const lifetime = 300
const period = 10
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function between(a: Knot, b: Knot, t: number): Knot {
  return {
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    at: mix(a.at, b.at, t),
    distance: mix(a.distance, b.distance, t),
  }
}

/** Sample the actual orb in stage coordinates. Fixed simulation-time knots keep
 * playback speed and display refresh rate out of the particle spacing. */
export class Trail {
  private knots: Knot[] = []
  private last?: Knot
  private vx = 0
  private vy = 0

  reset() {
    this.knots.length = 0
    this.last = undefined
    this.vx = this.vy = 0
  }

  sample(now: number, x: number, y: number, radius: number, size: number, moving: boolean) {
    const last = this.last
    if (!last && !moving) return
    if (!last || now < last.at || (moving && now - last.at > 150)) {
      this.reset()
      if (moving) {
        this.last = { x, y, at: now, distance: 0 }
        this.knots.push(this.last)
      }
      return
    }
    // A stopped pet may bob, but it must not tow the fading path along with it.
    if (!moving && now - last.at >= lifetime) {
      this.reset()
      return
    }
    if (moving && now > last.at) {
      const dt = now - last.at
      const d = Math.hypot(x - last.x, y - last.y)
      const next = { x, y, at: now, distance: last.distance + d }
      // Smooth velocity before taking its magnitude. Opposing velocities
      // cancel during a reversal, so the old trail dims before the new one grows.
      const follow = 1 - Math.exp(-dt / 46)
      this.vx = mix(this.vx, (1000 * (x - last.x)) / dt, follow)
      this.vy = mix(this.vy, (1000 * (y - last.y)) / dt, follow)
      for (let at = this.knots[this.knots.length - 1].at + period; at <= now; at += period) {
        this.knots.push(between(last, next, (at - last.at) / dt))
      }
      this.last = next
      while (this.knots[0].at < now - lifetime) this.knots.shift()
    }

    const head = this.last!
    const power = clamp((Math.hypot(this.vx, this.vy) - 50) / (300 + 23 * radius))
    if (power <= 0 || !radius) return
    // Clip along arc length, never by chord distance. A hairpin should not
    // bring an old, already vanished section back into view.
    // Reserve space for the off-centre orb and drifting sparks at 2x zoom.
    const reach = Math.min(size * 1.38, radius * (7 + 6 * power), 2.05 * size - 4.8 * radius)
    const path = [head]
    let farthest = 0
    for (let i = this.knots.length - 1; i >= 0; i--) {
      const knot = this.knots[i]
      // Stop at the apex of a tight reversal instead of folding a bright
      // flat-ended strip back through the orb.
      const distance = Math.hypot(knot.x - head.x, knot.y - head.y)
      if (distance + 0.5 < farthest) break
      farthest = Math.max(farthest, distance)
      const prev = path[path.length - 1]
      if (head.distance - knot.distance >= reach) {
        path.push(
          between(prev, knot, (reach - head.distance + prev.distance) / (prev.distance - knot.distance)),
        )
        break
      }
      if (prev.distance - knot.distance > 0.25) path.push(knot)
    }
    if (path.length < 2) return
    const length = head.distance - path[path.length - 1].distance
    const opacity =
      Math.sqrt(power) * clamp((length / radius - 1) / 1.8) * (1 - (now - head.at) / lifetime) ** 2
    if (opacity < 0.01) return
    return { path, length, power, opacity, radius }
  }
}

type Wake = NonNullable<ReturnType<Trail['sample']>>
const colors = {
  grove: ['#acffba', '#fffbcb'],
  frost: ['#91deff', '#edfaff'],
  dusk: ['#ff99c1', '#fff0c9'],
}

function ribbon(
  ctx: CanvasRenderingContext2D,
  wake: Wake,
  glow: string,
  light: string,
  strength: number,
) {
  const { path, length, radius, power, opacity } = wake
  const head = path[0],
    tail = path[path.length - 1]
  // Smooth the two edges separately. Normals come from the local tangent,
  // so a curved wake follows the flight instead of pointing at its start.
  const strip = path.map((p, i) => {
    const a = path[Math.max(i - 1, 0)],
      b = path[Math.min(i + 1, path.length - 1)]
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = (p.distance - tail.distance) / length
    const width = (radius * (0.48 + power * 0.24) * t ** 1.35) / Math.max(0.01, Math.hypot(dx, dy))
    return { x: p.x, y: p.y, nx: -dy * width, ny: dx * width }
  })
  function layer(scale: number, color: string, alpha: number) {
    const shade = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y)
    shade.addColorStop(0, color)
    shade.addColorStop(0.48, color + 'ac')
    shade.addColorStop(1, color + '00')
    ctx.fillStyle = shade
    ctx.globalAlpha = opacity * alpha * strength
    ctx.beginPath()
    for (const side of [1, -1]) {
      const offset = side * scale
      for (let i = 0; i < strip.length; i++) {
        const j = side > 0 ? i : strip.length - 1 - i
        const p = strip[j],
          q = strip[j + side]
        const x = p.x + offset * p.nx,
          y = p.y + offset * p.ny
        if (!i || !q) ctx.lineTo(x, y)
        else ctx.quadraticCurveTo(x, y, (x + q.x + offset * q.nx) / 2, (y + q.y + offset * q.ny) / 2)
      }
    }
    ctx.fill()
  }
  layer(1.22, glow, 0.08)
  layer(0.86, glow, 0.13)
  layer(0.58, glow, 0.21)
  layer(0.34, light, 0.35)
  layer(0.15, light, 0.85)
}

function dust(ctx: CanvasRenderingContext2D, wake: Wake, size: number, light: string) {
  const { path, radius, power, opacity, length } = wake
  const head = path[0]
  // Anchor sparks to distance already flown. Seed their drift from their
  // index so they do not shimmer randomly when the frame rate changes.
  const spacing = Math.max(5, size * 0.119)
  let n = Math.floor(head.distance / spacing)
  ctx.strokeStyle = light
  ctx.lineCap = 'round'
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    while (n * spacing >= b.distance) {
      const t = clamp((head.distance - n * spacing) / length)
      const d = a.distance - b.distance
      const p = between(a, b, (a.distance - n * spacing) / d)
      const dx = (a.x - b.x) / d,
        dy = (a.y - b.y) / d
      const drift = radius * (0.42 + 0.47 * t) * Math.sin(n * 2.4)
      const slide = spacing * 0.38 * Math.cos(n * 1.33)
      const x = p.x - dy * drift + dx * slide,
        y = p.y + dx * drift + dy * slide + radius * t * t * 0.46
      const weight = 0.5 + 0.5 * Math.cos(n * 4.27)
      const streak = radius * power ** 3 * (1 - t) * weight ** 3 * 0.22
      const alpha = opacity * Math.sin(Math.PI * t) ** 0.7
      const width = Math.max(1.5, radius * 0.18) * (0.45 + 0.55 * weight) * (1.35 - t)
      ctx.beginPath()
      ctx.moveTo(x - dx * streak, y - dy * streak)
      ctx.lineTo(x + dx * streak, y + dy * streak)
      ctx.globalAlpha = alpha * 0.13
      ctx.lineWidth = width * 2.6
      ctx.stroke()
      ctx.globalAlpha = alpha * 0.9
      ctx.lineWidth = width
      ctx.stroke()
      n--
    }
  }
}

export function drawTrail(
  ctx: CanvasRenderingContext2D,
  wake: Wake,
  size: number,
  style: TrailStyle,
  palette: Palette,
) {
  const [glow, light] = colors[palette]
  ctx.save()
  // In comet mode let the sparks lead. Only hint at their path during a dash.
  if (style !== 'dust') ribbon(ctx, wake, glow, light, style === 'comet' ? 0.1 + 0.12 * wake.power : 1)
  if (style !== 'ribbon') dust(ctx, wake, size, light)
  ctx.restore()
}
