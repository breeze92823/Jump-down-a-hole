import { BoxGeometry, Color, CylinderGeometry, MathUtils, Mesh, MeshBasicMaterial, AdditiveBlending, DoubleSide, Vector3 } from 'three'
import type { Material, Scene } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SPAWN, SPAWN_FACING } from '../config.js'
import { cameraMood, getYaw, syncYawToPlayer } from '../camera.js'
import { inputState } from '../input.js'
import { place, player, resetPlayer, setDown } from '../player.js'
import type { HubAudio } from '../hub/audio'
import type { Effects } from '../hub/effects'
import type { Progress } from '../hub/progress'
import { depthText, eggLabel } from '../hub/state'
import type { Egg, HubState } from '../hub/state'
import { LAYERS } from './balance'
import { BOSS, Boss } from './boss'
import { RELICS_FROM, discoveriesIn, eggId, eggKind, landmarkSlot } from './catalog'
import { Debris } from './debris'
import { FALL, bounceSpeed, fallStep, speedAfterSmash, speedOf, terminalOf } from './fall'
import type { Velocity } from './fall'
import { bossTired, masteryOf, owns, teamHelp } from './game'
import type { DiveOutcome } from './game'
import type { DiveHud } from './hud'
import { DRAFT, FIELD, PORTAL_RADIUS, RING_RADIUS, THORN, VINE_LENGTH, WEDGES } from './kit'
import type { LayerLook } from './layer'
import { Loot } from './loot'
import { HoleMusic } from './music'
import { hideDeathScreen, showDeathScreen } from '../bloxity.js'
import { RUN, Run } from './run'
import type { Carried } from './run'
import { SECTION } from './sections'
import { DROP_SPEED, Shortcut } from './shortcut'
import { LAYER_LOOKS } from './themes'
import { TOOL } from './tools'
import { ShaftWorld } from './world'
import type { Item, WildEgg } from './world'

const { clamp, smoothstep } = MathUtils
const RAD = Math.PI / 180
const UP = new Vector3(0, 1, 0)
const START = 1.5 // m below the rim that counts as having jumped in
const BODY = 0.9 // m from the feet to the middle of the body
const DEATH_MOST = 20 // s: the death screen never holds a player longer
const KNOCKOUT = 1.05 // s from running out of health to the results
const CLEARED = 2.4 // s to enjoy the end of the layer
const PASSED = 1.1 // s in a floor on the long way before the next layer
const DROP_ROOM = 12 // m from the middle the drop allows
const FADE = 0.28 // s, matches .fade in hud.css
const NOTE = 2 ** (1 / 12)
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12] // semitones of a run of coins, up to an octave: higher gets shrill

const RISE = 1 // s on the rope back up
const EGG_REACH = 2 // m
const MAGNET = { base: 3.1, perLevel: 0.7 }
const CONTROL = 0.08 // per Air Control level
const ORB = { slow: 3.2, small: 6, shield: 7 } // s
const RIDE = { time: 3.4, speed: 27, turn: 1.5 } // s, m/s down, rad/s round

// drop = past the old layers, passed = through a layer's floor on the long way
type Phase = 'idle' | 'drop' | 'run' | 'passed' | 'out' | 'rise' | 'cleared' | 'results'
type Contact = 'stop' | 'pass' | 'bounce'
interface Swing {
  item: Item
  t: number
  dx: number
  dz: number
  from: { x: number; y: number; z: number }
}
// Carried along: by a creature, through a tunnel, on the grapple.
interface Trip {
  kind: 'ride' | 'portal' | 'grapple'
  t: number
  time: number
  from: Vector3
  to: Vector3
  item: Item | null
}

// A dive from the jump to the results. The rules are in run.ts and fall.ts, the
// shaft in world.ts; this ties them to the player, effects, sound and HUD.
export class Dive {
  phase: Phase = 'idle'
  abyss = 0 // 0..1, how much the depths have closed in
  private death: { respawn(): boolean } | null = null
  timeScale = 1 // below 1 for the instant after a hard hit
  readonly dark = new Color()
  world!: ShaftWorld
  loot!: Loot
  debris!: Debris
  view = 190 // m drawn below the player, from the quality settings
  boss: Boss | null = null
  readonly shortcut: Shortcut
  // What the layers of the long way brought so far.
  private legs: DiveOutcome[] = []
  private dropping = 0 // layer the drop is passing
  run: Run | null = null
  // Where to go next, for the guide's chevrons (Hub guide.ts).
  guide: { x: number; y: number; z: number } | null = null
  private music: HoleMusic
  private on: Item | null = null // what the player stands on
  private lastY = 0
  private t = 0 // s in the current phase
  private time = 0
  private freeze = 0
  private wind = 0
  private streak = 0 // coins in a row, for the rising notes
  private streakLeft = 0
  private swing: Swing | null = null
  private trip: Trip | null = null
  private chains: { it: Item; t: number }[] = [] // crystals about to go
  private meter = 0 // 0..1 heat or cold
  private meterWait = 0
  private slowLeft = 0 // s of slowed time
  private smallLeft = 0 // s of being tiny
  private shieldLeft = 0 // s nothing stings
  private bootsLeft = 0 // s of soft landings
  private toolIn = 0 // s until the tool works again
  private trail: Vector3[] = [] // where the player was, for time to take back
  private trailIn = 0
  private rewound = false
  private secretNear = false
  private rareLeft = 0
  private rareNext = 0
  private touchedAt = 0 // m, where something was last touched
  private breath = 1 // what is left of the brake
  private news = { distance: false, best: false, deep: false }
  private mark: Mesh
  private pillar: Mesh
  private rope: Mesh
  private eggNews = 0 // s until the 'one egg at a time' news may show again
  private shaft = { walk: 1, slide: null as { x: number; z: number } | null, carry: null as { x: number; y: number; z: number } | null, fall: this.fall.bind(this), touch: this.touch.bind(this) }

  private look!: LayerLook

  constructor(private scene: Scene, private material: Material, private progress: Progress, private hubState: HubState, private fx: Effects, private audio: HubAudio, private hud: DiveHud) {
    this.music = new HoleMusic(audio)
    this.shortcut = new Shortcut(material)
    scene.add(this.shortcut.group)
    // The green cross where the player will land
    const arm = (turn: number): BoxGeometry => new BoxGeometry(1.3, 0.03, 0.22).rotateY(turn) as BoxGeometry
    this.mark = new Mesh(mergeGeometries([arm(Math.PI / 4), arm(-Math.PI / 4)]), new MeshBasicMaterial({ color: '#7dff8a', depthTest: false, transparent: true }))
    this.mark.renderOrder = 4
    this.mark.visible = false
    this.pillar = new Mesh(new CylinderGeometry(1.7, 1.7, 9, 24, 1, true), new MeshBasicMaterial({ color: '#e8ff3a', transparent: true, opacity: 0.3, blending: AdditiveBlending, side: DoubleSide, depthWrite: false }))
    this.pillar.visible = false
    this.rope = new Mesh(new CylinderGeometry(0.07, 0.07, 60, 6).translate(0, 30, 0), new MeshBasicMaterial({ color: '#d9a866' }))
    this.rope.visible = false
    scene.add(this.mark, this.pillar, this.rope)
    hud.onEnd = () => this.end()
    hud.onClose = () => this.close()
    hud.onTool = () => this.useTool()
    this.prepare()
    // Another checkpoint, another save: another shaft. Never under the feet of someone falling.
    progress.session.game.on((e) => (e.type === 'start' || e.type === 'opened' || e.type === 'loaded') && this.refresh())
    progress.on((e) => {
      // Another weight can turn a layer into a shortcut.
      if (e.type === 'boss' || (e.type === 'weight' && this.shortcut.passed !== progress.way)) this.refresh()
    })
  }
  private stale = false
  private refresh(): void {
    if (this.phase !== 'idle' || player.position.y < -0.5) this.stale = true
    else this.prepare()
  }

  // Swaps the whole layer: models, walls, colours, music.
  private enter(index: number): void {
    if (this.look?.index === index) return
    this.world?.dispose()
    this.look = LAYER_LOOKS[index]
    const art = this.look.build()
    this.dark.set(this.look.fog)
    this.world = new ShaftWorld(this.look, LAYERS[index].shaft, art, this.material)
    this.debris = new Debris(this.world.group, this.material, art.shards)
    this.debris.amount = this.debrisAmount
    this.loot = new Loot(this.world.group, this.material, art.coin)
    this.scene.add(this.world.group)
    this.music.play(this.look)
  }
  private debrisAmount = 1
  set shards(amount: number) {
    this.debrisAmount = this.debris.amount = amount
  }

