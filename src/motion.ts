import type { Tracks } from './player.js'
import { rad, wing } from './wing.js'

export const durations = {
  idle: 4800,
  listening: 2400,
  working: 2400,
  waiting: 2400,
  thinking: 2790,
  review: 2400,
  typing: 1200,
  sleeping: 3990,
  waving: 1200,
  jumping: 990,
  success: 1590,
  failed: 2010,
  surprised: 1200,
  nodding: 1200,
  shaking: 1200,
  spinning: 1590,
  'fly-right': 810,
  'fly-left': 810,
  focus: 2010,
  landing: 1200,
} as const
export type Action = keyof typeof durations
export const actions = Object.keys(durations) as Action[]
export type Activity = 'idle' | 'listening' | 'working' | 'waiting'
export function activity(running: boolean, composing: boolean, waiting: boolean): Activity {
  return waiting ? 'waiting' : running ? 'working' : composing ? 'listening' : 'idle'
}

const { PI, sin, cos, exp, round } = Math
const bell = (x: number, width: number) => exp(-((x / width) ** 2))
function ease(x: number) {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}
function windowed(t: number, start: number, peak: number, hold: number, end: number) {
  return ease((t - start) / (peak - start)) * (1 - ease((t - hold) / (end - hold)))
}

/** One 512-unit pose. Optional wingPhase re-times strokes for sparse sprite grids. */
export function poseAt(action: Action, phase: number, wingPhase?: number) {
  const u = phase - Math.floor(phase),
    a = 2 * PI * u,
    s = sin(a),
    c = cos(a)
  const s2 = sin(2 * a),
    s3 = sin(3 * a),
    rise = (1 - c) / 2
  let x = 256,
    y = 303 + 6 * c,
    bank = 3 * s,
    scale = 0.9,
    orb = 1,
    halo = 1
  let beat = round(durations[action] / 270) * a,
    turn = 0,
    glide = 0,
    power = 0.88,
    mirror = false
  let bob = 1.3,
    flash = 0
  switch (action) {
    case 'idle': {
      const t = u * 4.8
      glide = windowed(t, 0.18, 0.73, 1, 1.64)
      turn = windowed(t, 1.87, 2.53, 3.09, 3.92)
      const dip = bell(t - 1.97, 0.23),
        leap = windowed(t, 1.98, 2.42, 2.68, 3.11)
      const spring = bell(t - 2.47, 0.13),
        sway = bell(t - 3.65, 0.27)
      beat = 21 * a + 0.47 * s3 - 0.37 * s2 + 0.48 * s + 0.8
      power = 0.93 + 0.11 * dip - 0.12 * glide - 0.14 * turn + 0.1 * spring
      x = 256 - 22 * s + 6 * s2 - 12 * glide + 15 * turn + 4 * leap - 8 * sway
      y = 311 - 14 * s2 + 6 * s3 - 13 * glide + 6 * dip - 24 * leap - 7 * spring - 12 * turn
      bob = 1.55
      bank = 3.3 - 5.5 * s2 - 16 * glide + 7 * dip - 29 * turn - 5 * spring + 9 * sway
      scale = 0.933 + 0.033 * c + 0.021 * cos(2 * a) + 0.016 * dip + 0.028 * turn
      orb = 1 + 0.009 * s3 + 0.046 * spring + 0.024 * turn
      halo = 0.9 + 0.07 * cos(2 * a) + 0.04 * s3 + 0.23 * turn + 0.12 * spring
      break
    }
    case 'listening':
      turn = 0.86
      power = 0.57
      beat = 9 * a + 0.35 * s
      x = 275 + 4 * s
      y = 288 + 6 * s2
      bank = -21 + 3 * s
      scale = 0.995
      halo = 1.18 + 0.11 * s2
      orb = 1.06 + 0.025 * s2
      break
    case 'working':
      glide = 0.57 + 0.18 * s
      power = 1
      beat = 12 * a + 0.52 * s2
      x = 256 + 29 * s
      y = 304 - 14 * s2
      bank = -8 + 14 * c
      halo = 0.94 + 0.12 * cos(3 * a)
      orb = 0.98 + 0.035 * cos(3 * a)
      break
    case 'waiting': {
      const lift = ((1 + c) / 2) ** 6
      turn = 1
      power = 0.75
      beat = 10 * a + 0.32 * s
      x = 284 + 6 * s
      y = 298 - 23 * lift + 5 * s2
      bank = -27 - 5 * lift
      scale = 0.96
      halo = 1 + 0.21 * lift
      orb = 1 + 0.065 * lift
      break
    }
    // Other actions use only body movement, the same four foils and light.
    case 'thinking':
      turn = 0.48 + 0.24 * c
      power = 0.46
      beat = 7 * a + 0.45 * s
      x += 10 * s
      bank = -11 + 14 * s
      halo = 1 + 0.16 * s2
      break
    case 'review':
      turn = 0.73
      power = 0.65
      x += 31 * s
      bank = -18 + 9 * c
      y += 8 * s2
      halo = 1 + 0.2 * cos(3 * a)
      flash = 0.65 * bell(u - 0.52, 0.095)
      break
    case 'typing':
      beat = 7 * a
      bank = 9 * s3
      x += 10 * s3
      y += 5 * cos(6 * a)
      orb = 1 + 0.035 * cos(6 * a)
      break
    case 'sleeping':
      power = 0.12
      beat = a
      y = 337 + 8 * c
      bank = 14 + 4 * s
      glide = 0.65
      halo = 0.76 + 0.12 * c
      orb = 0.95 + 0.03 * c
      break
    case 'waving':
      turn = 0.96 * rise
      bank = (-29 + 10 * s3) * rise
      y -= 24 * rise
      flash = rise
      beat = 6 * a + 0.8
      break
    case 'jumping':
      y = 315 + 22 * bell(u - 0.16, 0.09) - 62 * bell(u - 0.51, 0.18) + 12 * bell(u - 0.84, 0.1)
      beat = 5 * a
      scale = 0.84
      halo = 0.95 + 0.2 * rise
      break
    case 'success':
      bank = 22 * s
      y = 299 - 30 * s * s
      beat = 8 * a
      halo = 1.2 + 0.2 * s2
      flash = s * s
      break
    case 'failed':
      glide = 0.83
      bank = -20 * rise
      y += 47 * rise
      power = 0.9 - 0.76 * rise
      halo = 1 - 0.36 * rise
      break
    case 'surprised':
      flash = rise
      orb = 1 + 0.16 * rise
      halo = 1 + 0.36 * rise
      y -= 27 * rise
      beat = 7 * a
      break
    case 'nodding':
      turn = 0.71
      bank = -18 - 10 * s2
      y += 17 * s2
      power = 0.52
      break
    case 'shaking':
      bank = 16 * s3
      x += 30 * s3
      beat = 6 * a
      break
    case 'spinning':
      bank = (a - s) / rad
      y = 256 + 42 * c
      scale = 0.81
      halo = 1 + 0.18 * rise
      break
    case 'fly-left':
    case 'fly-right':
      mirror = action === 'fly-left'
      bank = -38 + 6 * s2
      x += mirror ? -23 : 23
      y = 269 + 9 * s2
      turn = 0.96
      beat = 5 * a
      power = 1
      break
    case 'focus':
      turn = 0.92
      power = 0.48
      bank = -23 + 5 * s
      y = 286 + 9 * s
      halo = 1.14 + 0.14 * c
      break
    case 'landing':
      glide = 0.6 * rise
      power = 1 - 0.85 * rise
      y += 41 * rise
      beat = 4 * a + 1.5 * s
      orb = 1 - 0.07 * rise
      break
  }

  if (wingPhase !== undefined) beat = 2 * PI * wingPhase + 0.8
  y += bob * cos(beat - 0.5)
  const row = [x, y, 83 * scale * orb, 212 * scale * halo]
  for (let i = 0; i < 3; i++) {
    const z = 4.8 * u - 2.41 - 0.046 * i
    let k = flash,
      radius = 138
    if (action === 'idle') {
      const peak = windowed(z, 0, 0.115, 0.39, 0.58)
      radius = 123 + 17 * ease(z / 0.48) + 17 * (1 - peak)
      k = peak * (1 + 0.135 * bell(z - 0.126, 0.055))
    } else if (action === 'waiting') k = 0.82 + 0.24 * cos(2 * a - 0.56 * i)
    const theta = (-66 + 24 * i) * rad,
      dx = scale * cos(theta),
      dy = scale * sin(theta)
    row.push(x + radius * dx, y + radius * dy, dx * k * 11, dy * k * 11, scale * k * 7)
  }
  const ca = cos(bank * rad),
    sa = sin(bank * rad),
    sign = mirror ? -1 : 1
  const stroke = { beat, glide, turn, power }
  // Keep the path order stable across direction changes for interpolation.
  for (let i = 0; i < 4; i++)
    wing(stroke, i < 2 ? sign : -sign, i === 0 || i === 3, (px, py) => {
      row.push(x + sign * scale * (ca * px - sa * py), y + scale * (sa * px + ca * py))
    })
  return row.map((v) => round(v) || 0)
}

export function makeTracks(): Tracks<Action> {
  const frameMs = 30,
    clips = {} as Record<Action, number[][]>
  for (const key of actions) {
    const n = durations[key] / frameMs
    clips[key] = Array.from({ length: n }, (_, i) => poseAt(key, i / n))
  }
  return { frameMs, blendMs: 220, clips }
}
