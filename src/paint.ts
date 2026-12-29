type Ctx = CanvasRenderingContext2D
const palettes = {
  grove: ['#124940', '#428e78', '#aef6d0', '#fff6d8', '#ffb849', '#ff937a'],
  frost: ['#263f69', '#6387c3', '#adebff', '#fff9f2', '#ffcb60', '#ff9d9d'],
  dusk: ['#503766', '#a3578d', '#ffd3e4', '#fff1da', '#ffa943', '#f98989'],
} as const
export type Palette = keyof typeof palettes
export interface PaintOptions {
  palette?: Palette
  style?: 'sprout' | 'light'
  effects?: boolean
  look?: { x: number; y: number }
}
const tau = Math.PI * 2
const cache = new Map<string, Path2D>()
function path(d: string) {
  let p = cache.get(d)
  if (!p) {
    p = new Path2D(d)
    cache.set(d, p)
  }
  return p
}

/** The caller owns the backing store and transform. The tile is centered at (0,0). */
export function paint(ctx: Ctx, pose: readonly number[], size: number, options: PaintOptions = {}) {
  const [
    x,
    y,
    tilt,
    gx,
    gy,
    open,
    smile,
    mouth,
    squash,
    wave,
    reach,
    fold,
    happy,
    brow,
    turnX,
    turnY,
    alert,
    spark,
    zzz,
    lens,
    drop,
    keys,
    beat,
    sweep,
    s,
    c,
  ] = pose
  const [ink, mid, mint, milk, gold, pink] = palettes[options.palette ?? 'grove']
  const minimal = options.style === 'light'
  const fx = options.effects !== false
  const look = options.look ?? { x: gx, y: gy }
  type Fill = string | CanvasGradient
  function ellipse(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: Fill,
    line = 0,
    stroke: string = ink,
  ) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, tau)
    ctx.fillStyle = fill
    ctx.fill()
    if (line) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = line
      ctx.stroke()
    }
  }
  function shape(d: string, fill: Fill, line = 0, stroke: string = ink) {
    const p = path(d)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(p)
    }
    if (line) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = line
      ctx.stroke(p)
    }
  }
  function star(x: number, y: number, r: number, fill: Fill, stroke = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r / 10, r / 10)
    shape('M0 -11 Q2 -2 10 0 Q2 2 0 11 Q-2 2 -10 0 Q-2 -2 0 -11Z', fill, stroke)
    ctx.restore()
  }
  ctx.save()
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.scale(size / 210, size / 210)
  ctx.translate(x, y + 8)
  ctx.rotate(tilt + Math.atan2(turnY, turnX))
  if (fx) {
    const glow = ctx.createRadialGradient(0, 0, 15, 0, 0, 80)
    glow.addColorStop(0, milk + 'ca')
    glow.addColorStop(0.46, mint + '60')
    glow.addColorStop(1, mint + '00')
    ellipse(0, 0, 80, 80, glow)
  }
  // Fore and hind wings flex independently. The far pair foreshortens on turns.
  for (const side of [-1, 1])
    for (const upper of [false, true]) {
      ctx.save()
      ctx.scale(side, upper ? 1 : -1)
      ctx.translate(18, upper ? -11 : -7)
      const flap = upper ? beat : 0.55 * beat + 0.84 * sweep
      const length = upper ? 74 : 53
      const angle =
        (upper ? 0.64 : 0.9) +
        (0.24 * flap + 0.09 * sweep) * (1 - 0.77 * fold) +
        fold * (upper ? 0.84 : -0.49)
      ctx.rotate(angle)
      ctx.scale(
        (1 - 0.16 * sweep) * (upper ? 1 : 0.87),
        (length / 76) * (1 - 0.12 * flap - 0.28 * fold) * (1 - 0.12 * side * look.x),
      )
      const w = ctx.createLinearGradient(-14, -58, 10, -10)
      w.addColorStop(0, '#fffff4')
      w.addColorStop(0.55, mint)
      w.addColorStop(1, mid)
      shape(
        'M0 1 C-20 -10 -21 -52 -7 -72 Q0 -82 7 -73 C23 -52 19 -18 0 1Z',
        minimal ? milk : w,
        minimal ? 0 : 3,
      )
      if (!minimal) {
        shape('M0 -10 Q-4 -34 0 -61 M-2 -34 L9 -49 M-2 -43 L-9 -53', '', 1.8, mid)
        ellipse(-6, -63, 2.9, 4, '#fff')
        ellipse(6, -56, 1.8, 2.2, '#fff')
      }
      ctx.restore()
    }
  ctx.save()
  ctx.scale(1 / squash, squash)
  if (!minimal) {
    // Boots, leaf collar and the sprung double leaf.
    for (const d of [-1, 1]) {
      ctx.save()
      ctx.scale(d, 1)
      ctx.translate(15, 33 + 2 * d * sweep)
      ctx.rotate(-0.23 + 0.15 * d * s)
      ellipse(0, 0, 8, 12, gold, 3.5)
      ctx.restore()
    }
    ctx.save()
    ctx.translate(0, -34)
    ctx.rotate(0.14 * sweep - 0.4 * tilt)
    shape('M0 3 Q-3 -10 3 -19', '', 4)
    shape('M1 -8 Q-19 -4 -21 -24 Q-4 -26 1 -8Z', mint, 3)
    shape('M1 -10 Q3 -34 25 -31 Q23 -11 1 -10Z', mint, 3)
    shape('M2 -10 L15 -23 M0 -8 L-12 -17', '', 2, mid)
    ctx.restore()
  }
  const body = ctx.createRadialGradient(-12, -21, 2, 0, 2, 41)
  body.addColorStop(0, '#ffffff')
  body.addColorStop(0.7, milk)
  body.addColorStop(1, '#f9d490')
  ellipse(0, 0, 39, 38, minimal ? milk : body, minimal ? 0 : 3.8)
  if (!minimal) {
    shape('M-32 22 Q-1 39 32 22 Q23 43 0 42 Q-22 43 -32 22Z', mid, 3)
    shape('M-26 26 Q-10 19 -1 31 Q-14 39 -26 26Z M26 26 Q10 19 1 31 Q14 39 26 26Z', mint, 2)
    star(0, 33, 9, gold, 2.6)
    ctx.save()
    ctx.translate(look.x * 10, look.y * 7)
    for (const d of [-1, 1]) {
      ctx.save()
      ctx.scale(d, 1)
      ellipse(22, 7, 6.6, 3.3, pink)
      ctx.translate(13, -3)
      if (happy > 0.5 || open < 0.19) {
        ctx.scale(1, happy > 0.5 ? 1 : -1)
        shape('M-5 1 Q0 -6 5 1', '', 3.5)
      } else {
        ctx.rotate(-0.28 * brow)
        ellipse(0, 0, 4.7, 7.5 * open, ink)
        ellipse(-1.2, -2.6 * open, 1.75, 1.85 * open, '#fff')
        if (Math.abs(brow) > 0.3) shape('M-5 -10 L4 -11', '', 2.7)
      }
      ctx.restore()
    }
    if (mouth > 0.18) {
      ellipse(0, 6, 3 + 2.4 * smile + mouth, 2 + 4.2 * mouth, ink)
      if (mouth > 0.5) ellipse(0, 8, 2.8, 1.7, pink)
    } else {
      ctx.beginPath()
      ctx.moveTo(-5, 5)
      ctx.quadraticCurveTo(0, 5 + 8 * smile, 5, 5)
      ctx.strokeStyle = ink
      ctx.lineWidth = 2.8
      ctx.stroke()
    }
    ctx.restore()
    for (const d of [-1, 1]) {
      ctx.save()
      ctx.scale(d, 1)
      ctx.translate(32 - 13 * reach - 14 * keys, 13 - 9 * reach + keys * d * 5 * beat)
      ctx.rotate(-0.48 - (d > 0 ? wave * 2.25 + lens * 1.15 : reach * 0.6))
      ellipse(0, 6, 7.6, 12, milk, 3)
      ctx.restore()
    }
    if (lens > 0.03) {
      ctx.save()
      ctx.translate(23, 2 + 5 * s)
      ctx.scale(lens, lens)
      shape('M10 9 L22 22', '', 10)
      shape('M10 9 L22 22', '', 4, gold)
      ellipse(0, 0, 14, 14, '#a5e6f580', 6)
      ellipse(0, 0, 14, 14, '#ffffff18', 2, gold)
      shape('M-9 0 Q-8 -8 0 -9', '', 2.5, 'white')
      ctx.restore()
    }
    if (keys > 0.1) {
      ctx.save()
      ctx.translate(0, 32)
      ctx.scale(keys, keys)
      shape('M-24 -7 H24 L31 7 H-31Z', mint, 3)
      for (let i = -2; i < 3; i++) ellipse(i * 9, 0, 3, 2.3, mid)
      ctx.restore()
    }
    if (drop > 0.02) {
      ctx.save()
      ctx.translate(-28, 7 + 12 * drop)
      ctx.scale(drop, drop)
      shape('M0 -7 Q-12 7 0 8 Q12 7 0 -7Z', '#8be7fd', 2.4)
      ctx.restore()
    }
  }
  ctx.restore()
  if (fx) {
    if (alert > 0.02) {
      ctx.save()
      ctx.translate(29, -37)
      ctx.rotate(0.6)
      for (const d of [-1, 0, 1]) {
        ctx.rotate(d * 0.48)
        ctx.translate(0, -12)
        ctx.scale(alert, alert)
        ellipse(0, 0, 3.8, 9, gold, 1.8)
        ctx.scale(1 / alert, 1 / alert)
        ctx.translate(0, 12)
        ctx.rotate(-d * 0.48)
      }
      ctx.restore()
    }
    if (spark > 0.02)
      for (const d of [-1, 1]) star(d * (56 + 6 * s), 9 + d * 19 * c, spark * (9 + d * 3 * c), gold, 1.2)
    if (zzz > 0.02) {
      ctx.save()
      ctx.translate(43, -34 + 5 * s)
      ctx.scale(zzz, zzz)
      shape('M-5 -5 H6 L-5 6 H6 M10 -26 H24 L10 -12 H24', '', 4, mid)
      ctx.restore()
    }
  }
  ctx.restore()
}
