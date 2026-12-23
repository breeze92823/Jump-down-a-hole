import { BufferGeometry, Vector3 } from 'three'
import { BOARD, EDGE, PLOT, RING, STATION, STATIONS } from './layout'
import type { Rect } from './layout'
import { PALETTE as C } from './palette'
import { ShapeBuilder, cutBoard } from './shapes'

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z)
const DECK_TOP = 0.08

export const FARM_SIGN_TILT = -0.18
export const nameSignYaw = Math.atan2(-(PLOT.nameSign.b.z - PLOT.nameSign.a.z), PLOT.nameSign.b.x - PLOT.nameSign.a.x)

function framedDeck(b: ShapeBuilder, r: Rect, top: number, color: string): void {
  b.slab(r, top, color)
  b.border(r, EDGE, top + 0.1, C.edge)
}

function shop(b: ShapeBuilder): void {
  const s = PLOT.shop
  const cx = (s.x0 + s.x1) / 2
  const cz = (s.z0 + s.z1) / 2
  const len = s.z1 - s.z0
  b.box(s.x1 - s.x0 + 1, 0.3, len + 0.8, C.deck, { x: cx, y: 0.2, z: cz })
  for (const x of [s.x0, s.x1]) {
    for (const z of [s.z0, s.z1]) b.cylinder(0.26, 0.34, s.eave, 7, C.timber, { x, y: s.eave / 2, z })
    b.cylinder(0.24, 0.24, len + 1.4, 7, C.timber, { x, y: s.eave, z: cz, rx: Math.PI / 2 })
  }
  // Gable roof: the ridge runs along x, so the open gable faces the path.
  const run = len / 2 + 1
  const rise = s.ridge - s.eave + 0.4
  const slope = Math.hypot(run, rise)
  const pitch = Math.atan2(rise, run)
  for (const side of [-1, 1]) {
    // Overlapping rows of shingles.
    const rows = 6
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows // 0 = eave, 1 = ridge
      const at = { x: cx, y: s.eave - 0.3 + rise * t + 0.16, z: cz + side * run * (1 - t), rx: side * (pitch - 0.07) }
      b.box(s.x1 - s.x0 + 2 - (i % 2) * 0.08, 0.16, slope / rows + 0.16, i % 2 ? C.roof : C.boardFace, at)
    }
    // Knee braces and the end grain of the beam under each eave.
    for (const x of [s.x0, s.x1]) b.beam(v(x, s.eave - 1.1, cz + side * (len / 2)), v(x, s.eave - 0.1, cz + side * (len / 2 - 1)), 0.24, C.timber, 5)
    b.cylinder(0.27, 0.27, 0.06, 8, C.stump, { x: s.x1, y: s.eave, z: cz + side * (len / 2 + 0.72), rx: Math.PI / 2 })
    b.cylinder(0.3, 0.3, 0.06, 8, C.stump, { x: s.x1 + 1.05, y: s.eave - 0.25, z: cz + side * (run - 0.1), rz: Math.PI / 2 })
    // Lanterns under the front beam.
    b.box(0.05, 0.4, 0.05, C.timberDark, { x: s.x1, y: s.eave - 0.4, z: cz + side * 2 })
    b.rock(0.2, C.lamp, { x: s.x1, y: s.eave - 0.72, z: cz + side * 2 }, 1.1)
    b.beam(v(s.x1 + 0.9, s.eave - 0.4, cz + side * run), v(s.x1 + 0.9, s.ridge, cz), 0.4, C.timber, 6)
  }
  b.cylinder(0.24, 0.24, s.x1 - s.x0 + 2.4, 7, C.timber, { x: cx, y: s.ridge, z: cz, rz: Math.PI / 2 })
  b.cylinder(0.3, 0.3, 0.06, 8, C.stump, { x: s.x1 + 1.22, y: s.ridge, z: cz, rz: Math.PI / 2 })
  // Counter: three slanted planks facing the path, and the hanging sign.
  for (let i = 0; i < 4; i++) b.cylinder(0.2, 0.2, len - 2, 7, C.counter, { x: s.x1 - 1.2 - i * 0.28, y: 0.55 + i * 0.3, z: cz, rx: Math.PI / 2 })
  for (const side of [-1, 1]) b.beam(v(s.x1 - 1, 0.3, cz + side * (len / 2 - 1.4)), v(s.x1 - 2.4, 1.7, cz + side * (len / 2 - 1.4)), 0.3, C.timber, 6)
  b.box(0.7, 0.12, len - 2.4, C.deck, { x: s.x1 - 0.3, y: 0.42, z: cz })
  // Goods on the back shelf.
  b.box(0.8, 0.9, len - 1.6, C.roof, { x: s.x0 + 0.5, y: 0.75, z: cz })
  ;[C.freePad, C.gold, C.mushroom, C.steel].forEach((c, i) => b.rock(0.3, c, { x: s.x0 + 0.5, y: 1.4, z: cz - 2.1 + i * 1.4, ry: i }, 1.2))
  b.box(0.16, 1.2, 4.5, C.timberDark, { x: s.x1 + 0.72, y: 4.55, z: cz })
  b.plate(cutBoard(4.75, 1.42), C.timberDark, { x: s.x1 + 0.82, y: 4.55, z: cz, ry: Math.PI / 2 })
  b.plate(cutBoard(4.55, 1.24), C.shopSign, { x: s.x1 + 0.84, y: 4.55, z: cz, ry: Math.PI / 2 })
}

