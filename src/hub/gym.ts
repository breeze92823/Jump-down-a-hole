import { CanvasTexture, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import type { Material, Object3D, Scene } from 'three'
import { PLAYER_DIMS, RIG_HEIGHT } from '../config.js'
import { cameraMood } from '../camera.js'
import { inputState } from '../input.js'
import { place, player } from '../player.js'
import { fontReady, label } from '../propkit.js'
import type { HubAudio } from './audio'
import type { Effects } from './effects'
import type { Offer } from './interaction'
import { LOCAL_PLOT, PLOT, PLOT_COUNT, plotAngle, plotToHub } from './layout'
import { buildBarbell } from './plots'
import type { ProgressHud } from './progressHud'
import type { Progress } from './progress'
import { cash } from './state'

const { clamp, lerp, smoothstep } = MathUtils
const REP = 1.35 // s per lift at the resting pace
const GRAB = 0.5 // s for the bar to travel between hooks and hands
const MAX_PACE = 2.2 // tapping speeds the lifts up to this
const REACH = 4.2 // m from the training spot
const PAD_REACH = 2.6
const FACING = Math.PI / 2 + plotAngle(LOCAL_PLOT) // toward the rack

// What hangs on the bar: a plate more for the first few weights, then one for every dozen.
const plates = (weight: number): number => Math.min(10, weight < 5 ? weight : 5 + Math.floor((weight - 5) / 40))

type Phase = 'idle' | 'walk' | 'grab' | 'lift'
interface Hand {
  bone: Object3D
  tip: Vector3 // in the bone's own space
}

const spot = plotToHub(LOCAL_PLOT, PLOT.trainSpot.x, PLOT.trainSpot.z)
const pad = plotToHub(LOCAL_PLOT, PLOT.upgradePad.x, PLOT.upgradePad.z)
const FLOOR = 0.13 // top of the mat

// Bar height over one rep: squat, drive, hold at the top, lower.
const pressAt = (t: number): number => (t < 0.24 ? 0 : t < 0.46 ? 1 - (1 - (t - 0.24) / 0.22) ** 3 : t < 0.62 ? 1 : 1 - smoothstep(t, 0.62, 0.92))
const dipAt = (t: number): number => (t < 0.24 ? Math.sin((t / 0.24) * Math.PI * 0.5) : t < 0.36 ? 1 - smoothstep(t, 0.24, 0.36) : t > 0.86 ? Math.sin(((t - 0.86) / 0.14) * Math.PI) * 0.22 : 0)

function textPlane(w: number, h: number, pxPerMetre: number): { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; ctx: CanvasRenderingContext2D; map: CanvasTexture } {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * pxPerMetre)
  canvas.height = Math.round(h * pxPerMetre)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  return { mesh, ctx, map }
}

// The local player's weight rack: walk up, lift, get tougher, buy more weight.
export class Gym {
  lift: { press: number; dip: number; strain: number } | null = null // pose for the animator
  walkSpeed = 0 // while walking to the spot
  private phase: Phase = 'idle'
  private t = 0
  private pace = 1
  private walkTime = 0
  private from = new Vector3()
  private reps = 0
  private hands: Hand[] = []

  private bar: Mesh
  private neighbours: { bar: Mesh; home: Vector3; level: number }[] = [] // index = plot - 1
  private barAway = 0 // 0 = on the hooks, 1 = in the hands
  private home = new Vector3()
  private homeTurn = new Quaternion().setFromEuler(new Euler(0, plotAngle(LOCAL_PLOT), 0))
  private held = new Vector3()
  private heldTurn = new Quaternion()
  private left = new Vector3()
  private right = new Vector3()
  private axis = new Vector3(0, 0, 1)
  private bend = 0 // bounce of the bar, spring
  private bendV = 0
  private pop = 1 // sign scale

  private board = textPlane(3.1, 1.78, 160)
  private boardKey = ''
  private floorText = textPlane(2.9, 1.2, 112)
  private marker = new Group()
  private time = 0