  get active(): boolean {
    return this.phase !== 'idle' && this.phase !== 'results'
  }
  get knockedOut(): boolean {
    return this.phase === 'out'
  }
  get falling(): boolean {
    return this.active && this.phase !== 'rise' && (this.phase === 'out' || this.phase === 'drop' || !!this.swing || !!this.trip || (!player.grounded && player.velocity.y < -4))
  }
  // -1 braking .. 0 .. 1 diving, for the avatar's pose
  get steep(): number {
    return inputState.brake ? -1 : inputState.dive ? 1 : 0
  }
  get health(): number {
    return this.run ? this.run.health / this.run.maxHealth : 1
  }

  // Lays out the next dive's shaft, so it is there before the jump.
  private prepare(): void {
    this.stale = false
    const { save } = this.progress
    const layer = this.progress.way
    this.build(layer, save.next, this.progress.facesBoss && layer === save.start)
    this.shortcut.lay(layer, save.next)
    this.shortcut.group.visible = layer > 0
    if (layer) this.world.sleep()
  }
  private build(layer: number, seed: number, boss: boolean): void {
    const { save } = this.progress
    this.enter(layer)
    this.dark.set(this.look.fog)
    const { from } = LAYERS[layer]
    const relics: number[] = []
    for (let i = RELICS_FROM; i < discoveriesIn(layer); i++) if (!save.found.includes(`${layer}.${i}`)) relics.push(i)
    this.world.group.visible = true
    this.world.rebuild(seed, save.clears[layer] ? 0.6 + masteryOf(save, layer) * 0.2 : save.reach[layer] * 0.6, this.loot, relics, boss)
    this.world.setBest(save.best >= from && save.layer === layer ? save.reach[layer] * this.world.length : 0)
    this.debris.clear()
  }

  private begin(): void {
    const { session, save } = this.progress
    const boss = this.progress.facesBoss
    const no = session.do({ do: 'dive', boss })
    if (no) console.warn('[dive]', no)
    if (this.hubState.selected >= 0) this.hubState.select(this.hubState.selected) // eggs in the hand stay in the bag
    this.legs = []
    player.shaft = this.shaft
    document.body.classList.add('in-hole')
    this.audio.play('whoosh', 0.8)
    this.startLayer(null)
    const { layer, passed } = save.dive!
    if (!passed) return this.greet()
    // Past everything that is trained for already.
    while (this.shortcut.buildOne());
    this.phase = 'drop'
    this.dropping = -1
    this.world.sleep()
    this.shortcut.loot.magnet = this.magnet * 1.4
    this.hud.news(layer === save.dive!.to ? 'Shortcut!' : `Shortcut to ${LAYERS[layer].name}!`, '#ffe27a')
  }
  // The start of a layer: the first one of a jump, or the next on the long way.
  private startLayer(above: Carried | null): void {
    const { save } = this.progress
    const { layer, to, seed, passed } = save.dive!
    const boss = save.dive!.boss && layer === to
    const run = (this.run = new Run(layer, save, seed, boss, passed, above))
    this.loot.magnet = this.magnet
    this.phase = 'run'
    this.t = 0
    this.on = null
    this.swing = this.trip = null
    this.streak = 0
    this.rareLeft = this.meter = this.slowLeft = this.smallLeft = this.shieldLeft = this.bootsLeft = this.toolIn = 0
    this.chains.length = this.trail.length = 0
    this.rewound = this.secretNear = false
    this.news.distance = this.news.best = this.news.deep = false
    this.lastY = this.touchedAt = player.position.y
    this.breath = 1
    this.hud.begin(run, LAYERS[layer].name, this.look, save, this.legs.reduce((n, l) => n + l.money, 0))
  }
  // What the player should know about this layer, once it can be seen.
  private greet(): void {
    const { save } = this.progress
    const run = this.run!
    const { layer } = run
    if (run.boss) {
      this.boss?.dispose()
      this.boss = new Boss(this.world.group, this.material, LAYERS[layer].world - 1, bossTired(save), this.look.light)
      this.hud.boss(this.boss.name, 0)
      this.hud.big(this.boss.name.toUpperCase())
      this.audio.play('growl', 1, 0.8)
    } else this.hud.news(`Bounty: ${run.bounty.text}`, '#ffd84a')
    const danger = this.progress.danger(layer)
    const { to } = save.dive!
    if (layer < to && !this.legs.length) this.hud.say(`The long way: no shortcut past ${LAYERS[layer].name} without its weights (${danger ? `${danger.have} of ${danger.of}` : 'trained'})`)
    else if (this.legs.length) this.hud.say('Resting does not heal on the long way')
    else if (save.dives < 2) this.hud.hint(save.dives ? 'fast' : 'steer')
    else if (save.reach[layer] === 0 && layer) this.hud.say(this.look.rules.hint)
    else if (danger) this.hud.say(`${danger.word}! Weights: ${danger.have} of ${danger.of} recommended`)
  }
  // Down here at once, at the top of the shaft, still falling.
  private arrive(): void {
    const p = player.position
    const r = Math.max(1, Math.hypot(p.x, p.z) / DROP_ROOM)
    player.facing = getYaw() - Math.PI // the camera keeps looking the same way
    player.held = false
    setDown(p.x / r, -3, p.z / r)
    player.velocity.y = -12
    this.lastY = this.touchedAt = -3
    this.world.group.visible = true
    this.hud.fade(false)
  }
  private dropped(dt: number): void {
    const p = player.position
    const { shortcut } = this
    const depth = -p.y
    const layer = shortcut.layerAt(depth)
    const look = LAYER_LOOKS[layer]
    if (layer !== this.dropping) {
      this.dropping = layer
      this.dark.set(look.fog)
      if (layer) {
        this.audio.play('whoosh', 0.6, 1 + layer * 0.02)
        this.fx.kick(0.25)
      }
    }
    this.hud.passing(LAYERS[layer].name, look.text, layer, shortcut.through(depth))
    this.rushing(dt)
    const left = (shortcut.length - depth) / DROP_SPEED
    if (left < FADE) this.hud.fade(true)
    if (left > 0) return
    shortcut.group.visible = false
    this.dark.set(this.look.fog)
    this.phase = 'run'
    this.t = 0
    this.arrive()
    this.hud.place(LAYERS[this.look.index].name, this.look.text)
    this.greet()
  }
  // Through the floor: this layer is paid, the next one begins with what is left of the health.
  private goOn(): void {
    const { session, save } = this.progress
    const run = this.run!
    const late = this.loot.gather()
    for (let i = 0; i < late; i++) run.coin()
    run.count('coins', late)
    session.last = null
    const no = session.do({ do: 'leg', ...run.report(false) })
    const result = session.last as DiveOutcome | null
    if (no || !result || !save.dive) {
      console.warn('[dive] no way on:', no)
      return this.finish(false)
    }
    this.legs.push(result)
    this.build(save.dive.layer, save.dive.seed, save.dive.boss && save.dive.layer === save.dive.to)
    this.arrive()
    this.startLayer(run.carried)
    this.greet()
  }
  private get magnet(): number {
    return MAGNET.base + MAGNET.perLevel * this.progress.lines.magnet
  }
  private get control(): number {
    return (1 + CONTROL * this.progress.lines.airControl) * (1 + teamHelp(this.progress.save, 'steer')) * (this.look.rules.steer ?? 1)
  }

