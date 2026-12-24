import { ConeGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { mulberry32 } from '../textures.js'
import { HOLE, RING } from '../hub/layout'
import { petModel } from '../hub/petModels'
import { ShapeBuilder } from '../hub/shapes'
import { petKind } from './catalog'
import { DOOR, FIELD, PORTAL_RADIUS, THORN, VINE_LENGTH, WALL_HEIGHT } from './kit'
import type { Kind } from './kit'
import { SHARDS } from './layer'
import type { LayerArt, Model, Shard } from './layer'
import { bands, bark, buildBestLine, buildCoin, buildEyes, buildRoom, buildShard, buildTarget, fromTriangles, pick, ringModel, root, shade, v3 } from './rootHollow/models'

// Every model of a layer from its theme: what things are made of, in which
// shapes and colours. Origins as in rootHollow/models.ts: the middle of the top,
// +z to the wall. `solid` parts share the Hub's material, `glow` parts are unlit.

const TAU = Math.PI * 2
type Rand = () => number

export type TopStyle = 'rings' | 'tiles' | 'facets' | 'plates' | 'petals' | 'spiral' | 'cells' | 'scales'
export type UnderStyle = 'roots' | 'spikes' | 'rock' | 'struts' | 'strands' | 'stalk' | 'pillar' | 'dome'
export type BeamStyle = 'rock' | 'bone' | 'girder' | 'prism' | 'tube' | 'column' | 'arm'
export type BowlStyle = 'cap' | 'web' | 'jelly' | 'drum' | 'cloud' | 'flower'
export type HazardStyle = 'spikes' | 'laser' | 'blade' | 'fire' | 'arc' | 'ice' | 'thorn'
export type WallStyle = 'blocks' | 'strata' | 'panels' | 'columns' | 'soft' | 'shards'
export type Deco = 'crystals' | 'webs' | 'bones' | 'pipes' | 'plants' | 'chains' | 'lights' | 'gears' | 'eyes' | 'icicles' | 'shells' | 'books' | 'veins' | 'signs'
export type LampStyle = 'mushroom' | 'crystal' | 'torch' | 'lantern' | 'bulb' | 'pod' | 'star'
export type Monument = 'hall' | 'mushroom' | 'web' | 'prism' | 'anchor' | 'sleeper' | 'skull' | 'furnace' | 'fall' | 'anvil' | 'egg' | 'idol' | 'spring' | 'coil' | 'mirrors' | 'core' | 'brood' | 'flower' | 'sun' | 'moon' | 'clock' | 'lamp' | 'heart'

export interface Theme {
  wall: string[]
  patch: string[] // the other colour in the wall...
  patches: number // ...and how much of it, 0..1
  wallStyle: WallStyle
  deco: Deco[]
  body: string[] // sides of platforms and beams
  dark: string
  top: string[] // light, mid, line, accent
  topStyle: TopStyle
  under: UnderStyle
  beam: BeamStyle
  brittle: string[]
  bowl: BowlStyle
  bowlColors: string[]
  hazard: HazardStyle
  hazardColors: [body: string, tip: string]
  lamp: LampStyle
  light: string
  monument: Monument
  walker: string // pets one meets here
  flyer: string
  ride: string
  orb: string
}

// Half a cushion, bulging toward the shaft: only the side that can be seen.
const cushion = new SphereGeometry(3.3, 7, 3, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1.05, 0.98, 0.46)
const ico = (r: number, detail = 0): IcosahedronGeometry => new IcosahedronGeometry(r, detail)
const polar = (a: number, r: number, y: number): Vector3 => v3(Math.sin(a) * r, y, Math.cos(a) * r)
const spike = (b: ShapeBuilder, r: number, h: number, sides: number, color: string, at: Vector3, dir: Vector3): void => {
  const g = new ConeGeometry(r, h, sides).translate(0, h / 2, 0)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize()))
  b.add(g, color, { x: at.x, y: at.y, z: at.z })
}
function pet(b: ShapeBuilder, id: string, size: number, y = 0, turn = 0): void {
  b.stamp(petModel(id), new Matrix4().compose(new Vector3(0, y, 0), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), new Vector3(size, size, size)))
}

// --- Platforms -------------------------------------------------------------------------
function top(b: ShapeBuilder, t: Theme, r: number, rand: Rand, y = 0, colors = t.top): void {
  const [light, mid, line, accent] = colors
  switch (t.topStyle) {
    case 'rings':
      return bands(b, 18, [[r, t.dark], [r * 0.94, light], [r * 0.8, mid], [r * 0.72, light], [r * 0.5, line], [r * 0.45, light], [r * 0.2, accent]], y, rand)
    case 'plates':
      bands(b, 12, [[r, line], [r * 0.93, mid], [r * 0.62, line], [r * 0.58, light], [r * 0.26, accent]], y, rand)
      for (let i = 0; i < 12; i++) b.cylinder(r * 0.03, r * 0.03, 0.05, 6, accent, { ...xz(polar((i / 12) * TAU, r * 0.78, 0)), y: y + 0.02 })
      return
    case 'spiral': {
      bands(b, 20, [[r, line], [r * 0.95, light]], y, rand)
      const n = 46
      const points: number[] = []
      for (let i = 0; i < n; i++) {
        const [a0, a1] = [(i / n) * TAU * 3, ((i + 1) / n) * TAU * 3]
        const [r0, r1] = [r * 0.9 * (1 - i / n), r * 0.9 * (1 - (i + 1) / n)]
        const w = r * 0.12
        const q = (a: number, d: number): number[] => [Math.sin(a) * d, 0, Math.cos(a) * d]
        points.push(...q(a0, r0), ...q(a1, r1), ...q(a0, Math.max(0, r0 - w)), ...q(a1, r1), ...q(a1, Math.max(0, r1 - w)), ...q(a0, Math.max(0, r0 - w)))
      }
      b.add(fromTriangles(points), (i) => (i % 24 < 12 ? mid : accent), { x: 0, y: y + 0.02, z: 0 })
      return
    }
    default: {
      // Pieces that fit together: triangles, tiles, petals, cells or scales.
      const rings = t.topStyle === 'facets' ? [1, 0.62, 0.3] : t.topStyle === 'petals' ? [1, 0.55, 0.22] : t.topStyle === 'scales' ? [1, 0.78, 0.56, 0.34, 0.14] : [1, 0.68, 0.36]
      bands(b, 16, [[r, t.dark]], y - 0.03, rand)
      rings.forEach((k, ring) => {
        const inner = (rings[ring + 1] ?? 0) + (t.topStyle === 'facets' ? 0 : 0.03)
        const n = t.topStyle === 'petals' ? 8 - ring * 2 : t.topStyle === 'facets' ? 13 - ring * 4 : 14 - ring * 3
        for (let i = 0; i < n; i++) {
          const gap = t.topStyle === 'facets' ? 0 : 0.035 / k
          const a0 = ((i + (ring % 2) / 2) / n) * TAU + gap
          const a1 = ((i + 1 + (ring % 2) / 2) / n) * TAU - gap
          const am = (a0 + a1) / 2
          const q = (a: number, d: number, h = 0): number[] => [Math.sin(a) * d * r, h, Math.cos(a) * d * r]
          const bulge = t.topStyle === 'petals' ? 1.0 : t.topStyle === 'scales' || t.topStyle === 'cells' ? 1 : 0.99
          const low = t.topStyle === 'petals' ? 0.82 : t.topStyle === 'facets' ? 0.94 : 0.97
          const p = [...q(a0, k * low), ...q(am, k * bulge), ...q(a0, inner), ...q(am, k * bulge), ...q(a1, k * low), ...q(a1, inner), ...q(am, k * bulge), ...q(a1, inner), ...q(a0, inner)]
          const c = t.topStyle === 'facets' ? pick([light, light, mid, mid, accent], rand) : (i * 7 + ring * 3) % 11 === 0 ? accent : (i + ring) % 2 ? light : mid
          b.add(fromTriangles(p), t.topStyle === 'facets' ? (n) => shade(c, 0.88 + n * 0.09) : c, { x: 0, y: y + (rand() * 0.02), z: 0 })
        }
      })
      if (t.topStyle === 'cells' || t.topStyle === 'tiles') b.cylinder(r * 0.16, r * 0.16, 0.05, t.topStyle === 'cells' ? 6 : 4, line, { x: 0, y: y + 0.02, z: 0 })
    }
  }
}
const xz = (p: Vector3): { x: number; z: number } => ({ x: p.x, z: p.z })

