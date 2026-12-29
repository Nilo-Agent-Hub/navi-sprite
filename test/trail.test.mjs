import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Trail } from '../dist/trail.js'

function fly(speed, fps = 60, radius = 18, trail = new Trail()) {
  let wake
  for (let i = 0; i <= fps; i++) {
    wake = trail.sample((1000 * i) / fps, (speed * i) / fps, 60, radius, 128, true)
  }
  return wake
}

test('the wake grows with speed, shrinks with the pet and stays bounded', () => {
  const cruise = fly(300),
    sprint = fly(1100)
  assert.equal(fly(25), undefined)
  assert.ok(sprint.length > cruise.length * 1.6)
  assert.ok(sprint.opacity > cruise.opacity)
  assert.ok(fly(1100, 60, 7).length < sprint.length)
  assert.ok(fly(3500).length < 1.4 * 128)
})

test('fixed-time sampling keeps straight flight consistent across refresh rates', () => {
  for (const speed of [300, 1100]) {
    const reference = fly(speed)
    for (const fps of [24, 30, 90, 120, 144, 240]) {
      const wake = fly(speed, fps)
      assert.ok(wake.path.length <= 32)
      assert.ok(Math.abs(wake.length - reference.length) < 0.01)
      assert.ok(Math.abs(wake.opacity - reference.opacity) < 0.01)
      assert.ok(wake.path.every((p) => Math.abs(p.x - (speed * p.at) / 1000) < 0.01))
    }
  }
})

test('a reversal releases the old stroke, a pause and a resize cannot leave a bridge', () => {
  const trail = new Trail()
  fly(800, 60, 18, trail)
  for (let t = 10; t <= 150; t += 10) {
    const wake = trail.sample(1000 + t, 800 - t, 60, 18, 128, true)
    if (wake) assert.ok(wake.path.every((p) => p.x >= 800 - t && p.x <= 800))
  }
  assert.equal(trail.sample(1450, 300, 100, 18, 128, true), undefined)
  assert.ok(trail.sample(1500, 400, 100, 18, 128, true))
  trail.reset()
  assert.equal(trail.sample(1510, 900, 100, 18, 128, true), undefined)
})

test('stopping leaves the wake in place as it fades, with no idle emission', () => {
  const trail = new Trail()
  const wake = fly(850, 60, 18, trail)
  const fading = trail.sample(1100, 857, 80, 18, 128, false)
  assert.equal(fading.path[0].x, 850)
  assert.equal(fading.path[0].y, 60)
  assert.ok(fading.opacity > 0 && fading.opacity < wake.opacity)
  assert.equal(trail.sample(1300, 855, 50, 18, 128, false), undefined)
  assert.equal(trail.sample(1400, 830, 40, 18, 128, false), undefined)
})
