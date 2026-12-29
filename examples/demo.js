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
const names = [
  '待机',
  '倾听',
  '工作',
  '等回复',
  '思考',
  '检查',
  '敲键盘',
  '打盹',
  '招呼',
  '跳跃',
  '庆祝',
  '难过',
  '惊喜',
  '点头',
  '摇头',
  '转圈',
  '右飞',
  '左飞',
  '专注',
  '落地',
]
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
  document.querySelectorAll('#actions canvas').forEach((el, i) => {
    const ctx = el.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 75, 75)
    ctx.clearRect(-75, -75, 150, 150)
    paint(ctx, poseAt(actions[i], i ? 0.42 : 0), 142, { palette })
  })
}
actions.forEach((action, i) => {
  const el = document.createElement('button')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 150
  el.append(canvas, names[i])
  el.setAttribute('aria-pressed', i === 0)
  el.onclick = () => {
    restore()
    press('#actions button', el)
    one('#mode').textContent = names[i]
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
function toggle() {
  reduced = !reduced
  slow.disabled = reduced
  one('#patrol').disabled = reduced
  one('#motion').setAttribute('aria-pressed', reduced)
  if (reduced && pet.state.mode === 'patrol') restore()
  pet.configure({ reducedMotion: reduced })
}
one('#motion').setAttribute('aria-pressed', reduced)
one('#patrol').disabled = reduced
slow.disabled = reduced
one('#motion').onclick = toggle
previews()