function under(b: ShapeBuilder, g: ShapeBuilder, t: Theme, r: number, h: number, rand: Rand): void {
  const [c0, c1] = [t.body[0], t.body[1 % t.body.length]]
  switch (t.under) {
    case 'spikes':
      bark(b, r, r * 0.8, h, 11, t.body, 0, rand)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4
        const d = r * (0.15 + (i % 3) * 0.24)
        spike(b, r * 0.2, 1.6 + rand() * 2.2, 5, pick([...t.body, t.top[1]], rand), polar(a, d, -h + 0.2), v3(Math.sin(a) * 0.35, -1, Math.cos(a) * 0.35))
      }
      break
    case 'rock':
      bark(b, r, r * 0.86, h, 13, t.body, 0, rand)
      bark(b, r * 0.86, r * 0.4, h * 1.1, 9, [t.dark, c1], -h, rand)
      b.rock(r * 0.42, c1, { x: 0, y: -h * 2.2, z: 0, ry: rand() * 3 }, 1)
      for (let i = 0; i < 4; i++) b.rock(0.5 + rand() * 0.6, pick(t.body, rand), { ...xz(polar(i * 1.7, r * 0.8, 0)), y: -h * 1.1 - rand(), ry: rand() * 3 }, 0.9)
      break
    case 'struts':
      bark(b, r, r, h * 0.45, 12, t.body, 0, rand)
      bark(b, r * 0.7, r * 0.55, h * 0.8, 8, [t.dark, c1], -h * 0.45, rand)
      for (let i = 0; i < 6; i++) b.beam(polar((i / 6) * TAU, r * 0.92, -h * 0.4), polar((i / 6) * TAU, r * 0.35, -h * 1.9), 0.22, i % 2 ? c0 : c1, 4)
      g.cylinder(r * 0.3, r * 0.2, 0.5, 8, t.light, { x: 0, y: -h * 1.4, z: 0 })
      break
    case 'strands':
      bark(b, r, r * 0.9, h * 0.6, 14, t.body, 0, rand)
      bark(b, r * 0.9, r * 0.3, h * 0.8, 10, [t.dark, c1], -h * 0.6, rand)
      for (let i = 0; i < 8; i++) {
        const a = i * 0.8 + rand() * 0.3
        const len = 1.6 + rand() * 2.4
        b.beam(polar(a, r * 0.7, -h * 0.8), polar(a + 0.2, r * 0.62, -h * 0.8 - len * 0.6), 0.2, c0, 4).beam(polar(a + 0.2, r * 0.62, -h * 0.8 - len * 0.6), polar(a - 0.1, r * 0.5, -h * 0.8 - len), 0.13, c1, 4)
      }
      break
    case 'stalk':
      b.add(new CylinderGeometry(r, r * 0.45, h * 0.9, 16, 1, true), (i) => (Math.floor(i / 2) % 2 ? c0 : c1), { x: 0, y: -h * 0.45, z: 0 })
      root(b, [v3(0, -h * 0.7, 0), v3(0.3, -h - 1.6, r * 0.5), v3(0, -h - 2, r * 1.2), v3(0.2, -h - 1, r * 2)], r * 0.42, c1, 7)
      break
    case 'pillar':
      bark(b, r, r, h * 0.5, 16, t.body, 0, rand)
      bark(b, r * 0.82, r * 0.82, h * 0.4, 16, [t.dark, c1], -h * 0.5, rand)
      bark(b, r * 0.62, r * 0.5, h * 1.6, 8, t.body, -h * 0.9, rand)
      b.box(r * 1.1, 0.4, r * 1.1, c1, { x: 0, y: -h * 2.6, z: 0, ry: 0.4 })
      break
    case 'dome':
      b.add(new SphereGeometry(r, 14, 5, 0, TAU, Math.PI / 2, Math.PI / 2), (i) => (i % 5 ? c0 : c1), { x: 0, y: -h * 0.25, z: 0 }, v3(1, 0.42, 1))
      bark(b, r, r, h * 0.25, 14, [t.top[2], c1], 0, rand)
      for (let i = 0; i < 6; i++) g.add(ico(0.22), t.light, { ...xz(polar((i / 6) * TAU, r * 0.8, 0)), y: -h * 0.75 })
      break
    default:
      bark(b, r, r * 0.9, h, 16, t.body, 0, rand)
      bark(b, r * 0.9, r * 0.3, h * 0.9, 9, [t.dark, c1], -h, rand)
      for (const s of [-1, 1]) root(b, [v3(s * r * 0.35, -h * 0.9, r * 0.4), v3(s * r * 0.75, -h - 1.4, r * 0.95), v3(s * r * 0.6, -h - 2.4, r * 1.35), v3(s * r * 0.8, -h - 2.2, r * 1.9)], 1.05, c0)
      for (let i = 0; i < 3; i++) root(b, [polar(2 + i, r * 0.5, -h), polar(2 + i, r * 0.95, -h - 0.9), polar(2 + i, r * 0.8, -h - 2.8)], 0.55, c1, 4)
  }
}
function platform(t: Theme, r: number, h: number, seed: number, colors = t.top, more?: (b: ShapeBuilder, g: ShapeBuilder, rand: Rand) => void): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(seed)]
  top(b, t, r, rand, 0, colors)
  under(b, g, t, r, h, rand)
  more?.(b, g, rand)
  return made(b, g)
}
function made(b: ShapeBuilder, g: ShapeBuilder): Model {
  return { solid: b.empty ? undefined : b.build(), glow: g.empty ? undefined : g.build() }
}

// A beam along z (length half `l`), its flat top at y = 0. `w` = half width.
function beam(b: ShapeBuilder, g: ShapeBuilder, t: Theme, w: number, l: number, h: number, rand: Rand, breaks: boolean): void {
  const [c0, c1, c2] = [t.body[0], t.body[1 % t.body.length], t.body[2 % t.body.length]]
  switch (t.beam) {
    case 'bone':
      b.add(new CylinderGeometry(w * 0.72, w * 0.72, l * 1.8, 8).rotateX(Math.PI / 2), c0, { x: 0, y: -h / 2, z: 0 }, v3(1, h / (w * 1.44), 1))
      for (const z of [-1, 1]) for (const x of [-1, 1]) b.add(ico(w * 0.62, 1), c1, { x: x * w * 0.5, y: -h / 2, z: z * l * 0.95 }, v3(1, h / (w * 1.1), 1))
      b.box(w * 1.3, 0.08, l * 1.7, t.top[0], { x: 0, y: -0.04, z: 0 })
      break
    case 'girder':
      for (const x of [-1, 1]) b.box(w * 0.28, h, l * 2, c0, { x: x * w * 0.86, y: -h / 2, z: 0 })
      b.box(w * 1.9, h * 0.22, l * 2, t.top[1], { x: 0, y: -h * 0.11, z: 0 })
      for (let i = 0; i < 6; i++) b.beam(v3(-w * 0.86, -h * 0.9, -l + (i * l) / 3), v3(w * 0.86, -h * 0.9, -l + ((i + 1) * l) / 3), 0.16, c1, 4)
      g.box(w * 0.2, 0.05, l * 1.8, t.light, { x: 0, y: 0.03, z: 0 })
      break
    case 'prism':
      b.add(new CylinderGeometry(w, w * 0.9, l * 2, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6), (i) => pick([c0, c1, t.top[0], t.top[1]], rand) ?? String(i), { x: 0, y: -h / 2, z: 0 }, v3(1.1, h / (w * 1.74), 1))
      for (let i = 0; i < 4; i++) spike(b, 0.4 + rand() * 0.4, 1.4 + rand() * 1.4, 5, pick([c2, t.top[3]], rand), v3((rand() - 0.5) * w, -h * 0.8, (rand() - 0.3) * l), v3(rand() - 0.5, -1, rand() - 0.5))
      break
    case 'tube':
      b.add(new CylinderGeometry(w, w, l * 2, 12).rotateX(Math.PI / 2), (i) => (Math.floor(i / 4) % 3 ? c0 : c1), { x: 0, y: -h / 2, z: 0 }, v3(1, h / (w * 2), 1))
      for (let i = 0; i < 4; i++) b.add(new TorusGeometry(w * 1.02, 0.16, 5, 12), c2, { x: 0, y: -h / 2, z: -l * 0.85 + (i * l * 1.7) / 3 }, v3(1, h / (w * 2), 1))
      g.add(new CylinderGeometry(w * 0.6, w * 0.6, 0.1, 10).rotateX(Math.PI / 2), t.light, { x: 0, y: -h / 2, z: -l - 0.02 }, v3(1, h / (w * 2), 1))
      break
    case 'column':
      b.add(new CylinderGeometry(w * 0.9, w, l * 1.9, 12).rotateX(Math.PI / 2), (i) => (Math.floor(i / 2) % 2 ? c0 : shade(c0, 0.86)), { x: 0, y: -h / 2, z: 0 }, v3(1, h / (w * 2), 1))
      for (const z of [-1, 1]) b.box(w * 2.1, h, l * 0.12, c1, { x: 0, y: -h / 2, z: z * l * 0.95 }).box(w * 1.9, h * 0.94, l * 0.08, t.top[3], { x: 0, y: -h / 2, z: z * l * 0.8 })
      break
    case 'arm':
      for (let i = 0; i < 7; i++) b.add(ico(w * (1.05 - i * 0.045), 1), i % 2 ? c0 : c1, { x: Math.sin(i * 0.9) * w * 0.12, y: -h / 2, z: l - (i * l * 2) / 6 }, v3(1, h / (w * 2), 1.35))
      for (let i = 0; i < 6; i++) b.add(ico(w * 0.2), t.top[3], { x: (i % 2 ? 1 : -1) * w * 0.6, y: -h * 0.15, z: l * 0.8 - i * l * 0.3 })
      break
    default: {
      const n = Math.max(3, Math.round(l / 1.6))
      for (let i = 0; i < n; i++) {
        const z = -l + ((i + 0.5) / n) * l * 2
        b.box(w * 2 * (0.9 + rand() * 0.12), h * (0.85 + rand() * 0.25), (l * 2) / n + 0.25, pick(t.body, rand), { x: (rand() - 0.5) * 0.16, y: -h * 0.47 - rand() * 0.03, z, ry: (rand() - 0.5) * 0.08 })
      }
      b.box(w * 1.5, 0.1, l * 1.8, t.top[1], { x: 0, y: -0.02, z: 0 })
    }
  }
  if (breaks) for (let i = 0; i < 5; i++) b.box(w * 1.7, 0.06, 0.14, t.top[0], { x: 0, y: 0.05, z: -l * 0.8 + i * l * 0.38 + rand() * 0.4, ry: rand() - 0.5 })
}

