let target, previous
function follow() {
  if (!target) return
  const { x, y, width, height } = target.getBoundingClientRect()
  const key = [x, y, width, height].join(',')
  if (previous !== key) {
    window.companion.focus({ x, y, width, height })
    previous = key
  }
}
document.querySelectorAll('input,#second').forEach((el) => {
  el.addEventListener('focus', () => {
    target = el
    previous = null
    follow()
  })
  el.addEventListener('click', () => {
    target = el
    previous = null
    follow()
  })
})
document.querySelectorAll('[data-mode]').forEach(
  (el) =>
    (el.onclick = () => {
      target = null
      window.companion.command({ v: 1, type: el.dataset.mode })
    }),
)
document.querySelectorAll('[data-action]').forEach(
  (el) =>
    (el.onclick = () => {
      window.companion.command({
        v: 1,
        type: 'play',
        action: el.dataset.action,
        once: ['success', 'waving'].includes(el.dataset.action),
      })
    }),
)
window.addEventListener('scroll', follow, true)
window.addEventListener('resize', follow)
