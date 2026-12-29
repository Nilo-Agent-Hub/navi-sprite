// The outlines are cubic splines in wing-local coordinates (chord, span).
// During a stroke the tip lags behind the root and the chord rolls about the spar.
const fore = [
  [-18, 0],
  [-28, 34],
  [-34, 83],
  [-30, 125],
  [-26, 166],
  [-13, 203],
  [-2, 207],
  [11, 211],
  [28, 179],
  [32, 136],
  [37, 82],
  [23, 32],
  [14, 0],
]
const hind = [
  [-14, 2],
  [-24, 34],
  [-21, 80],
  [-4, 99],
  [0, 104],
  [3, 103],
  [7, 98],
  [26, 75],
  [25, 36],
  [11, 0],
]
export const cubics = [4, 3, 3, 4] as const
export const rad = Math.PI / 180
export interface Stroke {
  beat: number
  turn: number
  glide: number
  power: number
}
const { cos, sin } = Math

export function wing(
  stroke: Stroke,
  side: number,
  upper: boolean,
  emit: (x: number, y: number) => void,
) {
  const { beat, turn, glide, power } = stroke
  const near = side < 0
  const mix = (front: number, profile: number) => front + turn * (profile - front)
  const rootX = upper ? mix(35, near ? 14 : 7) : mix(26, near ? 49 : -40)
  const rootY = upper ? mix(53, near ? 49 : 28) : mix(49, near ? -6 : 30)
  const length = upper
    ? mix(near ? 1 - 0.039 * glide : 0.986 - 0.237 * glide, near ? 0.985 : 0.39)
    : mix(near ? 0.985 : 0.99 - 0.22 * glide, near ? 1.58 : 0.98)
  const width = upper
    ? mix(near ? 1 + 0.07 * glide : 1 - 0.2 * glide, near ? 1.32 : 0.64)
    : mix(near ? 1 : 0.99 - 0.13 * glide, near ? 1.63 : 0.84)
  const start = beat + side * (0.048 + 0.1 * glide) - (upper ? 0 : 0.98)

  function basis(t: number) {
    const phase = start + (0.5 - t) * (upper ? 0.92 : 0.68)
    const c = power * cos(phase),
      s = power * sin(phase)
    const yaw =
      rad *
      (upper
        ? mix(31 - 11.4 * c + 6.8 * s, near ? 1.8 - 5 * c + 4 * s : 7 - 4 * c)
        : mix(27 - 4.2 * c + 3.2 * s, near ? 98 - 6.3 * c + 4 * s : -53 + 4 * c + 2 * s))
    const pitch =
      rad *
      (upper ? mix(27.5 - 22.5 * c, near ? 22 - 18 * c : 68 - 9 * c) : mix(24 - 15 * c, 19 - 14 * c))
    const roll =
      rad *
      (upper
        ? (25 - 24 * s + 5 * c) * (1 - 0.19 * turn) * (0.74 + 0.4 * t)
        : (20 - 16 * s) * (0.84 + 0.24 * t))
    const x = sin(yaw),
      y = cos(yaw),
      z = sin(pitch) * sin(roll)
    return [x * cos(pitch), y * cos(pitch), y * cos(roll) - x * z, -x * cos(roll) - y * z]
  }

  for (const [chord, span] of upper ? fore : hind) {
    const t = span / (upper ? 207 : 102)
    // Integrate the changing local tangent, then offset across the chord.
    let x = 0,
      y = 0
    for (let n = 0; n < 4; n++) {
      const axis = basis((t * (n + 0.5)) / 4)
      x += axis[0]
      y += axis[1]
    }
    const axis = basis(t)
    const px = rootX + (span * length * x) / 4 + width * chord * axis[2]
    const py = rootY + (span * length * y) / 4 + width * chord * axis[3]
    emit(side * px, upper ? -py : py)
  }
}

/** Signed heading in radians and stroke bias for free flight. A positive heading
 * trails both wings towards screen left. The body remains upright in a turn. */
export interface Steering {
  heading: number
  spread: number
}

/** Project both local wing planes through one yaw. Pitch carries the sweep into
 * depth, while the leading edge twists with a delay towards the tip. */
export function airfoil(
  stroke: Pick<Stroke, 'beat' | 'power'>,
  steering: Steering,
  side: number,
  upper: boolean,
  emit: (x: number, y: number) => void,
) {
  const { heading, spread } = steering
  const yawX = cos(heading),
    yawZ = sin(heading)
  const sign = upper ? -1 : 1
  const phase = stroke.beat - (upper ? 0 : 1.08) + side * 0.085 * yawZ
  const drive = stroke.power * (1 - side * yawZ * 0.09)
  function axes(t: number) {
    const angle = phase + (0.45 - t) * (upper ? 1.04 : 0.81)
    const down = drive * cos(angle),
      back = drive * sin(angle)
    const sweep =
      rad * (upper ? 37 + spread - 21 * down + 7 * back : 31 + spread * 0.55 - 15 * down + 6 * back)
    const pitch = rad * (upper ? 29 - 21 * down + 6 * back : 23 - 17 * down)
    const roll = rad * (21 - 23 * back + 5 * down) * (0.74 + 0.4 * t)
    const x = sin(sweep),
      y = cos(sweep),
      p = sin(pitch),
      q = cos(pitch)
    // Orthogonal span and chord vectors before projection. Rear depth is negative.
    const spanX = side * x * q * yawX - p * yawZ
    const spanY = sign * y * q
    const edgeX = side * (y * cos(roll) - x * p * sin(roll)) * yawX - q * sin(roll) * yawZ
    const edgeY = -sign * (x * cos(roll) + y * p * sin(roll))
    return [spanX, spanY, edgeX, edgeY]
  }
  const rootX = side * (upper ? 34 : 27) * yawX - 23 * yawZ
  const rootY = sign * (upper ? 51 : 47)
  for (const [width, length] of upper ? fore : hind) {
    const t = length / (upper ? 207 : 102)
    let x = rootX,
      y = rootY
    for (let n = 0; n < 4; n++) {
      const [dx, dy] = axes((t * (n + 0.5)) / 4)
      x += (length * dx) / 4
      y += (length * dy) / 4
    }
    const [sx, sy, ex, ey] = axes(t)
    // Edge-on, the projected chord can run along the spar or even flip
    // winding. Ease it towards a rounded silhouette normal to the spar.
    const inv = (side * sign) / Math.hypot(sx, sy)
    const nx = sy * inv,
      ny = -sx * inv
    const visible = ex * nx + ey * ny
    const mix = Math.max(0, Math.min(1, (0.8 - visible) / 0.55))
    const weight = mix * mix * (3 - 2 * mix)
    const thickness = upper ? 0.57 : 0.62
    emit(
      x + width * (ex + weight * (nx * thickness - ex)),
      y + width * (ey + weight * (ny * thickness - ey)),
    )
  }
}
