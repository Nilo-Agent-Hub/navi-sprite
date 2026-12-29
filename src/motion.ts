import type { Tracks } from './player.js'

export const durations = {
  idle: 4800,
  listening: 2400,
  working: 1600,
  waiting: 2400,
  thinking: 2800,
  review: 2400,
  typing: 1200,
  sleeping: 4000,
  waving: 1200,
  jumping: 1000,
  success: 1600,
  failed: 2000,
  surprised: 1200,
  nodding: 1200,
  shaking: 1200,
  spinning: 1600,
  'fly-right': 800,
  'fly-left': 800,
  focus: 2000,
  landing: 1200,
} as const
export type Action = keyof typeof durations
export const actions = Object.keys(durations) as Action[]
export type Activity = 'idle' | 'listening' | 'working' | 'waiting'
export function activity(running: boolean, composing: boolean, waiting: boolean): Activity {
  return waiting ? 'waiting' : running ? 'working' : composing ? 'listening' : 'idle'
}

const { sin, cos, PI, exp } = Math
const pulse = (t: number, at: number, width: number) => exp(-(((t - at) / width) ** 2))

/** All channels are continuous so an interrupt can blend from any previous pose. */
export function poseAt(action: Action, phase: number) {
  const u = phase - Math.floor(phase)
  const a = u * 2 * PI,
    s = sin(a),
    c = cos(a)
  const lift = (1 - c) / 2
  let beat = Math.round(durations[action] / 320) * a
  let x = 0,
    y = 3 * c,
    tilt = 0.03 * s,
    gazeX = 0,
    gazeY = 0
  let open = 1 - pulse(u, 0.67, 0.024),
    smile = 0.35,
    mouth = 0,
    squash = 1
  let wave = 0,
    reach = 0,
    fold = 0,
    happy = 0,
    brow = 0,
    turn = 0
  let alert = 0,
    spark = 0,
    zzz = 0,
    lens = 0,
    drop = 0,
    keys = 0
  switch (action) {
    case 'idle':
      x = 3 * s
      y = 4 * sin(2 * a)
      gazeX = 0.38 * s
      tilt = 0.08 * s
      beat += 0.7 * s
      break
    case 'listening':
      tilt = -0.23 + 0.05 * s
      gazeX = -0.62
      gazeY = -0.28
      reach = 0.28
      beat = 5 * a
      mouth = 0.3
      break
    case 'working':
      beat = 9 * a
      x = 7 * s
      y = 4 * sin(2 * a)
      gazeX = 0.6 * c
      gazeY = 0.6
      tilt = 0.14 * c
      brow = 0.8
      reach = 0.55
      spark = 0.65
      break
    case 'typing':
      beat = 5 * a
      keys = 1
      gazeY = 0.88
      reach = 0.8
      brow = 0.55
      y = 2 * cos(3 * a)
      break
    case 'waiting':
      alert = 0.7 + 0.3 * c
      gazeY = -0.8
      reach = 0.6
      mouth = 0.52
      y = -6 * lift
      tilt = -0.18 + 0.12 * s
      open *= 1.08
      break
    case 'thinking':
      tilt = 0.2 * s
      gazeX = 0.84 * s
      gazeY = -0.75
      wave = 0.45
      smile = -0.2
      fold = 0.45
      break
    case 'review':
      lens = 1
      gazeX = 0.6
      gazeY = 0.35 * s
      tilt = 0.14 * s
      brow = 0.6
      x = 4 * s
      beat = 6 * a
      break
    case 'sleeping':
      fold = 0.96
      open = 0
      y = 8 + 2 * c
      tilt = 0.26
      zzz = 1
      squash = 0.96 + 0.035 * c
      mouth = 0.25 * lift
      beat = a
      break
    case 'waving':
      wave = Math.min(1, 3 * lift) * (0.83 + 0.17 * sin(3 * a))
      happy = lift
      tilt = -0.22 * lift
      smile = 1
      y = -6 * lift
      break
    case 'jumping':
      y = 8 * pulse(u, 0.16, 0.1) - 27 * pulse(u, 0.52, 0.2) + 7 * pulse(u, 0.86, 0.09)
      squash = 1 - y * 0.008
      happy = lift
      reach = lift
      mouth = lift
      beat = 5 * a
      break
    case 'success':
      spark = 1
      happy = 1
      smile = 1
      mouth = 0.65
      reach = 0.95
      tilt = 0.19 * s
      y = -10 * sin(a) ** 2
      beat = 7 * a
      break
    case 'failed':
      fold = 0.72
      tilt = -0.21 * lift
      y = 3 + 9 * lift
      gazeY = 0.83
      smile = -1
      brow = -1
      open *= 0.74
      drop = lift
      beat = 3 * a
      break
    case 'surprised':
      alert = lift
      mouth = lift
      y = -13 * lift
      reach = lift
      open = 1 + 0.32 * lift
      squash = 1 + 0.12 * lift
      break
    case 'nodding':
      gazeY = 0.8 * sin(2 * a)
      y = 6 * sin(2 * a)
      open *= 1 - 0.8 * Math.max(0, sin(2 * a))
      break
    case 'shaking':
      gazeX = sin(3 * a)
      x = 6 * gazeX
      tilt = 0.16 * gazeX
      smile = -0.6
      break
    case 'spinning':
      turn = a - s
      y = -8 * lift
      happy = 1
      spark = 1
      reach = 0.9
      break
    case 'fly-right':
    case 'fly-left': {
      const d = action === 'fly-right' ? 1 : -1
      beat = 5 * a
      x = d * 3
      y = 3 * sin(2 * a)
      tilt = 0.35 * d
      gazeX = d
      gazeY = -0.15
      reach = 0.38
      brow = 0.45
      break
    }
    case 'focus':
      gazeY = 0.82
      gazeX = -0.75
      tilt = -0.25 + 0.07 * s
      wave = 0.36
      y = 3 * s
      beat = 5 * a
      break
    case 'landing':
      y = 8 * lift
      squash = 1 - 0.15 * lift
      fold = lift
      happy = lift
      beat = 3 * a
      break
  }
  return [
    x,
    y,
    tilt,
    gazeX,
    gazeY,
    open,
    smile,
    mouth,
    squash,
    wave,
    reach,
    fold,
    happy,
    brow,
    cos(turn),
    sin(turn),
    alert,
    spark,
    zzz,
    lens,
    drop,
    keys,
    cos(beat),
    sin(beat),
    s,
    c,
  ]
}

export function makeTracks(): Tracks<Action> {
  const frameMs = 20
  const clips = {} as Record<Action, number[][]>
  for (const key of actions) {
    const n = durations[key] / frameMs
    clips[key] = Array.from({ length: n }, (_, i) => poseAt(key, i / n))
  }
  return { frameMs, blendMs: 180, clips }
}