  // --- Called by player.js inside a physics tick ---------------------------------
  private fall(dt: number, x: number, z: number, v: Velocity): void {
    if (this.phase === 'drop') {
      const { x: px, z: pz } = player.position
      const out = Math.max(0, Math.hypot(px, pz) - DROP_ROOM)
      const k = Math.min(1, dt * 5)
      v.y += (-DROP_SPEED - v.y) * k
      v.x += (x * FALL.steer * 1.3 - px * out * 0.6 - v.x) * k
      v.z += (z * FALL.steer * 1.3 - pz * out * 0.6 - v.z) * k
      return
    }
    let lift = 0
    const p = player.position
    for (const it of this.world.items) {
      if (it.kind !== 'draft' || p.y < it.y || p.y > it.y + DRAFT.height) continue
      const d = Math.hypot(p.x - it.x, p.z - it.z)
      if (d > DRAFT.radius) continue
      it.timer += dt
      const left = clamp((DRAFT.lasts - it.timer) * 2, 0, 1)
      lift = Math.max(lift, left * (1 - (d / DRAFT.radius) * 0.5) * (1 - (p.y - it.y) / DRAFT.height))
    }
    // Currents push, magnets pull, light rings hold and heavy ones drag.
    let weight = this.look.rules.fall ?? 1
    const { field } = this.look.rules
    if (field) for (const it of this.world.items) {
      if (it.kind !== 'field' || p.y < it.y - 1 || p.y > it.y + FIELD.height) continue
      const [dx, dz] = [it.x - p.x, it.z - p.z]
      const d = Math.hypot(dx, dz)
      if (d > FIELD.radius * (field === 'pull' ? 1.7 : 1)) continue
      if (field === 'light') weight *= 0.42
      else if (field === 'heavy') weight *= 1.45
      else if (field === 'pull' && d > 1) {
        v.x += (dx / d) * 34 * dt
        v.z += (dz / d) * 34 * dt
      } else if (field === 'current') {
        v.x += Math.sin(it.yaw) * 52 * dt
        v.z += Math.cos(it.yaw) * 52 * dt
      }
    }
    this.breath = clamp(this.breath + (inputState.brake ? -dt / FALL.breath : dt / FALL.breathBack), 0, 1)
    fallStep(v, dt, { x, z, drop: this.touchedAt - p.y, breath: this.breath, dive: inputState.dive, brake: inputState.brake, control: this.control }, speedOf(this.look.index) * weight, inputState.dive ? 0 : lift)
  }

  private touch(collider: { handle: number }, normalY: number, v: Velocity): Contact {
    const it = this.world.byCollider.get(collider.handle)
    if (!it || it.broken || !this.run) return 'stop'
    const impact = -v.y
    if (normalY > 0.45) this.touchedAt = player.position.y
    if (this.smallLeft > 0 && it.kind !== 'gate' && it.kind !== 'door' && normalY > 0.45 && !player.grounded && impact > 12) return 'pass' // slips through
    if (it.kind === 'panel') {
      this.smash(it, v)
      return 'pass'
    }
    if (normalY < 0.45) return 'stop'
    if (it.rule.break && impact >= it.rule.break) {
      v.y = -speedAfterSmash(impact, it.rule.break)
      this.smash(it, v)
      return 'pass'
    }
    if (it.kind === 'sling' && impact > 4) {
      this.sling(it, v)
      return 'bounce'
    }
    if (it.kind === 'bowl' && impact > 5) {
      this.bounce(it, impact)
      v.y = bounceSpeed(impact) * (this.look.rules.bounce ?? 1)
      // Off to where the player steers, or else toward the open middle: never on the spot.
      let [x, z] = [v.x, v.z]
      if (Math.hypot(x, z) < 3) [x, z] = [-it.x, -it.z]
      const d = Math.hypot(x, z) || 1
      v.x = (x / d) * FALL.toss
      v.z = (z / d) * FALL.toss
      return 'bounce'
    }
    if (impact > 5 && !player.grounded) this.land(it, impact)
    this.on = it
    return 'stop'
  }

  // --- What happens on the way down -------------------------------------------------
  private chain(points: number): void {
    this.run!.chain(points)
    this.hud.comboUp()
  }
  private count(what: 'smash' | 'coins' | 'near' | 'perfect' | 'ring' | 'stomp', n = 1): void {
    if (!this.run!.count(what, n)) return
    this.hud.news('BOUNTY DONE!', '#ffd84a')
    this.audio.play('goal', 0.7)
  }
  private get pitch(): number {
    return NOTE ** Math.min(11, this.run?.combo ?? 0)
  }

  private smash(it: Item, v: Velocity): void {
    const big = it.kind === 'stump' || it.kind === 'sap' || it.kind === 'panel'
    // Its neighbours go too, one after the other.
    const { chain } = this.look.rules
    if (chain && it.kind !== 'panel') for (const o of this.world.items) {
      if (o === it || o.broken || !o.collider || !(o.rule.break! > 0) || o.rule.break! > 20 || this.chains.some((c) => c.it === o)) continue
      const d = Math.hypot(o.x - it.x, o.y - it.y, o.z - it.z)
      if (d < chain) this.chains.push({ it: o, t: 0.05 + d * 0.022 })
    }
    if (big && it.kind !== 'panel') {
      const cost = this.run!.crash(-v.y + it.rule.break! * 0.4)
      if (cost) this.hud.damage(cost)
    }
    this.world.break(it)
    // An egg on it is knocked loose, into the arms of whoever broke through.
    for (const e of this.world.eggs) if (e.on === it && !e.taken) this.take(e)
    this.breakApart(it, v.y, big ? 1.25 : 1)
    this.chain(big ? 5 : 3)
    this.count('smash')
    this.loot.burst(it.x, it.y, it.z, it.rule.loot ?? 0, it.rule.solid!.x * 0.6, v.y * 0.8)
    const sound = (this.look.fractures[it.kind]?.sound ?? 'smash')
    this.audio.play(sound, big ? 0.95 : 0.75, 0.85 + (this.pitch - 1) * 0.35, 0.1)
    this.audio.play('splinters', 0.45, this.pitch)
    this.fx.kick(big ? 0.85 : 0.45)
    this.freeze = Math.max(this.freeze, big ? 0.085 : 0.045)
    if (it.kind === 'panel') this.hud.news('A hidden room!', '#ffd84a')
    else if (big) this.hud.pop('SMASH!', it.x, it.y, it.z, true)
  }

  // Pulled tight and let go: across the shaft.
  private sling(it: Item, v: Velocity): void {
    const p = player.position
    const d = Math.hypot(it.x, it.z) || 1
    v.x = (-it.x / d) * 27
    v.z = (-it.z / d) * 27
    v.y = 6
    this.world.shake(it, 0.7)
    this.chain(3)
    this.audio.play('bounce', 0.8, 1.35)
    this.audio.play('whoosh', 0.5, 1.4)
    this.fx.kick(0.35)
    this.hud.pop('WHOOSH!', p.x, p.y + 1, p.z, false)
  }

  // Shards that fill the piece's own shape, thrown apart and falling along.
  private breakApart(it: Item, vy: number, power: number): void {
    const f = this.look.fractures[it.kind]
    if (!f) return
    const s = it.rule.solid
    const r = (s?.x ?? 0.9) * it.scale
    const { debris } = this
    const fall = vy * 0.72
    const rnd = (a: number, b: number): number => a + Math.random() * (b - a)
    if (f.wedges) {
      for (let i = 0; i < WEDGES; i++) {
        const a = (i / WEDGES) * Math.PI * 2 + it.yaw
        const out = rnd(3, 7) * power
        debris.throw('wedge', it.x, it.y, it.z, f.wedges[i % f.wedges.length], Math.sin(a) * out, fall + rnd(1, 7), Math.cos(a) * out, r, Math.min(1.6, s!.y * 2), r, a)
      }
    }
    const [sin, cos] = [Math.sin(it.yaw), Math.cos(it.yaw)]
    const scatter = (kind: 'splinter' | 'chunk' | 'leaf', n: number, size: number): void => {
      for (let i = debris.count(n); i > 0; i--) {
        const lx = rnd(-1, 1) * r
        const lz = rnd(-1, 1) * (s?.z ?? 0.9) * it.scale
        const k = size * rnd(0.6, 1.4)
        const ly = it.kind === 'panel' ? rnd(-6, 0) : rnd(-1, 0.4)
        debris.throw(kind, it.x + lx * cos + lz * sin, it.y + ly, it.z - lx * sin + lz * cos, f.colors[Math.floor(Math.random() * f.colors.length)], rnd(-7, 7) * power, fall + rnd(-2, 9), rnd(-7, 7) * power, k, kind === 'splinter' ? k * rnd(1, 2) : k, k)
      }
    }
    scatter('splinter', f.splinters ?? 0, 1.3)
    scatter('chunk', f.chunks ?? 0, 0.9)
    scatter('leaf', f.leaves ?? 0, 1.1)
    this.fx.dust(it.x, it.y, it.z, 8, 1.6 + r * 0.25, f.dust)
  }

  private bounce(it: Item, impact: number): void {
    const p = player.position
    this.world.shake(it, 0.7)
    this.chain(2)
    this.breakApart(it, 4, 0.7)
    this.audio.play('bounce', 0.7, 0.9 + impact * 0.012)
    this.audio.play('leaves', 0.6)
    this.fx.kick(0.2)
    this.hud.pop('BOING!', p.x, p.y + 1, p.z, false)
  }

