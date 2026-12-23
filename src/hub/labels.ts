import { CanvasTexture, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { fontReady } from '../propkit.js'
import { BOARD, LOCAL_PLOT, PLOT, PLOT_COUNT, STATIONS, plotAngle } from './layout'
import { FARM_SIGN_TILT, nameSignYaw } from './plots'

// All sign text in the Hub: one canvas atlas, one mesh, one draw call.
interface Label {
  id?: string // set on labels whose text changes (the local plot's)
  text: string
  color: string
  height: number // m
  matrix: Matrix4
}

const COLS = 4
const CELL_W = 512
const CELL_H = 128
export const PLOT_NAMES = ['YOUR PLOT', 'PLOT 2', 'PLOT 3', 'PLOT 4', 'PLOT 5', 'PLOT 6']

const at = (x: number, y: number, z: number, ry = 0, rx = 0): Matrix4 => new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY(ry)).multiply(new Matrix4().makeRotationX(rx))
const HOLEWARD = Math.PI // a plane turned to face -z

function collect(): Label[] {
  const out: Label[] = []
  const white = '#ffffff'
  for (let i = 0; i < PLOT_COUNT; i++) {
    const turn = new Matrix4().makeRotationY(plotAngle(i))
    const add = (text: string, color: string, height: number, m: Matrix4, id?: string): void => {
      out.push({ text, color, height, matrix: turn.clone().multiply(m), id: i === LOCAL_PLOT ? id : undefined })
    }
    for (const s of STATIONS) {
      const text = s.start === 'open' ? 'EMPTY' : s.start === 'buyable' ? '25 WINS' : 'LOCKED'
      add(text, '#efe6cf', 0.33, at(s.x, 0.38, s.z - 1.63, HOLEWARD, -0.3), `station${s.id}`)
    }
    const shopZ = (PLOT.shop.z0 + PLOT.shop.z1) / 2
    add('SHOP', white, 0.85, at(PLOT.shop.x1 + 0.87, 4.72, shopZ, Math.PI / 2))
    add('TOOLS AND EGGS', '#ffe23d', 0.42, at(PLOT.shop.x1 + 0.87, 4.2, shopZ, Math.PI / 2))
    const rackZ = (PLOT.rack.z0 + PLOT.rack.z1) / 2
    // The local rack's sign changes with the weight, so gym.ts draws it.
    if (i !== LOCAL_PLOT) {
      add('$300', '#2b3040', 0.55, at(PLOT.rack.x0 - 0.12, 4.05, rackZ, -Math.PI / 2))
      add('Weight: 10lbs > 20lbs', '#d8d9e6', 0.42, at(PLOT.rack.x0 - 0.06, 4.62, rackZ, -Math.PI / 2))
      add('2 HP/REP', white, 0.45, at(PLOT.rack.x0 - 0.09, 3.4, rackZ, -Math.PI / 2))
    }
    add('FARM 0/4', '#e8c79a', 0.55, at(0, 1.75, PLOT.farmSign.z - 0.19, HOLEWARD, FARM_SIGN_TILT), 'farm')
    add('$0/s', '#a6f25a', 0.48, at(0, 1.2, PLOT.farmSign.z - 0.2, HOLEWARD, FARM_SIGN_TILT), 'rate')
    const { a, b } = PLOT.nameSign
    for (const [side, ry] of [[-1, nameSignYaw + Math.PI], [1, nameSignYaw]]) {
      const n = { x: Math.sin(nameSignYaw) * side * 0.09, z: Math.cos(nameSignYaw) * side * 0.09 }
      add(PLOT_NAMES[i], white, 0.55, at((a.x + b.x) / 2 + n.x, 1.8, (a.z + b.z) / 2 + n.z, ry))
    }
  }
  for (const a of BOARD.angles) {
    const m = new Matrix4().makeRotationY(a).multiply(at(0, 4.5, BOARD.radius - 0.17, HOLEWARD))
    out.push({ text: 'BEST DEPTH', color: '#fff2c4', height: 0.75, matrix: m })
    // Blank until the server sends the list (setBoard in gameplay.ts).
    for (let i = 0; i < 6; i++) {
      const row = new Matrix4().makeRotationY(a).multiply(at(0, 3.8 - i * 0.44, BOARD.radius - 0.17, HOLEWARD))
      out.push({ text: `${i + 1}.  - - - - - - -`, color: '#ffffff', height: 0.42, matrix: row, id: `board${i}` })
    }
  }
  return out
}

export function buildLabels(): { mesh: Mesh; setText(id: string, text: string): void } {
  const labels = collect()
  const keyOf = (l: Label): string => `${l.color}|${l.text}|${l.id ?? ''}`
  const keys = [...new Set(labels.map(keyOf))]
  const rows = Math.ceil(keys.length / COLS)
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL_W
  canvas.height = rows * CELL_H
  const draw = (): void => {
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = '92px "Lilita One", Fredoka, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    keys.forEach((key, i) => {
      const [color, text] = key.split('|')
      const x = ((i % COLS) + 0.5) * CELL_W
      const y = (Math.floor(i / COLS) + 0.5) * CELL_H
      ctx.lineWidth = 16
      ctx.strokeStyle = '#1d1512'
      if (color !== '#2b3040') ctx.strokeText(text, x, y, CELL_W - 24)
      ctx.fillStyle = color
      ctx.fillText(text, x, y, CELL_W - 24)
    })
  }
  draw()
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  fontReady.then(() => {
    draw()
    map.needsUpdate = true
  })

  const geos = labels.map((l) => {
    const i = keys.indexOf(keyOf(l))
    const g = new PlaneGeometry((l.height * CELL_W) / CELL_H, l.height)
    const uv = g.getAttribute('uv')
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % COLS) + uv.getX(k)) / COLS, 1 - (Math.floor(i / COLS) + 1 - uv.getY(k)) / rows)
    return g.applyMatrix4(l.matrix)
  })
  const mesh = new Mesh(mergeGeometries(geos), new MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35 }))
  geos.forEach((g) => g.dispose())
  const cells = new Map(labels.filter((l) => l.id).map((l) => [l.id, keys.indexOf(keyOf(l))]))
  return {
    mesh,
    setText(id, text) {
      const i = cells.get(id)
      if (i === undefined) return
      const [color, , tag] = keys[i].split('|')
      keys[i] = `${color}|${text}|${tag}`
      draw()
      map.needsUpdate = true
    },
  }
}