  constructor(scene: Scene, material: Material, private progress: Progress, private fx: Effects, private audio: HubAudio, private hud: ProgressHud) {
    const home = plotToHub(LOCAL_PLOT, PLOT.bar.x, PLOT.bar.z)
    this.home.set(home.x, PLOT.bar.y, home.z)
    this.bar = new Mesh(buildBarbell(plates(progress.weight)), material)
    this.bar.castShadow = true
    this.bar.frustumCulled = false

    // The other plots' bars: on their hooks, or with whoever is training there.
    const empty = buildBarbell(0)
    for (let i = 1; i < PLOT_COUNT; i++) {
      const bar = new Mesh(empty, material)
      const at = plotToHub(i, PLOT.bar.x, PLOT.bar.z)
      bar.position.set(at.x, PLOT.bar.y, at.z)
      bar.rotation.y = plotAngle(i)
      bar.castShadow = true
      this.neighbours.push({ bar, home: bar.position.clone(), level: 0 })
    }

    // Signs, in plot space.
    const local = new Group()
    local.rotation.y = plotAngle(LOCAL_PLOT)
    const tilt = new Group()
    tilt.position.set(PLOT.rack.x0 - 0.13, 4, PLOT.bar.z)
    tilt.rotation.z = -0.06
    this.board.mesh.rotation.y = -Math.PI / 2
    tilt.add(this.board.mesh)
    const floor = this.floorText.mesh
    floor.rotation.set(-Math.PI / 2, 0, -Math.PI / 2)
    floor.position.set(PLOT.trainSpot.x + 1.35, FLOOR + 0.03, PLOT.trainSpot.z)
    floor.material.opacity = 0
    const title = label('TRAIN HP!', 0.85, { font: '96px "Lilita One", Fredoka, sans-serif', outline: '#1d1512' })
    const arrow = label('▼', 0.8, { color: '#8dff5a', outline: '#1d1512' })
    title.position.y = 0.85
    this.marker.position.set(PLOT.bar.x, 5.3, PLOT.bar.z)
    this.marker.add(title, arrow)
    local.add(tilt, floor, this.marker)
    scene.add(this.bar, ...this.neighbours.map((n) => n.bar), local)

    this.drawFloor()
    this.drawBoard()
    fontReady.then(() => {
      this.boardKey = ''
      this.drawBoard()
      this.drawFloor()
    })
    progress.on((e) => {
      if (e.type === 'weight') this.newWeight()
      if (e.type === 'loaded') {
        this.bar.geometry.dispose()
        this.bar.geometry = buildBarbell(plates(progress.weight))
      }
    })

    // Any tap or click while lifting speeds it up.
    window.addEventListener('pointerdown', () => this.pump(), { capture: true })
  }

  get training(): boolean {
    return this.phase !== 'idle'
  }

  // Must be called while the avatar is still in its bind pose.
  setRig(nodes: Record<string, Object3D> | undefined): void {
    this.hands = []
    const unit = PLAYER_DIMS.height / RIG_HEIGHT
    for (const side of ['L', 'R']) {
      const forearm = nodes?.[`Arm${side}2`]
      const bone = forearm ?? nodes?.[`Arm${side}1`]
      if (!bone) continue
      const tip = bone.getWorldPosition(new Vector3())
      tip.y -= (forearm ? 1.05 : 2.2) * unit
      this.hands.push({ bone, tip: bone.worldToLocal(tip) })
    }
  }

  openUpgrades: () => void = () => {}

  // weight = their training weights; training = how high their press is and where they stand.
  neighbour(plot: number, weight: number, training?: { press: number; at: Vector3 }): void {
    const n = this.neighbours[plot - 1]
    const level = plates(weight)
    if (level !== n.level) {
      n.level = level
      n.bar.geometry = buildBarbell(level)
    }
    if (training) n.bar.position.set(training.at.x, training.at.y + 1.35 + training.press * 0.75, training.at.z)
    else n.bar.position.copy(n.home)
  }

  // --- What E does here (interaction.ts) ---------------------------------------
  offer(x: number, z: number): Offer | null {
    if (this.phase === 'lift') return { text: 'Lift faster!', enabled: true, x: spot.x, y: -0.1, z: spot.z, run: () => this.pump() }
    if (this.phase !== 'idle') return { text: '', enabled: false, x, y: 0, z, run: () => {} }
    if (Math.hypot(x - pad.x, z - pad.z) < PAD_REACH) {
      return { text: 'Upgrades', enabled: true, x: pad.x, y: 0.9, z: pad.z, run: this.openUpgrades }
    }
    if (Math.hypot(x - spot.x, z - spot.z) < REACH) return { text: 'Train', enabled: true, x: spot.x, y: 1.1, z: spot.z, run: () => this.start() }
    return null
  }

  private newWeight(): void {
    this.bar.geometry.dispose()
    this.bar.geometry = buildBarbell(plates(this.progress.weight))
    this.pop = 1.35
    this.bendV = -3
    this.audio.play('upgrade', 0.9)
    this.audio.play('clank', 0.7, 0.8)
    const { x, y, z } = this.bar.position
    this.fx.burst(x, y, z, '#ffd84a', 2)
    this.fx.burst(pad.x, 0.8, pad.z, '#8dff5a', 1.2)
    this.fx.kick(0.45)
    const now = this.progress.weightAt(this.progress.weight)
    this.hud.toast(`${now.lbs.toLocaleString('en-US')}lbs! +${now.hp.toLocaleString('en-US')} HP per rep`)
  }