function rack(b: ShapeBuilder): void {
  const r = PLOT.rack
  for (const z of [r.z0, r.z1]) {
    b.beam(v(r.x0, 0, z), v(r.x0 + 0.3, r.height, z), 0.42, C.rust)
    b.beam(v(r.x1, 0, z), v(r.x1 - 0.2, r.height - 1, z), 0.42, C.rust)
    b.beam(v(r.x0 + 0.3, r.height - 0.7, z), v(r.x1 - 0.2, r.height - 1, z), 0.32, C.rust)
    b.beam(v(r.x0, 0.35, z), v(r.x1, 0.35, z), 0.28, C.rust)
    for (const x of [r.x0, r.x1]) b.box(0.65, 0.12, 0.5, C.steel, { x, y: 0.2, z })
    b.box(0.35, 0.3, 0.3, C.steel, { x: r.x0 - 0.15, y: 2.3, z })
    // Peg holes up the front posts.
    for (let y = 0.6; y < r.height - 0.4; y += 0.45) b.box(0.03, 0.13, 0.13, C.labelBoard, { x: r.x0 - 0.2 + (y / r.height) * 0.3, y, z })
  }
  b.beam(v(r.x1, 0.5, r.z0), v(r.x1, r.height - 1.4, r.z1), 0.18, C.rust)
  b.beam(v(r.x1, 0.5, r.z1), v(r.x1, r.height - 1.4, r.z0), 0.18, C.rust)
  const cz = (r.z0 + r.z1) / 2
  b.box(0.16, 1.85, r.z1 - r.z0 - 0.3, C.panel, { x: r.x0 + 0.05, y: 4, z: cz, rz: -0.06 })
  b.box(0.06, 0.62, 1.9, C.price, { x: r.x0 - 0.06, y: 4.05, z: cz, rz: -0.06 })
}

function station(b: ShapeBuilder, x: number, z: number, lit: boolean): void {
  const { radius: r, height: h, plate } = STATION
  // CylinderGeometry's first corner is on +z; a sixth-turn offset puts a flat side toward the Hole.
  const ry = Math.PI / 6
  const step = h / 3
  ;[1, 0.84, 0.68].forEach((k, i) => b.cylinder(r * k * 0.95, r * k, step, 6, i % 2 ? C.stationDark : C.station, { x, y: 0.1 + step * (i + 0.5), z, ry }))
  b.cylinder(plate, plate, 0.1, 6, lit ? C.plateOn : C.plateOff, { x, y: 0.12 + h, z, ry })
  b.box(1.75, 0.56, 0.12, C.timber, { x, y: 0.36, z: z - 1.5, rx: 0.3 })
  b.box(1.55, 0.42, 0.06, C.labelBoard, { x, y: 0.37, z: z - 1.58, rx: 0.3 })
}

