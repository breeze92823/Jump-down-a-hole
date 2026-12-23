import { CanvasTexture, MathUtils, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import type { Object3D, Scene, Material } from 'three'
import { DEBRIS_GROUPS, RAPIER, world } from '../physics.js'
import { fontReady } from '../propkit.js'
import type { HubAudio } from './audio'
import { Billboards } from './billboards'
import { EGG_HEIGHT, EggPool } from './eggs'
import type { Effects } from './effects'
import { PLOT, PLOT_COUNT, STATION, STATIONS, plotAngle, plotToHub } from './layout'
import { PetHerd } from './pets'
import { EGG_KINDS, eggId, eggKind, petKind } from '../hole/catalog'
import { freeMoney } from '../hole/game'
import { FARM_CAPACITY, RARITY, cash, perSecond, petIncome, petName } from './state'
import type { Egg, EggId, HubState, Pet } from './state'
import type { PetView } from './pets'
import type { WildEgg } from '../hole/world'

// Draws what HubState says: the egg in the hand, eggs in stations, the burst
// and the pets. It never decides anything about the game.

const { clamp, smoothstep } = MathUtils
const REST_Y = STATION.height + 0.19 // top of a station plate
const TOSS = 0.22 // s from the hand to above the station
const CRACKS = [0.3, 0.52, 0.7, 0.84, 0.94] // progress at which the shell gives a bit more

interface EggView {
  plot: number
  station: number
  egg: EggId
  phase: 'toss' | 'drop' | 'sit'
  t: number
  at: Vector3 // station top
  from: Vector3
  y: number
  body: InstanceType<typeof RAPIER.RigidBody> | null
  landed: boolean
  crack: number // shown, eases to the stage's value
  stage: number
  squash: number
  squashV: number
  wave: number
  side: number
  moteIn: number
}

// --- Floating text: countdown digits, pet names, pad captions ----------------
const COLS = 4
const CELL_W = 512
const CELL_H = 128
const PET_CELLS = FARM_CAPACITY + 2 // new pets show their name before they walk off
const VISIT = 7 // s a new pet stays around when the farm has better ones
const CAPTIONS = [
  { text: 'UPGRADES', color: '#ffc545', w: 3.4, x: PLOT.upgradePad.x, y: 1.5, z: PLOT.upgradePad.z },
  { text: 'COLLECT', color: '#ffc545', w: 3, x: PLOT.collectorPad.x, y: 2.05, z: PLOT.collectorPad.z },
  { text: 'FREE MONEY EVERY', color: '#fff3b8', w: 2.7, x: PLOT.freeMoneyPad.x, y: 2.25, z: PLOT.freeMoneyPad.z },
  { text: '10 MINUTES!', color: '#fff3b8', w: 2.4, x: PLOT.freeMoneyPad.x, y: 1.82, z: PLOT.freeMoneyPad.z },
  { text: '$1K', color: '#8df046', w: 2.9, x: PLOT.freeMoneyPad.x, y: 1.3, z: PLOT.freeMoneyPad.z },
]
const MAX_SECONDS = Math.max(...EGG_KINDS.map((e) => e.seconds))
const AMOUNT = CAPTIONS.length - 1 // the one that grows with the player
const captionCell = (i: number): number => MAX_SECONDS + PET_CELLS + i

function textAtlas(): { map: CanvasTexture; rows: number; namePet(cell: number, pet: Pet): void; amount(text: string): void } {
  const named: (Pet | undefined)[] = []
  let free = ''
  const rows = Math.ceil((MAX_SECONDS + PET_CELLS + CAPTIONS.length) / COLS)
  const canvas = document.createElement('canvas')
  canvas.width = COLS * CELL_W
  canvas.height = rows * CELL_H
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const draw = (): void => {
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    const write = (cell: number, text: string, color: string, px: number, dy = 0): void => {
      const x = ((cell % COLS) + 0.5) * CELL_W
      const y = (Math.floor(cell / COLS) + 0.5) * CELL_H + dy
      ctx.font = `${px}px "Lilita One", Fredoka, sans-serif`
      ctx.lineWidth = px * 0.24
      ctx.strokeStyle = '#1d1512'
      ctx.strokeText(text, x, y, CELL_W - 28)
      ctx.fillStyle = color
      ctx.fillText(text, x, y, CELL_W - 28)
    }
    for (let i = 0; i < MAX_SECONDS; i++) write(i, `${i + 1}s`, '#ffffff', 96)
    named.forEach((pet, i) => {
      if (!pet) return
      write(MAX_SECONDS + i, petName(pet), RARITY[petKind(pet.id).rarity].color, 60, -25)
      write(MAX_SECONDS + i, perSecond(petIncome(pet)), '#8df046', 50, 32)
    })
    CAPTIONS.forEach((c, i) => write(captionCell(i), i === AMOUNT ? free : c.text, c.color, 92))
    map.needsUpdate = true
  }
  draw()
  fontReady.then(draw)
  return {
    map,
    rows,
    namePet(cell, pet) {
      named[cell] = pet
      draw()
    },
    amount(text) {
      if (text === free) return
      free = text
      draw()
    },
  }
}

export interface Holder {
  group: Object3D // the player, already placed for this frame
  arm?: Object3D // right forearm (or arm) bone
  camera: Object3D
  firstPerson: boolean
}

export class HatchingView {
  readonly eggs = new EggPool(96)
  wildLayer = 0 // whose eggs lie in the shaft
  // Set by gameplay.ts: the eggs in the shaft and the one on the player's back.
  wild: readonly WildEgg[] = []
  carried: Egg | null = null
  private cells: (PetView | null)[] = Array.from({ length: PET_CELLS }, () => null)
  private namePet: (cell: number, pet: Pet) => void
  private amount: (text: string) => void
  private herdOld = false // who earns may have changed
  private visits: { pet: Pet; left: number }[] = []
  private views: EggView[] = []
  private text: Billboards
  readonly herd: PetHerd
  private neighbours: PetHerd[] = [] // the other plots' pens, index = plot - 1
  // Eggs the other players hold or carry (remotes.ts).
  others: () => Iterable<{ id: EggId; at: Vector3; carried: boolean }> = () => []
  private plates: ReturnType<Effects['addGlow']>[][] = []
  private hand = new Vector3()
  private handEgg: EggId | null = null
  private handPop = 0
  private a = new Vector3()
  private b = new Vector3()
  private q = new Quaternion()
  private q2 = new Quaternion()
  private scale = new Vector3()
  private captions: { x: number; y: number; z: number; w: number; cell: number }[] = []
  private time = 0
  private listenX = 0
  private listenZ = 0

  constructor(
    scene: Scene,
    material: Material,
    private state: HubState,
    private fx: Effects,
    private audio: HubAudio,
    private setText: (id: string, text: string) => void,
  ) {
    const { map, rows, namePet, amount } = textAtlas()
    this.namePet = namePet
    this.amount = amount
    this.text = new Billboards(CAPTIONS.length * PLOT_COUNT + STATIONS.length * PLOT_COUNT + PET_CELLS, map, COLS, rows)
    scene.add(this.eggs.mesh, this.text.mesh)
    this.herd = new PetHerd(scene, material, (x, z, power) => {
      fx.dust(x, 0.05, z, 8, 0.8)
      this.heard('land', x, z, 0.8, 1.25)
      this.heard('pet', x, z, 0.8, 1.2 - power * 0.12)
    })

    for (let i = 1; i < PLOT_COUNT; i++) this.neighbours.push(new PetHerd(scene, material, () => {}, plotAngle(i)))
    for (let i = 0; i < PLOT_COUNT; i++) {
      this.plates.push(
        STATIONS.map((s) => {
          const p = plotToHub(i, s.x, s.z)
          return fx.addGlow(p.x, REST_Y + 0.25, p.z, 3, 2, '#ffb400', s.start === 'open' ? 0.75 : 0)
        }),
      )
      const pad = plotToHub(i, PLOT.freeMoneyPad.x, PLOT.freeMoneyPad.z)
      fx.addGlow(pad.x, 0.35, pad.z, 4.6, 2.4, '#7dff2a', 0.6)
      for (const side of [-2, 2]) {
        const lamp = plotToHub(i, PLOT.shop.x1, (PLOT.shop.z0 + PLOT.shop.z1) / 2 + side)
        fx.addGlow(lamp.x, PLOT.shop.eave - 0.72, lamp.z, 1.7, 1.7, '#e8ff70', 0.8)
      }
      CAPTIONS.forEach((c, k) => {
        const p = plotToHub(i, c.x, c.z)
        this.captions.push({ x: p.x, y: c.y, z: p.z, w: c.w, cell: captionCell(k) })
      })
    }

    state.on((e) => {
      if (e.type === 'placed') this.toss(e.plot, e.station, e.egg)
      else if (e.type === 'hatched') this.hatch(e.plot, e.station, e.egg, e.pet)
      else if (e.type === 'pets') this.herdOld = true
      else if (e.type === 'loaded') this.restore()
      else if (e.type === 'stations') this.stationSigns()
      else if (e.type === 'gone') this.clear(e.plot, e.station)
      else if (e.type === 'plot') this.neighbour(e.plot)
    })
  }

  private clear(plot: number, station: number): void {
    const i = this.views.findIndex((v) => v.plot === plot && v.station === station)
    if (i < 0) return
    const [v] = this.views.splice(i, 1)
    if (v.body) world.removeRigidBody(v.body)
    this.fx.burst(v.at.x, v.at.y + 0.7, v.at.z, RARITY[eggKind(v.egg).rarity].color, 1)
  }

  // Another player's pets, station signs and plates.
  private neighbour(plot: number): void {
    const other = this.state.other(plot)
    const herd = this.neighbours[plot - 1]
    const pets = other?.pets ?? []
    for (const v of [...herd.pets]) if (!pets.some((p) => p.n === v.pet.n && p.id === v.pet.id && p.stars === v.pet.stars)) herd.remove(v.pet)
    for (const p of pets) if (!herd.pets.some((v) => v.pet.n === p.n)) herd.spawn(p, null)
    STATIONS.forEach((s) => {
      const access = this.state.access(plot, s.id)
      this.setText(`p${plot}.station${s.id}`, access === 'open' ? (this.state.incubation(plot, s.id) ? 'HATCHING' : 'EMPTY') : access === 'buyable' ? '25 WINS' : 'LOCKED')
    })
  }

  // Volume falls with distance from the player.
  private heard(id: Parameters<HubAudio['play']>[0], x: number, z: number, volume: number, pitch = 1): void {
    this.audio.play(id, volume * clamp(1.15 - Math.hypot(x - this.listenX, z - this.listenZ) / 32, 0, 1), pitch)
  }

  private toss(plot: number, station: number, egg: EggId): void {
    const s = STATIONS[station]
    const p = plotToHub(plot, s.x, s.z)
    this.views.push({
      plot, station, egg, phase: 'toss', t: 0, at: new Vector3(p.x, REST_Y, p.z), from: plot === this.state.localPlot ? this.hand.clone() : new Vector3(p.x, REST_Y + 1.6, p.z), y: 0, body: null, landed: false,
      crack: 0, stage: 0, squash: 0, squashV: 0, wave: 0, side: 1, moteIn: 0,
    })
    if (plot === this.state.localPlot) this.setText(`station${station}`, 'HATCHING')
  }

  // The bounce is real physics: a body locked to the station's vertical axis.
  private drop(v: EggView, y: number): void {
    v.phase = 'drop'
    v.t = 0
    v.y = y
    const half = EGG_HEIGHT / 2
    v.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(v.at.x, y + half, v.at.z).lockRotations().enabledTranslations(false, true, false).setLinvel(0, -3, 0).setCcdEnabled(true),
    )
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.3, half, 0.3).setRestitution(0.42).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max).setCollisionGroups(DEBRIS_GROUPS),
      v.body,
    )
  }

  private welcome(pet: Pet, from: Vector3 | null): void {
    const view = this.herd.spawn(pet, from)
    const cell = Math.max(0, this.cells.indexOf(null))
    this.cells[cell] = view
    this.namePet(cell, pet)
  }
  private leave(pet: Pet, show = true): void {
    const at = this.herd.remove(pet)
    if (at && show) this.fx.burst(at.x, at.y + 0.6, at.z, '#8df046', 0.7)
    this.cells.forEach((c, i) => {
      if (c?.pet.n === pet.n) this.cells[i] = null
    })
  }
  // The pen shows those that earn, and new ones for a moment.
  private gather(dt: number): void {
    for (let i = this.visits.length - 1; i >= 0; i--) {
      if ((this.visits[i].left -= dt) > 0) continue
      this.visits.splice(i, 1)
      this.herdOld = true
    }
    if (!this.herdOld) return
    this.herdOld = false
    const stay = new Set([...this.state.farm.map((p) => p.n), ...this.visits.map((v) => v.pet.n)])
    for (const v of [...this.herd.pets]) if (!stay.has(v.pet.n)) this.leave(v.pet)
    for (const p of this.state.farm) if (!this.herd.pets.some((v) => v.pet.n === p.n)) this.welcome(p, null)
    // Merged ones have grown.
    this.herd.pets.forEach((v) => {
      const cell = this.cells.indexOf(v)
      const now = this.state.pets.find((p) => p.n === v.pet.n)
      if (!now || cell < 0 || v.shownStars === now.stars) return
      this.herd.refresh(v, now)
      this.namePet(cell, now)
    })
    this.farmSigns()
  }
  private farmSigns(): void {
    const { farm, rate } = this.state
    this.setText('farm', `FARM ${farm.length}/${FARM_CAPACITY}`)
    this.setText('rate', perSecond(rate))
  }
  private stationSigns(): void {
    const { localPlot, stationItem } = this.state
    STATIONS.forEach((s) => {
      const access = this.state.access(localPlot, s.id)
      this.setText(`station${s.id}`, access === 'open' ? (this.state.incubation(localPlot, s.id) ? 'HATCHING' : 'EMPTY') : access === 'buyable' && stationItem ? `${stationItem.wins} WINS` : 'LOCKED')
      // A bought one lights up.
      const glow = this.plates[localPlot][s.id]
      glow.strength = access === 'open' ? 0.75 : 0
    })
    this.amount(cash(freeMoney(this.state.save.layer)))
  }
  restoreNow(): void {
    this.restore()
  }
  private restore(): void {
    for (const v of this.views.splice(0)) if (v.body) world.removeRigidBody(v.body)
    this.visits.length = 0
    this.herdOld = true
    this.stationSigns()
    const plot = this.state.localPlot
    STATIONS.forEach(({ id: i }) => {
      const inc = this.state.incubation(plot, i)
      if (!inc) return
      this.toss(plot, i, inc.egg)
      const v = this.views[this.views.length - 1]
      v.phase = 'sit'
      v.landed = true
      v.y = v.at.y
    })
  }

  private hatch(plot: number, station: number, egg: EggId, pet: Pet): void {
    const i = this.views.findIndex((v) => v.plot === plot && v.station === station)
    if (i < 0) return
    const v = this.views[i]
    if (v.body) world.removeRigidBody(v.body)
    this.views.splice(i, 1)
    const { rarity } = petKind(pet.id)
    const { color, power } = RARITY[rarity]
    const { x, y, z } = v.at
    this.fx.burst(x, y + 0.7, z, color, power)
    this.fx.shatter(egg, x, y + 0.6, z, power)
    const near = clamp(1.3 - Math.hypot(x - this.listenX, z - this.listenZ) / 28, 0, 1)
    if (near > 0) this.fx.kick(near * (0.35 + power * 0.22))
    this.heard('hatch', x, z, 1, 1.15 - power * 0.12)
    this.heard(rarity, x, z, 0.75)
    this.welcome(pet, new Vector3(x, y, z))
    this.visits.push({ pet, left: VISIT })
    this.herdOld = true
    this.setText(`station${station}`, 'EMPTY')
  }

  update(dt: number, now: number, holder: Holder): void {
    this.time += dt
    this.listenX = holder.group.position.x
    this.listenZ = holder.group.position.z
    this.eggs.begin()
    this.text.begin()
    this.held(dt, holder)
    this.inTheHole(holder)
    for (const e of this.others()) {
      this.q.identity()
      this.eggs.add(e.id, e.at, this.q, this.scale.setScalar(0.5), 0, 0)
    }
    for (const v of this.views) this.egg(v, dt, now)
    this.eggs.commit()
    this.updatePlates(now)

    this.gather(dt)
    this.herd.update(dt)
    for (const h of this.neighbours) h.update(dt)
    for (const c of this.captions) {
      const d = Math.hypot(c.x - this.listenX, c.z - this.listenZ)
      const y = c.y + Math.sin(this.time * 1.8 + c.x) * 0.04
      this.text.add(c.x, y, c.z, c.w, c.w / 4, 1, 1, 1, clamp((46 - d) / 8, 0, 1), c.cell)
    }
    for (let cell = 0; cell < PET_CELLS; cell++) {
      const p = this.cells[cell]
      if (!p) continue
      const m = p.mesh.position
      const d = Math.hypot(m.x - this.listenX, m.z - this.listenZ)
      const fresh = 1 + 0.45 * (1 - smoothstep(p.age, 3, 4.5)) // bigger right after hatching
      const w = 2.5 * fresh * clamp(p.age * 3, 0, 1)
      this.text.add(m.x, m.y + p.size * 1.75 + 0.35 * fresh, m.z, w, w / 4, 1, 1, 1, clamp((40 - d) / 8, 0, 1), MAX_SECONDS + cell)
    }
    this.text.commit()
  }

  private inTheHole(h: Holder): void {
    const y = h.group.position.y
    for (const e of this.wild) {
      if (e.taken || e.y > y + 20 || e.y < y - 110) continue
      this.q.setFromAxisAngle(this.b.set(0, 0, 1), Math.sin(this.time * 2 + e.x) * 0.07)
      this.eggs.add(eggId(this.wildLayer, e.tier), this.a.set(e.x, e.y, e.z), this.q, this.scale.setScalar(1.15 * e.size), 0, 0)
    }
    if (!this.carried || h.firstPerson) return
    // On the back, wherever the body leans.
    h.group.getWorldQuaternion(this.q)
    this.a.set(0, 1.02, -0.42).applyQuaternion(this.q).add(h.group.position)
    this.eggs.add(this.carried.id, this.a, this.q, this.scale.setScalar(0.5), 0, 0)
  }

  private held(dt: number, h: Holder): void {
    const egg = this.state.heldEgg?.id ?? null
    if (egg !== this.handEgg) {
      this.handEgg = egg
      this.handPop = 0
    }
    // Where it is (also the start of a toss), even in the frame it leaves the hand.
    const facing = h.group.rotation.y
    if (h.firstPerson) {
      this.a.set(0.46, -0.5, -1.05).applyQuaternion(h.camera.quaternion)
      this.hand.copy(h.camera.position).add(this.a)
    } else {
      if (h.arm) h.arm.getWorldPosition(this.hand)
      else this.hand.copy(h.group.position).setY(h.group.position.y + 1)
      // On top of the outstretched hand: forward and out to the right.
      this.hand.x += Math.sin(facing) * 0.3 - Math.cos(facing) * 0.22
      this.hand.z += Math.cos(facing) * 0.3 + Math.sin(facing) * 0.22
      this.hand.y += 0.12
    }
    if (!egg) return
    this.handPop += dt
    const pop = 1 - Math.exp(-this.handPop * 9) * Math.cos(this.handPop * 18)
    this.q.setFromAxisAngle(this.b.set(0, 1, 0), facing)
    this.q.multiply(this.q2.setFromAxisAngle(this.b.set(0, 0, 1), Math.sin(this.time * 2.3) * 0.06))
    this.scale.setScalar((h.firstPerson ? 0.26 : 0.52) * Math.max(0.01, pop))
    this.eggs.add(egg, this.hand, this.q, this.scale, 0, 0)
  }

  private egg(v: EggView, dt: number, now: number): void {
    v.t += dt
    let size = 1
    if (v.phase === 'toss') {
      const k = clamp(v.t / TOSS, 0, 1)
      const top = v.at.y + 1.1
      this.a.lerpVectors(v.from, v.at, k)
      this.a.y = v.from.y + (top - v.from.y) * k + Math.sin(k * Math.PI) * 0.5
      size = 0.52 + 0.48 * k
      if (k >= 1) this.drop(v, top)
      this.q.identity()
      this.eggs.add(v.egg, this.a, this.q, this.scale.setScalar(size), 0, 0)
      return
    }
    if (v.phase === 'drop' && v.body) {
      const y = v.body.translation().y - EGG_HEIGHT / 2
      if (!v.landed && y < v.at.y + 0.06) {
        v.landed = true
        v.squashV = 5.5
        this.fx.dust(v.at.x, v.at.y, v.at.z, 14, 1)
        this.heard('place', v.at.x, v.at.z, 0.9)
      }
      v.y = y
      if (v.t > 1.3) {
        world.removeRigidBody(v.body)
        v.body = null
        v.phase = 'sit'
      }
    }
    if (v.phase === 'sit') v.y += (v.at.y - v.y) * (1 - Math.exp(-20 * dt))

    const inc = this.state.incubation(v.plot, v.station)
    if (!inc) return
    const left = inc.hatchAt - now
    const progress = clamp(1 - left / (inc.hatchAt - inc.placedAt), 0, 1)
    const { color, power } = RARITY[eggKind(v.egg).rarity]

    // Shell gives way in steps; each step kicks the egg.
    while (v.stage < CRACKS.length && progress > CRACKS[v.stage]) {
      v.stage++
      v.squashV += 3
      this.fx.chips(v.at.x, v.at.y + 0.8, v.at.z, '#fff4d8')
      this.heard('crack', v.at.x, v.at.z, 0.35 + v.stage * 0.1, 0.9 + v.stage * 0.06)
    }
    v.crack += ((v.stage / CRACKS.length) * 0.92 - v.crack) * (1 - Math.exp(-9 * dt))

    // Rocking comes in bursts that grow faster, stronger and closer together.
    v.wave += dt * (7 + 26 * progress * progress)
    const rest = 0.5 + 0.5 * Math.sin(this.time * (1.6 + progress * 2.4) + v.station)
    const calm = smoothstep(rest, 0.55 - progress * 0.75, 0.8 - progress * 0.6)
    const amp = v.landed ? (0.05 + 0.2 * progress * progress) * calm : 0
    const rock = Math.sin(v.wave)
    if (Math.sign(rock) !== v.side) {
      v.side = Math.sign(rock)
      if (amp > 0.045) this.heard('wobble', v.at.x, v.at.z, 0.12 + amp * 1.3, 0.85 + progress * 0.6)
    }

    // Spring for squash and stretch, plus the big breath right before bursting.
    v.squashV += (-v.squash * 260 - v.squashV * 11) * dt
    v.squash += v.squashV * dt
    const breath = 1 - smoothstep(left, 0, 0.45)
    const flash = breath * 0.95 + (v.stage ? 0.1 + 0.1 * Math.sin(this.time * (4 + progress * 10)) : 0) * progress
    const wide = 1 + v.squash * 0.7 + breath * 0.14
    this.scale.set(wide, 1 - v.squash + breath * 0.1, wide)
    this.q.setFromAxisAngle(this.b.set(0, 0, 1), rock * amp)
    this.q.multiply(this.q2.setFromAxisAngle(this.b.set(1, 0, 0), Math.sin(v.wave * 0.73) * amp * 0.5))
    this.a.set(v.at.x, v.y, v.at.z)
    this.eggs.add(v.egg, this.a, this.q, this.scale, v.crack, clamp(flash, 0, 1))

    v.moteIn -= dt * (1 + progress * 5) * power * this.fx.particleScale
    if (v.moteIn < 0) {
      v.moteIn = 0.42
      this.fx.mote(v.at.x, v.at.y + 0.1, v.at.z, color, power)
    }
    // Countdown, ticking with a small pop each second.
    const seconds = clamp(Math.ceil(left), 1, MAX_SECONDS)
    const tick = 1 + 0.22 * Math.pow(clamp(left - Math.floor(left), 0, 1), 6)
    const w = 2.9 * tick
    this.text.add(v.at.x, v.at.y + EGG_HEIGHT + 0.65, v.at.z, w, w / 4, 1, 1 - 0.55 * progress, 1 - 0.8 * progress, 1, seconds - 1)
  }

  private updatePlates(now: number): void {
    for (let i = 0; i < PLOT_COUNT; i++) {
      for (let k = 0; k < STATIONS.length; k++) {
        const g = this.plates[i][k]
        if (this.state.access(i, k) !== 'open') {
          g.strength = 0
          continue
        }
        const inc = this.state.incubation(i, k)
        if (inc) {
          const p = clamp((now - inc.placedAt) / (inc.hatchAt - inc.placedAt), 0, 1)
          const { color, power } = RARITY[eggKind(inc.egg).rarity]
          g.color.set(color)
          g.strength = 0.55 + p * 0.6
          g.w = 3 + p * power
          g.h = 2 + p * power * 1.3
        } else {
          g.color.set('#ffb400')
          g.strength = 0.75
          g.w = 3
          g.h = 2
        }
      }
    }
  }
}
