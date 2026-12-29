import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Flight, poseAt, durations } from '../dist/index.js'
import { Airborne } from '../dist/airborne.js'

const stage = { x: 0, y: 0, width: 1000, height: 500 }
const target = { v: 1, type: 'fly', point: { x: 800, y: 250 } }
const span = (pose) => Math.hypot(pose[97] - pose[31], pose[98] - pose[32])
const range = (arr) => Math.max(...arr) - Math.min(...arr)
const samples = (key) => Array.from({ length: 120 }, (_, i) => poseAt(key, i / 120))
const tip = (p, i) => Math.hypot(p[i] - p[0], p[i + 1] - p[1])

test('focus keeps both upper wings wide and inside the tile throughout each independent wing beat', () => {
  for (const heading of [-1, -0.5, 0, 0.5, 1])
    for (const climb of [-1, 0, 1])
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 32; j++) {
          const p = poseAt('focus', i / 8, j / 32, { heading, climb, thrust: 0, brake: 0 })
          assert.ok(p.slice(19).every((v) => v >= 12 && v <= 500))
          for (const wing of [19, 85]) {
            // The first and third cubic endpoints sit opposite one another.
            // Measure their signed separation perpendicular to the root-tip axis.
            const dx = p[wing + 12] - p[0],
              dy = p[wing + 13] - p[1]
            const span = Math.hypot(dx, dy)
            const area = dx * (p[wing + 19] - p[wing + 7]) - dy * (p[wing + 18] - p[wing + 6])
            assert.ok(span - p[2] > 50)
            assert.ok((wing === 19 ? area : -area) / span > 25)
          }
        }
})

test('both headings expose a real stroke independent of whole-body movement', () => {
  for (const key of ['fly-left', 'fly-right']) {
    const poses = samples(key)
    assert.ok(range(poses.map(span)) > 90)
    for (const i of [31, 97]) {
      assert.ok(range(poses.map((p) => p[i] - p[0])) > 35)
      assert.ok(range(poses.map((p) => p[i + 1] - p[1])) > 45)
    }
    for (const p of poses) assert.ok(Math.min(tip(p, 31), tip(p, 97)) > p[2])
    const exported = Array.from({ length: 8 }, (_, i) => poseAt(key, i / 8, i / 4))
    assert.ok(range(exported.map(span)) > 70)
  }
})
test('shake turns both ways around the orb, orbit banks without turning upside down', () => {
  const shake = samples('shaking')
  const bias = shake.map((p) => tip(p, 31) - tip(p, 97))
  assert.ok(Math.min(...bias) < -75 && Math.max(...bias) > 75)
  assert.ok(range(shake.map((p) => p[0])) < 25)
  const orbit = samples('spinning')
  assert.ok(range(orbit.map((p) => p[0])) >= 175)
  assert.ok(range(orbit.map((p) => p[1])) >= 95)
  assert.ok(range(orbit.map((p) => p[2])) > 16)
  assert.ok(orbit.every((p) => p[32] < p[1] && p[98] < p[1]))
  for (const p of [...shake, ...orbit]) assert.ok(p.slice(19).every((n) => n > 0 && n < 512))
})
test('a curved flight climbs, brakes and carries its tangent through a reversal', () => {
  const f = new Flight(stage, { x: 180, y: 250 }, 120)
  f.send(target, 0)
  f.sample(130)
  assert.ok(f.course.climb > 0.5)
  f.sample(550)
  assert.ok(f.course.brake > 0.9 && f.course.climb < 0)
  f.sample(800)
  assert.equal(f.course, undefined)
  f.send({ v: 1, type: 'home' }, 900)
  const start = f.sample(1200)
  f.send(target, 1200)
  assert.deepEqual(f.sample(1200), start)
  assert.ok(f.sample(1205).x < start.x)
  assert.ok(f.sample(1400).x > start.x)
})
test('the wing clock keeps running through repeated focus switches and braking', () => {
  const air = new Airborne(),
    f = new Flight(stage, { x: 165, y: 280 }, 160)
  const widths = []
  for (let ms = 0; ms <= 1900; ms += 10) {
    if (ms % 260 === 0 && ms < 1200)
      f.send(
        { v: 1, type: 'focus', rect: { x: ms % 520 === 0 ? 800 : 70, y: 220, width: 36, height: 26 } },
        ms,
      )
    f.sample(ms)
    const p = air.sample(ms, poseAt('idle', ms / durations.idle), f.course, f.look)
    widths.push(span(p))
    assert.ok(p.every(Number.isFinite))
  }
  for (let i = 12; i < widths.length - 25; i += 5) assert.ok(range(widths.slice(i, i + 25)) > 35)
  assert.ok(f.look)
})
