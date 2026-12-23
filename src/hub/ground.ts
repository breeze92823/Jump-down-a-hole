import { BufferGeometry, Path, Shape } from 'three'
import { EDGE, GROUND_RADIUS, HOLE, PLOT, PLOT_COUNT, RING, plotAngle } from './layout'
import { PALETTE } from './palette'
import { ShapeBuilder } from './shapes'

const TAU = Math.PI * 2

function ring(outer: number, inner: number, sides: number, innerSides = sides): Shape {
  const s = new Shape()
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * TAU
    if (i === 0) s.moveTo(Math.cos(a) * outer, Math.sin(a) * outer)
    else s.lineTo(Math.cos(a) * outer, Math.sin(a) * outer)
  }
  s.closePath()
  const h = new Path()
  for (let i = 0; i < innerSides; i++) {
    const a = ((i + 0.5) / innerSides) * TAU
    if (i === 0) h.moveTo(Math.cos(a) * inner, Math.sin(a) * inner)
    else h.lineTo(Math.cos(a) * inner, Math.sin(a) * inner)
  }
  h.closePath()
  s.holes.push(h)
  return s
}

// Grass field, gravel ring around the Hole, and the ring's edging boards.
export function buildGround(): BufferGeometry {
  const b = new ShapeBuilder()
  b.flat(ring(GROUND_RADIUS, HOLE.rim, 48, RING.sides), PALETTE.grass, 0, 0, 0)
  b.flat(ring(RING.path, RING.grass, RING.sides), PALETTE.gravel, 0, 0.04, 0)

  const edging = (radius: number, gaps: boolean): void => {
    for (let i = 0; i < RING.sides; i++) {
      const a0 = ((i + 0.5) / RING.sides) * TAU
      const a1 = ((i + 1.5) / RING.sides) * TAU
      const from = { x: Math.sin(a0) * radius, z: Math.cos(a0) * radius }
      const to = { x: Math.sin(a1) * radius, z: Math.cos(a1) * radius }
      const len = Math.hypot(to.x - from.x, to.z - from.z)
      const ry = Math.atan2(-(to.z - from.z), to.x - from.x)
      // A plot path leaves the ring through the middle of this side: split it.
      const mid = (a0 + a1) / 2
      const mouth = gaps && Array.from({ length: PLOT_COUNT }, (_, p) => plotAngle(p)).some((a) => Math.abs(Math.sin((mid - a) / 2)) < 0.01)
      const pieces = mouth ? [[0, len / 2 - PLOT.pathHalf], [len / 2 + PLOT.pathHalf, len]] : [[0, len]]
      for (const [s, e] of pieces) {
        const t = (s + e) / 2 / len
        b.box(e - s + 0.05, 0.16, EDGE, PALETTE.edge, { x: from.x + (to.x - from.x) * t, y: 0.08, z: from.z + (to.z - from.z) * t, ry })
      }
    }
  }
  edging(RING.grass, false)
  edging(RING.path, true)
  return b.build()
}
