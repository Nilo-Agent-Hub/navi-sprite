import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Flight,
  ClipPlayer,
  accepts,
  makeTracks,
  poseAt,
  actions,
  durations,
  activity,
  beside,
} from '../dist/index.js'

test('all tracks sample at fractional frames, hold the transition pose and loop', () => {
  const tracks = makeTracks()
  assert.equal(actions.length, 20)
  for (const key of actions) {
    const player = new ClipPlayer(tracks)
    const frames = tracks.clips[key]
    assert.equal(frames.length * tracks.frameMs, durations[key])
    assert.ok(frames.every((row) => row.every(Number.isFinite)))
    assert.deepEqual(player.sample(key, 0), poseAt(key, 0))
    assert.equal(player.sample(key, 0), undefined)
    const middle = frames[0].map((n, i) => n + 0.5 * (frames[1][i] - n))
    assert.deepEqual(player.sample(key, 10), middle)
    assert.deepEqual(player.sample(key, durations[key]), frames[0])
  }
  const seed = poseAt('sleeping', 0)
  const player = new ClipPlayer(tracks, seed)
  assert.deepEqual(player.sample('waiting', 0), seed)
  const transition = [...player.sample('waiting', 63)]
  assert.deepEqual(player.sample('working', 67), transition)
  assert.deepEqual(player.sample('working', 267), tracks.clips.working[10])
  assert.throws(() => new ClipPlayer({ ...tracks, frameMs: 0 }), RangeError)
  assert.equal(activity(true, true, true), 'waiting')
  assert.equal(activity(false, true, false), 'listening')
})
test('reject malformed, unknown and nonfinite events', () => {
  const rect = { x: -1920, y: 12, width: 2, height: 4 }
  for (const cmd of [
    undefined,
    {},
    null,
    { v: 2, type: 'home' },
    { v: 1, type: 'post' },
    { v: 1, type: 'play', action: '__proto__' },
    { v: 1, type: 'play', action: 'idle', once: 'no' },
    { v: 1, type: 'fly', point: { x: 4, y: NaN } },
    { v: 1, type: 'fly', point: rect, scale: 3 },
    { v: 1, type: 'focus', rect: { ...rect, width: -1 } },
    { v: 1, type: 'focus', rect: { ...rect, x: Infinity } },
  ])
    assert.equal(accepts(cmd), false)
  assert.ok(accepts({ v: 1, type: 'focus', rect }))
})
const area = { x: -1100, y: -50, width: 1100, height: 850 }
const home = { x: -200, y: 200 },
  point = { x: -450, y: 100 }
test('placement beside edges, leaving the control clear on a negative-origin display', () => {
  for (const x of [-1100, -300, -80])
    for (const y of [-50, 420, 770]) {
      const t = { x, y, width: 80, height: 30 }
      const p = beside(t, area, 120)
      const r = 0.42 * 60
      assert.ok(p.x >= -1100 + r && p.x <= -r && p.y >= -50 + r && p.y <= 800 - r)
      assert.ok(p.x + r <= x || p.x - r >= x + 80 || p.y + r <= y || p.y - r >= y + 30)
    }
})
test('flight blends from the current point on interruption, stays in bounds, returns to scale 1', () => {
  const f = new Flight(area, home, 120)
  f.send({ v: 1, type: 'fly', point }, 0)
  const halfway = { ...f.sample(170) }
  f.send({ v: 1, type: 'focus', rect: { ...point, width: 20, height: 30 } }, 170)
  assert.deepEqual(f.sample(170), halfway)
  for (let i = 171; i < 1500; i += 13) {
    const { x, y, scale } = f.sample(i)
    const r = scale * 60
    assert.ok(x >= area.x + r && y >= area.y + r && x <= -r && y <= 800 - r)
  }
  assert.equal(f.sample(1500).scale, 0.42)
  assert.equal(f.look.x, -1)
  f.send({ v: 1, type: 'home' }, 1500)
  assert.deepEqual(f.sample(2700), { ...home, scale: 1 })
})
test('retargeting every frame follows a scrolling control', () => {
  const f = new Flight(area, home, 120)
  for (let i = 0; i < 60; i++)
    f.send({ v: 1, type: 'focus', rect: { x: -750, y: 100 + i, width: 100, height: 12 } }, i * 16)
  assert.ok(f.sample(960).x < -600)
  assert.equal(f.sample(1100).y, 165)
})
test('patrol alternates, motion reduction stops travel, tiny areas shrink the tile', () => {
  const f = new Flight(area, home, 120)
  f.send({ v: 1, type: 'patrol' }, 0)
  assert.equal(f.direction, -1)
  f.sample(5000)
  f.sample(5800)
  assert.equal(f.direction, 1)
  f.reduce(true, 5900)
  assert.deepEqual(f.sample(6000), { ...home, scale: 1 })
  f.send({ v: 1, type: 'fly', point, scale: 2 }, 6100)
  assert.deepEqual(f.sample(6100), { ...point, scale: 2 })
  f.resize({ x: 0, y: 0, width: 30, height: 30 }, home, 6200)
  assert.deepEqual(f.sample(6200), { x: 15, y: 15, scale: 0.25 })
})
