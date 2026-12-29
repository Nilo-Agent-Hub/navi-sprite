import type { Tracks } from './player.js'
import { rad, wing, airfoil, type Steering } from './wing.js'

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
  shaking: 1440,
  spinning: 1740,
  'fly-right': 960,
  'fly-left': 960,
  focus: 2010,
  landing: 1200,
  recording: 2100,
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

/** Continuous flight controls. Heading and climb are signed, thrust and
 * braking are positive. All controls have unit magnitude or less. */
export interface Course {
  heading: number
  climb: number
  thrust: number
  brake: number
}

/** One 512-unit pose. Optional wingPhase re-times strokes for sparse sprite grids. */
export function poseAt(action: Action, phase: number, wingPhase?: number, course?: Course) {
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
    power = 0.88
  let steering: Steering | undefined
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
      steering = { heading: 0.56 + 0.17 * rise, spread: 0 }
      power = 0.57
      x += 16 * rise
      bank = -15 + 7 * rise
      y += 4 * s
      halo = 1 + 0.14 * rise
      break
    case 'typing':
      steering = { heading: 0.54 + 0.08 * rise, spread: 2 }
      power = 0.58
      beat = 5 * a + 0.25 * s
      bank = -13 + 3 * s
      x += 7 * rise
      y = 303 - 5 * s
      halo = 1 + 0.1 * rise
      break
    case 'recording': {
      const settle = windowed(u, 0.58, 0.75, 0.8, 1)
      steering = { heading: 0.62 - 0.13 * settle, spread: 1 }
      power = 0.56 + 0.18 * settle
      bank = -15 + 9 * rise - 4 * settle
      x += 8 * rise
      y = 298 + 15 * rise - 9 * settle
      orb = 1 + 0.05 * settle
      halo = 1 + 0.21 * settle
      break
    }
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
    case 'nodding': {
      // Two bows with a small lift before each dip. The second is softer.
      const dip = bell(u - 0.34, 0.085) + 0.67 * bell(u - 0.62, 0.08)
      const lift = bell(u - 0.19, 0.09) + 0.65 * bell(u - 0.49, 0.075)
      beat = 5 * a + 0.48 * s2
      steering = { heading: 0.39 + 0.22 * dip, spread: 7 * lift - 5 * dip }
      bank = -5 + 12 * dip - 5 * lift
      y = 304 + 23 * dip - 8 * lift
      power = 0.8 + 0.24 * lift
      bob = 2.8
      break
    }
    case 'shaking': {
      // Look first. The center catches up a fraction later, then settles.
      const envelope = windowed(u, 0.06, 0.2, 0.65, 0.94)
      const sweep = 4 * PI * (u - 0.14)
      const glance = sin(sweep) * envelope * (1.13 - 0.38 * u)
      const follow = sin(sweep - 0.72) * envelope
      steering = { heading: 1.1 * glance, spread: 3 * envelope }
      bank = -9 * follow
      x += 11 * follow
      y = 306 - 7 * glance * glance
      scale = 0.92
      beat = 6 * a + 0.24 * s2
      power = 0.8 + 0.18 * envelope
      bob = 2.5
      break
    }
    case 'spinning': {
      // A horizontal circuit viewed from above. Tangential heading leads
      // the orbit, while the outside wing supports the bank.
      const theta = a - 0.72 * s
      const depth = cos(theta),
        lateral = sin(theta)
      const speed = 1 - 0.72 * c
      steering = { heading: 0.88 * cos(theta + 0.22), spread: 3 * speed }
      x += 90 * lateral
      y = 280 + 51 * depth - 10 * speed
      scale = 0.74 + 0.13 * depth - 0.1 * lateral * lateral
      bank = -16 * lateral - 9 * depth
      halo = 1 + 0.12 * depth
      beat = 8 * a - 0.52 * s
      power = 0.82 + 0.12 * speed
      bob = 3
      break
    }
    case 'fly-left':
    case 'fly-right': {
      const { heading, climb, thrust, brake } = course ?? {
        heading: action === 'fly-left' ? -1 : 1,
        climb: 0.38 * s,
        thrust: 0.8 + 0.13 * c,
        brake: 0,
      }
      steering = { heading: heading * (0.53 + 0.19 * thrust), spread: 10 * brake + 4 * climb }
      bank = heading * (-10 - 10 * thrust + 6 * climb + 24 * brake)
      x += heading * (7 + 9 * thrust)
      y = 303 + 5 * s - 5 * climb + 6 * brake
      scale = 0.88
      beat = 5 * a + 0.34 * s
      power = 0.91 + 0.14 * thrust + 0.12 * brake
      bob = 4 + 2 * thrust
      halo = 1 + 0.08 * thrust + 0.1 * brake
      break
    }
    case 'focus': {
      const facing = course?.heading ?? 1
      steering = { heading: 0.56 * facing, spread: 1.5 }
      bank = facing * (-12 + 3 * s - 8 * (course?.climb ?? 0))
      y = 302 + 6 * s
      beat = 8 * a + 0.28 * s
      halo = 1.14 + 0.14 * c
      power = 0.7
      break
    }
    case 'landing': {
      const sink = windowed(u, 0.12, 0.55, 0.62, 0.95)
      const brake = bell(u - 0.38, 0.13)
      steering = { heading: 0.24 * s, spread: 14 * brake }
      power = 0.9 - 0.61 * sink + 0.28 * brake
      y = 303 + 39 * sink - 7 * brake
      beat = 5 * a + 1.1 * s
      orb = 1 - 0.06 * sink
      break
    }
  }

  if (wingPhase !== undefined) beat = 2 * PI * wingPhase + 0.8
  y += bob * cos(beat - 0.5)
  const row = [x, y, 83 * scale * orb, 212 * scale * halo]
  for (let i = 0; i < 3; i++) {
    // Reuse the three glints for small task cues, clear of the wing sweep.
    if (action === 'typing') {
      const pulse = windowed(u - 0.18 * i, 0.03, 0.21, 0.23, 0.44)
      row.push(x + 103 + 31 * i, y - 44 - 14 * pulse, 0, 0, 7 + 4 * pulse)
      continue
    }
    if (action === 'recording') {
      // Write left to right, hold, then gather the lines back into the light.
      const ink = ease((u - 0.04 - 0.15 * i) / 0.15)
      const fold = ease((u - 0.71 + 0.04 * i) / 0.21)
      const half = (i === 2 ? 18 : 31) * ink * (1 - fold)
      row.push(
        x + 102 + half - 40 * fold,
        y + (22 * i - 68) * (1 - fold),
        half,
        0,
        6 * ease(ink * 4) * (1 - fold),
      )
      continue
    }
    if (action === 'review') {
      const scan = i === 1
      row.push(x + 98 + (scan ? 16 + 52 * rise : 42 * i), y - 47, 0, scan ? 12 : 0, scan ? 6 : 5)
      continue
    }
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
    sa = sin(bank * rad)
  const stroke = { beat, glide, turn, power }
  // Keep the path order stable across direction changes for interpolation.
  const emit = (px: number, py: number) => {
    row.push(x + scale * (ca * px - sa * py), y + scale * (sa * px + ca * py))
  }
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? 1 : -1,
      upper = i === 0 || i === 3
    if (steering) airfoil(stroke, steering, side, upper, emit)
    else wing(stroke, side, upper, emit)
  }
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
