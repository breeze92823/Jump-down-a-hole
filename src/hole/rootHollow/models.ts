import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import { mulberry32 } from '../../textures.js'
import { HOLE, RING } from '../../hub/layout'
import { ShapeBuilder } from '../../hub/shapes'
import type { Placement } from '../../hub/shapes'
import { DOOR, RING_RADIUS, ROOM, THORN, VINE_LENGTH, WALL_HEIGHT, WEDGES } from '../kit'
import type { Kind } from '../kit'
import { SHARDS } from '../layer'
import type { LayerArt, Model, Shard } from '../layer'

// Every model of Root Hollow, built once from simple coloured shapes. A model's
// origin is the middle of its top (kit.ts), +z points to the shaft's wall.
// `solid` parts share the Hub's surface material, `glow` parts are unlit.

const TAU = Math.PI * 2

// Colours read off the reference images
const C = {
  wall: ['#5b3a29', '#6a4530', '#4b3026', '#3a2622', '#74492f', '#5f3b28'],
  moss: ['#4d6a2a', '#5a7b30', '#44602a'],
  bark: ['#8b4526', '#a9592f', '#7a3a20', '#bd6c38'],
  barkDark: '#5a2b19',
  end: '#ffb66c',
  cream: '#ffe9a9',
  tan: '#fbbd6c',
  ring: '#cf8d45',
  lime: '#78d62b',
  limeDark: '#57a324',
  leaf: ['#9be82e', '#7fd927', '#b5f03a', '#67c424'],
  root: '#8f4d2c',
  rootLight: '#b0683a',
  rotten: ['#c98a4a', '#b87a3e', '#dba05a'],
  crack: '#3a1c12',
  dirt: ['#7d5236', '#6c452d', '#8d6040'],
  sap: ['#ffb51f', '#ffd04a', '#ff9d14'],
  thorn: '#5c2238',
  spike: '#ff4b63',
} as const


export const pick = <T,>(list: readonly T[], rand: () => number): T => list[Math.floor(rand() * list.length)]
export const shade = (color: string, k: number): string => `#${new Color(color).multiplyScalar(k).getHexString()}`
export const v3 = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z)

export function fromTriangles(points: number[]): BufferGeometry {
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3))
}

// A flat, slightly wobbly disc of coloured bands, facing up.
export function bands(b: ShapeBuilder, sides: number, list: [radius: number, color: string][], y: number, rand: () => number): void {
  const points: number[] = []
  const colors: string[] = []
  const wobble = list.map(([r], k) => Array.from({ length: sides }, () => (k === 0 ? r : r * (0.93 + rand() * 0.1))))
  const at = (k: number, i: number): number[] => {
    const a = (i / sides) * TAU
    const r = k < list.length ? wobble[k][i % sides] : 0
    return [Math.sin(a) * r, 0, Math.cos(a) * r]
  }
  for (let k = 0; k < list.length; k++) {
    for (let i = 0; i < sides; i++) {
      const [o0, o1, i0, i1] = [at(k, i), at(k, i + 1), at(k + 1, i), at(k + 1, i + 1)]
      points.push(...o0, ...o1, ...i0)
      colors.push(list[k][1])
      if (k + 1 < list.length) {
        points.push(...o1, ...i1, ...i0)
        colors.push(list[k][1])
      }
    }
  }
  b.add(fromTriangles(points), (t) => colors[t], { x: 0, y, z: 0 })
}

// The bark around a disc: one colour per flute.
export function bark(b: ShapeBuilder, r: number, rBottom: number, h: number, sides: number, colors: readonly string[], top: number, rand: () => number): void {
  const flutes = Array.from({ length: sides }, (_, i) => (i % 2 ? pick(colors, rand) : shade(pick(colors, rand), 0.72)))
  b.add(new CylinderGeometry(r, rBottom, h, sides, 1, true), (t) => flutes[Math.floor(t / 2)], { x: 0, y: top - h / 2, z: 0 })
}

// A bent root through some points, thinner toward the end.
export function root(b: ShapeBuilder, points: Vector3[], thick: number, color: string, sides = 5): void {
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]
    const to = points[i].clone().add(points[i].clone().sub(from).setLength(thick * 0.25))
    b.beam(from, to, thick * (1 - ((i - 1) / points.length) * 0.55), color, sides)
  }
}

// One leaf: a folded diamond, visible from both sides.
function leafShape(size: number): BufferGeometry {
  const s = size
  const f = [[0, 0, -s], [s * 0.55, s * 0.2, 0], [0, 0, s], [-s * 0.55, s * 0.2, 0]]
  const tri = (a: number, c: number, d: number): number[] => [...f[a], ...f[c], ...f[d]]
  return fromTriangles([...tri(0, 2, 1), ...tri(0, 3, 2), ...tri(0, 1, 2), ...tri(0, 2, 3)])
}
export function leaves(b: ShapeBuilder, n: number, at: Vector3, spread: number, size: number, rand: () => number, sway = 0): void {
  for (let i = 0; i < n; i++) {
    b.add(leafShape(size * (0.7 + rand() * 0.6)), pick(C.leaf, rand), { x: at.x + (rand() - 0.5) * spread, y: at.y + (rand() - 0.5) * spread * 0.7, z: at.z + (rand() - 0.5) * spread, rx: (rand() - 0.5) * 1.6, ry: rand() * TAU, rz: (rand() - 0.5) * 1.6, sway })
  }
}
// A vine with leaves in pairs, hanging down from a point.
export function hanging(b: ShapeBuilder, top: Vector3, length: number, lean: Vector3, size: number, rand: () => number): void {
  const steps = Math.ceil(length / 1.1)
  let from = top.clone()
  for (let i = 1; i <= steps; i++) {
    const to = top.clone().addScaledVector(lean, i / steps).add(v3(Math.sin(i * 1.7) * 0.18, -(i / steps) * length, Math.cos(i * 1.3) * 0.18))
    b.beam(from, to, 0.13 * (1 - (i / steps) * 0.5), C.limeDark, 3)
    for (const side of [-1, 1]) b.add(leafShape(size * (1 - (i / steps) * 0.4)), pick(C.leaf, rand), { x: to.x + side * size * 0.7, y: to.y, z: to.z, rx: 0.5, ry: Math.PI / 2 + rand(), rz: side * 0.5 })
    from = to
  }
}

