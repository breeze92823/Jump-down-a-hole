import { DoubleSide, DynamicDrawUsage, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, Shape, ShapeGeometry, Vector3 } from 'three'
import type { Scene } from 'three'
import { HOLE, LOCAL_PLOT, PLOT, plotAngle, plotToHub } from './layout'
import type { Point } from './layout'
import type { Goal } from './progress'

const MAX = 60
const GROUP = 2.6 // m from one set of three chevrons to the next
const GAP = 0.6 // m between the chevrons of a set
const SPEED = 2.4 // m/s they flow

const BEDS = { z: 53.2 } // the gravel between the decks and the hatching beds
const toHub = (p: Point): Point => plotToHub(LOCAL_PLOT, p.x, p.z)
const HOLE_EDGE = toHub({ x: 0, z: HOLE.rim - 0.4 })
const PATH_DOOR = toHub({ x: 0, z: PLOT.deckGym.z0 - 1 })
export const RACK = toHub(PLOT.trainSpot)
export const PAD = toHub(PLOT.upgradePad)

// White chevrons on the ground, flowing from the player to the current goal.
export const COLLECTOR = toHub(PLOT.collectorPad)

export class Guide {
  private mesh: InstancedMesh
  private time = 0
  private matrix = new Matrix4()
  private at = new Vector3()
  private turn = new Quaternion()
  private up = new Vector3(0, 1, 0)
  private scale = new Vector3()
  private route: Point[] = []
  // Set while in the Hole: chevrons lead here instead (hole/dive.ts).
  way: { x: number; y: number; z: number } | null = null

  constructor(scene: Scene) {
    // One chevron lying flat, pointing to +z.
    const s = new Shape()
    s.moveTo(-0.55, -0.4).lineTo(0, 0.12).lineTo(0.55, -0.4).lineTo(0.55, -0.12).lineTo(0, 0.4).lineTo(-0.55, -0.12).closePath()
    this.mesh = new InstancedMesh(new ShapeGeometry(s).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#ffffff', side: DoubleSide }), MAX)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    scene.add(this.mesh)
  }

  // Something in the plot that matters more than the goal: a free station, the collector.
  errand: Point | null = null

  private plan(goal: Goal, canBuy: boolean, x: number, z: number): void {
    const r = this.route
    r.length = 0
    const { errand } = this
    const dive = !errand && (goal === 'first-dive' || goal === 'dive-deeper' || (goal === 'buy' && !canBuy))
    const target = errand ? errand : goal === 'free' ? null : dive ? HOLE_EDGE : goal === 'buy' ? PAD : goal === 'train' || goal === 'train-more' ? RACK : null
    if (!target) return
    r.push({ x, z })
    // Out of (or into) the plot through the mouth of its path.
    const a = plotAngle(LOCAL_PLOT)
    const out = x * Math.sin(a) + z * Math.cos(a)
    if (dive ? out > PLOT.deckGym.z0 : out < PLOT.deckGym.z0 - 2) r.push(PATH_DOOR)
    if (errand && out < BEDS.z - 1) r.push(toHub({ x: Math.sign(errand.x) * Math.min(4, Math.abs(errand.x)), z: BEDS.z }))
    r.push(target)
  }

  update(dt: number, goal: Goal, canBuy: boolean, hidden: boolean, x: number, z: number): void {
    this.time += dt
    let n = 0
    const { way } = this
    if (!hidden) this.plan(goal, canBuy, x, z)
    else {
      this.route.length = 0
      if (way) this.route.push({ x, z }, way)
    }
    const ground = way ? way.y + 0.12 : 0.26
    let total = 0
    for (let i = 1; i < this.route.length; i++) total += Math.hypot(this.route[i].x - this.route[i - 1].x, this.route[i].z - this.route[i - 1].z)
    let walked = 0
    const flow = (this.time * SPEED) % GROUP
    for (let i = 1; i < this.route.length && total > (way ? 1 : 3); i++) {
      const from = this.route[i - 1]
      const to = this.route[i]
      const len = Math.hypot(to.x - from.x, to.z - from.z)
      if (len < 0.01) continue
      this.turn.setFromAxisAngle(this.up, Math.atan2(to.x - from.x, to.z - from.z))
      const first = Math.floor((walked - flow) / GROUP)
      for (let g = first; g * GROUP + flow < walked + len; g++) {
        for (let k = 0; k < 3 && n < MAX; k++) {
          const d = g * GROUP + flow + k * GAP
          if (d < walked || d >= walked + len) continue
          const t = (d - walked) / len
          const size = MathUtils.smoothstep(d, 0.8, 2.6) * MathUtils.smoothstep(total - d, 0, 1.5) * (1 + 0.12 * Math.sin(this.time * 6 - d))
          this.at.set(from.x + (to.x - from.x) * t, ground, from.z + (to.z - from.z) * t)
          this.mesh.setMatrixAt(n++, this.matrix.compose(this.at, this.turn, this.scale.setScalar(size)))
        }
      }
      walked += len
    }
    this.mesh.count = n
    this.mesh.visible = n > 0
    if (n) this.mesh.instanceMatrix.needsUpdate = true
  }
}