function brittle(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(53)]
  const n = 9
  const cuts = Array.from({ length: n }, (_, i) => ((i + rand() * 0.35) / n) * TAU)
  for (let i = 0; i < n; i++) {
    const a0 = cuts[i] + 0.05
    const a1 = (i + 1 < n ? cuts[i + 1] : cuts[0] + TAU) - 0.05
    const mid = (a0 + a1) / 2
    const q = (a: number, r: number, y = 0): number[] => [Math.sin(a) * r, y, Math.cos(a) * r]
    const c = t.brittle[i % t.brittle.length]
    b.add(fromTriangles([...q(mid, 0.35), ...q(a0, 3.5), ...q(mid, 3.6), ...q(mid, 0.35), ...q(mid, 3.6), ...q(a1, 3.5), ...q(a0, 3.5), ...q(a0, 3.2, -0.65), ...q(mid, 3.6), ...q(mid, 3.6), ...q(a0, 3.2, -0.65), ...q(mid, 3.3, -0.65), ...q(mid, 3.6), ...q(mid, 3.3, -0.65), ...q(a1, 3.5), ...q(a1, 3.5), ...q(mid, 3.3, -0.65), ...q(a1, 3.2, -0.65)]), (k) => shade(c, k < 2 ? 1 - k * 0.08 : 0.7), { x: 0, y: 0, z: 0 })
  }
  b.cylinder(3.25, 2.5, 0.6, 11, t.dark, { x: 0, y: -0.38, z: 0 })
  g.cylinder(0.5, 0.5, 0.04, 7, t.light, { x: 0, y: 0.03, z: 0 })
  return made(b, g)
}

function bowl(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(61)]
  const c = t.bowlColors
  const lathe = (points: [number, number][], sides: number, color: (i: number) => string): void => void b.add(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides).toNonIndexed(), color, { x: 0, y: 0, z: 0 })
  switch (t.bowl) {
    case 'cap':
      lathe([[3.6, -0.9], [3.7, -0.3], [2.6, 0.25], [1.2, 0.42], [0.001, 0.46]], 14, () => c[0])
      lathe([[0.001, -0.7], [2, -0.55], [3.6, -0.9]], 14, (i) => (i % 4 < 2 ? c[1] : shade(c[1], 0.85)))
      for (let i = 0; i < 7; i++) b.add(ico(0.42, 1), c[2], { ...xz(polar(i * 2.4, 0.8 + (i % 3) * 0.95, 0)), y: 0.34 - (i % 3) * 0.12 }, v3(1, 0.32, 1))
      root(b, [v3(0, -0.6, 0), v3(0.3, -2.6, 1), v3(0, -3, 4), v3(0.4, -1.8, 8)], 1.3, c[1], 7)
      break
    case 'web': {
      const n = 10
      for (let i = 0; i < n; i++) b.beam(v3(0, -0.1, 0), polar((i / n) * TAU, 3.6, 0.5), 0.1, c[0], 3)
      for (let k = 1; k < 5; k++) for (let i = 0; i < n; i++) b.beam(polar((i / n) * TAU, k * 0.85, -0.1 + k * 0.13), polar(((i + 1) / n) * TAU, k * 0.85, -0.1 + k * 0.13), 0.08, k % 2 ? c[1] : c[0], 3)
      for (let i = 0; i < 5; i++) b.beam(polar((i / 5) * TAU, 3.6, 0.5), polar((i / 5) * TAU + 0.15, 7 + (i % 2) * 2, 2.6), 0.09, c[0], 3)
      g.add(ico(0.32), t.light, { x: 0, y: 0, z: 0 })
      break
    }
    case 'jelly':
      b.add(new SphereGeometry(3.5, 14, 6, 0, TAU, 0, Math.PI / 2), (i) => (i % 7 ? c[0] : c[1]), { x: 0, y: -0.85, z: 0 }, v3(1, 0.4, 1))
      lathe([[0.001, -1], [3.5, -0.85]], 14, () => c[1])
      for (let i = 0; i < 8; i++) b.beam(polar(i * 0.785, 2.6, -0.9), polar(i * 0.785 + 0.25, 2.3, -3.2 - (i % 3) * 0.5), 0.17, c[2], 4)
      g.add(ico(0.55, 1), t.light, { x: 0, y: -1.1, z: 0 })
      break
    case 'drum':
      b.cylinder(3.3, 3.3, 0.14, 16, c[0], { x: 0, y: 0, z: 0 }).add(new CylinderGeometry(3.35, 2.7, 1.3, 16, 1, true), (i) => (Math.floor(i / 2) % 2 ? c[1] : c[2]), { x: 0, y: -0.7, z: 0 })
      b.add(new TorusGeometry(3.35, 0.17, 5, 16).rotateX(Math.PI / 2), c[2], { x: 0, y: 0.05, z: 0 })
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) b.add(new TorusGeometry(0.4, 0.09, 4, 8).rotateX(Math.PI / 2), t.body[0], { ...xz(polar(i * 1.57 + 0.4, 1.7, 0)), y: -1.5 - k * 0.35 })
      break
    case 'cloud':
      for (let i = 0; i < 10; i++) b.add(ico(1.15 + (i % 3) * 0.2, 1), c[i % 2], { ...xz(polar(i * 0.63, 2.3, 0)), y: -0.45 }, v3(1, 0.55, 1))
      b.add(ico(2.2, 1), c[0], { x: 0, y: -0.35, z: 0 }, v3(1.1, 0.24, 1.1)).add(ico(1.8, 1), c[2], { x: 0, y: -1, z: 0 }, v3(1, 0.5, 1))
      break
    case 'flower':
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) b.add(ico(1.15), c[ring], { ...xz(polar((i + ring / 2) * 0.785, 2.5 - ring * 0.9, 0)), y: 0.08 + ring * 0.05, ry: (i + ring / 2) * 0.785 }, v3(0.62, 0.16, 1.15 - ring * 0.25))
      b.cylinder(0.9, 1, 0.3, 9, c[2], { x: 0, y: 0, z: 0 })
      root(b, [v3(0, -0.2, 0), v3(0.4, -2, 1.5), v3(-0.2, -2.6, 5), v3(0, -1.4, 10)], 0.6, t.body[0], 6)
  }
  void rand
  return made(b, g)
}

function ledge(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(67)]
  for (let i = 0; i < 9; i++) {
    const h = 0.9 + rand() * 0.9
    b.box(2.05, h, 1.6, pick([...t.wall, t.brittle[0]], rand), { x: -2.1 + (i % 3) * 2.1, y: -h / 2 - rand() * 0.04, z: -1.65 + Math.floor(i / 3) * 1.65, ry: (rand() - 0.5) * 0.12 })
  }
  for (let i = 0; i < 4; i++) b.box(1 + rand(), 0.08, 0.7 + rand() * 0.6, pick([...t.patch, t.top[1]], rand), { x: (rand() - 0.5) * 4.2, y: 0.03, z: (rand() - 0.4) * 3.4, ry: rand() * 3 })
  root(b, [v3(1.5, -1.2, 1), v3(1.8, -2, 3.4), v3(1.2, -1.6, 7)], 0.45, t.body[0], 4)
  return made(b, g)
}
function slab(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(71)]
  for (let i = 0; i < 4; i++) b.box(1.32, 0.55, 9.2 + rand() * 0.8, t.body[i % t.body.length], { x: -2 + i * 1.34, y: -0.32, z: (rand() - 0.5) * 0.6 })
  b.box(5.2, 0.1, 8.4, t.top[1], { x: 0, y: -0.02, z: 0 })
  for (let i = 0; i < 8; i++) b.box(0.14 + rand() * 0.5, 0.04, 1.4 + rand() * 2.4, i % 2 ? t.top[0] : t.top[3], { x: (rand() - 0.5) * 4, y: 0.04 + i * 0.002, z: (rand() - 0.5) * 6 })
  root(b, [v3(1, -0.4, 3), v3(1.3, -2, 5), v3(0.6, -2.2, 9)], 0.7, t.body[0])
  return made(b, g)
}