function stump(top: [number, string][], barkColors: readonly string[], r: number, h: number, seed: number, more?: (b: ShapeBuilder, rand: () => number) => void): BufferGeometry {
  const rand = mulberry32(seed)
  const b = new ShapeBuilder()
  bands(b, 18, top, 0, rand)
  bark(b, r, r * 0.9, h, 18, barkColors, 0, rand)
  bark(b, r * 0.9, r * 0.3, h * 0.9, 9, [C.barkDark, '#6b341e'], -h, rand)
  // Bent roots: two carry it from the wall, the others hang.
  for (const side of [-1, 1]) root(b, [v3(side * r * 0.35, -h * 0.9, r * 0.4), v3(side * r * 0.75, -h - 1.4, r * 0.95), v3(side * r * 0.6, -h - 2.4, r * 1.35), v3(side * r * 0.8, -h - 2.2, r * 1.9)], 1.05, C.root)
  for (let i = 0; i < 4; i++) {
    const a = 1.9 + i * 0.85
    const p = (k: number, y: number): Vector3 => v3(Math.sin(a) * r * k, y, Math.cos(a) * r * k)
    root(b, [p(0.5, -h), p(0.95, -h - 0.9), p(0.8, -h - 2.4 - rand())], 0.6, i % 2 ? C.root : C.rootLight, 4)
  }
  more?.(b, rand)
  return b.build()
}

function trunk(): BufferGeometry {
  const rand = mulberry32(31)
  const b = new ShapeBuilder()
  // Cross-section, clockwise from the left edge; the flat top is the walkable part.
  const profile: [number, number][] = [[-2.5, -0.55], [-2.05, 0], [-1.25, 0.02], [-0.75, 0.02], [-0.45, 0.02], [0.7, 0.02], [1.5, 0.02], [2.05, 0], [2.5, -0.55], [2.3, -1.7], [1.2, -2.7], [-0.6, -2.9], [-1.9, -2.2]]
  const colors = [C.bark[3], C.bark[1], C.bark[0], C.lime, '#d9853f', C.bark[1], C.end, C.bark[3], C.bark[0], C.bark[2], C.barkDark, C.bark[2], C.bark[0]]
  const points: number[] = []
  const paint: string[] = []
  const n = profile.length
  const rings = [-6, -1.8, 2.4, 7.5].map((z, k) => profile.map(([x, y]) => [x * (0.94 + k * 0.05) + (rand() - 0.5) * 0.12, y < -0.1 ? y * (0.85 + k * 0.08) : y, z + (k === 0 ? (rand() - 0.5) * 1.3 : 0)]))
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const [p, q, s, t] = [rings[k][i], rings[k][j], rings[k + 1][i], rings[k + 1][j]]
      points.push(...p, ...s, ...q, ...q, ...s, ...t)
      const color = colors[i] === C.lime && k === 1 ? C.bark[1] : shade(colors[i], 0.92 + rand() * 0.14)
      paint.push(color, color)
    }
  }
  // The broken, lighter end.
  for (let i = 0; i < n; i++) {
    points.push(0, -1, -5.2, ...rings[0][i], ...rings[0][(i + 1) % n])
    paint.push(i % 3 ? C.end : '#e9964c')
  }
  b.add(fromTriangles(points), (t) => paint[t], { x: 0, y: 0, z: 0 })
  root(b, [v3(1.4, -2.2, 0), v3(2.6, -3.6, 2), v3(2.2, -4.2, 5)], 0.8, C.root)
  root(b, [v3(-1.6, -2, -2), v3(-2.7, -3.2, -2.6), v3(-2.4, -4.6, -2.2)], 0.5, C.rootLight, 4)
  leaves(b, 9, v3(-2.4, -0.7, 3.4), 1.8, 0.45, rand)
  leaves(b, 6, v3(2.3, -1.2, -3.6), 1.4, 0.4, rand)
  return b.build()
}

function branch(): BufferGeometry {
  const rand = mulberry32(47)
  const b = new ShapeBuilder()
  const colors = [C.bark[1], C.bark[3], C.lime, C.bark[0], C.bark[2], C.barkDark, C.bark[2], C.bark[0]]
  for (let i = 0; i < 4; i++) {
    const g = new CylinderGeometry(0.62, 0.62, 4.1, 8, 1, true).rotateZ(Math.PI / 2)
    b.add(g, (t) => { const c = colors[Math.floor(t / 2) % 8]; return c === C.lime && i % 2 ? C.bark[3] : c }, { x: -6 + i * 4, y: -0.55 + (i % 2) * 0.06, z: (i % 2) * 0.08 })
  }
  for (const side of [-1, 1]) b.add(new CylinderGeometry(0.62, 0.62, 0.1, 8).rotateZ(Math.PI / 2), C.end, { x: side * 8, y: -0.55, z: 0 })
  // Pale splits tell that it breaks.
  for (let i = 0; i < 5; i++) b.box(0.12, 0.05, 0.9, C.end, { x: -5.5 + i * 2.8 + rand(), y: 0.06, z: 0, ry: rand() - 0.5 })
  for (const [x, s] of [[-4, 1], [3, -1], [6, 1]]) {
    root(b, [v3(x, -0.4, 0), v3(x + 0.7, 0.2, s * 1.2), v3(x + 0.6, 0.9, s * 1.9)], 0.32, C.rootLight, 4)
    leaves(b, 4, v3(x + 0.6, 1, s * 1.9), 1, 0.4, rand)
  }
  return b.build()
}

