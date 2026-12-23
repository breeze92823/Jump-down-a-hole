import { BackSide, CanvasTexture, Color, CylinderGeometry, Mesh, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace } from 'three'
import { mulberry32 } from '../textures.js'

// Big hand-painted cumulus: cream tops, peach and lavender shade, a thin gold
// rim. Painted once onto a canvas that wraps the horizon twice (the two copies
// are never on screen together), so the whole cloudscape is one draw call.
const W = 2048
const H = 640
const RADIUS = 460
const HEIGHT = 430
const BOTTOM = -34

function paintCloud(out: CanvasRenderingContext2D, rand: () => number, cx: number, base: number, w: number, h: number, tint: string[]): void {
  const pad = 30
  const tmp = document.createElement('canvas')
  tmp.width = Math.ceil(w * 1.5 + pad * 2)
  tmp.height = Math.ceil(h * 1.6 + pad * 2)
  const c = tmp.getContext('2d')!
  const puffs = Array.from({ length: 34 }, () => {
    const t = (rand() - 0.5) * 2
    const lift = Math.pow(1 - Math.abs(t), 0.8)
    const r = h * (0.13 + rand() * 0.13) * (0.55 + lift * 0.6)
    return { x: tmp.width / 2 + (t * w) / 2, y: tmp.height - pad - r * 0.7 - rand() * h * lift, r }
  }).sort((a, b) => a.y - b.y)
  const blob = (x: number, y: number, r: number, color: string): void => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  for (const p of puffs) blob(p.x, p.y, p.r + 2, '#f2b98c')
  for (const p of puffs) blob(p.x, p.y, p.r, '#fffbdc')
  c.globalCompositeOperation = 'source-atop'
  const [top, mid, low] = tint
  for (const p of puffs) {
    blob(p.x, p.y, p.r, top)
    blob(p.x + p.r * 0.2, p.y + p.r * 0.42, p.r * 0.82, mid)
    if (p.r > h * 0.12) blob(p.x + p.r * 0.32, p.y + p.r * 0.72, p.r * 0.6, low)
  }
  const shade = c.createLinearGradient(0, tmp.height * 0.35, 0, tmp.height)
  shade.addColorStop(0, 'rgba(250,220,214,0)')
  shade.addColorStop(1, 'rgba(236,214,232,0.7)')
  c.fillStyle = shade
  c.fillRect(0, 0, tmp.width, tmp.height)
  for (const x of [cx - W, cx, cx + W]) out.drawImage(tmp, x - tmp.width / 2, base - tmp.height + pad)
}

export function buildClouds(): { mesh: Mesh; setNight(k: number): void } {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const rand = mulberry32(31)
  // Small far ones first, then the towers.
  const cream = ['#fffcd9', '#fff2bd', '#ffe0ae']
  const peach = ['#ffe3b0', '#fcc39a', '#f4a995']
  const lilac = ['#f4eefb', '#e4dcf2', '#d8cbe8']
  for (let i = 0; i < 7; i++) paintCloud(ctx, rand, (i + rand() * 0.8) * (W / 7), H - 40 - rand() * 50, 130 + rand() * 120, 50 + rand() * 45, i % 2 ? lilac : peach)
  const towers: [number, number, number, string[]][] = [[0.13, 250, 300, cream], [0.29, 130, 120, peach], [0.52, 230, 240, peach], [0.68, 150, 110, lilac], [0.87, 190, 210, cream]]
  for (const [x, w, h, tint] of towers) paintCloud(ctx, rand, x * W, H - 20, w, h, tint)
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'
  ctx.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    const x = rand() * W
    const y = 60 + rand() * 170
    for (let k = 0; k < 4; k++) {
      ctx.lineWidth = 2 + rand() * 4
      ctx.beginPath()
      ctx.moveTo(x + k * 26, y - k * 7)
      ctx.quadraticCurveTo(x + k * 26 + 12, y - k * 7 - 7, x + k * 26 + 24, y - k * 7 - 5)
      ctx.stroke()
    }
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.wrapS = RepeatWrapping
  map.repeat.set(2, 1)
  const material = new MeshBasicMaterial({ map, transparent: true, side: BackSide, depthWrite: false, fog: false })
  const mesh = new Mesh(new CylinderGeometry(RADIUS, RADIUS, HEIGHT, 40, 1, true), material)
  mesh.position.y = BOTTOM + HEIGHT / 2
  mesh.renderOrder = -1
  const day = new Color('#ffffff')
  const night = new Color('#39456e')
  return { mesh, setNight: (k) => material.color.lerpColors(day, night, k) }
}
