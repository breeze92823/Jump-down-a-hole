import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'

const DRAWN = 150 // most coins on screen
const LOOSE = 72 // coins that burst out of things
const FLY = 0.42 // s from being caught to the player's pocket
const UP = new Vector3(0, 1, 0)

type State = 0 | 1 | 2 | 3 // gone, waiting, thrown, flying to the player
interface Coin {
  state: State
  at: Vector3
  v: Vector3
  from: Vector3
  t: number
}
const makeCoin = (): Coin => ({ state: 0, at: new Vector3(), v: new Vector3(), from: new Vector3(), t: 0 })

// Coins: the shaft's own (laid out once per dive, sorted by depth) and a pool
// for bursts. Both end by flying into the player.
export class Loot {
  magnet = 3.1 // m
  private mesh: InstancedMesh
  private laid: Coin[] = []
  private laidCount = 0
  private loose: Coin[] = Array.from({ length: LOOSE }, makeCoin)
  private next = 0
  private time = 0
  private matrix = new Matrix4()
  private q = new Quaternion()
  private size = new Vector3()

  constructor(parent: Object3D, material: Material, geometry: BufferGeometry) {
    this.mesh = new InstancedMesh(geometry, material, DRAWN)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
  }

  clear(): void {
    this.laidCount = 0
    for (const c of this.loose) c.state = 0
  }
  lay(x: number, y: number, z: number): void {
    const c = (this.laid[this.laidCount] ??= makeCoin())
    this.laidCount++
    c.state = 1
    c.at.set(x, y, z)
  }
  burst(x: number, y: number, z: number, n: number, spread: number, vy: number): void {
    for (let i = 0; i < n; i++) {
      const c = this.loose[this.next]
      this.next = (this.next + 1) % LOOSE
      const a = (i / n) * Math.PI * 2 + Math.random()
      c.state = 2
      c.t = 0.22 + Math.random() * 0.25
      c.at.set(x + Math.sin(a) * spread * 0.4, y + 0.3, z + Math.cos(a) * spread * 0.4)
      const v = 4 + Math.random() * 5
      c.v.set(Math.sin(a) * v, vy + 6 + Math.random() * 5, Math.cos(a) * v)
    }
  }
  // Everything still in the air comes home at once.
  gather(): number {
    let n = 0
    for (const c of this.loose) {
      if (c.state) n++
      c.state = 0
    }
    for (let i = 0; i < this.laidCount; i++) {
      if (this.laid[i].state === 3) n++
      if (this.laid[i].state === 3) this.laid[i].state = 0
    }
    return n
  }

  // Returns how many arrived this frame.
  update(dt: number, player: { x: number; y: number; z: number }, active: boolean, view: number): number {
    this.time += dt
    let got = 0
    let n = 0
    const px = player.x
    const py = player.y + 0.9
    const pz = player.z
    for (let list = 0; list < 2; list++) {
      const coins = list ? this.loose : this.laid
      const count = list ? LOOSE : this.laidCount
      for (let i = 0; i < count; i++) {
        const c = coins[i]
        if (!c.state) continue
        let size = 1
        if (c.state === 1) {
          if (c.at.y > py + 24 || c.at.y < py - view) continue
          if (active && Math.abs(c.at.y - py) < 4 && Math.hypot(c.at.x - px, c.at.y - py, c.at.z - pz) < this.magnet) {
            c.state = 3
            c.t = 0
            c.from.copy(c.at)
          }
        } else if (c.state === 2) {
          c.v.y -= 24 * dt
          c.at.addScaledVector(c.v, dt)
          c.t -= dt
          if (c.t <= 0) {
            c.state = 3
            c.t = 0
            c.from.copy(c.at)
          }
        }
        if (c.state === 3) {
          c.t += dt / FLY
          if (c.t >= 1) {
            c.state = 0
            got++
            continue
          }
          const k = c.t * c.t
          c.at.set(c.from.x + (px - c.from.x) * k, c.from.y + (py - c.from.y) * k + Math.sin(c.t * Math.PI) * 0.8, c.from.z + (pz - c.from.z) * k)
          size = 1.15 - c.t * 0.5
        }
        if (n >= DRAWN) continue
        this.q.setFromAxisAngle(UP, this.time * 3.2 + c.at.y * 0.35)
        this.mesh.setMatrixAt(n++, this.matrix.compose(c.at, this.q, this.size.setScalar(size)))
      }
    }
    this.mesh.count = n
    this.mesh.visible = n > 0
    if (n) this.mesh.instanceMatrix.needsUpdate = true
    return got
  }
}