function rotten(): BufferGeometry {
  const rand = mulberry32(53)
  const b = new ShapeBuilder()
  // Planks of old wood, split by dark cracks.
  const n = 9
  const points: number[] = []
  const paint: string[] = []
  const rim = Array.from({ length: n }, (_, i) => ((i + rand() * 0.35) / n) * TAU)
  for (let i = 0; i < n; i++) {
    const a0 = rim[i] + 0.05
    const a1 = (i + 1 < n ? rim[i + 1] : rim[0] + TAU) - 0.05
    const mid = (a0 + a1) / 2
    const p = (a: number, r: number, y = 0): number[] => [Math.sin(a) * r, y, Math.cos(a) * r]
    const color = C.rotten[i % 3]
    points.push(...p(mid, 0.35), ...p(a0, 3.5), ...p(mid, 3.6))
    points.push(...p(mid, 0.35), ...p(mid, 3.6), ...p(a1, 3.5))
    points.push(...p(a0, 3.5), ...p(a0, 3.3, -0.7), ...p(mid, 3.6), ...p(mid, 3.6), ...p(a0, 3.3, -0.7), ...p(mid, 3.4, -0.7))
    points.push(...p(mid, 3.6), ...p(mid, 3.4, -0.7), ...p(a1, 3.5), ...p(a1, 3.5), ...p(mid, 3.4, -0.7), ...p(a1, 3.3, -0.7))
    paint.push(color, shade(color, 0.92), ...Array<string>(4).fill(i % 2 ? C.bark[0] : C.bark[2]))
  }
  b.add(fromTriangles(points), (t) => paint[t], { x: 0, y: 0, z: 0 })
  b.cylinder(3.3, 2.6, 0.62, 12, C.crack, { x: 0, y: -0.36, z: 0 })
  bands(b, 9, [[1.5, C.crack], [1.35, C.end], [1.05, C.crack], [0.95, C.tan]], 0.03, rand)
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4
    root(b, [v3(Math.sin(a) * 1.5, -0.5, Math.cos(a) * 1.5), v3(Math.sin(a) * 2.2, -1.5, Math.cos(a) * 2.2), v3(Math.sin(a) * 1.7, -2.3, Math.cos(a) * 1.7)], 0.35, C.root, 4)
  }
  return b.build()
}

function bowl(): BufferGeometry {
  const rand = mulberry32(61)
  const b = new ShapeBuilder()
  const profile = [[0.001, -0.32], [1.3, -0.2], [2.4, 0.02], [3.35, 0.55]].map(([x, y]) => new Vector2(x, y))
  b.add(new LatheGeometry(profile.reverse(), 11).toNonIndexed(), () => pick(C.leaf, rand), { x: 0, y: 0, z: 0 })
  const under = [[3.35, 0.55], [2.7, -0.7], [1.2, -1.4], [0.001, -1.6]].map(([x, y]) => new Vector2(x, y)).reverse()
  b.add(new LatheGeometry(under, 11).toNonIndexed(), () => pick(['#4f9a24', '#458a22', '#5cab2a'], rand), { x: 0, y: 0, z: 0 })
  b.add(new TorusGeometry(3.4, 0.16, 4, 13).rotateX(Math.PI / 2), C.rootLight, { x: 0, y: 0.55, z: 0 })
  root(b, [v3(0, -1.3, 0), v3(0.9, -2.5, 3), v3(-0.4, -2.2, 7), v3(0.3, -0.6, 12.5)], 0.55, C.root)
  root(b, [v3(-3, 0.3, 1), v3(-3.8, 1.2, 4), v3(-3, 2.6, 8.5)], 0.3, C.rootLight, 4)
  leaves(b, 6, v3(-3.4, 1, 3.4), 1.5, 0.4, rand)
  leaves(b, 5, v3(0.8, -2, 3.6), 1.4, 0.4, rand)
  return b.build()
}

function ledge(): BufferGeometry {
  const rand = mulberry32(67)
  const b = new ShapeBuilder()
  for (let i = 0; i < 9; i++) {
    const x = -2.1 + (i % 3) * 2.1 + (rand() - 0.5) * 0.3
    const z = -1.65 + Math.floor(i / 3) * 1.65 + (rand() - 0.5) * 0.3
    const h = 1 + rand() * 0.9
    b.box(2.05, h, 1.6, C.dirt[i % 3], { x, y: -h / 2 - rand() * 0.04, z, ry: (rand() - 0.5) * 0.12, rx: (rand() - 0.5) * 0.02 })
  }
  b.box(6, 0.5, 5, C.crack, { x: 0, y: -0.42, z: 0.2 })
  for (let i = 0; i < 4; i++) b.box(1.3 + rand(), 0.1, 0.8 + rand() * 0.6, pick(C.moss, rand), { x: (rand() - 0.5) * 4.4, y: 0.02, z: (rand() - 0.3) * 3.4, ry: rand() * 3 })
  for (let i = 0; i < 4; i++) b.rock(0.6 + rand() * 0.5, C.dirt[i % 3], { x: (rand() - 0.5) * 4.6, y: -1.4 - rand() * 0.5, z: rand() * 3, ry: rand() * 3 })
  root(b, [v3(1.5, -1.2, 1), v3(1.8, -2, 3.4), v3(1.2, -1.6, 7)], 0.45, C.root, 4)
  return b.build()
}

function slab(): BufferGeometry {
  const rand = mulberry32(71)
  const b = new ShapeBuilder()
  for (let i = 0; i < 4; i++) b.box(1.32, 0.55, 9.2 + rand() * 0.8, C.bark[i % 4], { x: -2 + i * 1.34, y: -0.32, z: (rand() - 0.5) * 0.6 })
  b.box(5.2, 0.1, 8.2, C.limeDark, { x: 0, y: -0.02, z: 0 })
  for (let i = 0; i < 9; i++) b.box(0.7 + rand() * 1.4, 0.04, 1.2 + rand() * 1.8, i % 2 ? C.lime : '#8fe83c', { x: (rand() - 0.5) * 3.6, y: 0.04 + i * 0.002, z: (rand() - 0.5) * 6.4, ry: (rand() - 0.5) * 0.5 })
  root(b, [v3(1, -0.4, 3), v3(1.3, -2, 5), v3(0.6, -2.2, 9)], 0.7, C.root)
  return b.build()
}

