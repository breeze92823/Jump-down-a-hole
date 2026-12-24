import { CircleGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, TorusGeometry, Vector3 } from 'three'
import type { BufferGeometry, Material } from 'three'
import { neon } from '../propkit.js'
import { HOLE, RING } from '../hub/layout'
import { dropSeconds } from './economy'
import { WALL_HEIGHT } from './kit'
import type { LayerLook } from './layer'
import { Loot } from './loot'
import { buildCoin } from './rootHollow/models'
import { LAYER_LOOKS } from './themes'

// The drop past the layers a player has all the weights for (economy.ts wayFrom): their own
// walls, racing by, and a trail of coins. Nothing to hit and nothing solid: dive.ts holds the
// player off the walls. Every layer gets a whole number of wall pieces.

export const DROP_SPEED = 75 // m/s
const DRAWN = 9 // wall pieces below the player
const UP = new Vector3(0, 1, 0)
const SIDE = (Math.PI * 2) / RING.sides

interface Part {
  look: LayerLook
  first: number // wall piece it begins with
}

export class Shortcut {
  readonly group = new Group()
  readonly loot: Loot
  passed = -1 // layers it goes past
  private parts: Part[] = []
  private pieces = 0
  private walls = new Map<number, { a: InstancedMesh; b: InstancedMesh }>() // built once per layer
  private lip: InstancedMesh | null = null
  private ring: InstancedMesh
  private cap: Mesh
  private at = Number.NaN
  private matrix = new Matrix4()
  private q = new Quaternion()
  private p = new Vector3()
  private one = new Vector3(1, 1, 1)

  constructor(private material: Material) {
    this.loot = new Loot(this.group, material, buildCoin())
    this.ring = new InstancedMesh(new TorusGeometry(HOLE.apothem - 0.5, 0.28, 5, 48).rotateX(Math.PI / 2), neon('#ffe27a', 1.7), DRAWN + 3)
    this.ring.frustumCulled = false
    this.cap = new Mesh(new CircleGeometry(HOLE.rim + 2, RING.sides).rotateX(-Math.PI / 2), new MeshBasicMaterial({ side: DoubleSide }))
    this.group.add(this.ring, this.cap)
    this.group.visible = false
  }

  get length(): number {
    return this.pieces * WALL_HEIGHT
  }
  // Which of the old layers is at this depth.
  layerAt(depth: number): number {
    const piece = Math.floor(depth / WALL_HEIGHT)
    let i = 0
    while (i + 1 < this.parts.length && piece >= this.parts[i + 1].first) i++
    return i
  }
  // 0..1 through that layer.
  through(depth: number): number {
    const i = this.layerAt(depth)
    const from = this.parts[i].first
    return Math.min(1, Math.max(0, (depth / WALL_HEIGHT - from) / ((this.parts[i + 1]?.first ?? this.pieces) - from)))
  }

  private instanced(g: BufferGeometry, n: number): InstancedMesh {
    const m = new InstancedMesh(g, this.material, n)
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    m.frustumCulled = false
    m.receiveShadow = true
    m.count = 0
    m.visible = false
    this.group.add(m)
    return m
  }

  lay(passed: number, seed: number): void {
    if (passed !== this.passed) {
      this.passed = passed
      this.parts = []
      this.pieces = 0
      const each = passed ? (dropSeconds(passed) * DROP_SPEED) / passed / WALL_HEIGHT : 0
      for (let i = 0; i < passed; i++) {
        this.parts.push({ look: LAYER_LOOKS[i], first: this.pieces })
        this.pieces = Math.max(this.pieces + 1, Math.round((i + 1) * each))
      }
    }
    // A ribbon of coins to follow, wound another way every time.
    this.loot.clear()
    for (let d = 45, i = 0; d < this.length - 30; d += i % 6 ? 6 : 40, i++) {
      const a = (seed % 628) / 100 + Math.sin(d * 0.011) * 2.2
      const r = 5 + Math.sin(d * 0.023 + (seed % 7)) * 3
      this.loot.lay(Math.sin(a) * r, -d, Math.cos(a) * r)
    }
    this.at = Number.NaN
  }
  // Builds one layer's walls that are still missing, if any: a few ms each, best before the jump.
  buildOne(): boolean {
    const i = this.parts.findIndex((_, k) => !this.walls.has(k))
    if (i < 0) return false
    const { a, b, top } = this.parts[i].look.walls()
    this.walls.set(i, { a: this.instanced(a, DRAWN + 3), b: this.instanced(b, DRAWN + 3) })
    if (!i) this.lip = this.instanced(top, 1)
    this.at = Number.NaN
    return true
  }

  update(dt: number, y: number, player: { x: number; y: number; z: number }, active: boolean, view: number): number {
    if (!this.group.visible) return 0
    const piece = Math.max(0, Math.floor(-y / WALL_HEIGHT))
    if (piece !== this.at) this.fill(piece)
    return this.loot.update(dt, player, active, active ? view : 40)
  }

  private fill(piece: number): void {
    this.at = piece
    const counts = new Map<InstancedMesh, number>()
    const put = (m: InstancedMesh, i: number, side: number): void => {
      const n = counts.get(m) ?? 0
      m.setMatrixAt(n, this.matrix.compose(this.p.set(0, -i * WALL_HEIGHT, 0), this.q.setFromAxisAngle(UP, side * SIDE), this.one))
      counts.set(m, n + 1)
    }
    const from = Math.max(0, piece - 1)
    // Seen from the grass, a glimpse is enough.
    const to = Math.min(this.pieces, piece + Math.min(DRAWN, 3 + piece * 4))
    for (let i = from; i < to; i++) {
      const layer = this.layerAt(i * WALL_HEIGHT + 1)
      const w = this.walls.get(layer)
      if (i && this.parts[layer].first === i) put(this.ring, i, 0)
      if (!i && this.lip) put(this.lip, 0, 0)
      else if (w) put(i % 2 ? w.a : w.b, i, (i * 7) % RING.sides)
    }
    for (const m of [this.ring, this.lip, ...[...this.walls.values()].flatMap((w) => [w.a, w.b])]) {
      if (!m) continue
      m.count = counts.get(m) ?? 0
      m.visible = m.count > 0
      m.instanceMatrix.needsUpdate = true
    }
    this.cap.position.y = -to * WALL_HEIGHT
    if (this.parts.length) (this.cap.material as MeshBasicMaterial).color.set(this.parts[this.layerAt(to * WALL_HEIGHT - 1)].look.fog)
  }
}
