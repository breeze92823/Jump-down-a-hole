import { AdditiveBlending, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, IcosahedronGeometry, Quaternion, TorusGeometry, Vector3 } from 'three'
import type { Material, Object3D } from 'three'
import { petModel } from '../hub/petModels'
import { WORLDS } from './balance'

// The fight at the end of a world. The boss falls with the player, below them: it
// throws things up, then tires for a moment and comes close, open to a hit. Three
// hits win. dive.ts moves the player and pays; this is the boss itself.

const SHOTS = 14
export const BOSS = {
  below: 24, // m under the player while it fights...
  close: 11, // ...while it is open...
  dive: 3, // ...and when the player then dives at it
  guard: 5.2, // s of attacks
  open: 3.6, // s it stays open, longer after every lost fight
  reach: 5, // m, a hit
  hurt: 17, // % of a newcomer's health per shot
  shotSpeed: 30, // m/s up, on top of the fall
}
interface Shot {
  live: boolean
  at: Vector3
  v: Vector3
}
type Mood = 'enter' | 'guard' | 'open' | 'reel' | 'gone'

export class Boss {
  readonly group = new Group()
  readonly name: string
  mood: Mood = 'enter'
  hits = 0
  readonly at = new Vector3()
  private body: Mesh
  private halo: Mesh
  private shotMesh: InstancedMesh
  private shots: Shot[] = Array.from({ length: SHOTS }, () => ({ live: false, at: new Vector3(), v: new Vector3() }))
  private t = 0
  private time = 0
  private next = 0
  private volley = 0
  private drop = 60 // m below the player right now
  private size: number
  private matrix = new Matrix4()
  private q = new Quaternion()
  private s = new Vector3()

  constructor(parent: Object3D, material: Material, world: number, private tired: number, color: string) {
    this.name = WORLDS[world].boss.name
    this.size = 6.4 + world * 0.4
    this.body = new Mesh(petModel(`b${world}`), material)
    this.body.scale.setScalar(this.size)
    this.halo = new Mesh(new TorusGeometry(6.5, 0.35, 6, 32).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#8dff6a', transparent: true, blending: AdditiveBlending, depthWrite: false }))
    this.halo.visible = false
    this.shotMesh = new InstancedMesh(new IcosahedronGeometry(0.85, 1), new MeshBasicMaterial({ color }), SHOTS)
    this.shotMesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.shotMesh.frustumCulled = false
    this.shotMesh.count = 0
    this.group.add(this.body, this.halo, this.shotMesh)
    parent.add(this.group)
  }
  dispose(): void {
    this.group.removeFromParent()
    this.halo.geometry.dispose()
    this.shotMesh.geometry.dispose()
    this.shotMesh.dispose()
  }
  get open(): boolean {
    return this.mood === 'open'
  }

  private turn(mood: Mood): void {
    this.mood = mood
    this.t = 0
    this.next = 0.6
  }
  hit(): void {
    this.hits++
    for (const s of this.shots) s.live = false
    this.turn(this.hits >= 3 ? 'gone' : 'reel')
  }

  // Returns what happened: 'shoot' to hear it, 'open' when it tires, 'close' when it got its breath back.
  update(dt: number, p: Vector3, fall: number, standing: boolean, diving: boolean): 'shoot' | 'open' | 'close' | null {
    let news: 'shoot' | 'open' | 'close' | null = null
    this.t += dt
    this.time += dt
    const want = this.mood === 'open' ? (diving || this.tired >= 4 ? BOSS.dive : BOSS.close) : this.mood === 'gone' ? 90 : BOSS.below
    this.drop += (want - this.drop) * (1 - Math.exp(-(this.mood === 'open' ? 3.4 : 1.6) * dt))
    // It wanders, and when open it holds still enough to be aimed at.
    const r = this.mood === 'open' ? 5 : 8.5
    const a = this.time * (this.mood === 'open' ? 0.35 : 0.8)
    this.at.set(Math.sin(a) * r, p.y - this.drop, Math.cos(a) * r)
    if (this.mood === 'enter' && this.t > 2) this.turn('guard')
    else if (this.mood === 'reel' && this.t > 1.4) this.turn('guard')
    else if (this.mood === 'guard') {
      // Nobody is shot at while resting on a platform for the first moments.
      if (!standing && (this.next -= dt) <= 0) {
        this.next = Math.max(0.42, 0.95 - this.hits * 0.16)
        this.shoot(p, fall)
        news = 'shoot'
      }
      if (this.t > BOSS.guard && !standing) {
        this.turn('open')
        news = 'open'
      }
    } else if (this.mood === 'open' && this.t > BOSS.open + this.tired * 0.7) {
      this.turn('guard')
      news = 'close'
    }
    this.pose(p, dt)
    return news
  }

  // One at the player, then two to the sides, then a ring.
  private shoot(p: Vector3, fall: number): void {
    const kind = this.volley++ % 3
    const aim = Math.atan2(p.x - this.at.x, p.z - this.at.z)
    const n = kind === 0 ? 1 : kind === 1 ? 2 : 4 + this.hits
    const d = Math.hypot(p.x - this.at.x, p.z - this.at.z)
    for (let i = 0; i < n; i++) {
      const s = this.shots.find((x) => !x.live)
      if (!s) return
      s.live = true
      s.at.copy(this.at)
      const side = kind === 2 ? aim + (i / n) * Math.PI * 2 : aim + (kind === 1 ? (i ? 0.5 : -0.5) : 0)
      const reach = kind === 2 ? 9 : d
      const time = this.drop / BOSS.shotSpeed
      s.v.set((Math.sin(side) * reach) / time, BOSS.shotSpeed - fall, (Math.cos(side) * reach) / time)
    }
  }
  // The first shot that touches the player, used up.
  touched(p: Vector3): boolean {
    for (const s of this.shots) if (s.live && s.at.distanceTo(p) < 1.75) {
      s.live = false
      return true
    }
    return false
  }
  near(p: Vector3): boolean {
    return Math.hypot(p.x - this.at.x, p.z - this.at.z) < BOSS.reach && p.y - this.at.y < 6
  }

  private pose(p: Vector3, dt: number): void {
    const open = this.mood === 'open'
    const shake = this.mood === 'reel' || this.mood === 'gone' ? Math.sin(this.time * 50) * 0.3 : 0
    this.body.position.set(this.at.x + shake, this.at.y - this.size * 0.55, this.at.z)
    // Looks up at whoever is coming.
    this.body.rotation.set(-0.75 + (open ? 0.5 + Math.sin(this.time * 5) * 0.12 : 0), Math.atan2(p.x - this.at.x, p.z - this.at.z), open ? Math.sin(this.time * 7) * 0.12 : 0, 'YXZ')
    this.body.scale.setScalar(this.size * (1 + Math.sin(this.time * 3) * 0.025))
    this.halo.visible = open
    this.halo.position.copy(this.at).setY(this.at.y + 1)
    this.halo.scale.setScalar(1 + Math.sin(this.time * 9) * 0.08)
    let n = 0
    for (const s of this.shots) {
      if (!s.live) continue
      s.at.addScaledVector(s.v, dt)
      if (s.at.y > p.y + 14 || Math.hypot(s.at.x, s.at.z) > 24) {
        s.live = false
        continue
      }
      this.shotMesh.setMatrixAt(n++, this.matrix.compose(s.at, this.q, this.s.setScalar(1 + Math.sin(this.time * 20 + n) * 0.12)))
    }
    this.shotMesh.count = n
    this.shotMesh.visible = n > 0
    if (n) this.shotMesh.instanceMatrix.needsUpdate = true
  }
}