  private land(it: Item, speed: number): void {
    const run = this.run!
    const p = player.position
    if (it.kind === 'gate') return this.clear()
    const t = it.target
    const off = t ? Math.hypot(p.x - t.x, p.z - t.z) : Infinity
    const perfect = off < RUN.perfect && speed > run.softSpeed
    const centre = t ? clamp(1 - off / t.r, 0, 1) : 0.2
    const soft = it.kind === 'sap' || this.bootsLeft > 0
    const damage = run.land(soft ? Math.min(speed, run.softSpeed) : speed, centre, perfect)
    this.audio.play(it.kind === 'sap' ? 'sap' : 'land', 0.8, 1 - Math.min(0.3, speed * 0.01))
    this.fx.dust(p.x, p.y, p.z, 8 + speed * 0.3, 0.8 + speed * 0.03, '#e0c49c')
    this.world.shake(it, 0.25)
    if (perfect) {
      this.hud.big('PERFECT!')
      this.chain(8)
      this.count('perfect')
      this.audio.play('perfect', 0.9)
      this.fx.burst(p.x, p.y + 0.4, p.z, '#ffd84a', 2.2)
      this.fx.kick(0.6)
      this.freeze = 0.09
      this.loot.burst(p.x, p.y, p.z, 8, 2, 2)
    } else if (damage > 0) {
      this.hud.damage(damage)
      this.audio.play('hurt', 0.3 + damage * 0.012, 0.8)
      this.fx.kick(Math.min(1, 0.25 + damage * 0.018))
      if (run.dead) this.knockOut()
    }
  }

  private hurt(it: { x: number; y: number; z: number; rule?: Item['rule'] }, percent = it.rule?.hurt ?? 8): void {
    const run = this.run!
    if (this.shieldLeft > 0) return
    const damage = run.hurt(percent)
    if (!damage) return
    const p = player.position
    const v = player.velocity
    const [dx, dz] = [p.x - it.x, p.z - it.z]
    const d = Math.hypot(dx, dz) || 1
    const push = this.look.rules.touch ? -3 : 9 // silk holds on
    v.x = (dx / d) * push
    v.z = (dz / d) * push
    v.y *= this.look.rules.touch ? 0.25 : 0.45
    this.hud.damage(damage)
    this.audio.play('hurt', 0.85)
    this.fx.burst(p.x, p.y + BODY, p.z, '#ff4b63', 1.1)
    this.fx.kick(0.8)
    this.freeze = 0.06
    if (it.rule) this.breakApart(it as Item, v.y, 0.6)
    if (run.dead) this.knockOut()
  }

  private get firstEgg(): boolean {
    return !this.look.index && !this.hubState.pets.length && !this.hubState.hotbar.some(Boolean)
  }
  // Eggs within reach are picked up by themselves; one at a time, a better one is swapped in.
  private hatchery(dt: number): void {
    const p = player.position
    this.eggNews -= dt
    let near: WildEgg | null = null
    let nearest = 17
    for (const e of this.world.eggs) {
      if (e.taken || Math.abs(e.y - p.y) > 26) continue
      if (e.on.broken) {
        e.taken = true
        this.fx.burst(e.x, e.y + 0.5, e.z, '#ff9d45', 0.8)
        continue
      }
      const d = Math.hypot(e.x - p.x, e.z - p.z)
      if (d < EGG_REACH && p.y - e.y < 2.4 && e.y - p.y < 1.4) this.take(e)
      else if (Math.hypot(d, e.y - p.y) < nearest) {
        near = e
        nearest = Math.hypot(d, e.y - p.y)
      }
      this.fx.flare(e.x, e.y + 0.7, e.z, 3.4, '#ffb04a', 0.35 + Math.sin(this.time * 3 + e.x) * 0.1)
    }
    this.hud.nearEgg(near && eggLabel({ id: eggId(this.look.index, near.tier), size: near.size }), near)
  }
  private take(e: WildEgg): void {
    const run = this.run!
    const egg: Egg = { id: eggId(this.look.index, e.tier), size: e.size }
    const worth = (x: Egg): number => eggKind(x.id).tier * 10 + x.size
    if (run.egg && worth(egg) <= worth(run.egg)) {
      if (this.eggNews <= 0) this.hud.news('You can carry one egg', '#ffffff')
      this.eggNews = 4
      return
    }
    this.hud.news(run.egg ? `Swapped for ${eggLabel(egg)}!` : `${eggLabel(egg)}!`, '#ffb04a')
    e.taken = true
    run.egg = egg
    run.eggIndex = e.index
    this.hud.egg(egg)
    this.chain(3)
    this.fx.burst(e.x, e.y + 0.6, e.z, '#ffb04a', 1.4)
    this.audio.play('Uncommon', 0.6)
    if (this.firstEgg) this.hud.hint('home')
  }

  // n = its place in the layer's part of the Discovery Book (catalog.ts).
  private discover(n: number): void {
    const run = this.run!
    const id = `${this.look.index}.${n}`
    if (run.found.includes(id)) return
    run.found.push(id)
    if (this.progress.save.found.includes(id)) return
    const d = this.look.discoveries[n]
    this.hud.discovery(d.name, d.text)
    this.audio.play('discover', 0.7)
  }

  // --- Every frame ---------------------------------------------------------------------
  // dt is slowed by timeScale, real is not.
  update(dt: number, real: number): void {
    this.time += dt
    this.freeze = Math.max(0, this.freeze - real)
    this.timeScale = this.freeze > 0 ? 0.06 : this.slowLeft > 0 ? 0.45 : 1
    if (this.stale && this.phase === 'idle' && player.position.y > -0.5) this.prepare()
    const p = player.position
    if (this.phase === 'idle' && p.y < -START && !player.held) this.begin()
    this.t += real
    if (this.phase === 'run') {
      if (p.y > -START / 2) this.finish(true) // left through the respawn button
      else this.dive(dt)
    } else if (this.phase === 'drop') {
      if (p.y > -START / 2) this.finish(true)
      else this.dropped(dt)
    } else if (this.phase === 'passed') {
      if (this.t > PASSED - FADE) this.hud.fade(true)
      if (this.t > PASSED) this.goOn()
    } else if (this.phase === 'out') this.sink(dt)
    else if (this.phase === 'rise') this.climb(dt)
    else if (this.phase === 'cleared' && this.t > CLEARED) this.finish(false)
    this.lastY = p.y

    const y = player.renderPosition.y
    const depth = Math.max(0, -y)
    this.abyss = smoothstep(depth, 2, 30)
    this.world.view = this.view
    if (this.world.group.visible) this.world.update(dt, Math.min(0, y))
    if (this.phase === 'idle' && this.shortcut.group.visible) this.shortcut.buildOne()
    const paid = this.shortcut.update(dt, y, player.renderPosition, this.phase === 'drop', this.view)
    if (paid && this.run) this.collect(paid)
    this.debris.update(dt)
    this.lights(depth)
    const got = this.loot.update(dt, player.renderPosition, this.phase === 'run', this.world.view)
    if (got && this.run) this.collect(got)
    this.streakLeft -= dt
    if (this.streakLeft <= 0) this.streak = 0

    const speed = this.active ? Math.max(0, -player.velocity.y) : 0
    cameraMood.dive = this.falling ? 1 : 0
    cameraMood.rush = this.falling ? clamp((speed - 9) / (FALL.dive - 9), 0, 1) : 0
    document.body.classList.toggle('falling-down', this.phase === 'run' && !player.grounded)
    this.hud.tool(this.progress.save.tool, this.toolIn / this.cooldown)
    this.music.update(real, this.active || depth > 3 ? smoothstep(depth, 0, 12) : 0, speed, Math.min(1, (this.run?.combo ?? 0) / 16))
    this.preview()
    this.showWay()
    if (this.run && this.active && this.phase !== 'drop') this.hud.update(real, this.run, { standing: player.grounded && this.phase === 'run', best: this.progress.best, breath: this.breath, meter: this.look.rules.meter ? this.meter : -1 })
  }