function thorn(): BufferGeometry {
  const rand = mulberry32(73)
  const b = new ShapeBuilder()
  const n = 7
  const at = (i: number): Vector3 => v3(-THORN.half + (i / n) * THORN.half * 2, Math.sin(i * 1.9) * 0.32, Math.cos(i * 1.4) * 0.3)
  for (let i = 0; i < n; i++) {
    b.beam(at(i), at(i + 1), 0.62, i % 2 ? C.thorn : '#74304a', 5)
    b.beam(at(i).add(v3(0, 0.3, -0.3)), at(i + 1).add(v3(0, -0.3, 0.3)), 0.24, '#8d3b52', 4)
  }
  for (let i = 0; i < 20; i++) {
    const p = at((i / 20) * n)
    const a = i * 2.4
    b.add(new ConeGeometry(0.17, 0.95 + rand() * 0.35, 4).translate(0, 0.6, 0), i % 4 ? C.spike : '#ff8a7a', { x: p.x, y: p.y, z: p.z, rx: a, rz: (rand() - 0.5) * 0.6 })
  }
  return b.build()
}

function vine(): Model {
  const rand = mulberry32(79)
  const b = new ShapeBuilder()
  hanging(b, v3(0, 0, 0), VINE_LENGTH, v3(0, 0, 0), 0.62, rand)
  const g = new ShapeBuilder()
  g.add(new TorusGeometry(0.55, 0.13, 5, 12), '#eaff6a', { x: 0, y: -VINE_LENGTH - 0.4, z: 0 })
  return { solid: b.build(), glow: g.build() }
}

function beetle(): Model {
  const b = new ShapeBuilder()
  b.add(new IcosahedronGeometry(0.8, 1), (t) => (t % 7 === 0 ? '#ffd34a' : t % 2 ? '#e2502c' : '#cf3f22'), { x: 0, y: 0.72, z: -0.1 }, v3(0.95, 0.72, 1.15))
  b.box(0.05, 0.5, 1.5, '#5a1a10', { x: 0, y: 1.07, z: -0.15 })
  b.add(new IcosahedronGeometry(0.42, 0), '#5a2418', { x: 0, y: 0.6, z: 0.95 })
  for (const s of [-1, 1]) {
    b.add(new IcosahedronGeometry(0.17, 1), '#ffffff', { x: s * 0.2, y: 0.82, z: 1.22 })
    b.add(new IcosahedronGeometry(0.09, 0), '#1a0d08', { x: s * 0.2, y: 0.83, z: 1.36 })
    b.beam(v3(s * 0.15, 0.9, 1.1), v3(s * 0.45, 1.45, 1.35), 0.07, '#5a2418', 3)
    for (let i = 0; i < 3; i++) {
      b.beam(v3(s * 0.6, 0.55, 0.55 - i * 0.6), v3(s * 1.15, 0.5, 0.7 - i * 0.7), 0.12, '#5a2418', 3)
      b.beam(v3(s * 1.15, 0.5, 0.7 - i * 0.7), v3(s * 1.3, 0, 0.75 - i * 0.75), 0.1, '#5a2418', 3)
    }
  }
  return { solid: b.build() }
}

// Wings lie flat along x, so squeezing the model sideways makes it flap.
function moth(): Model {
  const g = new ShapeBuilder()
  for (const s of [-1, 1]) {
    const w = (p: number[][]): number[] => [...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[1]]
    g.add(fromTriangles(w([[0, 0, 0.1], [s * 0.95, 0.12, 0.65], [s * 0.85, 0.05, -0.15]])), '#ffe08a', { x: 0, y: 0, z: 0 })
    g.add(fromTriangles(w([[0, 0, 0], [s * 0.8, 0.04, -0.15], [s * 0.5, 0, -0.75]])), '#ffb74a', { x: 0, y: 0, z: 0 })
  }
  g.add(new IcosahedronGeometry(0.14, 0), '#fff3c4', { x: 0, y: 0, z: 0 }, v3(0.8, 0.8, 2.6))
  return { glow: g.build() }
}

// Grows on the wall: caps lean into the shaft.
function glowcap(): Model {
  const b = new ShapeBuilder()
  const g = new ShapeBuilder()
  for (const [x, y, s] of [[0, 0, 1.15], [-1.15, -0.8, 0.75], [1, -0.55, 0.85], [0.35, 1.15, 0.55]]) {
    root(b, [v3(x, y - 0.5 * s, 1.6), v3(x, y - 0.35 * s, 0.1), v3(x, y, -0.35 * s)], 0.36 * s, '#e9cfa0', 5)
    g.add(new ConeGeometry(0.95 * s, 0.62 * s, 9), (t) => ['#ffab33', '#ffc64f', '#ffe08a', '#f58f22'][t % 4], { x, y: y + 0.25 * s, z: -0.45 * s, rx: -0.35 })
  }
  return { solid: b.build(), glow: g.build() }
}

export function ringModel(): Model {
  const g = new ShapeBuilder()
  g.add(new TorusGeometry(RING_RADIUS, 0.15, 5, 28).rotateX(Math.PI / 2), '#ffd83a', { x: 0, y: 0, z: 0 })
  g.add(new TorusGeometry(RING_RADIUS * 0.84, 0.05, 4, 24).rotateX(Math.PI / 2), '#fff6c0', { x: 0, y: 0, z: 0 })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    g.add(new IcosahedronGeometry(0.27, 0), '#fff6c0', { x: Math.sin(a) * RING_RADIUS, y: 0, z: Math.cos(a) * RING_RADIUS })
  }
  return { glow: g.build() }
}

