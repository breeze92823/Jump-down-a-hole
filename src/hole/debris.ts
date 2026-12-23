import { Color, DynamicDrawUsage, Euler, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'
import type { Shard } from './layer'
import { SHARDS } from './layer'

const CAPACITY: Record<Shard, number> = { wedge: 36, splinter: 80, chunk: 56, leaf: 40 }
const GRAVITY = 20
const rnd = (a: number, b: number): number => a + Math.random() * (b - a)

interface Bit {
  life: number
  at: Vector3
  v: Vector3
  turn: Vector3 // Euler angles
  spin: Vector3
  size: Vector3
  drag: number
}

// Broken pieces: only for the eye, never in the physics. Every shard lives in a
// fixed pool; the oldest is reused when it runs out.
export class Debris {
  amount = 1 // from the quality settings
  private pools = new Map<Shard, { mesh: InstancedMesh; bits: Bit[]; next: number; live: boolean }>()
  private matrix = new Matrix4()
  private q = new Quaternion()
  private e = new Euler()
  private s = new Vector3()
  private tint = new Color()

  constructor(parent: Object3D, material: Material, shapes: Record<Shard, BufferGeometry>) {
    for (const kind of SHARDS) {
      const n = CAPACITY[kind]
      const mesh = new InstancedMesh(shapes[kind], material, n)
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.visible = false
      for (let i = 0; i < n; i++) mesh.setColorAt(i, this.tint.set('#fff'))
      parent.add(mesh)
      const bits = Array.from({ length: n }, () => ({ life: 0, at: new Vector3(), v: new Vector3(), turn: new Vector3(), spin: new Vector3(), size: new Vector3(), drag: 0 }))
      this.pools.set(kind, { mesh, bits, next: 0, live: false })
    }
  }

  // One shard; the caller fills in what differs from "thrown outward".
  throw(kind: Shard, x: number, y: number, z: number, color: string, vx: number, vy: number, vz: number, sx: number, sy = sx, sz = sx, yaw = Math.random() * 6.28): void {
    const pool = this.pools.get(kind)!
    const i = pool.next
    pool.next = (i + 1) % pool.bits.length
    const b = pool.bits[i]
    const wild = kind === 'wedge' ? 3.2 : 9
    b.life = rnd(1.1, 1.8)
    b.at.set(x, y, z)
    b.v.set(vx, vy, vz)
    b.turn.set(kind === 'wedge' ? 0 : Math.random() * 6, yaw, kind === 'wedge' ? 0 : Math.random() * 6)
    b.spin.set(rnd(-wild, wild), rnd(-wild, wild) * 0.4, rnd(-wild, wild))
    b.size.set(sx, sy, sz)
    b.drag = kind === 'leaf' ? 2.4 : 0.35
    pool.mesh.setColorAt(i, this.tint.set(color))
    pool.mesh.instanceColor!.needsUpdate = true
    pool.live = true
  }

  count(n: number): number {
    return n && Math.max(1, Math.round(n * this.amount))
  }

  clear(): void {
    for (const pool of this.pools.values()) {
      for (const b of pool.bits) b.life = 0
      pool.live = pool.mesh.visible = false
    }
  }

  update(dt: number): void {
    for (const pool of this.pools.values()) {
      if (!pool.live) continue
      let any = false
      for (let i = 0; i < pool.bits.length; i++) {
        const b = pool.bits[i]
        if (b.life > 0) {
          any = true
          b.life -= dt
          const slow = Math.exp(-b.drag * dt)
          b.v.multiplyScalar(slow)
          b.v.y -= GRAVITY * dt * (b.drag > 1 ? 0.35 : 1)
          b.at.addScaledVector(b.v, dt)
          b.turn.addScaledVector(b.spin, dt)
          this.s.copy(b.size).multiplyScalar(MathUtils.smoothstep(b.life, 0, 0.45))
        } else this.s.setScalar(0)
        pool.mesh.setMatrixAt(i, this.matrix.compose(b.at, this.q.setFromEuler(this.e.set(b.turn.x, b.turn.y, b.turn.z, 'YXZ')), this.s))
      }
      pool.live = pool.mesh.visible = any
      if (any) pool.mesh.instanceMatrix.needsUpdate = true
    }
  }
}
