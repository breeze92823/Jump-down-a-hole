import { BufferGeometry } from 'three'
import { mulberry32 } from '../textures.js'
import { HOLE } from './layout'
import { PALETTE } from './palette'
import { ShapeBuilder } from './shapes'

const TAU = Math.PI * 2

// The edge of the Hole: broken turf slabs. Everything below is the shaft (src/hole).
export function buildHole(): BufferGeometry {
  const b = new ShapeBuilder()
  const rand = mulberry32(77)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + rand() * 0.12
    const r = HOLE.rim + 0.35 + rand() * 0.3
    b.box(3 + rand() * 3, 0.4, 1.3 + rand() * 0.8, PALETTE.grass, { x: Math.sin(a) * r, y: -0.17 + rand() * 0.05, z: Math.cos(a) * r, ry: a + (rand() - 0.5) * 0.18 })
  }
  return b.build()
}