  private start(): void {
    if (this.phase !== 'idle' || player.position.y < -0.5) return
    this.from.set(player.position.x, player.position.y, player.position.z)
    const d = Math.hypot(this.from.x - spot.x, this.from.z - spot.z)
    this.walkTime = Math.max(0.12, d / 6)
    this.walkSpeed = d > 0.3 ? 6 : 0
    this.phase = 'walk'
    this.t = 0
    this.reps = 0
    this.pace = 1
    player.held = true
  }

  private stop(): void {
    if (this.phase === 'idle') return
    if (this.barAway > 0.5) this.audio.play('clank', 0.5, 0.85)
    this.phase = 'idle'
    this.lift = null
    this.walkSpeed = 0
    player.held = false
  }

  private pump(): void {
    if (this.phase === 'lift') this.pace = Math.min(MAX_PACE, this.pace + 0.3)
  }

  update(dt: number): void {
    this.time += dt
    if (this.phase !== 'idle') {
      // Moving or jumping steps away; so does a respawn, which lets go of the player.
      const wantsOff = this.phase !== 'walk' && (Math.hypot(inputState.move.x, inputState.move.z) > 0.25 || inputState.jump)
      if (wantsOff || !player.held) this.stop()
      else this.train(dt)
    }
    this.moveBar(dt)
    this.signs(dt)
    cameraMood.train = this.phase === 'grab' || this.phase === 'lift' ? 1 : 0
  }

  private train(dt: number): void {
    const before = this.t
    if (this.phase === 'walk') {
      this.t += dt / this.walkTime
      const k = Math.min(1, this.t)
      place(lerp(this.from.x, spot.x, k), lerp(this.from.y, FLOOR, k), lerp(this.from.z, spot.z, k))
      const heading = this.walkSpeed && k < 0.75 ? Math.atan2(spot.x - this.from.x, spot.z - this.from.z) : FACING
      player.facing += Math.atan2(Math.sin(heading - player.facing), Math.cos(heading - player.facing)) * (1 - Math.exp(-16 * dt))
      if (k < 1) return
      this.phase = 'grab'
      this.t = 0
      this.walkSpeed = 0
      this.lift = { press: 0, dip: 0, strain: 0 }
      this.audio.play('clank', 0.4, 1.1)
      return
    }
    player.facing += Math.atan2(Math.sin(FACING - player.facing), Math.cos(FACING - player.facing)) * (1 - Math.exp(-16 * dt))
    const lift = this.lift!
    if (this.phase === 'grab') {
      this.t += dt / GRAB
      // Reaches up for the bar, then takes its weight.
      lift.press = 0.35 * Math.sin(Math.min(1, this.t) * Math.PI)
      lift.dip = smoothstep(this.t, 0.6, 1) * 0.35
      if (this.t < 1) return
      this.phase = 'lift'
      this.t = 0
      this.bendV = -4
      this.fx.dust(spot.x, FLOOR, spot.z, 5, 0.6, '#c9ccd8')
      return
    }

    this.pace += (1 - this.pace) * (1 - Math.exp(-0.9 * dt))
    this.t += (dt / REP) * this.pace
    if (before < 0.24 && this.t >= 0.24) {
      this.audio.play('heave', 0.5, 0.92 + this.pace * 0.12)
      this.bendV -= 3.2
      this.fx.dust(spot.x, FLOOR, spot.z, 4, 0.55, '#c9ccd8')
    }
    if (before < 0.46 && this.t >= 0.46) this.finishRep()
    if (before < 0.92 && this.t >= 0.92) {
      this.bendV -= 2.4
      this.audio.play('clank', 0.22, 1.3)
    }
    if (this.t >= 1) this.t -= 1
    lift.press = pressAt(this.t)
    lift.dip = Math.max(0, dipAt(this.t))
    lift.strain = this.t > 0.2 && this.t < 0.66 ? 0.5 + this.pace * 0.35 : 0.12
  }

  private finishRep(): void {
    const hp = this.progress.rep()
    if (!hp) this.hud.toast(this.progress.nextWeight ? 'This weight is too light for you now. Buy a heavier one!' : 'As tough as this layer can make you! Dive deeper.')
    this.reps++
    const big = this.reps % 10 === 0
    this.bendV += 3.6
    this.audio.play('rep', 0.55, 1 + ((this.reps - 1) % 10) * 0.05, 0)
    this.audio.play('clank', 0.3, 1.15)
    if (hp) this.hud.pop(`+${hp.toLocaleString('en-US')} HP`, spot.x, 3.1, spot.z, big)
    this.fx.sweat(spot.x, 1.75, spot.z, 5)
    for (let i = 0; i < 4; i++) this.fx.mote(spot.x, 0.4 + Math.random(), spot.z, '#ff7a6b', 1.4)
    if (big) {
      this.fx.burst(spot.x, 2.4, spot.z, '#ffd84a', 1.3)
      this.audio.play('Common', 0.5)
    }
    this.fx.kick(big ? 0.35 : 0.1)
  }