function fence(b: ShapeBuilder): void {
  const { x0, x1, z1 } = PLOT.pen
  const z0 = PLOT.fenceFrom
  const run = (ax: number, az: number, bx: number, bz: number): void => {
    const len = Math.hypot(bx - ax, bz - az)
    const n = Math.round(len / 2.45)
    for (let i = 0; i <= n; i++) b.box(0.14, 1.3, 0.14, C.fence, { x: ax + ((bx - ax) * i) / n, y: 0.65, z: az + ((bz - az) * i) / n })
    for (const y of [0.4, 0.75, 1.1]) b.box(len, 0.12, 0.08, C.fence, { x: (ax + bx) / 2, y, z: (az + bz) / 2, ry: Math.atan2(-(bz - az), bx - ax) })
  }
  run(x1, z0, x1, z1)
  run(x1, z1, x0, z1)
  run(x0, z1, x0, z0)
}

// The gym's barbell along z, centred on the origin, loaded for a weight level
// (0 = the bare bar). Plates grow in number, size and colour with the level.
const PLATE_COLORS = [C.rust, C.steel, '#4f8fe8', '#58c14b', '#f2b632', '#e2483d', '#a457e0', '#2b2d38', '#ffcf3a']
export function buildBarbell(level: number): BufferGeometry {
  const b = new ShapeBuilder()
  const rod = (r: number, len: number, color: string, z: number, sides = 10): void => void b.cylinder(r, r, len, sides, color, { x: 0, y: 0, z, rx: Math.PI / 2 })
  rod(0.08, 5.6, C.steel, 0)
  for (const s of [-1, 1]) {
    rod(0.092, 0.85, C.mat, s * 0.95)
    rod(0.13, 0.95, C.steel, s * 2.4)
    rod(0.17, 0.12, C.steel, s * 1.9)
    rod(0.17, 0.12, C.steel, s * 2.86)
    const plates = Math.min(4, Math.ceil(level / 2))
    for (let i = 0; i < plates; i++) {
      const r = (0.36 + level * 0.045) * (1 - i * 0.13)
      const color = PLATE_COLORS[Math.max(0, level - 1 - i) % PLATE_COLORS.length]
      rod(r, 0.15, color, s * (2.06 + i * 0.19), 14)
      rod(r * 0.45, 0.17, C.steel, s * (2.06 + i * 0.19), 10)
    }
  }
  return b.build()
}