  private dive(dt: number): void {
    const run = this.run!
    const p = player.position
    const standing = player.grounded && !this.swing && !this.trip
    run.fallTo(-p.y)
    if (run.update(dt, standing)) this.hud.news('Combo lost', '#ff9a8a')
    if (this.swing) this.swinging(dt)
    if (this.trip) this.travelling(dt)
    this.spells(dt, standing)
    if (this.boss) this.fight(dt)
    if (this.phase !== 'run') return
    if (!standing) this.on = null
    else this.breath = 1
    if (standing || this.swing || this.trip) this.touchedAt = p.y
    this.surface(dt)
    if (standing) this.free(dt)
    this.triggers()
    if (this.phase !== 'run') return
    this.places()
    this.hatchery(dt)
    this.rare(dt)
    if (!standing && !this.swing && !this.trip) this.rushing(dt)
    if (!this.news.best && this.progress.best > 5 && run.depth > this.progress.best) {
      this.news.best = true
      this.hud.news('Past your best!', '#7cf25c')
      this.audio.play('goal', 0.6)
      this.fx.burst(p.x, p.y, p.z, '#ffee3a', 1.6)
    }
    if (!this.news.deep && run.tooDeep) {
      this.news.deep = true
      this.hud.news('Danger zone! Resting no longer heals', '#ff7a5c')
      this.audio.play('growl', 0.5, 1.2)
    }
    if (!this.news.distance && run.left > 0 && run.reach > 0.5 && this.world.length - run.fallen < 125) {
      this.news.distance = true
      this.hud.news(`${depthText(run.left)} to ${LAYERS[this.look.index + 1]?.name ?? 'the end'}!`, this.look.glimpse?.color ?? '#ffd84a')
      this.audio.play('Rare', 0.5)
    }
  }

  // Nobody stays wedged between a platform's rim and the wall: a hand up.
  private wedged = 0
  private free(dt: number): void {
    const p = player.position
    const r = Math.hypot(p.x, p.z)
    const rim = r > 17.5 ? this.world.items.find((it) => it.collider && it.on && !it.broken && it.kind !== 'gate' && it.y - p.y > 0.12 && it.y - p.y < 1.6 && this.world.edge(it, p.x, p.z) < 1.6) : null
    this.wedged = rim ? this.wedged + dt : 0
    if (!rim || this.wedged < 0.3) return
    this.wedged = 0
    const [dx, dz] = [rim.x - p.x, rim.z - p.z]
    const d = Math.hypot(dx, dz) || 1
    setDown(p.x + (dx / d) * 1.9, rim.y + 0.3, p.z + (dz / d) * 1.9)
  }

  // Everything that lasts a while: orbs, tools, heat, crystals still to break.
  private spells(dt: number, standing: boolean): void {
    const run = this.run!
    const p = player.position
    const { meter } = this.look.rules
    for (let i = this.chains.length - 1; i >= 0; i--) {
      const c = this.chains[i]
      if ((c.t -= dt) > 0) continue
      this.chains.splice(i, 1)
      if (!c.it.broken) this.smash(c.it, { x: 0, y: -6, z: 0 })
    }
    // Time is slower for everything but the clock of the slowing itself.
    if (this.slowLeft > 0) this.slowLeft -= dt / this.timeScale
    this.toolIn = Math.max(0, this.toolIn - dt)
    this.shieldLeft -= dt
    if (this.smallLeft > 0 && (this.smallLeft -= dt) <= 0) this.audio.play('bounce', 0.4, 0.8)
    if (this.bootsLeft > 0 && (this.bootsLeft -= dt) <= 0) this.loot.magnet = this.magnet
    if (this.shieldLeft > 0 || this.bootsLeft > 0) this.fx.flare(p.x, p.y + BODY, p.z, 4.6, this.shieldLeft > 0 ? '#ffe08a' : '#8ad8ff', 0.5 + Math.sin(this.time * 9) * 0.15)
    if (meter) {
      const still = standing && Math.hypot(player.velocity.x, player.velocity.z) < 1
      const rising = meter.by === 'move' ? still || (!standing && this.breath < 0.6) : true
      this.meter = clamp(this.meter + (this.shieldLeft > 0 ? -dt * 0.6 : rising ? dt / meter.seconds : -dt / (meter.seconds * 0.35)), 0, 1)
      if (this.meter >= 1 && (this.meterWait -= dt) <= 0) {
        this.meterWait = 0.6
        this.hud.damage(run.burn(3))
        this.audio.play('hurt', 0.4, 1.3)
        if (run.dead) this.knockOut()
      }
    }
    // The way back in time, a few seconds of it.
    if (this.look.rules.rewind && !this.rewound && (this.trailIn -= dt) <= 0) {
      this.trailIn = 0.12
      this.trail.push(new Vector3(p.x, p.y, p.z))
      if (this.trail.length > 26) this.trail.shift()
    }
  }

  // --- Carried along ------------------------------------------------------------------
  private leave(kind: Trip['kind'], to: Vector3, time: number, item: Item | null): void {
    const p = player.position
    this.trip = { kind, t: 0, time, from: new Vector3(p.x, p.y, p.z), to, item }
    player.held = true
  }
  private travelling(dt: number): void {
    const { kind, from, to, time, item } = this.trip!
    const t = Math.min(1, (this.trip!.t += dt / time))
    if (kind === 'ride') {
      const it = item!
      const s = t * time
      const a = Math.atan2(from.x, from.z) + s * RIDE.turn
      const r = Math.min(11, Math.hypot(from.x, from.z) + s * 1.5)
      const y = from.y - RIDE.speed * Math.max(0, s - 0.25)
      place(Math.sin(a) * r, y, Math.cos(a) * r)
      player.facing = a + Math.PI / 2
      it.x = Math.sin(a) * r
      it.z = Math.cos(a) * r
      it.y = y + VINE_LENGTH + 0.9
      it.turn.setFromAxisAngle(UP, a + Math.PI / 2)
      this.world.shake(it, 0.05)
      this.fx.flare(it.x, y + 1, it.z, 6, this.look.light, 0.5)
      const floor = this.world.below(it.x, y, it.z, 9)
      if (t < 1 && !floor && !(inputState.jump && t > 0.2) && y > -this.world.length + 14) return
      it.used = it.broken = true
      this.world.break(it)
    } else {
      const k = kind === 'grapple' ? 1 - (1 - t) ** 2 : t
      place(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k)
      if (kind === 'portal') this.fx.flare(player.position.x, player.position.y + BODY, player.position.z, 5, this.look.light, 0.9)
      if (t < 1) return
    }
    this.trip = null
    inputState.jump = false
    player.held = false
    player.grounded = false
    player.velocity.x = player.velocity.z = 0
    player.velocity.y = kind === 'grapple' ? -3 : -9
    this.touchedAt = player.position.y
    if (kind === 'portal') {
      this.audio.play('whoosh', 0.7, 1.5)
      this.fx.burst(to.x, to.y + BODY, to.z, this.look.light, 1.2)
    }
  }

  // The button (or Q): what it does depends on the tool in the hand.
  private get cooldown(): number {
    return TOOL.cooldown * (owns(this.progress.save, 'Deep Breath') ? 0.7 : 1)
  }
  useTool(): void {
    const { tool } = this.progress.save
    if (this.phase !== 'run' || tool < 0 || this.toolIn > 0 || this.swing || this.trip) return
    const p = player.position
    const v = player.velocity
    if (tool === 0) {
      let best: Item | null = null
      for (const it of this.world.items) {
        if (it.broken || !it.on || it.piece.fake || !it.rule.solid || it.kind === 'panel' || it.kind === 'branch' || it.kind === 'rotten' || it.y > p.y - 3 || it.y < p.y - TOOL.grapple || Math.hypot(it.x - p.x, it.z - p.z) > 24) continue
        if (!best || it.y > best.y) best = it
      }
      if (!best) return this.hud.news('Nothing to hold on to', '#ffffff')
      const at = best.target ?? best
      this.leave('grapple', new Vector3(at.x, best.y + 0.6, at.z), Math.max(0.35, (p.y - best.y) / 48), null)
      this.audio.play('vine', 0.8, 1.3)
    } else if (tool === 1 || tool === 4) {
      v.y = tool === 1 ? 10 : 17
      player.grounded = false
      this.breath = 1
      this.touchedAt = p.y
      this.fx.burst(p.x, p.y, p.z, tool === 1 ? '#8adcff' : '#c08aff', 1.6)
      this.audio.play('bounce', 0.8, tool === 1 ? 1.1 : 0.7)
    } else if (tool === 2) {
      this.shieldLeft = TOOL.shield
      this.meter = 0
      this.audio.play('perfect', 0.5)
    } else if (tool === 3) {
      this.bootsLeft = TOOL.boots
      this.loot.magnet = this.magnet * 3.5
      this.audio.play('clank', 0.8, 1.2)
    } else {
      this.slowLeft = TOOL.slow
      this.audio.play('whoosh', 0.8, 0.5)
    }
    this.toolIn = this.cooldown
    this.fx.kick(0.25)
  }