  // The bar goes where the hands really are, so it never leaves the grip.
  private moveBar(dt: number): void {
    const inHands = this.phase === 'grab' || this.phase === 'lift'
    this.barAway = clamp(this.barAway + (inHands ? dt : -dt) / GRAB, 0, 1)
    this.bendV += (-this.bend * 260 - this.bendV * 9) * dt
    this.bend = clamp(this.bend + this.bendV * dt, -0.2, 0.2)
    if (inHands && this.hands.length === 2) {
      const [l, r] = this.hands
      l.bone.updateWorldMatrix(true, false)
      r.bone.updateWorldMatrix(true, false)
      this.left.copy(l.tip).applyMatrix4(l.bone.matrixWorld)
      this.right.copy(r.tip).applyMatrix4(r.bone.matrixWorld)
      this.held.addVectors(this.left, this.right).multiplyScalar(0.5)
      this.heldTurn.setFromUnitVectors(this.axis, this.right.sub(this.left).normalize())
    }
    const k = smoothstep(this.barAway, 0, 1)
    this.bar.position.lerpVectors(this.home, this.held, k)
    this.bar.position.y += Math.sin(k * Math.PI) * 0.35 + this.bend * 0.35
    this.bar.quaternion.slerpQuaternions(this.homeTurn, this.heldTurn, k)
    this.bar.rotateX(this.bend * 0.25)
    this.bar.rotateZ(this.time * 0.6 * k) // the sleeves roll a little
  }

  private signs(dt: number): void {
    this.drawBoard()
    this.pop += (1 - this.pop) * (1 - Math.exp(-7 * dt))
    const breathe = this.progress.canUpgrade ? 1 + Math.sin(this.time * 5) * 0.012 : 1
    this.board.mesh.scale.setScalar(this.pop * breathe)
    const floor = this.floorText.mesh.material
    floor.opacity += ((this.phase === 'lift' ? 0.9 : 0) - floor.opacity) * (1 - Math.exp(-6 * dt))
    this.floorText.mesh.visible = floor.opacity > 0.01
    this.marker.visible = this.phase === 'idle' && player.renderPosition.y > -1
    this.marker.position.y = 5.35 + Math.sin(this.time * 3.2) * 0.14
  }

  private drawBoard(): void {
    const { progress } = this
    const next = progress.nextWeight
    const key = `${progress.weight}|${progress.canUpgrade}`
    if (key === this.boardKey) return
    this.boardKey = key
    const { ctx, map } = this.board
    const w = ctx.canvas.width
    const h = ctx.canvas.height
    const now = progress.weightAt(progress.weight)
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#d8d9e6'
    ctx.font = '600 44px Fredoka, sans-serif'
    ctx.fillText(next ? `Weight: ${now.lbs.toLocaleString('en-US')}lbs > ${next.lbs.toLocaleString('en-US')}lbs` : `Weight: ${now.lbs.toLocaleString('en-US')}lbs`, w / 2, h * 0.14, w - 24)
    ctx.beginPath()
    ctx.roundRect(w * 0.16, h * 0.27, w * 0.68, h * 0.4, 14)
    ctx.fillStyle = !next ? '#ffd84a' : progress.canUpgrade ? '#8dff6e' : '#8f9dc4'
    ctx.fill()
    ctx.lineWidth = 8
    ctx.strokeStyle = '#20222e'
    ctx.stroke()
    ctx.fillStyle = progress.canUpgrade ? '#1f5a1c' : '#2b3040'
    ctx.font = '78px "Lilita One", Fredoka, sans-serif'
    ctx.fillText(next ? cash(next.price) : 'MAX', w / 2, h * 0.48, w * 0.62)
    ctx.font = '56px "Lilita One", Fredoka, sans-serif'
    ctx.lineWidth = 12
    ctx.strokeStyle = '#1d1512'
    ctx.fillStyle = '#ffffff'
    const reps = `${(next ?? now).hp.toLocaleString('en-US')} HP/REP`
    ctx.strokeText(reps, w / 2, h * 0.84)
    ctx.fillText(reps, w / 2, h * 0.84)
    map.needsUpdate = true
  }

  private drawFloor(): void {
    const { ctx, map } = this.floorText
    const w = ctx.canvas.width
    ctx.clearRect(0, 0, w, ctx.canvas.height)
    ctx.font = '52px "Lilita One", Fredoka, sans-serif'
    ctx.fillStyle = '#e4e6ef'
    ctx.fillText('MOVE TO STOP', w / 2, 40)
    ctx.fillText('TRAINING', w / 2, 96)
    map.needsUpdate = true
  }
}
