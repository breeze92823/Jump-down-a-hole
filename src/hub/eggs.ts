import { CanvasTexture, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, MeshLambertMaterial, NoColorSpace, Quaternion, Vector2, Vector3 } from 'three'
import { mulberry32 } from '../textures.js'
import { eggKind } from '../hole/catalog'
import type { EggId } from '../hole/catalog'

export const EGG_HEIGHT = 1.3 // m, in a station
// Plate colour of each layer's three eggs. Darker and lighter plates and the gaps follow from it.
const COLORS: [string, string, string][] = [
  ['#e8792c', '#ffc02e', '#e2413c'], ['#b9825a', '#ffb52e', '#8f5ae0'], ['#ff7a9c', '#5ad8c0', '#a04a7a'], ['#e9e4f7', '#9ad8ff', '#7a2a5a'],
  ['#8fd8ff', '#a86bff', '#ff8af0'], ['#7ab0c0', '#ff7a6a', '#f4f0ff'], ['#e8f6ff', '#6fb8ff', '#5affc0'], ['#efe4c4', '#d9962e', '#8a4a2a'],
  ['#5a5058', '#ff7a2e', '#ffb52e'], ['#6a4a40', '#ff5a1e', '#ffd03a'], ['#8a92a4', '#3a3458', '#ff8a2e'], ['#58b86a', '#e2482a', '#8a3ab8'],
  ['#d9b878', '#2eb88a', '#ffc93a'], ['#d98a4a', '#e0b03a', '#5ad8e0'], ['#5a7ae0', '#ffe25a', '#8a5aff'], ['#c8e8f0', '#b8c4d8', '#ff7ae0'],
  ['#9aa8bc', '#5affd0', '#e04a6a'], ['#ff9ab8', '#a8f03a', '#8a2a9a'], ['#8ae04a', '#ff8ac8', '#2ea86a'], ['#5a4ae0', '#5af0ff', '#ff5aa0'],
  ['#ffd0e8', '#a8b8ff', '#4a3a6a'], ['#c8a878', '#ffcf5a', '#2e8a9a'], ['#3a3058', '#ff9a2e', '#141020'], ['#ff6a7a', '#7ac85a', '#fff2c8'],
]
const PATTERNS = 6 // plates, scales, shards, zigzag, spots, veins
interface Shell {
  pattern: number
  plate: Color
  dark: Color
  light: Color
  gap: Color
}
const shells = new Map<EggId, Shell>()
export function shellOf(id: EggId): Shell {
  let s = shells.get(id)
  if (!s) {
    const { layer, tier } = eggKind(id)
    const plate = new Color(COLORS[layer][tier])
    const hsl = plate.getHSL({ h: 0, s: 0, l: 0 })
    const dark = new Color().setHSL(hsl.h, hsl.s, hsl.l * 0.72)
    const light = plate.clone().lerp(new Color('#ffffff'), 0.32)
    // The deepest eggs glow between their plates.
    const gap = tier === 2 ? new Color(COLORS[layer][1]).lerp(new Color('#ffffff'), 0.25) : new Color().setHSL(hsl.h, hsl.s * 0.7, hsl.l * 0.22)
    shells.set(id, (s = { pattern: layer ? (layer + tier * 2) % PATTERNS : 0, plate, dark, light, gap }))
  }
  return s
}

const CELL = 512
const [PLATE, DARK, LIGHT, GAP] = ['#ff0000', '#00ff00', '#0000ff', '#000000'] // replaced by an egg's own colours

