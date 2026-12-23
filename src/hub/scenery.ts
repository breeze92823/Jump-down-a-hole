import { BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three'
import { mulberry32 } from '../textures.js'
import { GROUND_RADIUS, PLAY_RADIUS, PLOT, PLOT_COUNT, RING, isOpenGround, plotToHub } from './layout'
import type { Point } from './layout'
import { broadPlant, flowers, grassTuft, hedge, mushroom, pineFar, pineNear, rock } from './flora'
import { ShapeBuilder } from './shapes'

interface Spot extends Point {
  s: number // scale
}

// Measured in plot space: x, z, scale.
const PINES_OPEN_GAP = [[24, 40.3, 1.18], [29.2, 51, 2.15], [36.6, 67.3, 2.6]]
const PINES_BOARD_GAP = [[30.4, 64.1, 2.1], [33.3, 86.7, 2]]
const FRONT_ROCKS = [[4, 37.8, 0.6], [5.5, 37.4, 0.35], [7.5, 37.9, 0.7], [10.2, 38, 0.8], [13, 38, 0.65], [19.5, 38.1, 0.7], [-9.1, 38.3, 0.6], [-13.8, 37.6, 0.7], [-16, 38.1, 0.65], [-18.6, 38.2, 0.75]]

const matrix = new Matrix4()
const turn = new Quaternion()
const UP = new Vector3(0, 1, 0)

function place(p: Spot, rand: () => number): Matrix4 {
  turn.setFromAxisAngle(UP, rand() * Math.PI * 2)
  return matrix.compose(new Vector3(p.x, 0, p.z), turn, new Vector3(p.s, p.s, p.s))
}

function instanced(geometry: BufferGeometry, material: MeshLambertMaterial, spots: Spot[], seed: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, spots.length)
  const rand = mulberry32(seed)
  const tint = new Color()
  spots.forEach((p, i) => {
    mesh.setMatrixAt(i, place(p, rand))
    mesh.setColorAt(i, tint.setScalar(0.85 + rand() * 0.28))
  })
  mesh.computeBoundingSphere()
  return mesh
}

export interface Scenery {
  group: Group
  casters: Mesh[]
  trunks: Spot[] // pines a player can bump into
  updateLod(x: number, z: number): void
}

const SMALL_RANGE = 38 // m past a sector's edge: beyond it rocks, flowers and tufts are a few pixels

// Everything around the plots. Measured pieces first (the same around every
// plot), then a seeded forest that fills the rest and never enters a plot.
export function buildScenery(material: MeshLambertMaterial): Scenery {
  const rand = mulberry32(1234)
  const pines: Spot[] = []
  const rocks: Spot[] = []
  const plants: Spot[] = []
  const tufts: Spot[] = []
  const blooms: Spot[] = []
  const hedges: Spot[] = []
  const mushrooms: Spot[] = []

  for (let i = 0; i < PLOT_COUNT; i++) {
    const put = (list: Spot[], x: number, z: number, s: number): void => {
      list.push({ ...plotToHub(i, x, z), s })
    }
    // Big pines in the gap beside the gym. Every second gap holds a leaderboard
    // instead of the nearest pine, and its trees stand further back.
    const gap = i % 2 === 0 ? PINES_OPEN_GAP : PINES_BOARD_GAP
    for (const [x, z, s] of gap) put(pines, x, z, s)
    // Rocks along the decks: front edge, then both outer edges.
    for (const [x, z, s] of FRONT_ROCKS) put(rocks, x, z, s)
    for (const side of [-1, 1]) {
      for (let z = 41; z < 61; z += 2.1) put(rocks, side * (20.7 + rand() * 0.7), z + rand(), 0.4 + rand() * 0.45)
      put(plants, side * 4.4, 34.9, 0.85)
      for (let k = 0; k < 5; k++) put(tufts, side * (21.5 + rand() * 1.6), 41 + rand() * 20, 0.9 + rand() * 0.7)
      for (let k = 0; k < 3; k++) put(blooms, side * (21.4 + rand() * 1.2), 48 + rand() * 16, 0.9 + rand() * 0.3)
    }
  }

  const scatter = (list: Spot[], count: number, rMin: number, rMax: number, margin: number, spacing: number, sMin: number, sMax: number): void => {
    let made = 0
    for (let tries = 0; made < count && tries < count * 40; tries++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rMin * rMin + rand() * (rMax * rMax - rMin * rMin))
      const x = Math.sin(a) * r
      const z = Math.cos(a) * r
      if (!isOpenGround(x, z, margin) || list.some((p) => Math.hypot(p.x - x, p.z - z) < spacing)) continue
      list.push({ x, z, s: sMin + rand() * (sMax - sMin) })
      made++
    }
  }
  scatter(pines, 230, PLOT.pen.z1 + 10, GROUND_RADIUS - 6, 7, 6, 1.2, 2.3)
  scatter(rocks, 60, RING.path + 4, 125, 2.5, 2, 0.8, 2)
  scatter(tufts, 90, RING.path + 3, 105, 2, 1.5, 0.8, 1.6)
  scatter(plants, 45, RING.path + 5, 105, 3, 3, 1, 2.2)
  scatter(blooms, 45, RING.path + 8, 105, 2, 2, 0.9, 1.3)
  scatter(mushrooms, 14, 80, 108, 3, 6, 1.2, 2.6)
  scatter(hedges, 20, 85, 115, 6, 9, 0.8, 1.4)

  // LOD. Pines players can walk up to are detailed and cast shadows; the forest
  // behind them is a cheap look-alike. Small props are merged into one mesh per
  // plot sector and dropped when that sector is far away.
  const NEAR = 90
  const near = instanced(pineNear(), material, pines.filter((p) => Math.hypot(p.x, p.z) < NEAR), 1)
  const far = instanced(pineFar(), material, pines.filter((p) => Math.hypot(p.x, p.z) >= NEAR), 2)

  const sectors = Array.from({ length: PLOT_COUNT }, () => new ShapeBuilder())
  const spin = mulberry32(8)
  const scatterInto = (geometries: BufferGeometry[], spots: Spot[]): void => {
    spots.forEach((p, i) => {
      const s = Math.round((Math.atan2(p.x, p.z) / (Math.PI * 2)) * PLOT_COUNT + PLOT_COUNT) % PLOT_COUNT
      sectors[s].stamp(geometries[i % geometries.length], place(p, spin), 0.88 + spin() * 0.22)
    })
  }
  scatterInto([rock(1), rock(2), rock(3)], rocks)
  scatterInto([broadPlant()], plants)
  scatterInto([grassTuft()], tufts)
  scatterInto([flowers()], blooms)
  scatterInto([mushroom()], mushrooms)
  scatterInto([hedge()], hedges)
  const small = sectors.map((b) => new Mesh(b.build(), material))
  small.forEach((m) => m.geometry.computeBoundingSphere())

  const group = new Group()
  group.add(near, far, ...small)
  return {
    group,
    casters: [near, ...small],
    trunks: pines.filter((p) => Math.hypot(p.x, p.z) < PLAY_RADIUS),
    updateLod(x, z) {
      for (const m of small) {
        const c = m.geometry.boundingSphere!
        m.visible = Math.hypot(c.center.x - x, c.center.z - z) - c.radius < SMALL_RANGE
      }
    },
  }
}