  // --- The boss -------------------------------------------------------------------------
  private head = new Vector3()
  private fight(dt: number): void {
    const boss = this.boss!
    const run = this.run!
    const p = player.position
    this.head.set(p.x, p.y + BODY, p.z)
    const news = boss.update(dt, this.head, Math.max(0, -player.velocity.y), player.grounded, inputState.dive)
    if (news === 'shoot') this.audio.play('whoosh', 0.35, 1.8)
    if (news === 'open') {
      this.hud.say('It is tired. DIVE into it!')
      this.audio.play('goal', 0.7)
    }
    if (news === 'close') this.audio.play('growl', 0.7, 1.1)
    if (boss.mood === 'gone') return
    if (boss.touched(this.head)) this.hurt({ x: boss.at.x, y: p.y, z: boss.at.z }, BOSS.hurt)
    if (this.phase !== 'run' || !boss.open || !boss.near(this.head)) return
    boss.hit()
    run.hits = boss.hits
    this.hud.boss(boss.name, boss.hits)
    this.chain(12)
    this.hud.big(boss.hits >= 3 ? `${boss.name.toUpperCase()} GIVES UP!` : 'HIT!')
    this.fx.burst(boss.at.x, boss.at.y, boss.at.z, '#ffd84a', 3.4)
    this.fx.kick(1)
    this.freeze = 0.14
    this.audio.play('smashBig', 1, 0.8)
    this.audio.play(boss.hits >= 3 ? 'Legendary' : 'perfect', 0.9)
    this.loot.burst(p.x, p.y, p.z, 24, 3, player.velocity.y)
    player.velocity.y = 12
    this.touchedAt = p.y
    if (boss.hits < 3) return
    this.phase = 'cleared'
    this.t = 0
  }

  // What the ground under the feet does.
  private surface(dt: number): void {
    const it = this.on
    const s = it?.rule.surface
    this.shaft.walk = s === 'sticky' ? FALL.stickyWalk : 1
    this.shaft.slide = null
    this.shaft.carry = it && (it.piece.spin || it.piece.bob) && !it.broken ? { x: it.vx, y: it.vy, z: it.vz } : null
    if (it && !it.on) player.grounded = false // it blinked away
    if (s === 'slip' || (this.look.rules.slip && it && it.kind !== 'gate')) {
      const a = Math.atan2(it!.x, it!.z)
      const pull = s === 'slip' ? 15 : 3.5
      this.shaft.slide = { x: -Math.sin(a) * pull, z: -Math.cos(a) * pull }
    }
    for (const c of this.world.items) {
      if (c.rule.surface !== 'crumble' || c.broken) continue
      if (c === it && !c.timer) {
        c.timer = 0.75
        this.world.shake(c, 0.75)
        this.audio.play('crumble', 0.5)
      }
      if (c.timer > 0 && (c.timer -= dt) <= 0) {
        this.world.break(c)
        this.breakApart(c, 0, 0.6)
        this.audio.play('crumble', 0.8, 0.85)
      }
    }
  }

  private triggers(): void {
    const p = player.position
    const v = player.velocity
    const y = p.y + BODY
    const before = this.lastY + BODY
    const speed = Math.hypot(v.x, v.y, v.z)
    for (const it of this.world.items) {
      if (it.broken || it.used || Math.abs(it.y - y) > 14 || it.piece.fake) continue
      const crossed = before >= it.y && y < it.y
      const d = Math.hypot(p.x - it.x, p.z - it.z)
      switch (it.kind) {
        case 'ring':
          if (!crossed || d > RING_RADIUS + 0.3) break
          it.used = true
          this.chain(4)
          this.count('ring')
          this.audio.play('ring', 0.7, this.pitch, 0)
          this.fx.burst(it.x, it.y, it.z, '#ffd83a', 1.3)
          this.fx.kick(0.15)
          if (this.look.rules.meter?.by === 'ring') this.meter = Math.max(0, this.meter - 0.65)
          this.loot.burst(it.x, it.y, it.z, 4, 1.5, v.y * 0.8)
          break
        case 'moth':
          if (Math.hypot(d, it.y - y) > 1.9) break
          it.used = it.broken = true
          this.discover(5)
          this.chain(2)
          this.audio.play('pet', 0.6, this.pitch)
          this.fx.burst(it.x, it.y, it.z, '#ffe08a', 0.8)
          this.loot.burst(it.x, it.y, it.z, 3, 0.6, v.y * 0.8)
          break
        case 'beetle':
          if (Math.hypot(d, it.y + 0.6 - y) > 1.95) break
          if (v.y < -6 || (y > it.y + 1.2 && v.y < -2.5)) {
            it.broken = true
            this.discover(4)
            this.chain(4)
            this.count('smash')
            this.count('stomp')
            this.breakApart(it, v.y * 0.3, 1)
            this.loot.burst(it.x, it.y, it.z, it.rule.loot!, 0.8, 0)
            this.audio.play('squish', 0.8, 0.9 + (this.pitch - 1) * 0.3)
            this.fx.kick(0.3)
          } else this.hurt(it)
          break
        case 'vine':
          if (this.swing || this.trip || player.grounded || Math.hypot(d, it.y - VINE_LENGTH - y) > 2.3) break
          this.grab(it)
          break
        case 'ride':
          if (this.swing || this.trip || player.grounded || Math.hypot(d, it.y - VINE_LENGTH - y) > 2.8) break
          it.used = true
          this.leave('ride', new Vector3(), RIDE.time, it)
          this.chain(5)
          this.audio.play('pet', 0.9, 0.7)
          this.audio.play('whoosh', 0.7)
          this.hud.pop('HOLD ON!', p.x, p.y + 1, p.z, false)
          break
        case 'portal':
          if (this.swing || this.trip || Math.hypot(d, it.y - y) > PORTAL_RADIUS) break
          it.used = true
          {
            const [a, r, down] = it.piece.to!
            this.leave('portal', new Vector3(Math.sin(a * RAD) * (r - 2), -down, Math.cos(a * RAD) * (r - 2)), 0.75, null)
          }
          this.chain(4)
          this.audio.play('whoosh', 0.9, 1.2)
          this.loot.burst(p.x, p.y, p.z, 6, 1, 0)
          break
        case 'switch':
          if (Math.hypot(d, it.y - y) > 2.6) break
          it.used = true
          this.chain(3)
          this.audio.play('goal', 0.8, 1.2)
          this.fx.burst(it.x, it.y, it.z, '#7dff8a', 1.3)
          for (const o of this.world.items) {
            if (o.broken || o.y > it.y || o.y < it.y - SECTION || !(o.kind === 'door' || (o.kind === 'thorn' && o.piece.beat === -1))) continue
            this.world.break(o)
            if (o.kind === 'door') {
              this.breakApart(o, 0, 1.2)
              this.audio.play('smashBig', 0.6, 1.2)
              this.hud.news('The door is open!', '#7dff8a')
            }
          }
          break
        case 'orb':
          if (Math.hypot(d, it.y - y) > 2.4) break
          it.used = true
          this.orb(it)
          break
        case 'relic':
          if (Math.hypot(d, it.y + 1 - y) > 2.6) break
          it.used = true
          this.discover(RELICS_FROM + it.timer)
          this.chain(3)
          this.fx.burst(it.x, it.y + 1.5, it.z, '#ffe27a', 1.6)
          break
        case 'thorn': {
          if (!it.on || it.show < 0.6) break
          const gap = this.toThorn(it, p.x, y, p.z)
          if (gap < THORN.radius + (this.smallLeft > 0 ? 0.1 : 0.6)) this.hurt(it)
          else if (crossed && !it.near && gap < THORN.radius + 2.1 && speed > 13) this.nearMiss(it)
          break
        }
        default:
          if (!it.rule.solid || it.near || !(this.lastY >= it.y && p.y < it.y)) break
          it.near = true
          if (speed > 14 && it !== this.on && !it.rule.break) {
            const gap = this.world.edge(it, p.x, p.z)
            if (gap > 0 && gap < 1.9) this.nearMiss(it)
          }
      }
      if (this.phase !== 'run') return
    }
  }
  private orb(it: Item): void {
    const kind = this.look.rules.orb ?? 'shield'
    this.chain(3)
    this.audio.play('ring', 0.8, 0.8)
    this.fx.burst(it.x, it.y, it.z, '#ffffff', 1.4)
    if (kind === 'cool') this.meter = 0
    else if (kind === 'slow') this.slowLeft = ORB.slow
    else if (kind === 'small') this.smallLeft = ORB.small
    else this.shieldLeft = ORB.shield
    this.hud.news({ cool: 'Refreshed!', slow: 'Time slows down', small: 'You are tiny!', shield: 'Nothing can hurt you' }[kind], '#ffffff')
  }
  get layer(): number {
    return this.phase === 'drop' ? Math.max(0, this.dropping) : this.look.index
  }
  // The eggs that lie about where the player is.
  get eggs(): WildEgg[] {
    return this.world.group.visible ? this.world.eggs : []
  }
  // How big the avatar is drawn.
  get scale(): number {
    return this.smallLeft > 0 && this.active ? 0.45 : 1
  }
  private toThorn(it: Item, x: number, y: number, z: number): number {
    const [cos, sin] = [Math.cos(it.yaw), Math.sin(it.yaw)]
    const [dx, dz] = [x - it.x, z - it.z]
    const along = clamp(dx * cos - dz * sin, -THORN.half * it.scale, THORN.half * it.scale)
    return Math.hypot(dx - along * cos, y - it.y, dz + along * sin)
  }
  private nearMiss(it: Item): void {
    it.near = true
    this.chain(2)
    this.count('near')
    this.audio.play('near', 0.6, this.pitch ** 0.5)
    this.hud.near()
  }