function hazard(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(73)]
  const [c, tip] = t.hazardColors
  const L = THORN.half
  const rod = (r: number, color: string, to: ShapeBuilder = b, sides = 6): void => void to.add(new CylinderGeometry(r, r, L * 2, sides).rotateZ(Math.PI / 2), color, { x: 0, y: 0, z: 0 })
  switch (t.hazard) {
    case 'laser':
      rod(0.17, tip, g)
      rod(0.07, '#ffffff', g, 4)
      for (const s of [-1, 1]) b.box(0.8, 0.9, 0.9, c, { x: s * L, y: 0, z: 0 }).cylinder(0.3, 0.42, 0.4, 8, shade(c, 1.4), { x: s * (L - 0.5), y: 0, z: 0, rz: Math.PI / 2 })
      break
    case 'arc':
      for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) {
        const at = (n: number): Vector3 => v3(-L + (n / 9) * L * 2, n % 9 ? Math.sin(n * 2.3 + k * 2) * 0.5 : 0, n % 9 ? Math.cos(n * 3.1 + k) * 0.5 : 0)
        g.beam(at(i), at(i + 1), k ? 0.08 : 0.15, k ? '#ffffff' : tip, 3)
      }
      for (const s of [-1, 1]) b.add(ico(0.6, 1), c, { x: s * L, y: 0, z: 0 }).add(new TorusGeometry(0.62, 0.12, 5, 10).rotateY(Math.PI / 2), shade(c, 0.6), { x: s * (L - 0.1), y: 0, z: 0 })
      break
    case 'fire':
      rod(0.28, c)
      for (let i = 0; i < 13; i++) {
        const x = -L + ((i + 0.5) / 13) * L * 2
        g.add(new ConeGeometry(0.36, 1.1 + rand() * 0.6, 5), i % 3 ? tip : '#ffe05a', { x, y: 0.5, z: (rand() - 0.5) * 0.3, rz: (rand() - 0.5) * 0.5 })
      }
      break
    case 'blade':
      rod(0.22, c)
      for (let i = 0; i < 7; i++) {
        const x = -L + ((i + 0.5) / 7) * L * 2
        b.cylinder(0.72, 0.72, 0.1, 10, tip, { x, y: 0, z: 0, rz: Math.PI / 2 }).cylinder(0.3, 0.3, 0.16, 6, c, { x, y: 0, z: 0, rz: Math.PI / 2 })
        for (let k = 0; k < 5; k++) spike(b, 0.14, 0.4, 3, '#ffffff', v3(x, Math.sin(k * 1.257) * 0.66, Math.cos(k * 1.257) * 0.66), v3(0, Math.sin(k * 1.257), Math.cos(k * 1.257)))
      }
      break
    default: {
      const n = 7
      const at = (i: number): Vector3 => v3(-L + (i / n) * L * 2, Math.sin(i * 1.9) * 0.3, Math.cos(i * 1.4) * 0.28)
      for (let i = 0; i < n; i++) b.beam(at(i), at(i + 1), t.hazard === 'thorn' ? 0.6 : 0.5, i % 2 ? c : shade(c, 1.25), 5)
      for (let i = 0; i < 20; i++) {
        const a = i * 2.4
        spike(b, t.hazard === 'ice' ? 0.24 : 0.17, 0.95 + rand() * (t.hazard === 'ice' ? 0.8 : 0.35), t.hazard === 'ice' ? 5 : 4, i % 4 ? tip : '#ffffff', at((i / 20) * n), v3((rand() - 0.5) * 0.6, Math.cos(a), Math.sin(a)))
      }
    }
  }
  return made(b, g)
}

function lamp(t: Theme): Model {
  const [b, g] = [new ShapeBuilder(), new ShapeBuilder()]
  const c = t.light
  switch (t.lamp) {
    case 'crystal':
      for (const [x, y, s] of [[0, 0, 1.2], [-0.8, -0.4, 0.8], [0.8, -0.3, 0.9], [0.3, 0.7, 0.6]]) spike(g, 0.42 * s, 2 * s, 5, x ? c : '#ffffff', v3(x, y, 0.9), v3(x * 0.5, 0.45, -1))
      b.rock(1.1, t.body[0], { x: 0, y: -0.2, z: 1.5 })
      break
    case 'torch':
      b.beam(v3(0, -1, 1.6), v3(0, 0.3, 0.3), 0.3, t.body[0], 6).cylinder(0.5, 0.32, 0.5, 8, t.body[1 % t.body.length], { x: 0, y: 0.45, z: 0.2 })
      for (const [k, col] of [[1, c], [0.6, '#ffe27a']] as [number, string][]) g.add(new ConeGeometry(0.55 * k, 1.7 * k, 6), col, { x: 0, y: 1.2, z: 0.2 - (1 - k) * 0.5 })
      break
    case 'lantern':
      b.beam(v3(0, 0.9, 1.8), v3(0, 0.9, 0), 0.16, t.body[0], 4).box(0.95, 0.16, 0.95, t.body[0], { x: 0, y: 0.6, z: 0 }).box(0.95, 0.16, 0.95, t.body[0], { x: 0, y: -0.6, z: 0 })
      g.box(0.72, 1.05, 0.72, c, { x: 0, y: 0, z: 0 })
      break
    case 'bulb':
      b.box(1.5, 0.5, 0.6, t.body[0], { x: 0, y: 0, z: 1.2 })
      for (const x of [-0.45, 0.45]) g.add(new CylinderGeometry(0.17, 0.17, 1.8, 7), x < 0 ? c : '#ffffff', { x, y: 0, z: 0.75 })
      break
    case 'pod':
      root(b, [v3(0, -0.4, 1.7), v3(0.2, 0.4, 0.6), v3(0, 0.5, -0.1)], 0.3, t.body[0], 5)
      g.add(ico(0.72, 1), c, { x: 0, y: -0.1, z: -0.2 }, v3(1, 1.25, 1)).add(ico(0.32, 1), '#ffffff', { x: 0.2, y: 0.2, z: -0.75 })
      break
    case 'star':
      g.add(ico(0.55), '#ffffff', { x: 0, y: 0, z: 0 })
      for (let i = 0; i < 5; i++) spike(g, 0.22, 1.2, 4, c, v3(0, 0, 0), v3(Math.sin(i * 1.257), Math.cos(i * 1.257), 0))
      break
    default:
      for (const [x, y, s] of [[0, 0, 1.15], [-1.15, -0.8, 0.75], [1, -0.55, 0.85]]) {
        root(b, [v3(x, y - 0.5 * s, 1.6), v3(x, y - 0.35 * s, 0.1), v3(x, y, -0.35 * s)], 0.36 * s, '#f0e0d0', 5)
        g.add(new ConeGeometry(0.95 * s, 0.62 * s, 9), (i) => (i % 4 ? c : '#ffffff'), { x, y: y + 0.25 * s, z: -0.45 * s, rx: -0.35 })
      }
  }
  return made(b, g)
}