// One plot in plot space. All six plots share this geometry.
export function buildPlot(): BufferGeometry {
  const b = new ShapeBuilder()
  // Gravel: the lane from the ring, then everything between and behind the decks.
  b.slab({ x0: -PLOT.pathHalf, x1: PLOT.pathHalf, z0: RING.path - 0.6, z1: PLOT.pen.z0 + 0.1 }, 0.05, C.gravel)
  b.slab(PLOT.pen, 0.05, C.gravel)
  for (const s of [-1, 1]) {
    const len = PLOT.deckGym.z0 - RING.path
    b.box(EDGE, 0.16, len + 0.3, C.edge, { x: s * (PLOT.pathHalf + EDGE / 2), y: 0.08, z: RING.path + len / 2 })
  }

  framedDeck(b, PLOT.deckGym, DECK_TOP, C.deck)
  framedDeck(b, PLOT.deckShop, DECK_TOP, C.deck)
  framedDeck(b, PLOT.bedGym, DECK_TOP, C.bed)
  framedDeck(b, PLOT.bedShop, DECK_TOP, C.bed)
  framedDeck(b, PLOT.collector, DECK_TOP, C.collector)

  const m = PLOT.mat
  b.slab(m, 0.13, C.mat)
  for (const z of [m.z0 + 0.22, m.z1 - 0.22]) b.box(m.x1 - m.x0, 0.02, 0.14, C.matLine, { x: (m.x0 + m.x1) / 2, y: 0.145, z })

  b.pad(PLOT.upgradePad.x, PLOT.upgradePad.z, 3, 3, 0.1, C.padFrame, C.pad)
  b.pad(PLOT.collectorPad.x, PLOT.collectorPad.z, 2.2, 2.5, 0.05, C.padFrame, C.pad)
  b.pad(PLOT.freeMoneyPad.x, PLOT.freeMoneyPad.z, 2.3, 2.1, 0.05, C.edge, C.freePad)

  shop(b)
  rack(b)
  const bags = PLOT.moneyBags
  b.rock(0.5, C.gold, { x: bags.x, y: 0.5, z: bags.z }, 1)
  b.rock(0.36, C.gold, { x: bags.x + 0.75, y: 0.4, z: bags.z - 0.35 }, 1)
  b.cylinder(0.22, 0.12, 0.25, 6, C.gold, { x: bags.x, y: 1.02, z: bags.z })
  b.cylinder(0.14, 0.14, 0.08, 6, C.rope, { x: bags.x, y: 0.92, z: bags.z })
  b.cylinder(0.16, 0.09, 0.18, 6, C.gold, { x: bags.x + 0.75, y: 0.78, z: bags.z - 0.35 })
  b.beam(v(bags.x + 0.5, 0.1, bags.z - 0.9), v(bags.x + 0.35, 1.35, bags.z - 0.7), 0.09, C.rope, 5)

  // FARM sign, behind the collector.
  const f = PLOT.farmSign
  for (const s of [-1, 1]) b.box(0.16, 1, 0.16, C.timberDark, { x: s * 1.3, y: 0.5, z: f.z })
  b.box(3.7, 1.5, 0.16, C.timberDark, { x: 0, y: 1.45, z: f.z, rx: -FARM_SIGN_TILT })
  b.box(3.45, 1.28, 0.06, C.signFace, { x: 0, y: 1.45, z: f.z - 0.09, rx: -FARM_SIGN_TILT })

  // Owner name sign beside the path mouth, facing the plot as well as the Hole.
  const { a, b: e, height } = PLOT.nameSign
  for (const p of [a, e]) b.box(0.28, height, 0.28, C.timberDark, { x: p.x, y: height / 2, z: p.z, ry: nameSignYaw })
  for (let i = 0; i < 3; i++) b.box(Math.hypot(e.x - a.x, e.z - a.z), 0.54, 0.13 + (i % 2) * 0.015, C.signFace, { x: (a.x + e.x) / 2, y: 1.4 + i * 0.55, z: (a.z + e.z) / 2, ry: nameSignYaw })

  for (const s of STATIONS) station(b, s.x, s.z, s.start === 'open')
  fence(b)
  return b.build()
}

// Leaderboard, built facing -z (toward the Hole) at the origin.
export function buildBoard(): BufferGeometry {
  const b = new ShapeBuilder()
  const { width: w, height: h } = BOARD
  for (const s of [-1, 1]) b.box(0.5, h - 0.6, 0.6, C.timberDark, { x: (s * w) / 2, y: (h - 0.6) / 2, z: 0 })
  for (let i = 0; i < 6; i++) b.box(w - 0.4, 0.64, 0.28 + (i % 2) * 0.02, C.boardFace, { x: 0, y: 1.33 + i * 0.65, z: 0 })
  for (const s of [-1, 1]) {
    b.beam(v((s * w) / 2, 0.9, 0), v(s * (w / 2 - 0.7), 0.1, 0), 0.18, C.timberDark)
    b.rock(0.3, C.rockLight, { x: s * (w / 2 + 0.1), y: 0.1, z: -0.5, ry: s }, 0.6)
    b.rock(0.24, C.rock, { x: s * (w / 2 - 0.4), y: 0.08, z: -0.55, ry: s * 2 }, 0.6)
  }
  b.box(w + 0.9, 0.3, 0.45, C.timberDark, { x: 0, y: 0.85, z: 0 })
  b.box(w + 1.5, 0.45, 1.5, C.edge, { x: 0, y: h - 0.6, z: 0 })
  for (let i = 0; i < 3; i++) b.box(w + 1.9 - i * 0.12, 0.13, 0.5, C.roof, { x: 0, y: h - 0.3 + (i === 1 ? 0.12 : 0), z: (i - 1) * 0.48, rx: (i - 1) * -0.18 })
  return b.build()
}
