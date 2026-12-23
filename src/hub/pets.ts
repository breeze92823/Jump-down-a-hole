import { Group, Mesh, Vector3 } from 'three'
import type { Material, Scene } from 'three'
import { petKind } from '../hole/catalog'
import { PET_AREA } from './layout'
import { petModel } from './petModels'
import { RARITY } from './state'
import type { Pet, Rarity } from './state'

const SIZE: Record<Rarity, number> = { Common: 0.85, Uncommon: 0.9, Rare: 1, Epic: 1.1, Legendary: 1.25, Mythic: 1.3, Secret: 1.3 }

const sizeOf = (p: Pet): number => SIZE[petKind(p.id).rarity] * Math.sqrt(p.size) * (1 + p.stars * 0.08)

export interface PetView {
  pet: Pet
  mesh: Mesh
  size: number
  mode: 'pop' | 'idle' | 'walk'
  t: number // s in this mode
  span: number // s this mode lasts
  age: number
  from: Vector3
  to: Vector3
  heading: number
  hop: number
  shownStars: number
}

const POP_TIME = 0.95
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

// Pets living on the local plot: they leap out of the egg, then idle and hop
// about in the pen. Purely visual; which pets exist is HubState's business.
export class PetHerd {
  readonly pets: PetView[] = []
  private group = new Group() // hidden as a whole while the player is deep down

  constructor(scene: Scene, private material: Material, private onLand: (x: number, z: number, power: number, first: boolean) => void, turn = 0) {
    this.group.rotation.y = turn // plot space, turned to that plot
    scene.add(this.group)
  }

  // from = the egg it leaps out of; without one it is already home.
  spawn(owned: Pet, from: Vector3 | null): PetView {
    const { id } = owned
    const home = new Vector3((Math.random() - 0.5) * 24, 0.05, PET_AREA.z0 + 2 + Math.random() * 8)
    const mesh = new Mesh(petModel(id), this.material)
    mesh.castShadow = true
    const size = sizeOf(owned)
    const pet: PetView = {
      pet: owned, mesh, size, mode: from ? 'pop' : 'idle', t: 0, span: from ? POP_TIME : Math.random() * 3, age: from ? 0 : 5,
      from: (from ?? home).clone(), to: from ? new Vector3(from.x * 0.8, 0.05, PET_AREA.z0 + 1.8) : home, heading: Math.PI, hop: 0, shownStars: owned.stars,
    }
    mesh.scale.setScalar(0.01)
    mesh.position.copy(pet.from)
    this.group.add(mesh)
    this.pets.push(pet)
    return pet
  }
  // It has a star more: bigger, and proud of it.
  refresh(v: PetView, now: Pet): void {
    v.pet = now
    v.shownStars = now.stars
    v.size = sizeOf(now)
    v.age = 0.5
  }
  remove(owned: Pet): Vector3 | null {
    const i = this.pets.findIndex((p) => p.pet.n === owned.n)
    if (i < 0) return null
    const [p] = this.pets.splice(i, 1)
    this.group.remove(p.mesh)
    return p.mesh.position
  }

  private next(p: PetView): void {
    p.t = 0
    p.from.copy(p.mesh.position)
    if (p.mode === 'walk' || Math.random() < 0.35) {
      p.mode = 'idle'
      p.span = 1.2 + Math.random() * 2.6
      return
    }
    // A nearby free spot; if all tries are crowded, stay put a while longer.
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2
      const d = 2 + Math.random() * 4
      const x = Math.min(PET_AREA.x1 - 1, Math.max(PET_AREA.x0 + 1, p.from.x + Math.sin(a) * d))
      const z = Math.min(PET_AREA.z1 - 1, Math.max(PET_AREA.z0 + 1, p.from.z + Math.cos(a) * d))
      if (this.pets.some((o) => o !== p && Math.hypot(o.to.x - x, o.to.z - z) < 2.2)) continue
      p.to.set(x, 0.05, z)
      const length = Math.hypot(x - p.from.x, z - p.from.z)
      if (length < 0.8) continue
      p.mode = 'walk'
      p.span = length / 1.9
      return
    }
    p.mode = 'idle'
    p.span = 1.5
  }

  update(dt: number): void {
    for (const p of this.pets) {
      p.t += dt
      p.age += dt
      const m = p.mesh
      let squash = 0 // + = flat, - = tall
      let y = 0.05
      if (p.mode === 'pop') {
        const k = clamp01(p.t / p.span)
        m.position.lerpVectors(p.from, p.to, k)
        y = p.from.y + (p.to.y - p.from.y) * k + Math.sin(k * Math.PI) * 2.6
        squash = -0.28 * Math.sin(k * Math.PI)
        m.rotation.y = Math.PI + (1 - k) * Math.PI * 2
        p.heading = Math.PI
        if (k >= 1) {
          this.onLand(p.to.x, p.to.z, RARITY[petKind(p.pet.id).rarity].power, true)
          p.mode = 'idle'
          p.t = 0
          p.span = 3.2
        }
      } else if (p.mode === 'walk') {
        const k = clamp01(p.t / p.span)
        m.position.lerpVectors(p.from, p.to, k * k * (3 - 2 * k))
        p.heading = Math.atan2(p.to.x - p.from.x, p.to.z - p.from.z)
        const beat = (p.t * 2.6) % 1
        y = 0.05 + Math.sin(beat * Math.PI) * 0.34 * p.size
        squash = beat < 0.15 || beat > 0.85 ? 0.13 : -0.08
        if (k >= 1) this.next(p)
      } else {
        // Landing bounce, two happy jumps when freshly hatched, then breathing.
        squash = 0.35 * Math.exp(-p.t * 7) * Math.cos(p.t * 22) + Math.sin(p.age * 2.4) * 0.03
        if (p.age < 3 && p.t > 0.5) y += Math.abs(Math.sin((p.t - 0.5) * 6)) * 0.45
        if (p.t > p.span) this.next(p)
      }
      const turn = Math.atan2(Math.sin(p.heading - m.rotation.y), Math.cos(p.heading - m.rotation.y))
      if (p.mode !== 'pop') m.rotation.y += turn * (1 - Math.exp(-8 * dt))
      p.hop += (squash - p.hop) * (1 - Math.exp(-24 * dt))
      const grow = p.age < 0.4 ? 0.25 + 0.75 * clamp01(p.age / 0.4) : 1
      const wide = p.size * grow * (1 + p.hop * 0.6)
      m.scale.set(wide, p.size * grow * (1 - p.hop), wide)
      m.position.y = y
      m.rotation.z = p.mode === 'idle' ? Math.sin(p.age * 1.7) * 0.04 : 0
    }
  }
}