  private grab(it: Item): void {
    const p = player.position
    const v = player.velocity
    it.used = true
    let [dx, dz] = [v.x, v.z]
    if (Math.hypot(dx, dz) < 3) [dx, dz] = [-it.x || 1, -it.z]
    const d = Math.hypot(dx, dz)
    this.swing = { item: it, t: 0, dx: dx / d, dz: dz / d, from: { x: p.x, y: p.y, z: p.z } }
    player.held = true
    this.chain(4)
    this.audio.play('vine', 0.7)
    this.audio.play('leaves', 0.5)
  }
  private swinging(dt: number): void {
    const s = this.swing!
    s.t = Math.min(1, s.t + dt / FALL.vineSwing)
    const angle = 1.15 * Math.sin(s.t * s.t * (3 - 2 * s.t) * (Math.PI / 2))
    const r = VINE_LENGTH + 1.6
    const x = s.item.x + s.dx * Math.sin(angle) * r
    const y = s.item.y - Math.cos(angle) * r
    const z = s.item.z + s.dz * Math.sin(angle) * r
    const k = smoothstep(s.t, 0, 0.22)
    place(s.from.x + (x - s.from.x) * k, s.from.y + (y - s.from.y) * k, s.from.z + (z - s.from.z) * k)
    player.facing = Math.atan2(s.dx, s.dz)
    if (s.t < 1 && !(inputState.jump && s.t > 0.35)) return
    this.swing = null
    inputState.jump = false
    player.held = false
    player.grounded = false
    player.velocity.x = s.dx * FALL.fling
    player.velocity.y = 6
    player.velocity.z = s.dz * FALL.fling
    this.audio.play('jump', 0.6, 1.2)
  }

  private places(): void {
    const { world: w, look } = this
    const p = player.position
    if (w.inRoom(p.x, p.y, p.z)) this.discover(w.shaft.room.index)
    const mark = landmarkSlot(look.index) * SECTION
    if (!this.boss && -p.y > mark - 2 && -p.y < mark + SECTION) this.discover(3)
    const secret = -w.shaft.room.top - p.y
    if (!this.secretNear && secret < 0 && secret > -45 && owns(this.progress.save, 'Treasure Sense')) {
      this.secretNear = true
      this.hud.news('A secret is near!', '#ffd84a')
      this.audio.play('Rare', 0.4)
    }
    // Something big opens its eyes, looks, and is gone.
    const e = w.eyes
    const d = p.y - e.at.y
    const awake = d < 30 && d > -5
    if (awake && e.open === 0) {
      this.audio.play('growl', 0.9)
      this.fx.kick(0.35)
    }
    if (awake && d < 14) this.discover(6)
    const blink = Math.sin(this.time * 2.1) > 0.965 ? 0.08 : 1
    e.open += ((awake ? blink : 0) - e.open) * 0.2
    if (!awake && e.open < 0.02) e.open = 0
  }

  // The rare event: golden moths lead the way down in a spiral.
  private rare(dt: number): void {
    const p = player.position
    const { shaft } = this.world
    if (shaft.rare >= 0 && !this.boss && -p.y > shaft.rare * SECTION) {
      shaft.rare = -1
      this.rareLeft = 11
      this.hud.big(this.look.rare)
      this.audio.play('Legendary', 0.8)
    }
    if (this.rareLeft <= 0) return
    this.rareLeft -= dt
    this.rareNext -= dt
    const a = this.time * 1.9
    this.fx.flare(Math.sin(a) * 5, p.y - 13, Math.cos(a) * 5, 5, '#ffd23a', 0.8)
    if (this.rareNext > 0 || -p.y > this.world.length - 40) return
    this.rareNext = 0.07
    this.loot.lay(Math.sin(a) * 5, p.y - 26, Math.cos(a) * 5)
    this.fx.drift(Math.sin(a) * 5, p.y - 20, Math.cos(a) * 5, '#ffe27a', 0.5)
  }

  private rushing(dt: number): void {
    const p = player.position
    const speed = -player.velocity.y
    this.wind += dt * clamp((speed - 6) * 2.4, 0, 70)
    while (this.wind >= 1) {
      this.wind--
      this.fx.streak(p.x, p.y, p.z, speed, this.look.streak)
    }
  }

  private collect(n: number): void {
    const run = this.run!
    if (this.phase === 'results') return
    for (let i = 0; i < n; i++) run.coin()
    this.count('coins', n)
    this.streak = this.streakLeft > 0 ? this.streak + n : n
    this.streakLeft = 0.9
    const step = Math.min(SCALE.length - 1, Math.floor((this.streak - 1) / 2))
    this.audio.play('coin', 0.42, NOTE ** SCALE[step], 0.01)
    this.hud.coin()
  }

  // Glow without lights: mushrooms, the gate, the room's crack, the heart.
  private lights(depth: number): void {
    const { fx } = this
    if ((this.phase === 'idle' && depth < 0.5) || this.shortcut.group.visible) return
    const { light } = this.look
    const sense = owns(this.progress.save, 'Treasure Sense')
    for (const it of this.world.items) {
      const d = it.y + depth
      if (it.broken || d > 16 || d < -120) continue
      if (it.kind === 'glowcap') fx.flare(it.x * 0.98, it.y, it.z * 0.98, 7, light, 0.32 + Math.sin(this.time * 1.7 + it.phase * 9) * 0.05)
      else if (it.kind === 'moth') fx.flare(it.x, it.y, it.z, 2.6, light, 0.5)
      else if (it.kind === 'panel') fx.flare(it.x * 0.95, it.y - 3.3, it.z * 0.95, 9, '#ffc93a', (sense ? 0.75 : 0.34) + Math.sin(this.time * 3) * 0.1)
      else if (it.kind === 'relic' && !it.used) fx.flare(it.x, it.y + 1.4, it.z, sense ? 8 : 5, '#ffe27a', 0.45)
      else if ((it.kind === 'orb' || it.kind === 'switch') && !it.used) fx.flare(it.x, it.y, it.z, 5, it.kind === 'orb' ? '#ffffff' : '#7dff8a', 0.4)
      else if (it.kind === 'portal') fx.flare(it.x, it.y, it.z, 6, light, 0.4)
      else if (it.kind === 'field') this.breeze(it, d)
      else if (it.kind === 'heart') {
        const beat = 0.35 + Math.max(0, Math.sin(this.time * 2.6)) ** 6 * 0.4
        for (const s of [-1, 1]) fx.flare(it.x, it.y - 5, it.z + s * 5.4, 9, light, beat)
      } else if (it.kind === 'gate') for (let i = 0; i < 5; i++) fx.flare(Math.sin(i * 1.26 + 0.3) * 13, it.y + 0.8, Math.cos(i * 1.26 + 0.3) * 13, 14, light, this.look.glimpse ? 0.12 : 0.32)
      else if (it.kind === 'draft' && Math.random() < 0.55 * fx.particleScale && d > -60) fx.rise(it.x, it.y, it.z, DRAFT.radius, '#e8ffd0')
      else if (it.kind === 'vine') fx.flare(it.x, it.y - VINE_LENGTH - 0.4, it.z, 3, '#d8ff5a', 0.5)
    }
    if (depth > 8 && Math.random() < 0.3 * fx.particleScale) {
      const a = Math.random() * 6.28
      const r = 5 + Math.random() * 13
      fx.drift(Math.sin(a) * r, -depth - 4 - Math.random() * 40, Math.cos(a) * r, this.look.mote, 0.12 + Math.random() * 0.2)
    }
  }

