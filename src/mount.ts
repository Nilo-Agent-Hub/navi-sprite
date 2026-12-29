import { Flight, accepts, type Command, type Point, type Rect, type Location } from './flight.js'
import { makeTracks, durations, poseAt, type Action } from './motion.js'
import { paint, type PaintOptions } from './paint.js'
import { Airborne } from './airborne.js'
import { ClipPlayer } from './player.js'

export interface Options extends PaintOptions {
  size?: number
  home?: (area: Rect) => Point
  reducedMotion?: boolean
  trails?: boolean
}

let tracks: ReturnType<typeof makeTracks> | undefined
/** Mount in a positioned, untransformed container. All command coordinates are local CSS pixels. */
export function mount(host: HTMLElement, options: Options = {}) {
  options = { ...options }
  const size = options.size ?? 128
  const home = options.home ?? ((r) => ({ x: r.width - size * 0.62, y: r.height - size * 0.62 }))
  const area = () => ({ x: 0, y: 0, width: host.clientWidth, height: host.clientHeight })
  const flight = new Flight(area(), home(area()), size)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas 2D unavailable')
  const diameter = Math.ceil((size * 2.25) / 2) * 2
  Object.assign(canvas.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: diameter + 'px',
    height: diameter + 'px',
    pointerEvents: 'none',
    willChange: 'transform',
  })
  canvas.setAttribute('aria-hidden', 'true')
  host.append(canvas)
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const reduced = () => options.reducedMotion ?? media.matches
  let rate = 1,
    epoch = performance.now(),
    offset = 0
  const clock = () => offset + (performance.now() - epoch) * rate
  const clips = (tracks ??= makeTracks())
  const player = new ClipPlayer(clips)
  let airborne = new Airborne()
  let underlying: readonly number[] = clips.clips.idle[0]
  let base: Action = 'idle',
    gesture: Action | undefined,
    until = 0
  let action: Action = 'idle',
    pose: readonly number[] = clips.clips.idle[0]
  let current = flight.sample(clock())
  let frame = 0,
    disposed = false,
    visible = true
  let target: Element | undefined, prev: Rect | undefined
  let history: (Point & { at: number; radius: number })[] = []
  let orbitMix = 0,
    drawnAt = clock()

  function local(el: Element): Rect {
    const r = el.getBoundingClientRect(),
      h = host.getBoundingClientRect()
    return {
      x: r.left - h.left - host.clientLeft + host.scrollLeft,
      y: r.top - h.top - host.clientTop + host.scrollTop,
      width: r.width,
      height: r.height,
    }
  }
  function syncTarget(now: number) {
    if (!target) return
    const rect = local(target)
    if (
      !target.isConnected ||
      !target.getClientRects().length ||
      rect.x + rect.width < 0 ||
      rect.x > host.clientWidth ||
      rect.y + rect.height < 0 ||
      rect.y > host.clientHeight
    ) {
      resizeObserver.unobserve(target)
      target = undefined
      flight.send({ v: 1, type: 'home' }, now)
    } else if (
      !prev ||
      ['x', 'y', 'width', 'height'].some(
        (k) => Math.abs(prev![k as keyof Rect] - rect[k as keyof Rect]) > 0.4,
      )
    ) {
      prev = rect
      flight.send({ v: 1, type: 'focus', rect }, now)
    }
  }
  function draw(now: number) {
    const still = reduced()
    syncTarget(now)
    current = flight.sample(now)
    const { x, y, scale } = current
    const dir = flight.direction
    if (now >= until) gesture = undefined
    action = dir
      ? dir > 0
        ? 'fly-right'
        : 'fly-left'
      : (gesture ?? (flight.mode === 'focus' && base === 'idle' ? 'focus' : base))
    if (still) pose = poseAt(action, action === 'idle' ? 0 : 0.42)
    else {
      const look = action === 'focus' ? flight.look : undefined
      underlying = player.sample(dir || look ? base : action, now) ?? underlying
      pose = airborne.sample(now, underlying, flight.course, look)
    }
    // Enlarge the orbit where there is room, keeping focus targets clear.
    // The same pose still fits one cell when used as an avatar or a sprite.
    const circling = action === 'spinning' && flight.mode !== 'focus'
    const step = Math.min(1, (now - drawnAt) / 175)
    drawnAt = now
    orbitMix = still ? 0 : Math.max(0, Math.min(1, orbitMix + (circling ? step : -step)))
    const unit = (size * scale) / 512
    const roomX = Math.max(0, Math.min(x, host.clientWidth - x) - (size * scale) / 2)
    const roomY = Math.max(0, Math.min(y, host.clientHeight - y) - (size * scale) / 2)
    const centerX = x + orbitMix * (pose[0] - 256) * Math.min(2.1 * unit, roomX / 90)
    const centerY = y + orbitMix * (pose[1] - 306) * Math.min(1.3 * unit, roomY / 110)
    const pixels = Math.ceil(diameter * Math.min(3, window.devicePixelRatio || 1))
    if (canvas.width !== pixels || canvas.height !== pixels) canvas.width = canvas.height = pixels
    const dpr = pixels / diameter
    canvas.style.transform =
      'translate3d(' +
      (Math.round(centerX * dpr) / dpr - diameter / 2) +
      'px,' +
      (Math.round(centerY * dpr) / dpr - diameter / 2) +
      'px,0)'
    ctx!.setTransform(dpr, 0, 0, dpr, pixels / 2, pixels / 2)
    ctx!.clearRect(-diameter / 2, -diameter / 2, diameter, diameter)
    if (!still && options.trails !== false && options.effects !== false) {
      const orbX = centerX + (pose[0] - 256) * unit,
        orbY = centerY + (pose[1] - 256) * unit
      history = history.filter(
        (p) => now - p.at < 320 && Math.hypot(centerX - p.x, centerY - p.y) < diameter * 0.46,
      )
      const prev = history[history.length - 1]
      if (
        (dir || circling) &&
        (!prev || (now - prev.at >= 22 && Math.hypot(orbX - prev.x, orbY - prev.y) > 4))
      )
        history.push({ x: orbX, y: orbY, at: now, radius: unit * pose[2] * 0.14 })
      for (const p of history) {
        const t = (now - p.at) / 320
        ctx!.globalAlpha = 0.85 * (1 - t)
        ctx!.fillStyle = '#fff4b5'
        ctx!.beginPath()
        ctx!.arc(
          p.x - centerX,
          p.y - centerY + 10 * t * t,
          Math.max(0.1, p.radius * (1 - t)),
          0,
          2 * Math.PI,
        )
        ctx!.fill()
      }
      ctx!.globalAlpha = 1
    }
    paint(ctx!, pose, size * scale, options)
  }
  function tick() {
    frame = 0
    if (disposed || document.hidden || !visible) return
    draw(clock())
    if (!reduced()) frame = requestAnimationFrame(tick)
  }
  function refresh() {
    if (frame) cancelAnimationFrame(frame)
    tick()
  }
  let lastBounds = area()
  function resize() {
    const bounds = area()
    if (bounds.width === lastBounds.width && bounds.height === lastBounds.height) return
    lastBounds = bounds
    flight.resize(bounds, home(bounds), clock())
    prev = undefined
    refresh()
  }
  function preference() {
    flight.reduce(reduced(), clock())
    if (reduced()) airborne = new Airborne()
    history = []
    refresh()
  }
  function scroll() {
    if (target && reduced()) refresh()
  }
  const resizeObserver = new ResizeObserver((entries) => {
    if (entries.some((e) => e.target === host)) resize()
    else if (reduced()) refresh()
  })
  resizeObserver.observe(host)
  const observer = new IntersectionObserver((entries) => {
    visible = !!entries[0]?.isIntersecting
    refresh()
  })
  observer.observe(host)
  media.addEventListener('change', preference)
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('scroll', scroll, true)
  preference()

  function send(command: Command) {
    if (disposed || !accepts(command)) return false
    const now = clock()
    if (command.type === 'play') {
      gesture = undefined
      if (command.once && !reduced()) {
        gesture = command.action
        until = now + durations[command.action]
      } else if (!command.once) base = command.action
    } else {
      if (target) resizeObserver.unobserve(target)
      target = undefined
      flight.send(command, now)
    }
    refresh()
    return true
  }
  return {
    canvas,
    send,
    get state(): Location & { mode: string; action: Action } {
      return { ...current, mode: flight.mode, action }
    },
    play: (action: Action, once = false) => send({ v: 1, type: 'play', action, once }),
    focus(element: Element) {
      if (disposed) return
      if (target) resizeObserver.unobserve(target)
      if (element === host) return
      resizeObserver.observe(element)
      target = element
      prev = undefined
      refresh()
    },
    patrol: () => send({ v: 1, type: 'patrol' }),
    home: () => send({ v: 1, type: 'home' }),
    setPlaybackRate(speed: number) {
      if (!Number.isFinite(speed) || speed <= 0 || speed > 4)
        throw new RangeError('Expected speed in (0,4]')
      const now = performance.now()
      offset += (now - epoch) * rate
      epoch = now
      rate = speed
      refresh()
    },
    configure(next: PaintOptions & Pick<Options, 'reducedMotion' | 'trails'>) {
      Object.assign(options, next)
      preference()
    },
    destroy() {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      resizeObserver.disconnect()
      media.removeEventListener('change', preference)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('scroll', scroll, true)
      target = undefined
      canvas.remove()
    },
  }
}
