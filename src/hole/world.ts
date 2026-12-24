import { CircleGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import type { BufferGeometry, Material, Sprite } from 'three'
import { RAPIER, addFixed, world } from '../physics.js'
import { label, neon } from '../propkit.js'
import { HOLE, RING } from '../hub/layout'
import { DOOR, GLIMPSE, KIT, ROOM, WALL_HEIGHT } from './kit'
import type { Kind, KindRule } from './kit'
import type { LayerArt, LayerLook } from './layer'
import { SECTION, buildShaft, coinsOf, piecesOf } from './sections'
import type { Piece, Shaft } from './sections'
import { RELICS_FROM, landmarkSlot } from './catalog'
import { wildEggs } from './game'
import type { Loot } from './loot'
import { mulberry32 } from '../textures.js'

const TAU = Math.PI * 2
const RAD = Math.PI / 180
const SIDE = TAU / RING.sides
const UP = new Vector3(0, 1, 0)
const WALL_HALF = 60 // m of wall collider that follows the player
const BEHIND = 34 // m kept above the player
const NAME_ABOVE = 9 // m above the floor hangs the name of the next layer
const SOLID_AHEAD = 70 // m below the player that has colliders

type Collider = ReturnType<typeof addFixed>

export interface Item {
  kind: Kind
  rule: KindRule
  piece: Piece
  x: number // where it is now (its top, in the middle)
  y: number
  z: number
  yaw: number
  turn: Quaternion
  scale: number
  target: { x: number; z: number; r: number } | null // the red target, world space
  collider: Collider | null
  broken: boolean
  near: boolean // the near miss was already judged
  used: boolean // ring flown through, vine swung...
  timer: number // s until it falls apart, 0 = not touched yet
  wobble: number // s of shaking left
  phase: number
  show: number // 0..1, blinking things grow and shrink
  on: boolean // false while it is blinked away
  vx: number // m/s, of what it stands on, so that riders come along
  vy: number
  vz: number
}

// An egg on one of the platforms.
export interface WildEgg {
  on: Item
  x: number
  y: number
  z: number
  index: number // in game.ts wildEggs()
  tier: number
  size: number
  taken: boolean
}
const NESTS: ReadonlySet<Kind> = new Set<Kind>(['bowl', 'stump', 'trunk', 'sap', 'ledge', 'slab'])

const CAPACITY: Partial<Record<Kind, number>> = { rotten: 36, stump: 40, branch: 20, thorn: 30, ledge: 14, glowcap: 16, gate: 1, heart: 1, panel: 1, relic: 4, door: 4, switch: 6, sling: 10, portal: 10, ride: 6, orb: 8, field: 8, bowl: 18, trunk: 18 }
const BLINK_ON = 0.6 // share of its rhythm something blinking is there
const PUMP = 2.8 // s from one strike to the next
const MOVING: ReadonlySet<Kind> = new Set<Kind>(['beetle', 'moth', 'ring', 'orb', 'switch'])

interface Batch {
  meshes: InstancedMesh[]
  dirty: boolean
}

// One layer's shaft: walls, pieces and their colliders around the player.
// Everything is instanced and recycled; only colliders come and go.
export class ShaftWorld {
  readonly group = new Group()
  readonly items: Item[] = []
  readonly eggs: WildEgg[] = []
  readonly byCollider = new Map<number, Item>()
  shaft!: Shaft
  length: number
  view = 190 // m drawn below the player, from the quality settings
  room = new Vector3() // the doorway's floor
  roomYaw = 0
  readonly eyes = { at: new Vector3(), yaw: 0, open: 0 }
  private batches = new Map<Kind, Batch>()
  private targets: InstancedMesh
  private walls: Record<'top' | 'a' | 'b' | 'door', InstancedMesh>
  private rooms: Group[] = []
  private eyeGroup = new Group()
  private bestLine: Mesh
  private cap: Mesh
  private glimpse: { group: Group; name: Sprite } | null = null // of the layer below, through the floor
  private wallColliders: { x: number; z: number; collider: Collider }[] = []
  private wallAt = 0
  private roomColliders: Collider[] = []
  private windowAt = Number.NaN
  private time = 0
  private matrix = new Matrix4()
  private at = new Vector3()
  private size = new Vector3()
  private q = new Quaternion()

  constructor(readonly look: LayerLook, length: number, art: LayerArt, material: Material) {
    this.length = length
    const glow = neon('#ffffff', 1.7, { vertexColors: true })
    const instanced = (g: BufferGeometry, m: Material, n: number, shadow: boolean): InstancedMesh => {
      const mesh = new InstancedMesh(g, m, n)
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.count = 0
      mesh.castShadow = shadow
      mesh.receiveShadow = m === material
      this.group.add(mesh)
      return mesh
    }
    for (const kind of Object.keys(art.models) as Kind[]) {
      const { solid, glow: lit } = art.models[kind]
      const n = CAPACITY[kind] ?? 12
      const meshes: InstancedMesh[] = []
      if (solid) meshes.push(instanced(solid, material, n, kind !== 'glowcap' && kind !== 'panel' && kind !== 'gate'))
      if (lit) meshes.push(instanced(lit, glow, n, false))
      this.batches.set(kind, { meshes, dirty: true })
    }
    this.targets = instanced(art.target, new MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 44, false)
    this.walls = {
      top: instanced(art.walls.top, material, 1, false),
      a: instanced(art.walls.a, material, 8, false),
      b: instanced(art.walls.b, material, 8, false),
      door: instanced(art.walls.door, material, 1, false),
    }
    const pair = (model: { solid?: BufferGeometry; glow?: BufferGeometry }): Group => {
      const g = new Group()
      if (model.solid) {
        const m = new Mesh(model.solid, material)
        m.receiveShadow = true
        g.add(m)
      }
      if (model.glow) g.add(new Mesh(model.glow, glow))
      g.visible = false
      this.group.add(g)
      return g
    }
    this.rooms = art.rooms.map(pair)
    this.eyeGroup = pair(art.eyes)
    this.bestLine = new Mesh(art.bestLine, glow)
    this.group.add(this.bestLine)
    this.cap = new Mesh(new CircleGeometry(HOLE.rim + 2, RING.sides).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: look.fog, side: DoubleSide }))
    this.group.add(this.cap)
    if (look.glimpse) {
      const group = pair(look.glimpse.build())
      group.position.y = -length
      // Amber grown over the gaps: seen through, but solid.
      const amber = new Mesh(new CircleGeometry(HOLE.rim + 0.4, RING.sides).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: look.light, transparent: true, opacity: 0.16, depthWrite: false }))
      amber.position.y = -0.25
      const name = label(look.glimpse.name, 5, { color: look.glimpse.color, outline: '#2a160c' }) as Sprite
      name.position.y = NAME_ABOVE
      group.add(amber, name)
      this.glimpse = { group, name }
    }

    const half = HOLE.apothem * Math.tan(SIDE / 2) + 0.6
    this.wallAt = -0.6 - WALL_HALF
    for (let i = 0; i < RING.sides; i++) {
      const a = i * SIDE
      const [x, z] = [Math.sin(a) * (HOLE.apothem + 1), Math.cos(a) * (HOLE.apothem + 1)]
      this.wallColliders.push({ x, z, collider: addFixed(RAPIER.ColliderDesc.cuboid(half, WALL_HALF, 1), { x, y: this.wallAt, z }, this.q.setFromAxisAngle(UP, a)) })
    }
  }

  // Another layer is coming: gives everything back.
  dispose(): void {
    for (const it of this.items) this.dropCollider(it)
    for (const c of this.roomColliders) world!.removeCollider(c, false)
    for (const w of this.wallColliders) world!.removeCollider(w.collider, false)
    this.group.removeFromParent()
    this.glimpse?.name.material.map?.dispose()
    this.group.traverse((o) => {
      const m = o as Mesh
      if (!m.geometry) return
      m.geometry.dispose()
      ;(m as InstancedMesh).dispose?.()
    })
  }

  // --- A new dive ---------------------------------------------------------------
  // relics = the stories this player has not read yet. boss = an open shaft to fight in.
  rebuild(seed: number, mastery: number, loot: Loot, relics: number[] = [], boss = false): void {
    for (const it of this.items) this.dropCollider(it)
    this.items.length = 0
    this.byCollider.clear()
    this.shaft = buildShaft(this.look.index, this.look.sections, this.length, seed, boss ? 0 : mastery)
    loot.clear()
    const { level } = this.look.sections
    this.shaft.placed.forEach((p, i) => {
      // A fight needs room: every other section, and no closed floors.
      if (boss && i && (p.section === level || i % 2 || i === landmarkSlot(this.look.index))) return
      if (boss) p.difficulty = 0
      for (const piece of piecesOf(p)) this.addItem(piece)
      for (const c of coinsOf(p)) loot.lay(Math.sin(c.a * RAD) * c.r, -c.d, Math.cos(c.a * RAD) * c.r)
    })
    this.layEggs(seed)
    this.layRelics(seed, relics)
    this.addItem({ k: 'gate', a: 0, r: 0, d: this.length })
    this.placeRoom(loot)
    this.windowAt = Number.NaN
    for (const b of this.batches.values()) b.dirty = true
    this.eyes.yaw = ((seed >>> 5) % RING.sides) * SIDE
    const depth = this.look.eyesFrom + ((seed >>> 9) % 20)
    this.eyes.at.set(Math.sin(this.eyes.yaw) * (HOLE.apothem - 0.2), -depth, Math.cos(this.eyes.yaw) * (HOLE.apothem - 0.2))
    this.eyes.open = 0
    this.eyeGroup.position.copy(this.eyes.at)
    this.eyeGroup.rotation.y = this.eyes.yaw
    this.layWalls()
  }

  // Which eggs there are is a rule (game.ts wildEggs); on which platform of its section each lies is up to here.
  private layEggs(seed: number): void {
    this.eggs.length = 0
    const rand = mulberry32(seed ^ 0xe665)
    const taken = new Set<Item>()
    const walked = this.items.filter((it) => it.kind === 'beetle')
    wildEggs(this.look.index, seed).forEach((egg, index) => {
      const nests = this.items.filter((it) => NESTS.has(it.kind) && !taken.has(it) && !it.piece.fake && Math.floor(it.piece.d / SECTION) === egg.slot && !walked.some((b) => b.piece.a === it.piece.a && b.piece.d === it.piece.d))
      if (!nests.length) return
      const on = nests[Math.floor(rand() * nests.length)]
      taken.add(on)
      const at = on.target ?? on
      this.eggs.push({ on, x: at.x, y: on.y, z: at.z, index, tier: egg.tier, size: egg.size, taken: false })
    })
  }
  // One or two stories a dive, on quiet platforms.
  private layRelics(seed: number, relics: number[]): void {
    const rand = mulberry32(seed ^ 0x7e11c)
    for (const n of relics.slice(0, 2)) {
      const quiet = this.items.filter((it) => (it.kind === 'stump' || it.kind === 'trunk') && !it.piece.spin && !it.piece.bob && !it.piece.blink && !it.piece.fake && it.piece.d > 60 && !this.eggs.some((e) => e.on === it))
      if (!quiet.length) return
      const on = quiet[Math.floor(rand() * quiet.length)]
      const it = this.addItem({ k: 'relic', a: on.piece.a, r: on.piece.r + (on.kind === 'stump' ? 2.6 : 0), d: on.piece.d })
      it.timer = n - RELICS_FROM
    }
  }

  private addItem(piece: Piece): Item {
    const rule = KIT[piece.k]
    const a = piece.a * RAD
    const yaw = a + (piece.turn ?? 0) * RAD
    const phase = (this.items.length * 0.618) % 1
    const it: Item = {
      kind: piece.k, rule, piece, x: Math.sin(a) * piece.r, y: -piece.d, z: Math.cos(a) * piece.r, yaw, turn: new Quaternion(), scale: piece.s ?? 1,
      target: null, collider: null, broken: false, near: false, used: false, timer: 0, wobble: 0, phase: piece.beat !== undefined && piece.beat >= 0 ? piece.beat : phase, show: 1, on: true, vx: 0, vy: 0, vz: 0,
    }
    it.turn.setFromAxisAngle(UP, yaw)
    if (piece.tilt) it.turn.multiply(this.q.setFromAxisAngle(this.at.set(1, 0, 0), -piece.tilt * RAD))
    if (rule.target) {
      // Not always in the middle, like in the images: part of the skill is to look.
      const off = piece.k === 'stump' ? 1.2 : 0
      const b = phase * TAU
      const z = piece.k === 'trunk' ? -2.4 : 0
      it.target = { x: it.x + Math.sin(b) * off + Math.sin(yaw) * z, z: it.z + Math.cos(b) * off + Math.cos(yaw) * z, r: rule.target }
    }
    this.items.push(it)
    if (piece.to) this.addItem({ k: 'portal', a: piece.to[0], r: piece.to[1], d: piece.to[2] }).used = true // the way out
    return it
  }

  private placeRoom(loot: Loot): void {
    const { room } = this.shaft
    this.roomYaw = room.side * SIDE
    const r = HOLE.apothem
    this.room.set(Math.sin(this.roomYaw) * r, -room.top - DOOR.bottom, Math.cos(this.roomYaw) * r)
    this.rooms.forEach((g, i) => {
      g.visible = false
      if (i !== room.index) return
      g.position.copy(this.room)
      g.rotation.y = this.roomYaw
    })
    const p = this.addItem({ k: 'panel', a: this.roomYaw / RAD, r: r + 0.4, d: room.top + DOOR.top + 0.2 })
    p.near = true
    // A few coins point at the crack, more wait inside.
    for (let i = 0; i < 4; i++) loot.lay(Math.sin(this.roomYaw) * (r - 7 + i * 1.7), this.room.y + 6.4 - i * 0.9, Math.cos(this.roomYaw) * (r - 7 + i * 1.7))
    for (let i = 0; i < 14; i++) {
      const [lx, lz] = [((i % 5) - 2) * 1.5, 3 + Math.floor(i / 5) * 1.8]
      this.fromRoom(lx, 1 + (i % 2) * 0.3, lz, this.at)
      loot.lay(this.at.x, this.at.y, this.at.z)
    }
    for (const c of this.roomColliders) world!.removeCollider(c, false)
    this.roomColliders.length = 0
    this.q.setFromAxisAngle(UP, this.roomYaw)
    const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number): void => {
      this.fromRoom(x, y, z, this.at)
      this.roomColliders.push(addFixed(RAPIER.ColliderDesc.cuboid(hx, hy, hz), this.at, this.q))
    }
    const { half, depth, height } = ROOM
    const door = DOOR.bottom - DOOR.top
    box(0, -30, 1, 3.4, 30, 1) // the wall under and over the doorway
    box(0, door + 30, 1, 3.4, 30, 1)
    box(0, -0.5, 1 + depth / 2, half + 1, 0.5, depth / 2 + 1)
    box(0, height + 0.5, 1 + depth / 2, half + 1, 0.5, depth / 2 + 1)
    box(-half - 0.5, height / 2, 1 + depth / 2, 0.5, height / 2, depth / 2 + 1)
    box(half + 0.5, height / 2, 1 + depth / 2, 0.5, height / 2, depth / 2 + 1)
    box(0, height / 2, depth + 1.2, half, height / 2, 0.6)
  }
  // Room space (origin = the doorway's floor, z = into the wall) to world space.
  private fromRoom(x: number, y: number, z: number, out: Vector3): Vector3 {
    const [s, c] = [Math.sin(this.roomYaw), Math.cos(this.roomYaw)]
    return out.set(this.room.x + x * c + z * s, this.room.y + y, this.room.z - x * s + z * c)
  }
  inRoom(x: number, y: number, z: number): boolean {
    const dx = x - this.room.x
    const dz = z - this.room.z
    return Math.abs(y - this.room.y - 3) < 5 && dx * Math.sin(this.roomYaw) + dz * Math.cos(this.roomYaw) > 2.4
  }

  setBest(depth: number): void {
    this.bestLine.position.y = -depth
    this.bestLine.visible = depth > 12 && depth < this.length - 2
  }

  // --- Colliders --------------------------------------------------------------------
  private addCollider(it: Item): void {
    const s = it.rule.solid!
    const k = it.scale
    const desc = s.shape === 'disc' ? RAPIER.ColliderDesc.cylinder(s.y * k, s.x * k) : RAPIER.ColliderDesc.cuboid(s.x * k, s.y * k, s.z * k)
    this.middle(it)
    it.collider = addFixed(desc, { x: it.x + this.at.x, y: it.y + this.at.y, z: it.z + this.at.z }, it.turn)
    if (!it.on) it.collider.setEnabled(false)
    this.byCollider.set(it.collider.handle, it)
  }
  // From a piece's top to the middle of its collider, in `at`.
  private middle(it: Item): Vector3 {
    return this.at.set(0, -it.rule.solid!.y * it.scale, 0).applyQuaternion(it.turn)
  }
  private dropCollider(it: Item): void {
    if (!it.collider) return
    this.byCollider.delete(it.collider.handle)
    world!.removeCollider(it.collider, false)
    it.collider = null
  }
  // Called from inside a physics tick: the piece is gone from this moment on.
  break(it: Item): void {
    it.broken = true
    it.collider?.setEnabled(false)
    this.batches.get(it.kind)!.dirty = true
  }
  shake(it: Item, seconds: number): void {
    it.wobble = Math.max(it.wobble, seconds)
  }

  private inside(y: number, py: number, ahead: number): boolean {
    return y < py + BEHIND && y > py - ahead
  }

  // Out of sight and out of the way: nothing of it is solid. update() brings it back.
  sleep(): void {
    this.group.visible = false
    for (const it of this.items) this.dropCollider(it)
    for (const w of this.wallColliders) w.collider.setEnabled(false)
    this.wallTop = this.windowAt = Number.NaN
  }

  // --- Every frame ----------------------------------------------------------------------
  update(dt: number, py: number): void {
    this.time += dt
    if (!(Math.abs(py - this.windowAt) < 4)) {
      this.windowAt = py
      for (const it of this.items) {
        if (!it.rule.solid) continue
        const want = !it.broken && !it.piece.fake && this.inside(it.y, py, SOLID_AHEAD)
        if (want && !it.collider) this.addCollider(it)
        else if (!want && it.collider) this.dropCollider(it)
      }
      for (const b of this.batches.values()) b.dirty = true
      this.layWalls()
    }
    this.followWalls(py)
    for (const it of this.items) this.move(it, dt, py)
    for (const [kind, batch] of this.batches) if (batch.dirty && batch.meshes.length) this.fill(kind, batch, py)
    this.eyeGroup.visible = this.eyes.open > 0.02
    if (this.eyeGroup.visible) this.eyeGroup.scale.set(1, this.eyes.open, 1)
    // The name makes way before the player gets there.
    if (this.glimpse?.group.visible) this.glimpse.name.material.opacity = Math.min(1, Math.max(0, (py + this.length - NAME_ABOVE - 10) / 16))
  }

  private move(it: Item, dt: number, py: number): void {
    if (it.broken || !this.inside(it.y, py, this.reach(py))) return
    const { piece } = it
    const batch = this.batches.get(it.kind)!
    if (it.kind === 'beetle') {
      // Round and round its platform.
      const w = (piece.spin ? -1 : 1) * 0.75
      const a = this.time * w + it.phase * TAU + (piece.spin ? Math.PI : 0)
      const [cx, cz] = [Math.sin(piece.a * RAD) * piece.r, Math.cos(piece.a * RAD) * piece.r]
      const r = 3.1
      it.x = cx + Math.sin(a) * r
      it.z = cz + Math.cos(a) * r
      it.turn.setFromAxisAngle(UP, a + (w > 0 ? Math.PI / 2 : -Math.PI / 2))
      batch.dirty = true
    } else if (it.kind === 'moth') {
      const t = this.time + it.phase * 40
      const a = piece.a * RAD + Math.sin(t * 0.5) * 0.9
      const r = piece.r + Math.sin(t * 0.83) * 2.2
      it.x = Math.sin(a) * r
      it.z = Math.cos(a) * r
      it.y = -piece.d + Math.sin(t * 1.3) * 1.6
      it.turn.setFromAxisAngle(UP, t * 0.7)
      batch.dirty = true
    } else if (piece.spin || piece.bob || piece.pump) {
      this.travel(it, dt, batch)
    } else if (MOVING.has(it.kind)) batch.dirty = true
    if (piece.blink) {
      const t = (this.time / piece.blink + it.phase) % 1
      const on = t < BLINK_ON
      if (on !== it.on) {
        it.on = on
        it.collider?.setEnabled(on)
      }
      // Trembles before it goes.
      if (on && it.rule.solid && t > BLINK_ON - 0.55 / piece.blink) it.wobble = Math.max(it.wobble, 0.1)
      const show = it.show + Math.sign((on ? 1 : 0) - it.show) * dt * 7
      const next = Math.min(1, Math.max(0, show))
      if (next !== it.show) batch.dirty = true
      it.show = next
    }
    if (it.wobble > 0) {
      it.wobble -= dt
      batch.dirty = true
    }
  }

  // Round the shaft, up and down, or out of the wall and back.
  private travel(it: Item, dt: number, batch: Batch): void {
    const { piece } = it
    const [x0, y0, z0] = [it.x, it.y, it.z]
    const a = (piece.a + this.time * (piece.spin ?? 0)) * RAD
    let r = piece.r
    if (piece.pump) {
      // Slow to draw back, quick to strike.
      const t = (this.time / PUMP + it.phase) % 1
      r -= piece.pump * (t < 0.62 ? 0 : t < 0.72 ? ((t - 0.62) / 0.1) ** 2 : 1 - ((t - 0.72) / 0.28) ** 1.5)
    }
    it.x = Math.sin(a) * r
    it.z = Math.cos(a) * r
    if (piece.bob) it.y = -piece.d + Math.sin(this.time * 1.5 + it.phase * TAU) * piece.bob
    it.yaw = a + (piece.turn ?? 0) * RAD
    it.turn.setFromAxisAngle(UP, it.yaw)
    if (dt > 0) {
      it.vx = (it.x - x0) / dt
      it.vy = (it.y - y0) / dt
      it.vz = (it.z - z0) / dt
    }
    if (it.target) {
      it.target.x += it.x - x0
      it.target.z += it.z - z0
    }
    if (it.collider) {
      this.middle(it)
      it.collider.setTranslation({ x: it.x + this.at.x, y: it.y + this.at.y, z: it.z + this.at.z })
      if (piece.spin) it.collider.setRotation(it.turn)
    }
    batch.dirty = true
  }

  // From the grass only the first stretch can be seen; the rest is laid out on the
  // way down, always far ahead of the player. The dark cap hides the end.
  private reach(py: number): number {
    return Math.min(this.view, 36 + Math.max(0, -py) * 3.4)
  }

  private fill(kind: Kind, batch: Batch, py: number): void {
    batch.dirty = false
    let n = 0
    const max = batch.meshes[0].instanceMatrix.count
    for (const it of this.items) {
      if (it.kind !== kind || it.broken || n >= max || !this.inside(it.y, py, this.reach(py))) continue
      let y = it.y
      if (it.show <= 0.02) continue
      this.size.setScalar(it.scale * it.show)
      if (kind === 'moth' && !this.look.index) this.size.x *= Math.sin(this.time * 17 + it.phase * 9) * 0.45 + 0.6
      else if (kind === 'ring') {
        if (it.used) continue
        this.size.multiplyScalar(1 + Math.sin(this.time * 5 + it.phase * 9) * 0.05)
      } else if (kind === 'orb' || kind === 'switch') {
        if (it.used) continue
        this.size.multiplyScalar(1 + Math.sin(this.time * 4 + it.phase * 9) * 0.08)
      } else if (it.wobble > 0) {
        const k = Math.min(1, it.wobble * 3)
        if (kind === 'bowl' || kind === 'sling') {
          const s = Math.sin(it.wobble * 26) * 0.16 * k
          this.size.y *= 1 + s
          this.size.x *= 1 - s * 0.4
          this.size.z *= 1 - s * 0.4
        } else y += Math.sin(this.time * 70) * 0.09 * k
      }
      // Reflections shimmer for those who look closely.
      if (it.piece.fake) y += Math.sin(this.time * 9 + it.phase * 9) * 0.07
      this.matrix.compose(this.at.set(it.x, y, it.z), it.turn, this.size)
      for (const m of batch.meshes) m.setMatrixAt(n, this.matrix)
      n++
    }
    for (const m of batch.meshes) {
      m.count = n
      m.visible = n > 0
      m.instanceMatrix.needsUpdate = true
    }
    if (KIT[kind].target) this.layTargets(py)
  }

  private layTargets(py: number): void {
    let n = 0
    this.q.identity()
    for (const it of this.items) {
      if (!it.target || it.broken || it.show < 0.5 || it.piece.fake || n >= this.targets.instanceMatrix.count || !this.inside(it.y, py, this.reach(py))) continue
      this.matrix.compose(this.at.set(it.target.x, it.y + (it.kind === 'bowl' && this.look.index ? 0.55 : 0.07), it.target.z), this.q, this.size.setScalar(it.target.r))
      this.targets.setMatrixAt(n++, this.matrix)
    }
    this.targets.count = n
    this.targets.instanceMatrix.needsUpdate = true
  }

  private layWalls(): void {
    const py = Number.isNaN(this.windowAt) ? 0 : this.windowAt
    const door = Math.floor(this.shaft.room.top / WALL_HEIGHT)
    const from = Math.max(0, Math.floor((-py - BEHIND) / WALL_HEIGHT))
    const to = Math.min(Math.ceil(this.length / WALL_HEIGHT), Math.ceil((-py + this.reach(py)) / WALL_HEIGHT))
    const count = { top: 0, a: 0, b: 0, door: 0 }
    for (let i = from; i < to; i++) {
      const kind = i === 0 ? 'top' : i === door ? 'door' : i % 2 ? 'a' : 'b'
      const mesh = this.walls[kind]
      if (count[kind] >= mesh.instanceMatrix.count) continue
      const side = kind === 'door' ? this.shaft.room.side : kind === 'top' ? 0 : (i * 7 + (this.shaft.seed % 24)) % RING.sides
      this.matrix.compose(this.at.set(0, -i * WALL_HEIGHT, 0), this.q.setFromAxisAngle(UP, side * SIDE), this.size.set(1, 1, 1))
      mesh.setMatrixAt(count[kind]++, this.matrix)
    }
    for (const kind of ['top', 'a', 'b', 'door'] as const) {
      const mesh = this.walls[kind]
      mesh.count = count[kind]
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
    }
    const below = !!this.glimpse && to * WALL_HEIGHT >= this.length
    if (this.glimpse) this.glimpse.group.visible = below
    this.cap.position.y = (below ? -this.length - GLIMPSE : -to * WALL_HEIGHT) - 1.5
    this.rooms[this.shaft.room.index].visible = count.door > 0
  }

  // The solid wall is one short stretch that moves along: a collider as tall as
  // the shaft would be too long for the physics' precision.
  private wallTop = Number.NaN
  private followWalls(py: number): void {
    const want = Math.min(-0.6 - WALL_HALF, py)
    const openSide = Math.abs(py - this.room.y) < 45 ? this.shaft.room.side : -1
    const key = openSide
    if (Math.abs(want - this.wallAt) < WALL_HALF / 3 && this.wallTop === key) return
    this.wallAt = want
    this.wallTop = key
    this.wallColliders.forEach((w, i) => {
      w.collider.setTranslation({ x: w.x, y: want, z: w.z })
      w.collider.setEnabled(i !== openSide)
    })
  }

  // --- Questions the dive asks -----------------------------------------------------------
  // Horizontal distance from a point to the edge of a solid piece; negative = above it.
  edge(it: Item, x: number, z: number): number {
    const s = it.rule.solid!
    const dx = x - it.x
    const dz = z - it.z
    if (s.shape === 'disc') return Math.hypot(dx, dz) - s.x * it.scale
    const [sin, cos] = [Math.sin(it.yaw), Math.cos(it.yaw)]
    const lx = Math.abs(dx * cos - dz * sin) - s.x * it.scale
    const lz = Math.abs(dx * sin + dz * cos) - s.z * it.scale
    return Math.max(lx, lz) > 0 ? Math.hypot(Math.max(0, lx), Math.max(0, lz)) : Math.max(lx, lz)
  }

  // The next thing under the player: what the landing mark and the damage preview are about.
  below(x: number, y: number, z: number, reach: number): Item | null {
    let best: Item | null = null
    for (const it of this.items) {
      if (!it.collider || it.broken || it.y > y || it.y < y - reach || (best && it.y < best.y)) continue
      if (this.edge(it, x, z) < 0.35) best = it
    }
    return best
  }

}