// The Old Heart: a living piece of the first tree, hung on roots in the middle of the shaft.
function heart(): Model {
  const rand = mulberry32(83)
  const b = new ShapeBuilder()
  const g = new ShapeBuilder()
  const sides = 14
  const levels: [y: number, r: number][] = [[0, 5], [-2.5, 5.4], [-6, 4.7], [-9, 5.2], [-12, 3.6], [-15, 1.5], [-18.5, 0.25]]
  bands(b, 18, [[5, C.barkDark], [4.75, C.cream], [4.1, C.tan], [3.7, C.cream], [2.9, C.ring], [2.6, C.cream], [1.8, C.tan], [1.4, C.cream]], 0, rand)
  for (let k = 0; k + 1 < levels.length; k++) {
    const [y0, r0] = levels[k]
    const [y1, r1] = levels[k + 1]
    const points: number[] = []
    const paint: string[] = []
    for (let i = 0; i < sides; i++) {
      const p = (n: number, y: number, r: number, twist: number): number[] => {
        const a = (n / sides) * TAU + twist
        const q = r * (n % 2 ? 1 : 0.9)
        return [Math.sin(a) * q, y, Math.cos(a) * q]
      }
      const [t0, t1] = [k * 0.18, (k + 1) * 0.18]
      points.push(...p(i, y0, r0, t0), ...p(i, y1, r1, t1), ...p(i + 1, y0, r0, t0), ...p(i + 1, y0, r0, t0), ...p(i, y1, r1, t1), ...p(i + 1, y1, r1, t1))
      const color = i % 7 === 3 && k < 4 ? C.limeDark : shade(pick(C.bark, rand), 0.72 + (i % 2) * 0.24)
      paint.push(color, color)
    }
    b.add(fromTriangles(points), (t) => paint[t], { x: 0, y: 0, z: 0 })
  }
  // Two sleepy faces, one to each side of the shaft.
  for (const ry of [0, Math.PI]) {
    const face = (x: number, y: number, z: number, more: Partial<Placement> = {}): Placement => ({ x: x * Math.cos(ry) + z * Math.sin(ry), y, z: z * Math.cos(ry) - x * Math.sin(ry), ry, ...more })
    for (const s of [-1, 1]) {
      b.add(new BoxGeometry(2.1, 1.7, 0.6), C.barkDark, face(s * 1.55, -4.7, 4.55, { rz: s * 0.12 }))
      g.add(new BoxGeometry(1.5, 0.85, 0.3), '#ffc23d', face(s * 1.55, -4.85, 4.85, { rz: s * 0.12 }))
      b.add(new BoxGeometry(0.42, 0.85, 0.36), '#4a200f', face(s * 1.4, -4.85, 4.9))
      b.add(new BoxGeometry(2.3, 0.55, 0.8), C.bark[3], face(s * 1.6, -3.9, 4.85, { rz: s * -0.3 }))
    }
    b.add(new ConeGeometry(0.75, 2.2, 5), C.bark[1], face(0, -6.4, 5.1))
    b.add(new BoxGeometry(3.4, 1.05, 0.6), C.barkDark, face(0, -8.6, 4.75))
    g.add(new BoxGeometry(2.8, 0.5, 0.3), '#ff9d2e', face(0, -8.6, 5.05))
    for (const x of [-0.9, 0.2, 1]) b.add(new BoxGeometry(0.4, 0.5, 0.4), C.end, face(x, -8.4, 5.05))
  }
  // Four great roots hold it.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.8
    const p = (r: number, y: number, da = 0): Vector3 => v3(Math.sin(a + da) * r, y, Math.cos(a + da) * r)
    root(b, [p(3.6, -1.6), p(8, 0.8, 0.1), p(13, 0.2, 0.25), p(21, 5.5, 0.3)], 1.9, C.root, 6)
    root(b, [p(3.4, -11), p(6.5, -14, -0.2), p(8, -18.5, -0.1)], 0.8, C.rootLight, 5)
    leaves(b, 7, p(9, 1.5, 0.15), 2.2, 0.55, rand)
    hanging(b, p(11, 0.4, 0.2), 5 + rand() * 3, v3(0, 0, 0), 0.5, rand)
    g.add(new IcosahedronGeometry(0.4, 0), '#ffd25a', { ...p(8, -18.9, -0.1), x: p(8, 0, -0.1).x, z: p(8, 0, -0.1).z })
  }
  return { solid: b.build(), glow: g.build() }
}

// The floor of the layer: roots grown shut over the way to Burrow City, light in the gaps.
function gate(): Model {
  const rand = mulberry32(89)
  const b = new ShapeBuilder()
  const g = new ShapeBuilder()
  g.cylinder(21, 21, 0.1, 24, '#ffb640', { x: 0, y: -0.9, z: 0 })
  bands(b, 20, [[6.4, C.barkDark], [6, C.cream], [5.2, C.tan], [4.7, C.cream], [3.7, C.ring], [3.3, C.cream], [2, C.tan], [1.5, C.cream]], 0.02, rand)
  bark(b, 6.4, 6.6, 1.2, 20, C.bark, 0, rand)
  const n = 26
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    const p = (r: number, da: number, y: number): Vector3 => v3(Math.sin(a + da) * r, y, Math.cos(a + da) * r)
    root(b, [p(5.8, 0, -0.75), p(10.5, 0.16 + rand() * 0.06, -0.72), p(15.5, 0.06, -0.8), p(22, 0.2, -0.7)], 1.45 + rand() * 0.35, i % 3 ? C.root : C.rootLight, 6)
    if (i % 2) root(b, [p(12, -0.1, -0.5), p(15, 0.12, -0.45), p(18.5, 0.34, -0.55)], 0.9, C.bark[0], 5)
    if (i % 5 === 0) leaves(b, 6, p(17, 0.1, 0.4), 2.4, 0.55, rand)
  }
  for (let i = 0; i < 9; i++) b.rock(0.8 + rand() * 0.9, C.dirt[i % 3], { x: Math.sin(i * 0.7) * 19, y: -0.3, z: Math.cos(i * 0.7) * 19, ry: rand() * 3 })
  return { solid: b.build(), glow: g.build() }
}