// --- The landmark: a sight in the middle of the shaft, 14 m tall, to land on -----------------
function monument(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(83)]
  const [c0, c1] = [t.body[0], t.body[1 % t.body.length]]
  const [light, mid, , accent] = t.top
  top(b, t, 5, rand)
  bark(b, 5, 4.7, 1.4, 18, t.body, 0, rand)
  const ring = (r: number, y: number, thick: number, color: string, to: ShapeBuilder = b, n = 20): void => void to.add(new TorusGeometry(r, thick, 6, n).rotateX(Math.PI / 2), color, { x: 0, y, z: 0 })
  const body = (list: [number, number][], n: number, color: (i: number) => string): void => void b.add(new LatheGeometry(list.map(([r, y]) => new Vector2(r, y)).reverse(), n).toNonIndexed(), color, { x: 0, y: 0, z: 0 })
  const faces = (fn: (ry: number) => void): void => [0, Math.PI].forEach(fn)
  const at = (ry: number, x: number, y: number, z: number): { x: number; y: number; z: number; ry: number } => ({ x: x * Math.cos(ry) + z * Math.sin(ry), y, z: z * Math.cos(ry) - x * Math.sin(ry), ry })
  switch (t.monument) {
    case 'hall': // a tower of little houses
      for (let k = 0; k < 3; k++) {
        bark(b, 4.4 - k * 0.6, 4.4 - k * 0.6, 3.4, 12, t.body, -1.6 - k * 4.2, rand)
        b.cylinder(4 - k * 0.6, 5 - k * 0.6, 0.8, 12, accent, { x: 0, y: -1.3 - k * 4.2, z: 0 })
        for (let i = 0; i < 6; i++) g.box(0.9, 1.2, 0.1, t.light, { ...xz(polar(i * 1.047, 4.42 - k * 0.6, 0)), y: -3.2 - k * 4.2, ry: i * 1.047 })
      }
      break
    case 'mushroom':
      b.add(new SphereGeometry(5.6, 18, 6, 0, TAU, 0, Math.PI / 2), (i) => (i % 9 === 0 ? light : accent), { x: 0, y: -3.4, z: 0 }, v3(1.25, 0.6, 1.25))
      body([[7, -3.4], [2.4, -4.4], [1.9, -9], [2.8, -14], [0.4, -16]], 14, (i) => (i % 2 ? light : mid))
      for (let i = 0; i < 9; i++) g.add(ico(0.5, 1), t.light, { ...xz(polar(i * 0.7, 5.6, 0)), y: -4.2 })
      break
    case 'web': {
      for (let i = 0; i < 12; i++) b.beam(polar((i / 12) * TAU, 4.5, -0.6), polar((i / 12) * TAU, 21, 6 - (i % 3) * 4), 0.2, light, 3)
      for (let k = 1; k < 5; k++) for (let i = 0; i < 12; i++) b.beam(polar((i / 12) * TAU, 4.5 + k * 3, -0.6 + ((6 - (i % 3) * 4 + 0.6) * k * 3) / 16.5), polar(((i + 1) / 12) * TAU, 4.5 + k * 3, -0.6 + ((6 - ((i + 1) % 3) * 4 + 0.6) * k * 3) / 16.5), 0.11, mid, 3)
      b.add(ico(4.2, 1), (i) => (i % 5 ? c0 : c1), { x: 0, y: -5.5, z: 0 }, v3(1, 1.3, 1))
      faces((ry) => { for (let i = 0; i < 8; i++) g.add(ico(0.45, 1), t.light, at(ry, ((i % 4) - 1.5) * 1.1, -3.6 - Math.floor(i / 4) * 1.2, 3.7)) })
      break
    }
    case 'prism':
      b.add(new CylinderGeometry(4.6, 2.2, 9, 6), () => pick([light, mid, accent, c1], rand), { x: 0, y: -5.6, z: 0 })
      b.add(new ConeGeometry(2.2, 6, 6).rotateX(Math.PI), () => pick([light, mid, accent], rand), { x: 0, y: -13, z: 0 })
      for (let i = 0; i < 6; i++) g.beam(polar(i * 1.047, 4.4, -4), polar(i * 1.047 + 0.3, 18, -9 - i), 0.35, ['#ff6a6a', '#ffb54a', '#fff06a', '#6aff8a', '#6ac8ff', '#c08aff'][i], 3)
      break
    case 'anchor':
      b.cylinder(0.9, 0.9, 13, 8, c0, { x: 0, y: -7.5, z: 0 }).box(9, 1, 1, c1, { x: 0, y: -3, z: 0 })
      for (const s of [-1, 1]) root(b, [v3(0, -14, 0), v3(s * 4, -13, 0), v3(s * 6, -10, 0)], 1.6, c0, 6)
      for (const s of [-1, 1]) spike(b, 1.2, 2.6, 4, c1, v3(s * 5.6, -10.4, 0), v3(s * 0.4, 1, 0))
      for (let i = 0; i < 9; i++) b.add(new TorusGeometry(1, 0.28, 5, 9), i % 2 ? c1 : c0, { x: 5 + i * 1.6, y: -0.6 + i * 0.9, z: 0, ry: (i % 2) * 1.57, rz: 0.5 })
      ring(1.7, -0.9, 0.4, c1)
      break
    case 'sleeper': // something huge in a block of ice
      b.add(new CylinderGeometry(5.4, 4.2, 13, 7), () => pick([light, mid, light, accent], rand), { x: 0, y: -7.6, z: 0 })
      faces((ry) => {
        for (const s of [-1, 1]) b.box(2.4, 0.35, 0.3, '#1e3a5a', { ...at(ry, s * 1.8, -5.5, 5.15), rz: s * -0.14 })
        b.box(2.6, 1.3, 0.4, '#3a5a80', at(ry, 0, -8, 5)).box(1, 0.3, 0.3, '#1e3a5a', at(ry, 0, -10, 4.9))
        g.add(ico(0.35), t.light, at(ry, 0, -8.2, 5.3))
      })
      break
    case 'skull':
      b.add(ico(5.6, 1), (i) => (i % 6 ? c0 : c1), { x: 0, y: -5.4, z: 0 }, v3(1, 0.95, 1.05)).box(5.6, 3.6, 7, c1, { x: 0, y: -10.6, z: 0 })
      faces((ry) => {
        for (const s of [-1, 1]) b.add(ico(1.5, 1), '#241a18', at(ry, s * 2.1, -5.4, 4.9)), g.add(ico(0.45, 1), t.light, at(ry, s * 2.1, -5.4, 5.9))
        b.add(new ConeGeometry(0.8, 1.6, 3), '#241a18', at(ry, 0, -8, 5.2))
        for (let i = 0; i < 6; i++) b.box(0.75, 1.3, 0.5, '#fffaf0', at(ry, (i - 2.5) * 0.9, -10.6, 3.6))
      })
      for (const s of [-1, 1]) root(b, [v3(s * 4, -3, 0), v3(s * 9, -1, 1), v3(s * 12, 5, 1)], 2, c0, 6)
      break
    case 'furnace':
      body([[4.9, -1.2], [5.6, -4], [5.2, -10], [3.4, -13.5], [0.8, -15]], 14, (i) => pick([c0, c1, t.dark], rand) ?? String(i))
      for (const y of [-3.6, -9.6]) ring(5.7 - (y < -8 ? 0.3 : 0), y, 0.35, accent)
      faces((ry) => {
        g.box(4, 3, 0.3, t.light, at(ry, 0, -6.6, 5.4))
        for (let i = 0; i < 5; i++) b.box(0.35, 3.2, 0.5, t.dark, at(ry, (i - 2) * 0.95, -6.6, 5.6))
        for (let i = 0; i < 4; i++) g.add(new ConeGeometry(0.6, 1.6, 5), '#ffe05a', at(ry, (i - 1.5) * 1, -6.4, 5.5))
      })
      break
    case 'fall': // lava down the sides of a black rock
      body([[4.8, -1.2], [5, -5], [3.8, -9], [4.2, -12], [0.6, -16]], 11, () => pick([c0, c1, t.dark], rand))
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9
        const down = [polar(a, 4.7, -0.6), polar(a + 0.05, 5.4, -5), polar(a, 4.4, -9), polar(a + 0.04, 4.9, -14), polar(a, 4.7, -20 - (i % 3) * 3)]
        for (let k = 1; k < down.length; k++) g.beam(down[k - 1], down[k], 1.1 - k * 0.12, i % 2 ? t.light : '#ffe05a', 5)
      }
      break
    case 'anvil':
      b.box(11, 3, 5.4, c0, { x: 0, y: -2.8, z: 0 }).box(5, 4, 4, c1, { x: 0, y: -6, z: 0 }).box(8, 2, 6, c0, { x: 0, y: -8.8, z: 0 })
      spike(b, 2, 5, 6, c0, v3(5, -2.4, 0), v3(1, 0.05, 0))
      for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) b.add(new TorusGeometry(0.75, 0.2, 5, 8), c1, { ...xz(polar(i * 1.57 + 0.78, 6 + k * 2.2, 0)), y: -7.5 + k * 1.8, ry: k * 1.57 + i, rz: 0.6 })
      g.box(7, 0.4, 3.4, t.light, { x: 0, y: -10, z: 0 })
      break
    case 'egg':
      b.add(new SphereGeometry(6, 14, 10), (i) => (Math.floor(i / 3) % 3 ? c0 : accent), { x: 0, y: -8, z: 0 }, v3(0.95, 1.2, 0.95))
      for (let i = 0; i < 12; i++) spike(b, 0.8, 2.4, 4, i % 2 ? light : mid, polar(i * 0.524, 5, -2 - (i % 3)), v3(Math.sin(i * 0.524), 0.6, Math.cos(i * 0.524)))
      for (let i = 0; i < 5; i++) g.beam(polar(i * 1.257, 5.5, -5), polar(i * 1.257 + 0.3, 5.7, -9), 0.4, t.light, 4)
      break
    case 'idol':
      b.box(8, 4.4, 8, c0, { x: 0, y: -3.4, z: 0 }).box(9.4, 1, 9.4, accent, { x: 0, y: -1.2, z: 0 }).box(6.6, 6.4, 6.6, c1, { x: 0, y: -9, z: 0 }).box(8.6, 1, 8.6, c0, { x: 0, y: -12.6, z: 0 })
      for (let q = 0; q < 4; q++) {
        const ry = q * 1.571
        for (const s of [-1, 1]) g.box(1.5, 0.7, 0.3, t.light, at(ry, s * 1.9, -3.2, 4.1)), b.box(2.2, 0.5, 0.5, accent, { ...at(ry, s * 1.9, -2.4, 4.1), rz: s * -0.2 })
        b.box(3.6, 0.8, 0.4, t.dark, at(ry, 0, -5, 4.05))
        for (let i = 0; i < 3; i++) b.box(1.3, 1.3, 0.3, i % 2 ? accent : mid, at(ry, (i - 1) * 1.9, -9, 3.35))
      }
      break
    case 'spring':
      for (let i = 0; i < 40; i++) {
        const q = (n: number): Vector3 => polar(n * 0.42, 3.6, -1.6 - n * 0.32)
        b.beam(q(i), q(i + 1), 0.7, i % 4 ? c0 : accent, 5)
      }
      for (const [r, y] of [[5.4, -4], [6.4, -10]]) {
        ring(r, y, 0.5, mid)
        for (let i = 0; i < 14; i++) b.box(0.9, 0.9, 1, mid, { ...xz(polar(i * 0.449, r + 0.6, 0)), y, ry: i * 0.449 })
      }
      g.cylinder(1, 1, 12, 8, t.light, { x: 0, y: -8, z: 0 })
      break
    case 'coil':
      b.cylinder(2, 2.8, 13, 10, c0, { x: 0, y: -7.5, z: 0 })
      for (let i = 0; i < 7; i++) ring(3 + (i % 2) * 0.3, -2.6 - i * 1.6, 0.42, i % 2 ? accent : c1)
      for (let i = 0; i < 6; i++) {
        let from = polar(i * 1.047, 3.2, -3 - i)
        for (let k = 1; k < 5; k++) {
          const to = polar(i * 1.047 + Math.sin(k * 5 + i) * 0.16, 3.2 + k * 2.6, -3 - i + Math.cos(k * 4) * 1.2)
          g.beam(from, to, 0.24 - k * 0.03, k % 2 ? t.light : '#ffffff', 3)
          from = to
        }
      }
      break
    case 'mirrors':
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU
        b.box(3.6, 11, 0.4, accent, { ...xz(polar(a, 4.6, 0)), y: -7, ry: a + 0.25 })
        g.box(3, 10.2, 0.1, i % 2 ? '#e8f8ff' : t.light, { ...xz(polar(a, 4.86, 0)), y: -7, ry: a + 0.25 })
      }
      b.add(ico(3, 1), light, { x: 0, y: -14, z: 0 })
      break
    case 'core':
      body([[4.8, -1.4], [6.4, -4.4], [6.4, -6], [3.4, -9], [2, -14]], 16, (i) => (i % 6 ? c0 : c1))
      for (let i = 0; i < 16; i++) g.add(ico(0.4, 1), i % 2 ? t.light : '#ffffff', { ...xz(polar(i * 0.393, 6.5, 0)), y: -5.2 })
      for (let i = 0; i < 3; i++) ring(7.6 + i * 0.6, -9 - i * 1.6, 0.14, t.light, g)
      break
    case 'brood':
      for (let i = 0; i < 26; i++) b.add(ico(1.3 + (i % 3) * 0.3, 1), i % 3 ? c0 : light, { ...xz(polar(i * 2.4, 2.4 + (i % 4) * 0.8, 0)), y: -2.4 - i * 0.44 }, v3(1, 1.3, 1))
      for (let i = 0; i < 9; i++) g.add(ico(0.6, 1), t.light, { ...xz(polar(i * 0.7, 4.8, 0)), y: -3 - i * 1.1 })
      break
    case 'flower':
      for (let k = 0; k < 3; k++) for (let i = 0; i < 7; i++) b.add(ico(3.4), [accent, light, mid][k], { ...xz(polar((i + k / 3) * 0.898, 6 - k * 1.4, 0)), y: -2 - k * 1.7, ry: (i + k / 3) * 0.898, rx: 0.35 + k * 0.2 }, v3(0.55, 0.14, 1))
      body([[3.6, -5], [2, -8], [1.5, -13], [2.4, -18]], 9, (i) => (i % 2 ? c0 : c1))
      for (let i = 0; i < 8; i++) g.add(ico(0.35, 1), t.light, { ...xz(polar(i * 0.785, 3.8, 0)), y: -1.2 })
      break
    case 'sun':
      g.add(ico(4.4, 2), (i) => (i % 5 ? t.light : '#fff6c0'), { x: 0, y: -7, z: 0 })
      for (let i = 0; i < 3; i++) b.add(new TorusGeometry(6 + i * 1.3, 0.16, 5, 26).rotateX(Math.PI / 2 + (i - 1) * 0.5), i % 2 ? accent : light, { x: 0, y: -7, z: 0 }).add(ico(0.8, 1), [c0, c1, accent][i], { ...xz(polar(i * 2.1, 6 + i * 1.3, 0)), y: -7 + (i - 1) * Math.cos(i * 2.1) * 2 })
      break
    case 'moon':
      b.add(new SphereGeometry(6, 16, 11), (i) => (i % 13 === 0 ? mid : light), { x: 0, y: -7.4, z: 0 })
      faces((ry) => {
        for (const s of [-1, 1]) b.add(new TorusGeometry(0.9, 0.18, 5, 10, Math.PI).rotateZ(Math.PI), t.dark, at(ry, s * 2, -6.6, 5.6))
        b.add(new TorusGeometry(0.7, 0.16, 5, 8, Math.PI).rotateZ(Math.PI), t.dark, at(ry, 0, -9, 5.8))
        for (const s of [-1, 1]) b.add(ico(0.7, 1), accent, at(ry, s * 3.2, -8.4, 4.9))
      })
      b.add(new ConeGeometry(4, 5, 12), accent, { x: 3.4, y: -2.6, z: 0, rz: -0.7 })
      break
    case 'clock':
      faces((ry) => {
        b.add(new CylinderGeometry(6, 6, 0.8, 24).rotateX(Math.PI / 2), light, at(ry, 0, -7.6, 1.6)).add(new TorusGeometry(6, 0.5, 6, 24), accent, at(ry, 0, -7.6, 2))
        for (let i = 0; i < 12; i++) b.box(0.4, i % 3 ? 0.7 : 1.3, 0.2, t.dark, { ...at(ry, Math.sin(i * 0.524) * 4.9, -7.6 + Math.cos(i * 0.524) * 4.9, 2.1), rz: -i * 0.524 })
        g.box(0.5, 4.2, 0.2, t.light, { ...at(ry, 0.9, -6, 2.3), rz: -0.5 }).box(0.6, 2.8, 0.2, t.light, { ...at(ry, -1, -7, 2.3), rz: 1.1 })
      })
      break
    case 'lamp':
      b.cylinder(1, 1, 5, 8, c0, { x: 0, y: -3.6, z: 0 }).cylinder(3.6, 4.4, 0.8, 8, c1, { x: 0, y: -5.6, z: 0 }).cylinder(4.4, 3, 0.8, 8, c1, { x: 0, y: -13, z: 0 })
      g.add(new CylinderGeometry(2.6, 2.2, 6.4, 8), t.light, { x: 0, y: -9.3, z: 0 })
      for (let i = 0; i < 8; i++) b.beam(polar(i * 0.785, 4, -6), polar(i * 0.785, 3.6, -12.6), 0.24, c0, 4)
      break
    case 'heart':
      for (const s of [-1, 1]) g.add(new SphereGeometry(3.6, 12, 9), (i) => (i % 4 ? t.light : '#ffd0d8'), { x: s * 2.5, y: -4.6, z: 0 }, v3(1, 1.05, 0.95))
      g.add(new ConeGeometry(5.6, 9, 12).rotateX(Math.PI), (i) => (i % 4 ? t.light : '#ffd0d8'), { x: 0, y: -10.4, z: 0 }, v3(1, 1, 0.68))
      for (let i = 0; i < 8; i++) root(b, [polar(i * 0.785, 3, -3), polar(i * 0.785 + 0.1, 9, 0), polar(i * 0.785 + 0.2, 14, 1), polar(i * 0.785 + 0.15, 21, 5 - (i % 3) * 3)], 1.3, i % 2 ? c0 : c1, 6)
  }
  if (t.monument !== 'heart' && t.monument !== 'web') for (let i = 0; i < 4; i++) root(b, [polar(i * 1.57 + 0.8, 4, -1.4), polar(i * 1.57 + 0.9, 9, 0.4), polar(i * 1.57 + 1, 14, 0), polar(i * 1.57 + 1.05, 21, 4.5)], 1.1, i % 2 ? c0 : c1, 5)
  return made(b, g)
}

