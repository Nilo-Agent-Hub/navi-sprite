import { Flight, accepts, type Command, type Point, type Rect, type Location } from './flight.js'
import { makeTracks, durations, poseAt, type Action } from './motion.js'
import { paint, type PaintOptions } from './paint.js'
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
  const clock = () => performance.now()
  const clips = (tracks ??= makeTracks())
  const player = new ClipPlayer(clips)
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
  let history: (Point & { at: number })[] = []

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
    else pose = player.sample(action, now) ?? pose
    const pixels = Math.ceil(diameter * Math.min(3, window.devicePixelRatio || 1))
    if (canvas.width !== pixels || canvas.height !== pixels) canvas.width = canvas.height = pixels
    const dpr = pixels / diameter
    canvas.style.transform =
      'translate3d(' +
      (Math.round(x * dpr) / dpr - diameter / 2) +
      'px,' +
      (Math.round(y * dpr) / dpr - diameter / 2) +
      'px,0)'
    ctx!.setTransform(dpr, 0, 0, dpr, pixels / 2, pixels / 2)
    ctx!.clearRect(-diameter / 2, -diameter / 2, diameter, diameter)
    if (!still && options.trails !== false && options.effects !== false) {
      history = history.filter((p) => now - p.at < 260 && Math.hypot(x - p.x, y - p.y) < diameter * 0.46)
      if (dir && (!history.length || now - history[history.length - 1].at >= 22))
        history.push({ x, y, at: now })
      for (const p of history) {
        const t = (now - p.at) / 260
        ctx!.globalAlpha = 0.8 * (1 - t)
        ctx!.beginPath()
        ctx!.arc(p.x - x, p.y - y + 8 * t, Math.max(0.1, size * 0.028 * (1 - t)), 0, 2 * Math.PI)
        ctx!.fillStyle = '#f9d780'
        ctx!.fill()
      }
      ctx!.globalAlpha = 1
    }
    paint(ctx!, pose, size * scale, { ...options, look: flight.look ?? options.look })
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