function panel(): Model {
  const rand = mulberry32(97)
  const b = new ShapeBuilder()
  const g = new ShapeBuilder()
  // Origin = middle of its top; the wall side is +z.
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) b.box(2.75, 2.1, 1, pick([...C.wall, C.moss[0]], rand), { x: -1.4 + c * 2.8, y: -1.05 - r * 2.13, z: 0.1, rx: (rand() - 0.5) * 0.08, ry: (rand() - 0.5) * 0.1 })
  const crack = [[-1.6, -0.5], [-0.5, -1.9], [0.4, -2.3], [0.1, -3.8], [1.3, -4.6], [0.9, -5.9]]
  for (let i = 1; i < crack.length; i++) g.beam(v3(crack[i - 1][0], crack[i - 1][1], -0.52), v3(crack[i][0], crack[i][1], -0.52), 0.17, '#ffd84a')
  for (const [x, y, x2, y2] of [[-0.5, -1.9, -1.9, -2.9], [0.4, -2.3, 1.9, -1.6], [0.1, -3.8, -1.5, -4.7]]) g.beam(v3(x, y, -0.52), v3(x2, y2, -0.52), 0.11, '#ffd84a')
  return { solid: b.build(), glow: g.build() }
}

function buildModels(): Record<Kind, Model> {
  const cream: [number, string][] = [[4.5, C.barkDark], [4.25, C.cream], [3.75, C.tan], [3.5, C.cream], [2.75, C.tan], [2.45, C.cream], [1.65, C.ring], [1.4, C.cream], [0.6, C.tan]]
  const amber: [number, string][] = [[3.9, C.barkDark], [3.65, C.sap[2]], [2.9, C.sap[0]], [1.9, C.sap[1]], [0.9, C.sap[0]]]
  return {
    stump: { solid: stump(cream, C.bark, 4.5, 1.6, 11) },
    sap: {
      solid: stump(amber, C.bark, 3.9, 1.6, 13, (b, rand) => {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU
          const len = 0.8 + rand() * 1.6
          b.add(new CylinderGeometry(0.42, 0.16, len, 6), C.sap[i % 3], { x: Math.sin(a) * 3.8, y: 0.05 - len / 2, z: Math.cos(a) * 3.8 })
        }
      }),
    },
    rotten: { solid: rotten() },
    trunk: { solid: trunk() },
    branch: { solid: branch() },
    bowl: { solid: bowl() },
    ledge: { solid: ledge() },
    slab: { solid: slab() },
    panel: panel(),
    gate: gate(),
    thorn: { solid: thorn() },
    ring: ringModel(),
    vine: vine(),
    draft: {}, // only wind
    beetle: beetle(),
    moth: moth(),
    heart: heart(),
    glowcap: glowcap(),
    // Not in this layer
    relic: {},
    portal: {},
    sling: {},
    ride: {},
    switch: {},
    door: {},
    orb: {},
    field: {},
  }
}

// --- Walls -------------------------------------------------------------------------
type WallKind = 'top' | 'a' | 'b' | 'door'
function buildWall(kind: WallKind): BufferGeometry {
  const rand = mulberry32({ top: 101, a: 103, b: 107, door: 109 }[kind])
  const b = new ShapeBuilder()
  const n = RING.sides
  const rows = 4
  const h = WALL_HEIGHT / rows
  const wide = (TAU * HOLE.rim) / n
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < n; i++) {
      const y = -h * (row + 0.5)
      if (kind === 'door' && i === 0 && -y > DOOR.top - 1 && -y < DOOR.bottom + 1) continue
      const door = kind === 'door' && (i === 1 || i === n - 1 || i === 0)
      const first = kind === 'top' && row === 0
      const a = ((i + (row % 2 && !door ? 0.5 : 0)) / n) * TAU
      const moss = rand() < (kind === 'top' ? 0.42 : 0.27)
      const r = HOLE.apothem + 1.55 + rand() * 0.55
      const odd = door || first ? 0.03 : 0.2
      const tall = h + (first ? 0.1 : 1.1 + rand() * 0.7)
      b.box(wide + (door ? 0.1 : 1 + rand() * 0.9), tall, 1.9, pick(moss ? C.moss : C.wall, rand), {
        x: Math.sin(a) * r, y: first ? y - 0.3 : y, z: Math.cos(a) * r, ry: a + (rand() - 0.5) * odd, rz: (rand() - 0.5) * odd, rx: (rand() - 0.5) * odd * 0.5,
      })
    }
  }
  const wall = (a: number, y: number, off = 0.4): Vector3 => v3(Math.sin(a) * (HOLE.apothem - off), y, Math.cos(a) * (HOLE.apothem - off))
  const clear = (a: number): boolean => kind !== 'door' || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.4
  // Roots wander along the wall.
  for (let i = 0; i < 7; i++) {
    let a = rand() * TAU
    let y = -2 - rand() * 15
    const dir = rand() < 0.5 ? -1 : 1
    const points: Vector3[] = []
    for (let k = 0; k < 5; k++) {
      if (clear(a)) points.push(wall(a, y, 0.1 + (k % 2) * 0.8))
      a += dir * (0.1 + rand() * 0.14)
      y += (rand() - 0.62) * 3.4
      y = Math.max(-19, Math.min(-1.2, y))
    }
    if (points.length > 2) root(b, points, 0.55 + rand() * 0.6, rand() < 0.6 ? C.root : C.rootLight)
  }
  for (let i = 0; i < 5; i++) {
    const a = rand() * TAU
    if (clear(a)) leaves(b, 8, wall(a, -2 - rand() * 16, 0.7), 2, 0.55, rand)
  }
  const strings = kind === 'top' ? 12 : 3
  for (let i = 0; i < strings; i++) {
    const a = ((i + rand() * 0.6) / strings) * TAU
    if (clear(a)) hanging(b, wall(a, kind === 'top' ? -0.2 : -1 - rand() * 8, 0.6), 4 + rand() * 6, v3(0, 0, 0), 0.75, rand)
  }
  if (kind === 'top') {
    // Thick roots hang over the edge.
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + rand() * 0.25
      root(b, [wall(a, -0.3, 0.2), wall(a + 0.04, -4 - rand() * 2, 0.9), wall(a + 0.12, -7 - rand() * 4, 0.7), wall(a + 0.1, -10 - rand() * 4, 0.5)], 0.9 + rand() * 0.4, i % 3 ? C.root : C.rootLight, 6)
    }
  }
  return b.build()
}

