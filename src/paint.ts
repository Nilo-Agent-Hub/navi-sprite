import { cubics } from './wing.js'

// Default colors are the original avatar colors, including separate wing opacities.
const tones = {
  grove: {
    orb: '#FFF6DE',
    wings: ['#f4fce7d9', '#f4fce7cc', '#f8f9e6d1', '#f8f9e6e6'],
    light: ['#edffd6c7', '#d7ffc4b5', '#b5f6aa6b', '#92ec9c26', '#7be2960a', '#7be29600'],
  },
  frost: {
    orb: '#f7fcff',
    wings: ['#d7efffd9', '#d7efffcc', '#e3f5ffd1', '#e3f5ffe6'],
    light: ['#eafaffc7', '#c7edffb5', '#9ae1ff6b', '#6dcaff26', '#96bfff0a', '#96bfff00'],
  },
  dusk: {
    orb: '#fff2de',
    wings: ['#ffe0e6d9', '#ffe0e6cc', '#ffefdcd1', '#ffefdce6'],
    light: ['#ffebe0c7', '#ffdac7b5', '#ffb4c76b', '#f096cf26', '#ed83b20a', '#ed83b200'],
  },
}
const stops = [0, 0.32, 0.41, 0.57, 0.78, 1]
export type Palette = keyof typeof tones
export interface PaintOptions {
  palette?: Palette
  style?: 'light'
  effects?: boolean
  /** Override the three task glints independently of the halo. */
  signals?: boolean
  look?: { x: number; y: number }
}

/** Draw a 512-unit pose centered in a transparent tile. The caller owns the transform. */
export function paint(
  ctx: CanvasRenderingContext2D,
  pose: readonly number[],
  size: number,
  options: PaintOptions = {},
) {
  const [x, y, r, halo] = pose
  const tone = tones[options.palette ?? 'grove']
  ctx.save()
  ctx.scale(size / 512, size / 512)
  ctx.translate(-256, -256)
  if (options.look) {
    // Tip towards the target without changing the relative wing lengths.
    ctx.translate(x, y)
    if (options.look.x < 0) ctx.scale(-1, 1)
    ctx.rotate(0.22 * options.look.y)
    ctx.translate(-x, -y)
  }
  if (options.effects !== false) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, halo)
    for (let i = 0; i < stops.length; i++) glow.addColorStop(stops[i], tone.light[i])
    ctx.fillStyle = glow
    ctx.fillRect(x - halo, y - halo, 2 * halo, 2 * halo)
  }
  let j = 19
  for (let i = 0; i < cubics.length; i++) {
    ctx.fillStyle = tone.wings[i]
    ctx.beginPath()
    ctx.moveTo(pose[j++], pose[j++])
    for (let n = 0; n < cubics[i]; n++) {
      ctx.bezierCurveTo(pose[j++], pose[j++], pose[j++], pose[j++], pose[j++], pose[j++])
    }
    ctx.fill()
  }
  ctx.fillStyle = tone.orb
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = tone.orb
  ctx.lineCap = 'round'
  if (options.signals ?? options.effects !== false)
    for (let i = 4; i < 19; i += 5) {
      if (pose[i + 4] <= 0) continue
      const cx = pose[i],
        cy = pose[i + 1],
        dx = pose[i + 2],
        dy = pose[i + 3]
      ctx.beginPath()
      if (dx === 0 && dy === 0) {
        ctx.arc(cx, cy, pose[i + 4], 0, Math.PI * 2)
        ctx.fill()
        continue
      }
      ctx.lineWidth = 2 * pose[i + 4]
      ctx.moveTo(cx - dx, cy - dy)
      ctx.lineTo(cx + dx, cy + dy)
      ctx.stroke()
    }
  ctx.restore()
}