  // What a zone does can be seen in it.
  private breeze(it: Item, below: number): void {
    if (below < -60 || Math.random() > 0.5 * this.fx.particleScale) return
    const a = Math.random() * 6.28
    const r = Math.random() * FIELD.radius
    const y = it.y + Math.random() * FIELD.height
    this.fx.drift(it.x + Math.sin(a) * r, y, it.z + Math.cos(a) * r, this.look.mote, 0.22)
  }

  // Where and how hard the player will come down.
  private preview(): void {
    const p = player.position
    const v = player.velocity
    this.mark.visible = false
    if (this.phase !== 'run' || player.grounded || this.swing || this.trip) return this.hud.threat('', 0, 0)
    const it = this.world.below(p.x, p.y, p.z, 55)
    if (!it) return this.hud.threat('', 0, 0)
    const h = p.y - it.y
    const r = player.renderPosition
    this.mark.visible = true
    this.mark.position.set(r.x, it.y + 0.12, r.z)
    this.mark.scale.setScalar(1 + h * 0.035)
    const vt = terminalOf({ brake: inputState.brake, dive: inputState.dive, drop: this.touchedAt - it.y, breath: this.breath, control: this.control }) * speedOf(this.look.index) * (this.look.rules.fall ?? 1)
    const speed = Math.sqrt(Math.max(0, vt * vt + (v.y * v.y * Math.sign(-v.y) - vt * vt) * Math.exp((-2 * FALL.gravity * h) / (vt * vt))))
    if (it.rule.break && speed >= it.rule.break) return this.hud.threat('smash', 0, 0)
    if (it.kind === 'bowl' || it.kind === 'sling') return this.hud.threat('bounce', 0, 0)
    if (it.kind === 'sap' || it.kind === 'gate' || this.bootsLeft > 0) return this.hud.threat('soft', 0, 0)
    this.hud.threat('damage', this.run!.landingDamage(speed, 1), this.run!.landingDamage(speed, 0))
  }

  // New players get a pillar of light at the edge, like in the images.
  private showWay(): void {
    const it = this.on
    // First things first: an egg lying right here.
    const egg = this.phase === 'run' && player.grounded && this.firstEgg && !this.run!.egg ? this.world.eggs.find((e) => e.on === it && !e.taken) : null
    if (egg) {
      this.pillar.visible = false
      this.guide = egg
      this.hud.hint('egg')
      return this.hud.way(null)
    }
    const show = this.phase === 'run' && player.grounded && !!it?.rule.solid && this.progress.dives < 2 && it.kind !== 'gate'
    this.pillar.visible = show
    this.guide = null
    if (!show) return this.hud.way(null)
    const out = (it!.rule.solid!.shape === 'disc' ? it!.rule.solid!.x : it!.rule.solid!.z) + 1.7
    const d = Math.hypot(it!.x, it!.z) || 1
    const at = { x: it!.x - (it!.x / d) * out, y: it!.y, z: it!.z - (it!.z / d) * out }
    this.pillar.position.set(at.x, at.y - 2, at.z)
    ;(this.pillar.material as MeshBasicMaterial).opacity = 0.26 + Math.sin(this.time * 4) * 0.07
    this.guide = at
    this.hud.way(at)
  }

  // --- The end ----------------------------------------------------------------------------
  private knockOut(): void {
    if (this.phase !== 'run') return
    const p = player.position
    const run = this.run!
    // Not yet: time takes it back once, or a Second Wind.
    const back = this.look.rules.rewind && !this.rewound && this.trail.length > 8 ? this.trail[0] : null
    if (back || run.revives > 0) {
      if (back) {
        this.rewound = true
        this.swing = null
        this.trail.length = 0
        this.leave('portal', back.clone(), 0.9, null)
      } else {
        run.revives--
        player.velocity.y = 14
        this.touchedAt = p.y
      }
      run.rise(back ? 0.35 : RUN.revive)
      this.hud.big(back ? 'TIME TAKES IT BACK' : 'SECOND WIND!')
      this.audio.play('perfect', 0.9, back ? 0.6 : 1)
      this.fx.burst(p.x, p.y + BODY, p.z, '#8affe8', 2)
      return
    }
    this.phase = 'out'
    this.t = 0
    this.death = showDeathScreen()
    this.swing = this.trip = null
    player.held = true
    this.fx.burst(p.x, p.y + BODY, p.z, '#ff5a4d', 1.8)
    this.fx.kick(1)
    this.audio.play('knockout', 0.9)
  }
  private sink(dt: number): void {
    const p = player.position
    place(p.x, p.y + 1.5 * Math.exp(-this.t * 3) * dt, p.z)
    if (this.t > KNOCKOUT - FADE) this.hud.fade(true)
    if (this.t <= KNOCKOUT) return
    // Boxity's countdown first (there is an ad break in it); never stuck on it, though.
    if (this.death && this.t < DEATH_MOST && !this.death.respawn()) return
    this.death = null
    hideDeathScreen()
    this.finish(true)
  }

  private clear(): void {
    if (this.phase !== 'run') return
    if (this.boss) {
      // Got away this time; it will be more tired the next.
      this.phase = 'cleared'
      this.t = 0
      return this.hud.big(`${this.boss.name} got away!`)
    }
    const run = this.run!
    const p = player.position
    run.fallTo(this.world.length)
    const on = this.progress.save.dive
    const further = !!on && on.layer < on.to
    this.phase = further ? 'passed' : 'cleared'
    if (further) player.held = true
    this.t = 0
    this.hud.big(further ? `ON TO ${LAYERS[this.look.index + 1].name.toUpperCase()}!` : `${LAYERS[this.look.index].name.toUpperCase()} CLEARED!`)
    this.audio.play('perfect', 1)
    this.audio.play('Legendary', 0.8)
    this.fx.burst(p.x, p.y + 0.5, p.z, '#ffd84a', 3)
    this.fx.kick(1)
    this.freeze = 0.12
    this.loot.burst(p.x, p.y, p.z, 24, 4, 3)
  }

  // The END RUN button: only with both feet on something.
  end(): void {
    if (this.phase !== 'run' || !player.grounded || this.trip) return
    this.phase = 'rise'
    this.t = 0
    player.held = true
    this.rope.visible = true
    this.hud.nearEgg(null, null)
    this.hud.hintOff()
    this.audio.play('whoosh', 0.8, 1.3)
    this.audio.play('vine', 0.7)
  }
  // Up and away on a rope, out of the picture.
  private climb(dt: number): void {
    const p = player.position
    place(p.x, p.y + 34 * this.t * this.t * dt + 2 * dt, p.z)
    const r = player.renderPosition
    this.rope.position.set(r.x, r.y + 1.75, r.z)
    if (this.t > RISE - FADE) this.hud.fade(true)
    if (this.t > RISE) this.finish(false)
  }

  private finish(knockedOut: boolean): void {
    const run = this.run!
    const { session } = this.progress
    const late = this.loot.gather()
    for (let i = 0; i < late; i++) run.coin()
    run.count('coins', late)
    session.last = null
    const no = session.do({ do: 'end', ...run.report(knockedOut) })
    if (no) console.warn('[dive] not counted:', no)
    const result = session.last as DiveOutcome | null
    this.phase = 'results'
    this.slowLeft = this.smallLeft = this.shieldLeft = this.bootsLeft = 0 // nothing of it comes home
    this.on = null
    this.swing = this.trip = null
    this.boss?.dispose()
    this.boss = null
    this.pillar.visible = this.mark.visible = this.rope.visible = false
    this.guide = null
    this.hud.nearEgg(null, null)
    document.body.classList.remove('in-hole', 'falling-down')
    resetPlayer(SPAWN, SPAWN_FACING)
    player.held = true
    syncYawToPlayer()
    this.prepare()
    this.hud.fade(false)
    this.run = null
    if (!result) {
      this.hud.leave()
      return this.close()
    }
    this.hud.results(result, run, this.progress, this.legs)
  }

  // The player already stands in the Hub; this only puts the window away.
  private close(): void {
    if (this.phase !== 'results') return
    this.hud.close()
    this.phase = 'idle'
    player.held = false
  }
}