// --- Secret rooms ---------------------------------------------------------------------
// Origin = the middle of the doorway's floor, +z = into the wall.
export function buildRoom(index: number, wall: readonly string[] = [...C.wall, C.moss[0]], floor: readonly string[] = C.dirt, light = '#ffc04a'): Model {
  const rand = mulberry32(200 + index)
  const b = new ShapeBuilder()
  const g = new ShapeBuilder()
  const { half, depth, height } = ROOM
  const tile = (x: number, y: number, z: number, w: number, h: number, d: number, colors: readonly string[]): void => {
    b.box(w + 0.5, h + 0.2, d + 0.5, pick(colors, rand), { x, y, z, ry: (rand() - 0.5) * 0.05, rx: (rand() - 0.5) * 0.04 })
  }
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 4; k++) {
      const x = -half + ((i + 0.5) / 4) * half * 2
      const z = 0.8 + ((k + 0.5) / 4) * depth
      tile(x, -0.6, z, 2.75, 1, 2.75, floor)
      tile(x, height + 0.6, z, 2.75, 1, 2.75, wall)
      for (const s of [-1, 1]) if (i < 2) tile(s * (half + 0.6), 1.7 + i * 3.4, z, 1, 3.4, 2.75, wall)
    }
    for (let r = 0; r < 2; r++) tile(-half + ((i + 0.5) / 4) * half * 2, 1.7 + r * 3.4, depth + 1.2, 2.75, 3.4, 1, wall)
    // Beside the doorway
    if (i === 0 || i === 3) for (let r = 0; r < 2; r++) tile(-half + ((i + 0.5) / 4) * half * 2 + (i ? 0.5 : -0.5), 1.7 + r * 3.4, 0.9, 2.4, 3.4, 0.8, wall)
  }
  const back = depth + 0.5
  if (index === 0) {
    // The explorer's camp: tent, dead fire, lantern, chest and a note on a crate.
    const cloth = '#e4b45c'
    b.add(fromTriangles([-2, 0, 0, 2, 0, 0, 0, 2.6, 0, -2, 0, 3.4, 0, 2.6, 3.4, 2, 0, 3.4].map(Number)), '#a8743a', { x: -2.6, y: 0, z: 6.4, ry: 0.5 })
    for (const s of [-1, 1]) b.box(3.3, 0.1, 3.8, s < 0 ? cloth : '#d29a45', { x: -2.6 + s * 0.9, y: 1.3, z: 8 + s * -0.5, ry: 0.5, rz: s * -0.92 })
    for (let i = 0; i < 6; i++) b.rock(0.3, '#8d8088', { x: 1.6 + Math.sin(i) * 0.9, y: 0.12, z: 5 + Math.cos(i) * 0.9 })
    for (let i = 0; i < 3; i++) b.box(1.2, 0.2, 0.2, C.barkDark, { x: 1.6, y: 0.2, z: 5, ry: i * 1.05 })
    b.box(1.3, 1, 1.3, '#b3743c', { x: 3.6, y: 0.5, z: 8.6, ry: 0.3 }).box(0.8, 0.04, 0.6, '#fff4d8', { x: 3.6, y: 1.03, z: 8.5, ry: 0.5 })
    b.cylinder(0.08, 0.08, 1.6, 5, C.barkDark, { x: 0.6, y: 0.8, z: 9.6 })
    g.add(new IcosahedronGeometry(0.36, 0), light, { x: 0.6, y: 1.8, z: 9.6 })
  } else if (index === 1) {
    // The painted wall: small people jump into a spiral, something looks back.
    b.box(9.4, 5.4, 0.3, '#d9b27c', { x: 0, y: 3, z: back })
    const paint = (x: number, y: number, w: number, h: number, color: string, rz = 0): void => void b.box(w, h, 0.1, color, { x, y, z: back - 0.2, rz })
    for (let i = 0; i < 34; i++) {
      const a = i * 0.42
      const r = 0.2 + i * 0.058
      paint(0.8 + Math.cos(a) * r, 2.8 + Math.sin(a) * r, 0.14 + r * 0.32, 0.17, i % 2 ? '#7a2d1c' : '#94401f', a + Math.PI / 2)
    }
    for (let i = 0; i < 5; i++) {
      const [x, y] = [-3.9 + i * 0.75, 5 - i * 0.42]
      paint(x, y, 0.2, 0.55, '#5a2417', 0.3 + i * 0.35)
      paint(x + 0.1, y + 0.42, 0.24, 0.24, '#5a2417')
      paint(x + 0.24, y + 0.1, 0.5, 0.1, '#5a2417', 0.8)
    }
    g.add(new BoxGeometry(0.75, 0.36, 0.1), light, { x: 0.8, y: 2.8, z: back - 0.28 })
    b.box(0.16, 0.36, 0.1, '#3a1409', { x: 0.8, y: 2.8, z: back - 0.35 })
    for (const s of [-1, 1]) {
      b.cylinder(0.35, 0.5, 0.9, 7, '#a2653c', { x: s * 3.8, y: 0.45, z: 9.2 })
      g.add(new ConeGeometry(0.28, 0.8, 5), light, { x: s * 3.8, y: 1.3, z: 9.2 })
    }
  } else {
    // The hoard: a hill of acorns, and the one who guards it left the light on.
    for (let i = 0; i < 46; i++) {
      const a = rand() * TAU
      const r = Math.sqrt(rand()) * 3.4
      const y = Math.max(0.2, (3.4 - r) * 0.62) + rand() * 0.15
      const at = { x: Math.sin(a) * r, y, z: 7.4 + Math.cos(a) * r * 0.8, rx: rand() * 3, rz: rand() * 3 }
      b.add(new IcosahedronGeometry(0.42, 0), i % 5 ? '#c98336' : '#ffcf45', at, v3(0.85, 1.1, 0.85))
      b.add(new ConeGeometry(0.44, 0.36, 6), '#6e3b1f', { ...at, y: y + 0.36 })
    }
    b.box(2.2, 0.5, 1.3, '#7b9a3a', { x: -3.7, y: 0.25, z: 3.6, ry: 0.4 }).box(0.7, 0.3, 1, '#e9d9a8', { x: -4.4, y: 0.6, z: 3.9, ry: 0.4 })
    for (const x of [-4, 4.2]) {
      b.cylinder(0.13, 0.2, 1.1, 5, '#e9cfa0', { x, y: 0.55, z: 9.8 })
      g.add(new ConeGeometry(0.75, 0.55, 8), light, { x, y: 1.25, z: 9.8 })
    }
  }
  // Light at the way out.
  for (const x of [-3.6, 3.6]) g.add(new ConeGeometry(0.4, 0.3, 7), light, { x, y: 0.5, z: 1.9 })
  return { solid: b.build(), glow: g.build() }
}