function gate(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(89)]
  g.cylinder(21, 21, 0.1, 24, t.light, { x: 0, y: -0.9, z: 0 })
  top(b, t, 6.4, rand, 0.02)
  bark(b, 6.4, 6.6, 1.2, 20, t.body, 0, rand)
  const n = 24
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    root(b, [polar(a, 5.8, -0.75), polar(a + 0.16, 10.5, -0.72), polar(a + 0.06, 15.5, -0.8), polar(a + 0.2, 22, -0.7)], 1.4 + rand() * 0.35, t.body[i % t.body.length], 5)
  }
  for (let i = 0; i < 9; i++) b.rock(0.8 + rand() * 0.9, pick(t.wall, rand), { x: Math.sin(i * 0.7) * 19, y: -0.3, z: Math.cos(i * 0.7) * 19, ry: rand() * 3 })
  return made(b, g)
}
function panel(t: Theme): Model {
  const [b, g, rand] = [new ShapeBuilder(), new ShapeBuilder(), mulberry32(97)]
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) b.box(2.75, 2.1, 1, pick(t.wall, rand), { x: -1.4 + c * 2.8, y: -1.05 - r * 2.13, z: 0.1, rx: (rand() - 0.5) * 0.08, ry: (rand() - 0.5) * 0.1 })
  const crack = [[-1.6, -0.5], [-0.5, -1.9], [0.4, -2.3], [0.1, -3.8], [1.3, -4.6], [0.9, -5.9]]
  for (let i = 1; i < crack.length; i++) g.beam(v3(crack[i - 1][0], crack[i - 1][1], -0.52), v3(crack[i][0], crack[i][1], -0.52), 0.17, '#ffd84a')
  for (const [x, y, x2, y2] of [[-0.5, -1.9, -1.9, -2.9], [0.4, -2.3, 1.9, -1.6], [0.1, -3.8, -1.5, -4.7]]) g.beam(v3(x, y, -0.52), v3(x2, y2, -0.52), 0.11, '#ffd84a')
  return made(b, g)
}

