// Hub layout data: pure numbers, no rendering, no physics.
//
// Every value was measured from the reference screenshots (docs/HUB_ANALYSIS.md
// explains how). Units are metres with a 1.8 m avatar; origin = centre of the
// Hole, +Y up.
//
// PLOT SPACE: a plot is described once, for the local player's plot, which lies
// on +Z. x = sideways (+x is the gym side, -x the shop side), z = distance from
// the Hole. The other plots are the same thing turned by `plotAngle(i)`.

export const PLOT_COUNT = 6
export const LOCAL_PLOT = 0
export const plotAngle = (index: number): number => (index * Math.PI * 2) / PLOT_COUNT

export interface Rect {
  x0: number
  x1: number
  z0: number
  z1: number
}
export interface Point {
  x: number
  z: number
}

export const HOLE = {
  rim: 20.6, // radius of the opening
  apothem: 20.6 * Math.cos(Math.PI / 24), // centre to the middle of a side (RING.sides)
}

export const RING = {
  sides: 24,
  grass: 27, // outer radius of the grass collar around the Hole
  path: 33.5, // outer radius of the gravel ring
}

export const EDGE = 0.35 // width of the dark red-brown edging boards

export const PLOT = {
  pathHalf: 2.4, // gravel half width; the edging sits outside it
  deckGym: { x0: 2.4, x1: 19.75, z0: 39.1, z1: 51.95 } as Rect,
  deckShop: { x0: -19.75, x1: -2.4, z0: 39.1, z1: 51.95 } as Rect,
  mat: { x0: 3.97, x1: 18.5, z0: 42.1, z1: 48.95 } as Rect,
  bedGym: { x0: 5.15, x1: 19.75, z0: 54.5, z1: 61.4 } as Rect,
  bedShop: { x0: -19.75, x1: -5.15, z0: 54.5, z1: 61.4 } as Rect,
  collector: { x0: -2.65, x1: 2.65, z0: 55.9, z1: 61.55 } as Rect,
  pen: { x0: -20.2, x1: 20.2, z0: 51.95, z1: 76.3 } as Rect, // gravel; hatched pets live behind the beds
  fenceFrom: 61.5, // the fence closes the pen from here to pen.z1
  upgradePad: { x: 7, z: 45.6 },
  collectorPad: { x: 0, z: 58.7 },
  freeMoneyPad: { x: -9.6, z: 41.5 },
  moneyBags: { x: -14.4, z: 50.2 },
  trainSpot: { x: 13.9, z: 45.675 }, // where the player lifts, facing the rack
  bar: { x: 15.75, y: 2.5, z: 45.675 }, // the barbell on its hooks
  rack: { x0: 16, x1: 18, z0: 43.9, z1: 47.45, height: 4.9 },
  shop: { x0: -19.4, x1: -15.8, z0: 42.2, z1: 49.2, eave: 3.8, ridge: 6.2 },
  farmSign: { x: 0, z: 61.75 },
  nameSign: { a: { x: -10.5, z: 35.4 }, b: { x: -7.2, z: 34.5 }, height: 3 },
}

// Where the local player's pets may roam (step 5 fills it).
export const PET_AREA: Rect = { x0: -19, x1: 19, z0: 63.5, z1: 75.3 }

export type StationStart = 'open' | 'buyable' | 'locked'
export interface StationSlot extends Point {
  id: number // 0-based inside the plot
  start: StationStart // on the plots of others; on one's own it follows the shop (state.ts)
}

// 8 hatching stations per plot, 4 on each bed, zigzagging between two rows.
export const STATION = { radius: 1.65, height: 0.8, plate: 0.85 }
export const STATIONS: StationSlot[] = [
  { id: 0, x: 16.9, z: 56.8, start: 'open' },
  { id: 1, x: 13.9, z: 58.9, start: 'open' },
  { id: 2, x: 10.85, z: 56.8, start: 'buyable' },
  { id: 3, x: 7.9, z: 58.9, start: 'locked' },
  { id: 4, x: -7.9, z: 58.9, start: 'locked' },
  { id: 5, x: -10.85, z: 56.8, start: 'locked' },
  { id: 6, x: -13.9, z: 58.9, start: 'locked' },
  { id: 7, x: -16.9, z: 56.8, start: 'locked' },
]

// "Best depth" boards stand in every second gap between plots, facing the Hole.
export const BOARD = { radius: 35.1, width: 4.7, height: 6, angles: [-30, -150, -270].map((d) => (d * Math.PI) / 180) }

export const GROUND_RADIUS = 175
export const PLAY_RADIUS = 104 // invisible outer wall

// Plot space -> hub space for plot `index`.
export function plotToHub(index: number, x: number, z: number): Point {
  const a = plotAngle(index)
  return { x: x * Math.cos(a) + z * Math.sin(a), z: -x * Math.sin(a) + z * Math.cos(a) }
}

// True where scenery may stand: outside the ring and every plot footprint.
export function isOpenGround(x: number, z: number, margin = 0): boolean {
  if (Math.hypot(x, z) < RING.path + margin) return false
  for (let i = 0; i < PLOT_COUNT; i++) {
    const p = plotToHub(-i, x, z) // rotating back by plot i's angle
    if (Math.abs(p.x) < PLOT.pen.x1 + margin && p.z > 0 && p.z < PLOT.pen.z1 + margin) {
      if (p.z > PLOT.deckGym.z0 - margin || Math.abs(p.x) < PLOT.pathHalf + EDGE + margin) return false
    }
  }
  return true
}

const inside = (r: Rect, x: number, z: number): boolean => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1

// Which plot sector a hub position is in.
export const plotAt = (x: number, z: number): number => (Math.round((Math.atan2(x, z) / (Math.PI * 2)) * PLOT_COUNT) + PLOT_COUNT) % PLOT_COUNT

// What is underfoot, for footstep sounds.
export function groundAt(x: number, z: number): 'grass' | 'gravel' | 'wood' {
  const r = Math.hypot(x, z)
  if (r < RING.grass) return 'grass'
  if (r < RING.path) return 'gravel'
  const a = plotAngle(plotAt(x, z))
  const px = x * Math.cos(a) - z * Math.sin(a)
  const pz = x * Math.sin(a) + z * Math.cos(a)
  if (inside(PLOT.deckGym, px, pz) || inside(PLOT.deckShop, px, pz) || inside(PLOT.collector, px, pz)) return 'wood'
  return inside(PLOT.pen, px, pz) || (Math.abs(px) < PLOT.pathHalf && pz < PLOT.pen.z0) ? 'gravel' : 'grass'
}
