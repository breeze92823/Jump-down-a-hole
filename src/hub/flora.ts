import { BufferGeometry, CylinderGeometry, Float32BufferAttribute } from 'three'
import { mulberry32 } from '../textures.js'
import { PALETTE as C } from './palette'
import { ShapeBuilder } from './shapes'

// Low-poly plants and rocks, each a small reusable geometry.

function fromTriangles(points: number[]): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.computeVertexNormals()
  return g
}

// One layer of pine branches: a cone whose hem is a ragged zigzag, closed below.
function skirt(radius: number, top: number, hem: number, points: number, rand: () => number): BufferGeometry {
  const rim: number[][] = []
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2
    const tip = i % 2 === 0
    const r = radius * (tip ? 0.92 + rand() * 0.2 : 0.68 + rand() * 0.08)
    rim.push([Math.sin(a) * r, hem + (tip ? -0.32 * rand() : 0.28 + rand() * 0.15), Math.cos(a) * r])
  }
  const out: number[] = []
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % rim.length]
    out.push(0, top, 0, ...p, ...q)
    out.push(0, hem + 0.7, 0, ...q, ...p)
  })
  return fromTriangles(out)
}

// 10 m tall at scale 1.
export function pineNear(): BufferGeometry {
  const rand = mulberry32(9)
  const b = new ShapeBuilder()
  b.cylinder(0.4, 0.78, 3, 6, C.trunk, { x: 0, y: 1.5, z: 0 })
  const tiers: [number, number, number][] = [[2.9, 4.9, 1.9], [2.5, 6.4, 3.5], [2.05, 7.8, 5], [1.55, 9, 6.5], [1, 10.2, 8]]
  tiers.forEach(([r, top, hem], i) => {
    const shades = [C.pine, C.pineLight, C.pine, C.pine]
    b.add(skirt(r, top, hem, 6, rand), (t) => (t % 2 ? C.pineDark : shades[(t / 2 + i) % 4 | 0]), { x: 0, y: 0, z: 0, ry: i * 0.55, sway: 0.006 })
  })
  return b.build()
}

// The same silhouette in 33 triangles, for the forest nobody can reach.
export function pineFar(): BufferGeometry {
  const b = new ShapeBuilder()
  b.add(new CylinderGeometry(0.5, 0.75, 2.6, 3, 1, true), C.trunk, { x: 0, y: 1.3, z: 0 })
  const tiers: [number, number, number][] = [[2.8, 5.2, 1.7], [2.2, 7.6, 4], [1.45, 10.2, 6.6]]
  tiers.forEach(([r, top, hem], i) =>
    b.add(new CylinderGeometry(0, r, top - hem, 7, 1, true), (t) => (t % 3 ? C.pine : C.pineLight), { x: 0, y: (top + hem) / 2, z: 0, ry: i * 0.6 }),
  )
  return b.build()
}

export function rock(seed: number): BufferGeometry {
  const rand = mulberry32(seed)
  const b = new ShapeBuilder()
  b.rock(0.8, C.rockLight, { x: 0, y: 0.28, z: 0, ry: rand() * 3, rx: rand() * 0.4 }, 0.62 + rand() * 0.25)
  b.rock(0.5, C.rock, { x: 0.35, y: 0.2, z: -0.15, ry: rand() * 3 }, 0.6)
  return b.build()
}

// A curved leaf, drawn from both sides.
function leaf(length: number, width: number, droop: number): BufferGeometry {
  const n = 4
  const out: number[] = []
  const at = (i: number): number[][] => {
    const t = i / n
    const w = width * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.12))
    const y = Math.sin(t * 2.1) * droop * 0.9 - t * t * droop * 0.55
    return [[-w / 2, y + w * 0.18, t * length], [0, y, t * length], [w / 2, y + w * 0.18, t * length]]
  }
  for (let i = 0; i < n; i++) {
    const p = at(i)
    const q = at(i + 1)
    for (let k = 0; k < 2; k++) {
      out.push(...p[k], ...q[k], ...q[k + 1], ...p[k], ...q[k + 1], ...p[k + 1])
      out.push(...p[k], ...q[k + 1], ...q[k], ...p[k], ...p[k + 1], ...q[k + 1])
    }
  }
  return fromTriangles(out)
}

export function broadPlant(): BufferGeometry {
  const b = new ShapeBuilder()
  const leaves: [number, number, number, number][] = [[0, 1.25, 0.62, 0.95], [2.2, 1.05, 0.55, 0.75], [4.1, 1.15, 0.58, 0.6], [5.3, 0.7, 0.4, 0.4]]
  for (const [ry, len, w, y] of leaves) {
    b.cylinder(0.04, 0.06, y, 4, C.leaf, { x: 0, y: y / 2, z: 0, sway: 0.02 })
    b.add(leaf(len, w, 0.5), (t) => (t % 4 < 2 ? C.leaf : '#4c9a3c'), { x: 0, y, z: 0, ry, sway: 0.03 })
  }
  return b.build()
}

export function grassTuft(): BufferGeometry {
  const b = new ShapeBuilder()
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4
    const h = 0.8 + (i % 3) * 0.3
    b.add(new CylinderGeometry(0, 0.11, h, 3, 1, true), i % 2 ? C.leafLight : C.hedge, { x: Math.sin(a) * 0.22, y: h / 2, z: Math.cos(a) * 0.22, ry: a, rx: 0.32, sway: 0.05 })
  }
  return b.build()
}

export function flowers(): BufferGeometry {
  const b = new ShapeBuilder()
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7
    const x = Math.sin(a) * 0.35
    const z = Math.cos(a) * 0.35
    const y = 0.75 + (i % 2) * 0.18
    b.add(new CylinderGeometry(0.03, 0.03, y, 3, 1, true), C.leaf, { x, y: y / 2, z, sway: 0.04 })
    b.add(new CylinderGeometry(0.24, 0.1, 0.16, 6), C.flower, { x, y: y + 0.04, z, sway: 0.04 })
  }
  return b.build()
}

export function mushroom(): BufferGeometry {
  return new ShapeBuilder()
    .cylinder(0.16, 0.24, 1, 6, C.mushroomStem, { x: 0, y: 0.5, z: 0 })
    .cylinder(0.18, 0.72, 0.5, 8, C.mushroom, { x: 0, y: 1.15, z: 0 })
    .cylinder(0.12, 0.17, 0.5, 6, C.mushroomStem, { x: 0.55, y: 0.25, z: 0.2 })
    .cylinder(0.12, 0.42, 0.3, 7, C.mushroom, { x: 0.55, y: 0.6, z: 0.2 })
    .build()
}

export function hedge(): BufferGeometry {
  return new ShapeBuilder()
    .box(6, 1.6, 4, C.hedge, { x: 0, y: 0.8, z: 0 })
    .box(4, 1.3, 3, C.hedge, { x: 0.4, y: 2.2, z: 0, ry: 0.2 })
    .rock(1.1, C.rock, { x: 2.7, y: 0.5, z: 2, ry: 1 })
    .build()
}