// --- The rest of the kit ------------------------------------------------------------------
function extras(t: Theme): Partial<Record<Kind, Model>> {
  const make = (fn: (b: ShapeBuilder, g: ShapeBuilder, rand: Rand) => void): Model => {
    const [b, g] = [new ShapeBuilder(), new ShapeBuilder()]
    fn(b, g, mulberry32(151))
    return made(b, g)
  }
  const [c0, c1] = [t.body[0], t.body[1 % t.body.length]]
  const flat = petKind(t.flyer).rig
  return {
    vine: make((b, g) => {
      for (let i = 0; i < 9; i++) b.beam(v3(Math.sin(i * 1.7) * 0.14, -i, 0), v3(Math.sin((i + 1) * 1.7) * 0.14, -i - 1, 0), 0.2, i % 2 ? c0 : c1, 5)
      g.add(new TorusGeometry(0.55, 0.14, 5, 12), t.light, { x: 0, y: -VINE_LENGTH - 0.4, z: 0 })
    }),
    ride: make((b, g) => {
      pet(b, t.ride, 2.3, -VINE_LENGTH - 1.2)
      g.add(new TorusGeometry(2.1, 0.09, 4, 22).rotateX(Math.PI / 2), t.light, { x: 0, y: -VINE_LENGTH - 0.6, z: 0 })
    }),
    beetle: make((b) => pet(b, t.walker, 1.35)),
    moth: make((b) => pet(b, t.flyer, flat === 'blob' || flat === 'golem' ? 0.95 : 1.1, -0.8)),
    relic: make((b, g) => {
      b.box(1.5, 2.1, 0.4, c1, { x: 0, y: 1.05, z: 0, rx: -0.12 }).box(1.9, 0.3, 0.9, c0, { x: 0, y: 0.12, z: 0 })
      for (let i = 0; i < 4; i++) g.box(0.95 - (i % 2) * 0.3, 0.13, 0.1, '#ffe27a', { x: -(i % 2) * 0.12, y: 1.6 - i * 0.33, z: -0.26 + i * 0.04 })
      g.add(ico(0.2), '#ffffff', { x: 0, y: 2.45, z: 0.1 })
    }),
    portal: make((b, g, rand) => {
      for (let i = 0; i < 12; i++) b.rock(0.75, pick([c0, c1, t.top[3]], rand), { x: Math.sin(i * 0.524) * (PORTAL_RADIUS + 0.35), y: Math.cos(i * 0.524) * (PORTAL_RADIUS + 0.35), z: 0.1, ry: rand() * 3 }, 0.9)
      for (const s of [-1, 1]) g.add(new CylinderGeometry(PORTAL_RADIUS, PORTAL_RADIUS, 0.05, 18).rotateX(Math.PI / 2), t.light, { x: 0, y: 0, z: s * 0.05 }).add(new TorusGeometry(PORTAL_RADIUS * 0.55, 0.12, 4, 14), '#ffffff', { x: 0, y: 0, z: s * 0.1 })
    }),
    sling: make((b, g) => {
      const n = 9
      for (let i = 0; i < n; i++) b.beam(v3(0, -0.25, 0), polar((i / n) * TAU, 3.1, 0.1), 0.13, t.top[0], 3)
      for (let k = 1; k < 4; k++) for (let i = 0; i < n; i++) b.beam(polar((i / n) * TAU, k * 0.95, -0.2 + k * 0.1), polar(((i + 1) / n) * TAU, k * 0.95, -0.2 + k * 0.1), 0.1, t.top[1], 3)
      b.add(new TorusGeometry(3.1, 0.2, 5, 18).rotateX(Math.PI / 2), t.top[3], { x: 0, y: 0.1, z: 0 })
      // Which way it throws: at the middle of the shaft.
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.beam(v3(0, 0.12, -2.1 + i * 0.9), v3(s * 0.8, 0.12, -1.4 + i * 0.9), 0.2, t.light, 3)
    }),
    switch: make((b, g) => {
      b.add(new TorusGeometry(1.5, 0.2, 5, 16).rotateX(Math.PI / 2), c0, { x: 0, y: 0, z: 0 })
      g.add(ico(0.85), '#7dff8a', { x: 0, y: 0, z: 0 }).add(new TorusGeometry(1.5, 0.08, 4, 16), '#d8ffd8', { x: 0, y: 0, z: 0 })
    }),
    door: make((b, g, rand) => {
      top(b, t, 8.5, rand)
      bark(b, 8.5, 8.5, 1.2, 20, t.body, 0, rand)
      for (let i = 0; i < 4; i++) b.box(16.6, 0.3, 0.7, t.top[3], { x: 0, y: 0.05, z: 0, ry: i * 0.785 })
      g.cylinder(1.5, 1.5, 0.2, 6, '#ff5a5a', { x: 0, y: 0.2, z: 0 })
    }),
    orb: make((_, g) => {
      g.add(ico(0.95, 1), (i) => (i % 5 ? t.orb : '#ffffff'), { x: 0, y: 0, z: 0 }).add(new TorusGeometry(1.45, 0.08, 4, 18).rotateX(1.2), t.orb, { x: 0, y: 0, z: 0 }).add(new TorusGeometry(1.45, 0.08, 4, 18).rotateX(-1.2), '#ffffff', { x: 0, y: 0, z: 0 })
    }),
    field: make((_, g) => {
      for (const y of [0, FIELD.height]) g.add(new TorusGeometry(FIELD.radius, 0.09, 4, 28).rotateX(Math.PI / 2), t.orb, { x: 0, y, z: 0 })
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.beam(v3(0, 3 + i * 4, 2.2), v3(s * 1.3, 3 + i * 4, 0.9), 0.14, t.orb, 3)
    }),
  }
}

// --- Walls ------------------------------------------------------------------------------------
type WallKind = 'top' | 'a' | 'b' | 'door'
function buildWall(kind: WallKind, t: Theme): BufferGeometry {
  const rand = mulberry32({ top: 101, a: 103, b: 107, door: 109 }[kind])
  const b = new ShapeBuilder()
  const n = RING.sides
  const rows = t.wallStyle === 'strata' ? 6 : t.wallStyle === 'columns' ? 2 : 4
  const h = WALL_HEIGHT / rows
  const wide = (TAU * HOLE.rim) / n
  for (let row = 0; row < rows; row++) for (let i = 0; i < n; i++) {
    const y = -h * (row + 0.5)
    if (kind === 'door' && i === 0 && -y + h / 2 > DOOR.top - 1 && -y - h / 2 < DOOR.bottom + 1) {
      // Around the doorway, whatever the rows are.
      for (const [from, to] of [[(row * h), Math.min((row + 1) * h, DOOR.top)], [Math.max(row * h, DOOR.bottom), (row + 1) * h]]) if (to - from > 0.3) b.box(wide + 0.6, to - from + 0.2, 1.9, pick(t.wall, rand), { x: 0, y: -(from + to) / 2, z: HOLE.apothem + 1.7 })
      continue
    }
    const door = kind === 'door' && (i === 1 || i === n - 1 || i === 0)
    const first = kind === 'top' && row === 0
    const shift = t.wallStyle === 'columns' || t.wallStyle === 'panels' ? 0 : 0.5
    const a = ((i + (row % 2 && !door ? shift : 0)) / n) * TAU
    const color = t.wallStyle === 'strata' && rand() < 0.75 ? [...t.wall, ...t.patch][(row * 3 + (kind === 'b' ? 1 : 0)) % (t.wall.length + t.patch.length)] : pick(rand() < t.patches ? t.patch : t.wall, rand)
    const odd = door || first || t.wallStyle === 'panels' || t.wallStyle === 'columns' ? 0.03 : t.wallStyle === 'shards' ? 0.4 : 0.18
    const r = HOLE.apothem + (t.wallStyle === 'columns' ? 1.5 + (i % 2) * 0.35 : t.wallStyle === 'panels' ? 1.6 + (row + i) % 2 * 0.12 : 1.55 + rand() * 0.55)
    const at = { x: Math.sin(a) * r, y: first ? y - 0.3 : y, z: Math.cos(a) * r, ry: a + (rand() - 0.5) * odd, rz: (rand() - 0.5) * odd, rx: (rand() - 0.5) * odd * 0.5 }
    if (t.wallStyle === 'soft') b.add(cushion, color, at)
    else if (t.wallStyle === 'shards') b.add(ico(3.4), color, at, v3(1, 1.05, 0.45))
    else b.box(wide + (door ? 0.1 : t.wallStyle === 'panels' ? 0.06 : 1 + rand() * 0.9), h + (first ? 0.1 : t.wallStyle === 'panels' ? 0.05 : 0.9 + rand() * 0.6), 1.9, color, at)
  }
  // Behind soft or jagged walls there must be no gap.
  if (t.wallStyle === 'soft' || t.wallStyle === 'shards') for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    const back = pick(t.wall, rand)
    if (kind === 'door' && i === 0) {
      for (const [from, to] of [[0, DOOR.top], [DOOR.bottom, WALL_HEIGHT]]) b.box(wide + 0.6, to - from, 0.5, shade(back, 0.8), { x: 0, y: -(from + to) / 2, z: HOLE.apothem + 2.6 })
    } else b.box(wide + 0.4, WALL_HEIGHT + 0.2, 0.5, shade(back, 0.8), { x: Math.sin(a) * (HOLE.apothem + 2.6), y: -WALL_HEIGHT / 2, z: Math.cos(a) * (HOLE.apothem + 2.6), ry: a })
  }
  const wall = (a: number, y: number, off = 0.4): Vector3 => v3(Math.sin(a) * (HOLE.apothem - off), y, Math.cos(a) * (HOLE.apothem - off))
  const clear = (a: number): boolean => kind !== 'door' || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.42
  const inward = (a: number, up = 0.4): Vector3 => v3(-Math.sin(a), up, -Math.cos(a))
  t.deco.forEach((deco, d) => {
    const count = kind === 'top' ? 8 : 6
    for (let i = 0; i < count; i++) {
      const a = ((i + d / t.deco.length + rand() * 0.6) / count) * TAU
      if (!clear(a)) continue
      const y = -2 - rand() * 15
      const c = [t.body[i % t.body.length], t.top[i % t.top.length]]
      switch (deco) {
        case 'crystals':
          for (let k = 0; k < 4; k++) spike(b, 0.3 + rand() * 0.35, 1.3 + rand() * 2, 5, [c[1], t.top[3], t.top[0]][k % 3], wall(a + (k - 1.5) * 0.045, y + rand(), 0), inward(a + (rand() - 0.5) * 0.8, rand() * 1.4 - 0.3))
          break
        case 'webs':
          for (let k = 0; k < 5; k++) b.beam(wall(a, y, 0.3), wall(a + (k - 2) * 0.1, y - 3.4 + Math.abs(k - 2) * 0.8, 0.9), 0.07, t.top[0], 3)
          for (let k = 1; k < 4; k++) for (let j = 0; j < 4; j++) b.beam(wall(a + (j - 2) * 0.033 * k, y - k * 0.9 + Math.abs(j - 2) * 0.2 * k, 0.5), wall(a + (j - 1) * 0.033 * k, y - k * 0.9 + Math.abs(j - 1) * 0.2 * k, 0.5), 0.05, t.top[1], 3)
          break
        case 'bones':
          b.beam(wall(a - 0.07, y, 0.3), wall(a + 0.08, y - 1.4, 0.6), 0.42, c[0], 6)
          for (const [da, dy] of [[-0.07, 0], [0.08, -1.4]]) for (const s of [-1, 1]) b.add(ico(0.34, 1), t.body[1 % t.body.length], { ...pos(wall(a + da + s * 0.012, y + dy + s * 0.18, 0.4)) })
          break
        case 'pipes':
          b.beam(wall(a, y, 0.5), wall(a, y - 5, 0.5), 0.62, c[0], 7).beam(wall(a, y - 5, 0.5), wall(a + 0.17, y - 5, 0.5), 0.62, c[0], 7)
          for (let k = 0; k < 3; k++) b.add(new TorusGeometry(0.36, 0.1, 5, 9).rotateX(Math.PI / 2), t.top[3], { ...pos(wall(a, y - 0.8 - k * 1.7, 0.5)) })
          break
        case 'plants':
          for (let k = 0; k < 6; k++) b.add(ico(0.9, 0), pick(t.patch, rand), { ...pos(wall(a + (rand() - 0.5) * 0.14, y + (rand() - 0.5) * 1.6, 0.6)), ry: a + rand(), rx: rand() }, v3(0.42, 0.12, 1))
          root(b, [wall(a, y, 0.2), wall(a + 0.03, y - 2.2, 0.9), wall(a - 0.02, y - 4 - rand() * 2, 0.6)], 0.26, t.patch[0], 4)
          break
        case 'chains':
          for (let k = 0; k < 7; k++) b.add(new TorusGeometry(0.3, 0.09, 4, 8), c[0], { ...pos(wall(a, y - k * 0.48, 0.7)), ry: a + (k % 2) * 1.57 })
          break
        case 'lights':
          b.box(1.7, 0.32, 0.3, t.light, { ...pos(wall(a, y, 0.5)), ry: a })
          b.box(2, 0.6, 0.2, t.dark, { ...pos(wall(a, y, 0.36)), ry: a })
          break
        case 'gears': {
          const r = 0.9 + rand() * 0.9
          b.add(new CylinderGeometry(r, r, 0.35, 12).rotateX(Math.PI / 2), c[1], { ...pos(wall(a, y, 0.4)), ry: a }).add(new CylinderGeometry(r * 0.4, r * 0.4, 0.5, 8).rotateX(Math.PI / 2), t.dark, { ...pos(wall(a, y, 0.45)), ry: a })
          for (let k = 0; k < 8; k++) b.box(0.34, 0.34, 0.34, c[1], { ...pos(wall(a + (Math.sin(k * 0.785) * r * 1.1) / HOLE.apothem, y + Math.cos(k * 0.785) * r * 1.1, 0.4)), ry: a, rz: k * 0.785 })
          break
        }
        case 'eyes':
          b.add(ico(0.75, 1), '#fff8f0', { ...pos(wall(a, y, 0.1)) }).add(ico(0.38, 1), t.top[3], { ...pos(wall(a, y, 0.62)) }).add(ico(0.2, 0), '#1a1018', { ...pos(wall(a, y, 0.95)) })
          break
        case 'icicles':
          for (let k = 0; k < 4; k++) spike(b, 0.24, 1.4 + rand() * 2.4, 5, k % 2 ? t.top[0] : t.top[3], wall(a + (k - 1.5) * 0.035, y, 0.5), v3(0, -1, 0))
          break
        case 'shells':
          b.add(ico(0.8, 1), c[1], { ...pos(wall(a, y, 0.3)), ry: a }, v3(1, 0.8, 0.5)).add(new TorusGeometry(0.5, 0.14, 5, 9, 5), t.top[3], { ...pos(wall(a, y, 0.62)), ry: a })
          for (let k = 0; k < 3; k++) root(b, [wall(a + 0.05 + k * 0.02, y - 0.6, 0.2), wall(a + 0.05 + k * 0.03, y + 0.6, 0.8), wall(a + 0.07 + k * 0.04, y + 1.5, 1)], 0.24, t.patch[k % t.patch.length], 4)
          break
        case 'books':
          b.box(2.4, 0.2, 0.9, c[0], { ...pos(wall(a, y, 0.6)), ry: a })
          for (let k = 0; k < 6; k++) b.box(0.28, 0.75 + rand() * 0.3, 0.6, t.top[k % t.top.length], { ...pos(wall(a + (k - 2.5) * 0.017, y + 0.5, 0.6)), ry: a, rz: (rand() - 0.5) * 0.15 })
          break
        case 'veins':
          root(b, [wall(a, y, 0.15), wall(a + 0.1, y - 1.4, 0.35), wall(a + 0.04, y - 3, 0.2), wall(a + 0.16, y - 4.4, 0.35)], 0.5, t.top[3], 5)
          break
        case 'signs':
          b.box(1.9, 1, 0.16, t.top[1], { ...pos(wall(a, y, 0.5)), ry: a, rz: (rand() - 0.5) * 0.2 }).box(1.2, 0.16, 0.2, t.dark, { ...pos(wall(a, y + 0.16, 0.6)), ry: a }).box(0.8, 0.16, 0.2, t.dark, { ...pos(wall(a, y - 0.16, 0.6)), ry: a })
      }
    }
  })
  for (let i = 0; i < 4; i++) {
    let a = rand() * TAU
    let y = -3 - rand() * 12
    const points: Vector3[] = []
    for (let k = 0; k < 4; k++) {
      if (clear(a)) points.push(wall(a, y, 0.1 + (k % 2) * 0.6))
      a += 0.13
      y = Math.max(-19, Math.min(-1.2, y + (rand() - 0.6) * 3.4))
    }
    if (points.length > 2) root(b, points, 0.5 + rand() * 0.5, t.body[i % t.body.length], 5)
  }
  return b.build()
}
const pos = (p: Vector3): { x: number; y: number; z: number } => ({ x: p.x, y: p.y, z: p.z })

