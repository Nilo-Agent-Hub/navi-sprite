import { mount, actions, paint, poseAt } from '../src/index.ts'
import { woods } from './woods.js'
const one = (selector) => document.querySelector(selector)
const scene = one('#scene')
new ResizeObserver(() => woods(one('#woods'))).observe(scene)
const pet = mount(scene, {
  size: Math.min(220, scene.clientWidth * 0.48),
  home: ({ width, height }) => ({ x: width / 2, y: height * 0.48 }),
})
const press = (selector, current) =>
  document.querySelectorAll(selector).forEach((el) => el.setAttribute('aria-pressed', el === current))
// Presentation order is independent of the published sprite sheet rows.
const names = {
  idle: '待机',
  listening: '倾听',
  waiting: '等回复',
  working: '工作中',
  typing: '输入中',
  recording: '记录中',
  review: '检查中',
  thinking: '思考',
  sleeping: '打盹',
  waving: '招呼',
  jumping: '跳跃',
  success: '庆祝',
  failed: '难过',
  surprised: '惊喜',
  nodding: '点头',
  shaking: '摇头',
  spinning: '转圈',
  'fly-right': '右飞',
  'fly-left': '左飞',
  focus: '专注',
  landing: '落地',
}
one('#count').textContent = actions.length + ' MOTIONS'
let palette = 'grove',
  reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
function select(el, text) {
  press('#patrol,#home,.marker', el)
  one('#mode').textContent = text
}
function restore() {
  select(one('#home'), '自在悬停')
  pet.home()
  pet.play('idle')
  press('#actions button', one('#actions button'))
}
one('#home').onclick = restore
const slow = one('#slow')
const trails = one('#trails')
trails.onchange = () => {
  pet.configure({ trails: trails.value === 'off' ? false : trails.value })
}
slow.onclick = () => {
  const on = slow.getAttribute('aria-pressed') !== 'true'
  slow.setAttribute('aria-pressed', on)
  pet.setPlaybackRate(on ? 1 / 3 : 1)
}
one('#patrol').onclick = () => {
  if (reduced) return
  select(one('#patrol'), '林间巡航')
  pet.patrol()
}
document.querySelectorAll('.marker').forEach((el) => {
  const focus = () => {
    select(el, '跟随焦点 · ' + el.getAttribute('aria-label'))
    pet.focus(el)
  }
  el.onfocus = focus
  el.onclick = focus
})
scene.addEventListener('click', (e) => {
  if (e.target !== scene) return
  select(null, '自由飞行')
  const r = scene.getBoundingClientRect()
  pet.send({ v: 1, type: 'fly', point: { x: e.clientX - r.left, y: e.clientY - r.top }, scale: 0.72 })
})
function previews() {
  document.querySelectorAll('#actions canvas').forEach((el) => {
    const ctx = el.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 75, 75)
    ctx.clearRect(-75, -75, 150, 150)
    const action = el.parentElement.dataset.action
    paint(ctx, poseAt(action, action === 'idle' ? 0 : 0.42), 142, { palette })
  })
}
Object.entries(names).forEach(([action, label]) => {
  const el = document.createElement('button')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 150
  el.append(canvas, label)
  el.dataset.action = action
  el.setAttribute('aria-pressed', action === 'idle')
  el.onclick = () => {
    restore()
    press('#actions button', el)
    one('#mode').textContent = label
    pet.play(action)
  }
  one('#actions').append(el)
})
document.querySelectorAll('[data-palette]').forEach(
  (el) =>
    (el.onclick = () => {
      palette = el.dataset.palette
      press('[data-palette]', el)
      pet.configure({ palette })
      previews()
    }),
)
function updateControls() {
  slow.disabled = trails.disabled = one('#patrol').disabled = reduced
  one('#motion').setAttribute('aria-pressed', reduced)
}
one('#motion').onclick = () => {
  reduced = !reduced
  updateControls()
  if (reduced && pet.state.mode === 'patrol') restore()
  pet.configure({ reducedMotion: reduced })
}
updateControls()
previews()
