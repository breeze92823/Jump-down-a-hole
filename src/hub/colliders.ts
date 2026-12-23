import { solidBox, solidPole } from '../propkit.js'
import { BOARD, HOLE, PLAY_RADIUS, RING, PLOT, PLOT_COUNT, STATION, STATIONS, plotAngle, plotToHub } from './layout'

// Simple fixed colliders for the Hub (the Hole has its own, hole.ts).
export function createHubColliders(): void {
  // Floor: one slab outward from each side of the Hole. They overlap, tops flush, and leave the opening free.
  const reach = (PLAY_RADIUS + 10 - HOLE.apothem) / 2
  for (let i = 0; i < RING.sides; i++) {
    const a = (i / RING.sides) * Math.PI * 2
    const r = HOLE.apothem + reach
    solidBox((PLAY_RADIUS + 10) * Math.tan(Math.PI / RING.sides) + 0.5, 0.5, reach, Math.sin(a) * r, -0.5, Math.cos(a) * r, a)
  }

  const n = 32
  const half = PLAY_RADIUS * Math.tan(Math.PI / n) + 0.3
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    solidBox(half, 6, 0.4, Math.sin(a) * PLAY_RADIUS, 6, Math.cos(a) * PLAY_RADIUS, a)
  }

  const { shop, rack, pen, fenceFrom, nameSign, farmSign } = PLOT
  for (let i = 0; i < PLOT_COUNT; i++) {
    const box = (hx: number, hy: number, hz: number, x: number, z: number, yaw = 0): void => {
      const p = plotToHub(i, x, z)
      solidBox(hx, hy, hz, p.x, hy, p.z, plotAngle(i) + yaw)
    }
    // Deck tops, so feet and dropped things rest on the boards.
    for (const r of [PLOT.deckGym, PLOT.deckShop, PLOT.bedGym, PLOT.bedShop, PLOT.collector]) box((r.x1 - r.x0) / 2, 0.045, (r.z1 - r.z0) / 2, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2)
    box((shop.x1 - shop.x0) / 2 + 0.2, 2, (shop.z1 - shop.z0) / 2 + 0.3, (shop.x0 + shop.x1) / 2, (shop.z0 + shop.z1) / 2)
    // Reaches past the barbell, which also keeps the camera from sitting inside the rack.
    box((rack.x1 - rack.x0) / 2 + 0.5, 2.4, (rack.z1 - rack.z0) / 2 + 0.8, (rack.x0 + rack.x1) / 2 - 0.4, (rack.z0 + rack.z1) / 2)
    box(1.85, 1.1, 0.15, farmSign.x, farmSign.z)
    const { a, b } = nameSign
    box(Math.hypot(b.x - a.x, b.z - a.z) / 2 + 0.15, 1.5, 0.15, (a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(-(b.z - a.z), b.x - a.x))
    const fz = (fenceFrom + pen.z1) / 2
    box(0.12, 1.5, (pen.z1 - fenceFrom) / 2, pen.x0, fz)
    box(0.12, 1.5, (pen.z1 - fenceFrom) / 2, pen.x1, fz)
    box((pen.x1 - pen.x0) / 2, 1.5, 0.12, 0, pen.z1)
    for (const s of STATIONS) {
      const p = plotToHub(i, s.x, s.z)
      solidPole(STATION.radius * 0.9, STATION.height + 0.15, p.x, p.z)
    }
  }
  for (const a of BOARD.angles) solidBox(BOARD.width / 2 + 0.3, 3, 0.4, Math.sin(a) * BOARD.radius, 3, Math.cos(a) * BOARD.radius, a)
}