// --- The first look at a layer, through the floor of the one above ---------------------------
// Origin: the middle of that floor. One model, so it costs two draw calls.
export function buildGlimpse(t: Theme): Model {
  const [b, g] = [new ShapeBuilder(), new ShapeBuilder()]
  const put = (m: Model, at: Vector3, turn: number, size = 1): void => {
    const matrix = new Matrix4().compose(at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), new Vector3(size, size, size))
    if (m.solid) b.stamp(m.solid, matrix)
    if (m.glow) g.stamp(m.glow, matrix)
  }
  put({ solid: buildWall('a', t) }, v3(0, 0, 0), 0)
  put({ solid: buildWall('b', t) }, v3(0, -WALL_HEIGHT, 0), 0.8)
  const home = platform(t, 4.5, 1.6, 11)
  const light = lamp(t)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    put(home, polar(a, i % 3 ? 13 : 6, -9 - i * 3), a, 0.85)
    for (const s of [-0.3, 0.3]) put(light, polar(a + s, HOLE.apothem - 1.6, -5 - i * 3.4), a + s, 1.7)
  }
  // The lights of everything further down.
  g.cylinder(HOLE.rim + 1, HOLE.rim + 1, 0.1, 24, shade(t.light, 0.55), { x: 0, y: -2 * WALL_HEIGHT, z: 0 })
  return made(b, g)
}

// --- All of it ----------------------------------------------------------------------------------
export const buildThemeWalls = (t: Theme): Omit<LayerArt['walls'], 'door'> => ({ top: buildWall('top', t), a: buildWall('a', t), b: buildWall('b', t) })
export function buildThemeArt(t: Theme): LayerArt {
  const beamModel = (w: number, l: number, h: number, seed: number, breaks: boolean): Model => {
    const [b, g] = [new ShapeBuilder(), new ShapeBuilder()]
    beam(b, g, t, w, l, h, mulberry32(seed), breaks)
    return made(b, g)
  }
  const across = beamModel(0.6, 8, 1.1, 47, true) // lies along x
  across.solid?.rotateY(Math.PI / 2)
  across.glow?.rotateY(Math.PI / 2)
  const [light, mid, line] = t.top
  const models: Record<Kind, Model> = {
    stump: platform(t, 4.5, 1.6, 11),
    // The soft one: in the colour of the lamps, dripping.
    sap: platform(t, 3.9, 1.6, 13, [shade(t.light, 0.95), t.light, line, light], (b, _, rand) => {
      for (let i = 0; i < 9; i++) {
        const len = 0.8 + rand() * 1.5
        b.add(new CylinderGeometry(0.4, 0.15, len, 6), i % 2 ? t.light : mid, { ...xz(polar((i / 9) * TAU, 3.8, 0)), y: 0.05 - len / 2 })
      }
    }),
    rotten: brittle(t), trunk: beamModel(2.5, 6.6, 2.8, 31, false), branch: across, bowl: bowl(t), ledge: ledge(t), slab: slab(t), panel: panel(t), gate: gate(t), thorn: hazard(t), ring: ringModel(), draft: {}, heart: monument(t), glowcap: lamp(t),
    ...(extras(t) as Record<'vine' | 'beetle' | 'moth' | 'relic' | 'portal' | 'sling' | 'ride' | 'switch' | 'door' | 'orb' | 'field', Model>),
  }
  return {
    models,
    walls: { ...buildThemeWalls(t), door: buildWall('door', t) },
    rooms: [0, 1, 2].map((i) => buildRoom(i, [...t.wall, t.patch[0]], [t.body[0], ...t.wall.slice(0, 2)], t.light)),
    eyes: buildEyes(t.dark, t.light),
    shards: Object.fromEntries(SHARDS.map((k) => [k, buildShard(k)])) as Record<Shard, BufferGeometry>,
    coin: buildCoin(),
    target: buildTarget(),
    bestLine: buildBestLine(),
  }
}