// --- Debris -----------------------------------------------------------------------------
// White, tinted per piece. All about 1 m across.
export function buildShard(kind: Shard): BufferGeometry {
  const b = new ShapeBuilder()
  if (kind === 'wedge') {
    // One slice of a disc of radius 1, its top at 0.
    const a = TAU / WEDGES / 2
    const [l, r] = [[-Math.sin(a), Math.cos(a)], [Math.sin(a), Math.cos(a)]]
    const p = (q: number[], y: number): number[] => [q[0], y, q[1]]
    const c = [0, 0.02]
    b.add(fromTriangles([...p(c, 0), ...p(l, 0), ...p(r, 0), ...p(c, -1), ...p(r, -1), ...p(l, -1), ...p(l, 0), ...p(l, -1), ...p(r, 0), ...p(r, 0), ...p(l, -1), ...p(r, -1), ...p(c, 0), ...p(c, -1), ...p(l, 0), ...p(l, 0), ...p(c, -1), ...p(l, -1), ...p(c, 0), ...p(r, 0), ...p(c, -1), ...p(r, 0), ...p(r, -1), ...p(c, -1)]), (t) => (t < 2 ? '#ffffff' : t < 4 ? '#8a5a3c' : '#d8a878'), { x: 0, y: 0, z: 0 })
  } else if (kind === 'splinter') b.add(new CylinderGeometry(0.02, 0.16, 1, 3), '#ffffff', { x: 0, y: 0.25, z: 0 }).add(new CylinderGeometry(0.16, 0.03, 0.6, 3), '#d8b090', { x: 0, y: -0.55, z: 0 })
  else if (kind === 'chunk') b.rock(0.5, '#ffffff', { x: 0, y: 0, z: 0 }, 0.75)
  else b.add(leafShape(0.5), '#ffffff', { x: 0, y: 0, z: 0 })
  return b.build()
}

export function buildCoin(): BufferGeometry {
  const b = new ShapeBuilder()
  b.add(new CylinderGeometry(0.42, 0.42, 0.13, 12).rotateX(Math.PI / 2), '#f0a01c', { x: 0, y: 0, z: 0 })
  for (const s of [-1, 1]) {
    b.add(new CylinderGeometry(0.33, 0.33, 0.03, 12).rotateX(Math.PI / 2), '#ffdf52', { x: 0, y: 0, z: s * 0.07 })
    b.box(0.13, 0.36, 0.03, '#fff6b8', { x: 0, y: 0, z: s * 0.095 })
  }
  return b.build()
}

// Two thin rings and a dot, radius 1, lying flat.
export function buildTarget(): BufferGeometry {
  const b = new ShapeBuilder()
  const ring = (r: number, w: number): void => {
    const points: number[] = []
    const n = 36
    const p = (i: number, k: number): number[] => [Math.sin((i / n) * TAU) * k, 0, Math.cos((i / n) * TAU) * k]
    for (let i = 0; i < n; i++) points.push(...p(i, r), ...p(i + 1, r), ...p(i, r - w), ...p(i + 1, r), ...p(i + 1, r - w), ...p(i, r - w))
    b.add(fromTriangles(points), '#ff2417', { x: 0, y: 0, z: 0 })
  }
  ring(1, 0.055)
  ring(0.56, 0.055)
  ring(0.17, 0.17 - 0.001)
  return b.build()
}

// The yellow line at your deepest point.
export function buildBestLine(): BufferGeometry {
  const b = new ShapeBuilder()
  b.add(new TorusGeometry(HOLE.apothem - 0.5, 0.32, 5, RING.sides * 2).rotateX(Math.PI / 2), '#ffee3a', { x: 0, y: 0, z: 0 })
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU
    b.box(0.5, 0.95, 0.95, '#fdffd0', { x: Math.sin(a) * (HOLE.apothem - 0.5), y: 0, z: Math.cos(a) * (HOLE.apothem - 0.5), ry: a })
  }
  return b.build()
}

// Something big, awake in the dark: eyes for a hollow in the wall.
export function buildEyes(dark = '#140b09', light = '#ffd23a'): Model {
  const g = new ShapeBuilder()
  const b = new ShapeBuilder()
  b.add(new IcosahedronGeometry(3.6, 1), dark, { x: 0, y: 0, z: 1.6 }, v3(1.55, 0.95, 0.5))
  for (const s of [-1, 1]) {
    g.add(new CylinderGeometry(1.05, 1.05, 0.12, 14).rotateX(Math.PI / 2), light, { x: s * 1.9, y: 0.2, z: -0.45 })
    b.add(new BoxGeometry(0.32, 1.6, 0.1), dark, { x: s * 1.75, y: 0.2, z: -0.55 })
  }
  return { solid: b.build(), glow: g.build() }
}

export function buildArt(): LayerArt {
  return {
    models: buildModels(),
    walls: { top: buildWall('top'), a: buildWall('a'), b: buildWall('b'), door: buildWall('door') },
    rooms: [0, 1, 2].map((i) => buildRoom(i)),
    eyes: buildEyes(),
    shards: Object.fromEntries(SHARDS.map((k) => [k, buildShard(k)])) as Record<Shard, BufferGeometry>,
    coin: buildCoin(),
    target: buildTarget(),
    bestLine: buildBestLine(),
  }
}
