// A static, seeded stage. Only the small character canvas is repainted each frame.
export function woods(canvas) {
  let seed = 121
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const dpr = Math.min(devicePixelRatio, 2),
    w = canvas.clientWidth,
    h = canvas.clientHeight
  canvas.width = w * dpr
  canvas.height = h * dpr
  const g = canvas.getContext('2d')
  g.scale(dpr, dpr)
  const sky = g.createLinearGradient(0, 0, 0, h)
  ;['#0c3136', '#185451', '#438779', '#95b992', '#497969', '#0e3838'].forEach((col, i) =>
    sky.addColorStop(i / 5, col),
  )
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  function haze(x, y, r, color) {
    const glow = g.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, color)
    glow.addColorStop(1, '#aeffe000')
    g.fillStyle = glow
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  haze(w * 0.64, h * 0.5, h * 0.77, '#f1e8a253')
  for (let i = 0; i < 160; i++) {
    const x = random() * w,
      y = random() * h * 0.6,
      r = 0.35 + random()
    g.fillStyle = '#fffee6' + (random() > 0.5 ? '9a' : '55')
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
    if (i % 11 === 0) {
      g.fillRect(x - 0.5, y - 4, 1, 8)
      g.fillRect(x - 3, y - 0.5, 6, 1)
    }
  }
  function pine(x, y, height) {
    g.beginPath()
    g.moveTo(x, y - height)
    for (const side of [1, -1]) {
      for (let i = 1; i < 8; i++) {
        const t = side > 0 ? i : 8 - i
        const b = y - height + (height * t) / 7
        const radius = side * height * (t + 2) * (0.016 + 0.014 * random())
        if (side > 0) g.lineTo(x + radius * 0.44, b - height * 0.14)
        g.lineTo(x + radius, b)
        if (side < 0) g.lineTo(x + radius * 0.44, b - height * 0.14)
      }
    }
    g.fill()
  }
  for (let j = 0; j < 4; j++) {
    g.fillStyle = ['#588c7b', '#397569', '#245c53', '#10453f'][j]
    for (let i = 0; i <= w; i += 2) {
      const t = i / w
      const r =
        h *
        (0.47 +
          0.078 * j +
          0.14 * Math.sin(4 * t + j * 0.46) +
          0.044 * Math.sin(16 * t + j * 2) +
          0.015 * Math.cos(t * 40 + j))
      g.fillRect(i, r, 3, h - r + 1)
      if (j > 0 && i % 4 === 0) pine(i, r + 4, (0.02 + j * 0.045 * random()) * h)
    }
  }
  const water = g.createLinearGradient(0, h * 0.7, 0, h)
  water.addColorStop(0, '#7aa790')
  water.addColorStop(1, '#0d4342')
  g.fillStyle = water
  g.fillRect(0, h * 0.7, w, h * 0.3)
  for (let i = 0; i < 240; i++) {
    const a = random()
    g.fillStyle = i % 3 === 0 ? '#14373735' : '#ffffc629'
    g.fillRect(w * random(), h * (0.7 + 0.3 * a), 4 + random() * a * 86, 1 + a)
  }
  for (const side of [-1, 1]) {
    g.save()
    if (side === -1) {
      g.translate(w, 0)
      g.scale(-1, 1)
    }
    for (let layer = 0; layer < 3; layer++) {
      g.fillStyle = ['#10473f', '#103b37', '#0a2b2b'][layer]
      const extent = w * (0.38 - layer * 0.065 + (side < 0 ? 0.05 : 0))
      for (let x = extent; x >= -20; x -= 3) {
        const t = 1 - x / extent
        const y = h * (0.719 + layer * 0.1 + 0.095 * Math.sqrt(t) - 0.17 * t + 0.012 * Math.sin(16 * t))
        g.fillRect(x, y, 4, h * (0.012 + Math.sqrt(t) * 0.35 + t * 0.47))
        if (random() < 0.45)
          pine(x, y + 2, h * (0.01 + (0.6 + 0.36 * layer) * Math.pow(t, 1.8) * (0.23 + 0.28 * random())))
      }
    }
    g.restore()
  }
  for (let i = 0; i < 40; i++) {
    const x = random() * w,
      y = h * (0.45 + 0.55 * random()),
      r = 0.8 + random() * 1.6
    haze(x, y, 7 * r, '#d8ff8640')
    g.fillStyle = '#fff4a6d0'
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
}