// Paints one pattern over a CELL x CELL tile. x wraps around the egg.
function paintPattern(ctx: CanvasRenderingContext2D, pattern: number, ox: number): void {
  const rand = mulberry32(pattern * 31 + 191)
  ctx.save()
  ctx.beginPath()
  ctx.rect(ox, 0, CELL, CELL)
  ctx.clip()
  ctx.translate(ox, 0)
  ctx.fillStyle = GAP
  ctx.fillRect(0, 0, CELL, CELL)
  ctx.lineJoin = ctx.lineCap = 'round'
  const blob = (points: [number, number][], k: number, lift: number, color: string, soft: number): void => {
    const mx = points.reduce((n, q) => n + q[0], 0) / points.length
    const my = points.reduce((n, q) => n + q[1], 0) / points.length
    for (const wrap of [-CELL, 0, CELL]) {
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(wrap + mx + (x - mx) * k, my + (y - my) * k + lift)
      ctx.closePath()
      ctx.fillStyle = ctx.strokeStyle = color
      ctx.lineWidth = soft
      ctx.fill()
      ctx.stroke()
    }
  }
  const tones = (n: number): string => (n < 2 ? LIGHT : PLATE)
  if (pattern === 0 || pattern === 2) {
    // Chunky plates like in the reference images; the third pattern has narrow, pointed ones.
    const [ROWS, COLS, soft] = pattern ? [4, 9, 6] : [6, 7, 14]
    const corner = Array.from({ length: ROWS + 1 }, (_, r) => Array.from({ length: COLS }, () => [(rand() - 0.5) * 34 + (r % 2) * (CELL / COLS / 2), r % ROWS ? (rand() - 0.5) * (pattern ? 80 : 40) : 0]))
    const at = (r: number, c: number): [number, number] => {
      const [dx, dy] = corner[r][((c % COLS) + COLS) % COLS]
      return [(c / COLS) * CELL + dx, (r / ROWS) * CELL + dy]
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = [at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)]
      blob(p, pattern ? 0.8 : 0.72, 5, DARK, soft)
      blob(p, pattern ? 0.74 : 0.68, -3, tones((c * 3 + r * 5) % 7), soft)
    }
  } else if (pattern === 1) {
    // Overlapping scales, from the bottom up.
    for (let r = 9; r >= 0; r--) for (let c = -1; c <= 9; c++) {
      const x = ((c + (r % 2) / 2) / 9) * CELL
      const y = (r / 9) * CELL - 10
      for (const [k, color] of [[38, GAP], [33, DARK], [27, tones((c * 2 + r * 3 + 9) % 7)]] as [number, string][]) {
        ctx.beginPath()
        ctx.ellipse(x, y, k, k * 1.15, 0, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
      }
    }
  } else if (pattern === 3) {
    ctx.fillStyle = PLATE
    ctx.fillRect(0, 0, CELL, CELL)
    for (let r = 0; r < 5; r++) for (const [w, dy, color] of [[44, 0, GAP], [30, 0, DARK], [18, -4, LIGHT]] as [number, number, string][]) {
      ctx.beginPath()
      for (let i = -1; i <= 13; i++) ctx.lineTo((i / 12) * CELL, 60 + r * 96 + dy + (i % 2 ? 24 : -24))
      ctx.strokeStyle = color
      ctx.lineWidth = w
      if (r % 2 === 0 || color !== LIGHT) ctx.stroke()
    }
  } else if (pattern === 4) {
    ctx.fillStyle = PLATE
    ctx.fillRect(0, 0, CELL, CELL)
    for (let i = 0; i < 46; i++) {
      const [x, y, r] = [rand() * CELL, 30 + rand() * (CELL - 60), 12 + rand() * 32]
      for (const wrap of [-CELL, 0, CELL]) for (const [k, color] of [[1.22, GAP], [1, DARK], [0.62, i % 3 ? LIGHT : PLATE]] as [number, string][]) {
        ctx.beginPath()
        ctx.ellipse(wrap + x, y, r * k, r * k * 0.86, 0, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
      }
    }
  } else {
    // Smooth, with veins that branch upward.
    ctx.fillStyle = PLATE
    ctx.fillRect(0, 0, CELL, CELL)
    for (let i = 0; i < 9; i++) {
      const lines: [number, number][][] = []
      const grow = (x: number, y: number, a: number, n: number): void => {
        const line: [number, number][] = [[x, y]]
        for (; n > 0; n--) {
          a += (rand() - 0.5) * 0.9
          x += Math.cos(a) * 30
          y += Math.sin(a) * 30
          line.push([x, y])
          if (rand() < 0.3) grow(x, y, a + (rand() < 0.5 ? 0.8 : -0.8), n - 3)
        }
        lines.push(line)
      }
      grow((i / 9) * CELL, CELL, -Math.PI / 2, 15)
      for (const [w, color] of [[22, DARK], [9, i % 2 ? GAP : LIGHT]] as [number, string][]) for (const wrap of [-CELL, 0, CELL]) for (const line of lines) {
        ctx.beginPath()
        for (const [x, y] of line) ctx.lineTo(x + wrap, y)
        ctx.strokeStyle = color
        ctx.lineWidth = w
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}
function paintedPattern(pattern: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = CELL
  paintPattern(c.getContext('2d')!, pattern, 0)
  return c
}

// Cracks: every pixel holds the progress at which it splits open (white = never).
function paintCracks(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 512, 256)
  const rand = mulberry32(21)
  const segments: { x: number; y: number; x2: number; y2: number; t: number; w: number }[] = []
  const grow = (x: number, y: number, dir: number, t: number, left: number, w: number): void => {
    if (left <= 0 || t > 0.95) return
    const a = dir + (rand() - 0.5) * 1.5
    const len = 14 + rand() * 18
    const x2 = x + Math.cos(a) * len * 1.3
    const y2 = y + Math.sin(a) * len
    segments.push({ x, y, x2, y2, t, w })
    grow(x2, y2, dir, t + 0.07, left - 1, w * 0.93)
    if (rand() < 0.4) grow(x2, y2, dir + (rand() < 0.5 ? 1 : -1), t + 0.1, left - 3, w * 0.7)
  }
  for (let i = 0; i < 6; i++) {
    const x = (i / 6) * 512 + rand() * 40
    const start = 0.1 + (i % 3) * 0.2
    for (const dir of [0, Math.PI, -1.2, 1.7]) grow(x, 96 + rand() * 50, dir, start, 8, 3.6)
  }
  ctx.lineCap = 'round'
  segments.sort((a, b) => b.t - a.t)
  for (const s of segments) {
    const v = Math.round(s.t * 255)
    ctx.strokeStyle = `rgb(${v},${v},${v})`
    ctx.lineWidth = s.w
    for (const dx of [-512, 0, 512]) {
      ctx.beginPath()
      ctx.moveTo(s.x + dx, s.y)
      ctx.lineTo(s.x2 + dx, s.y2)
      ctx.stroke()
    }
  }
  return canvas
}

const PROFILE = (t: number): [number, number] => {
  const a = t * Math.PI
  return [Math.sin(a) * (0.5 - 0.09 * -Math.cos(a)) * 0.98, (1 - Math.cos(a)) / 2] // radius, height; fat end down
}

function eggGeometry(): LatheGeometry {
  const points = Array.from({ length: 15 }, (_, i) => {
    const [r, y] = PROFILE(i / 14)
    return new Vector2(Math.max(0.0001, r * 0.82 * EGG_HEIGHT), y * EGG_HEIGHT)
  })
  return new LatheGeometry(points, 18)
}

const icons = new Map<EggId, string>()
// 2D picture of an egg for the HUD.
export function eggIcon(id: EggId): string {
  if (!icons.has(id)) icons.set(id, drawIcon(id))
  return icons.get(id)!
}
function drawIcon(id: EggId): string {
  const { pattern, plate, dark, light, gap } = shellOf(id)
  const skin = paintedPattern(pattern)
  const paint = skin.getContext('2d')!
  const image = paint.getImageData(0, 0, CELL, CELL)
  const px = image.data
  const [p, d, l, g] = [plate, dark, light, gap].map((c) => new Color().copy(c).convertLinearToSRGB())
  for (let i = 0; i < px.length; i += 4) {
    const [a, b, c] = [px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]
    const rest = Math.max(0, 1 - a - b - c)
    px[i] = (a * p.r + b * d.r + c * l.r + rest * g.r) * 255
    px[i + 1] = (a * p.g + b * d.g + c * l.g + rest * g.g) * 255
    px[i + 2] = (a * p.b + b * d.b + c * l.b + rest * g.b) * 255
  }
  paint.putImageData(image, 0, 0)
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  ctx.beginPath()
  for (let i = 0; i <= 60; i++) {
    const t = i <= 30 ? i / 30 : (60 - i) / 30
    const [r, y] = PROFILE(t)
    ctx.lineTo(64 + (i <= 30 ? 1 : -1) * r * 94, 118 - y * 108)
  }
  ctx.closePath()
  ctx.lineWidth = 8
  ctx.strokeStyle = '#2a1a12'
  ctx.stroke()
  ctx.clip()
  ctx.drawImage(skin, 0, 0, CELL / 2, CELL, 10, 8, 108, 112)
  const shine = ctx.createRadialGradient(46, 42, 4, 64, 70, 72)
  shine.addColorStop(0, 'rgba(255,255,255,0.75)')
  shine.addColorStop(0.35, 'rgba(255,255,255,0)')
  shine.addColorStop(1, 'rgba(60,20,40,0.45)')
  ctx.fillStyle = shine
  ctx.fillRect(0, 0, 128, 128)
  return c.toDataURL()
}

// Every visible egg (in stations and in the hand): one instanced draw call.
export class EggPool {
  readonly mesh: InstancedMesh
  private look: InstancedBufferAttribute // pattern, crack 0..1, flash 0..1
  private tints: InstancedBufferAttribute[] = [] // plate, dark, light, gap
  private matrix = new Matrix4()
  private turn = new Quaternion()

  constructor(capacity: number) {
    const canvas = document.createElement('canvas')
    canvas.width = CELL * PATTERNS
    canvas.height = CELL
    for (let i = 0; i < PATTERNS; i++) paintPattern(canvas.getContext('2d')!, i, i * CELL)
    const map = new CanvasTexture(canvas)
    map.colorSpace = NoColorSpace // weights, not colours
    const cracks = new CanvasTexture(paintCracks())
    cracks.colorSpace = NoColorSpace

    const geometry = eggGeometry()
    this.look = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    this.look.setUsage(DynamicDrawUsage)
    geometry.setAttribute('aLook', this.look)
    for (const name of ['aPlate', 'aDark', 'aLight', 'aGap']) {
      const a = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
      a.setUsage(DynamicDrawUsage)
      geometry.setAttribute(name, a)
      this.tints.push(a)
    }
    const material = new MeshLambertMaterial({ map })
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uCracks = { value: cracks }
      shader.vertexShader = `attribute vec3 aLook, aPlate, aDark, aLight, aGap;\nvarying vec4 vEgg;\nvarying vec3 vPlate, vDark, vLight, vGap;\n${shader.vertexShader}`.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vMapUv = vec2((aLook.x + clamp(uv.x, 0.004, 0.996)) / ${PATTERNS}.0, uv.y);
        vPlate = aPlate; vDark = aDark; vLight = aLight; vGap = aGap;
        vEgg = vec4(uv, aLook.yz);`,
      )
      shader.fragmentShader = `uniform sampler2D uCracks;\nvarying vec4 vEgg;\nvarying vec3 vPlate, vDark, vLight, vGap;\n${shader.fragmentShader}`
        .replace(
          '#include <map_fragment>',
          `vec3 w = texture2D(map, vMapUv).rgb;
          diffuseColor.rgb = vPlate * w.r + vDark * w.g + vLight * w.b + vGap * max(0.0, 1.0 - w.r - w.g - w.b);
          diffuseColor.rgb *= 0.78 + 0.34 * vEgg.y;
          float open = texture2D(uCracks, vEgg.xy).r;
          float split = 1.0 - smoothstep(vEgg.z - 0.03, vEgg.z, open);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.04, 0.03), split * step(0.01, vEgg.z));`,
        )
        .replace(
          '#include <opaque_fragment>',
          `outgoingLight = mix(outgoingLight, vec3(1.35, 1.25, 0.95), vEgg.w * (0.35 + 0.65 * split));
          #include <opaque_fragment>`,
        )
    }
    this.mesh = new InstancedMesh(geometry, material, capacity)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.count = 0
  }

  begin(): void {
    this.mesh.count = 0
  }
  // `at` = the egg's lowest point, `turn` tilts it about that point.
  add(id: EggId, at: Vector3, turn: Quaternion, scale: Vector3, crack: number, flash: number): void {
    const i = this.mesh.count++
    this.mesh.setMatrixAt(i, this.matrix.compose(at, this.turn.copy(turn), scale))
    const shell = shellOf(id)
    this.look.setXYZ(i, shell.pattern, crack, flash)
    const [plate, dark, light, gap] = this.tints
    plate.setXYZ(i, shell.plate.r, shell.plate.g, shell.plate.b)
    dark.setXYZ(i, shell.dark.r, shell.dark.g, shell.dark.b)
    light.setXYZ(i, shell.light.r, shell.light.g, shell.light.b)
    gap.setXYZ(i, shell.gap.r, shell.gap.g, shell.gap.b)
  }
  commit(): void {
    this.mesh.visible = this.mesh.count > 0
    if (!this.mesh.visible) return
    this.mesh.instanceMatrix.needsUpdate = true
    this.look.needsUpdate = true
    for (const a of this.tints) a.needsUpdate = true
  }
}

export const shellColor = (id: EggId, i: number, out: Color): Color => {
  const { plate, dark, light } = shellOf(id)
  return out.copy(i % 3 === 0 ? plate : i % 3 === 1 ? dark : light)
}
