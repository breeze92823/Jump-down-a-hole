import { Group, Sprite, Vector3 } from 'three'
import type { Object3D, Scene, SpriteMaterial } from 'three'
import * as THREE from 'three'
import * as bloxity from '../bloxity.js'
import { buildDefaultCharacter } from '../avatar/character.js'
import { buildLook } from '../avatar/look.js'
import { ClipPlayer, loadEmotes } from '../avatar/emotes.js'
import { disposeAnimator, makeAnimator } from '../avatar/animator.js'
import { PHYSICS, PLAYER_DIMS } from '../config.js'
import { player } from '../player.js'
import { label } from '../propkit.js'
import type { EggId } from '../hole/catalog'
import { PLOT_COUNT, plotAngle } from './layout'
import type { Net, Other } from './net'
import type { HubState, OtherPlot } from './state'

// Everybody else in the room. Each player has one of the six plots. On this screen my own
// plot is always the +Z one (layout.ts), so another player's plot shows (theirs - mine)
// places round the ring, and what they send (in their own frame) is turned by the same
// angle. In the Hole the shaft is the same for everyone, so positions there are not turned.

const DEEP = -5 // m: below this a player is in the shaft
const UP = new Vector3(0, 1, 0)

interface Remote {
  id: string
  slot: number // plot on this screen
  group: Group
  tag: Sprite | null
  name: string
  uid: string
  look: string
  base: string
  generation: number
  avatar: any
  dressed: { dispose(): void } | null
  animator: any
  emotes: any
  walker: any
  walk: any
  emote: string
  pos: Vector3
  target: Vector3
  yaw: number
  held: Vector3
  egg: EggId | null
  bubble: { remove(): void } | null
  placed: boolean
  gone: boolean
}

const parse = (s: string): any => {
  try {
    return s ? JSON.parse(s) : null
  } catch {
    return null
  }
}

export class Remotes {
  private list = new Map<string, Remote>()
  private names: string[] = [] // per plot, as last written on the signs
  private first = true
  private flags = new Map<string, number>()
  private time = 0

  constructor(private scene: Scene, private state: HubState, private net: Net, private setText: (id: string, text: string) => void) {}

  get count(): number {
    return this.list.size
  }
  // Eggs the others hold or carry, for the egg pool.
  *eggs(): Iterable<{ id: EggId; at: Vector3; carried: boolean }> {
    for (const r of this.list.values()) if (r.egg && r.group.visible) yield { id: r.egg, at: r.held, carried: r.group.position.y < DEEP }
  }

  bubble(message: any): void {
    const id = String(message?.userId ?? '').replace(/^legion_/, '')
    if (!id) return
    for (const r of this.list.values()) {
      if (r.uid !== id || !r.group.visible) continue
      r.bubble = bloxity.chatBubble(THREE, r.group, message, { height: 3.2 }) ?? r.bubble
    }
  }

  private setAvatar(r: Remote, root: Object3D, dressed: Remote['dressed']): void {
    if (r.avatar) {
      r.group.remove(r.avatar)
      disposeAnimator(r.animator)
    }
    r.dressed?.dispose()
    r.avatar = root
    r.dressed = dressed
    r.group.add(root)
    r.emotes = new ClipPlayer(root)
    r.walker = new ClipPlayer(root)
    r.animator = makeAnimator(root)
    r.emote = '' // picked up again on the new rig
  }

  private async dress(r: Remote, json: string): Promise<void> {
    const mine = ++r.generation
    const look = parse(json)
    bloxity.getWalkById(look?.e?.walkId).then((w: any) => mine === r.generation && (r.walk = w?.clip ?? null))
    try {
      const next = await buildLook(look)
      if (r.gone || mine !== r.generation) return next.dispose()
      this.setAvatar(r, next.root, next)
    } catch (err) {
      console.warn('[remote] could not dress a player', err)
    }
  }

  private create(id: string, p: Other): Remote {
    // Boxity's friend toasts: whoever was here already, and whoever came after.
    if (this.first) bloxity.playerInRoom(p.username)
    else bloxity.playerJoined(p.username)
    const group = new Group()
    group.visible = false
    this.scene.add(group)
    const r: Remote = {
      id, slot: -1, group, tag: null, name: '', uid: '', look: '', base: '', generation: 0,
      avatar: null, dressed: null, animator: null, emotes: null, walker: null, walk: null, emote: '',
      pos: new Vector3(), target: new Vector3(), yaw: 0, held: new Vector3(), egg: null, bubble: null, placed: false, gone: false,
    }
    this.setAvatar(r, buildDefaultCharacter(), null) // visible at once; the dressed one swaps in
    this.list.set(id, r)
    return r
  }

  private remove(r: Remote): void {
    r.gone = true
    r.bubble?.remove()
    disposeAnimator(r.animator)
    r.dressed?.dispose()
    this.scene.remove(r.group)
    this.nameTag(r, '')
    if (r.slot >= 0) this.clearPlot(r.slot)
    this.list.delete(r.id)
    this.flags.delete(r.id)
  }

  private nameTag(r: Remote, text: string): void {
    if (r.tag) {
      this.scene.remove(r.tag)
      const m = r.tag.material as SpriteMaterial
      m.map?.dispose()
      m.dispose()
      r.tag = null
    }
    if (!text) return
    r.tag = label(text, 0.5, { color: '#ffffff', outline: '#1d1512' }) as Sprite
    this.scene.add(r.tag)
  }

  private sign(slot: number, name: string): void {
    if (this.names[slot] === name) return
    this.names[slot] = name
    this.setText(`p${slot}.name`, name)
  }

  private clearPlot(slot: number): void {
    this.sign(slot, 'EMPTY PLOT')
    this.state.setPlot(slot, null)
  }

  private plot(r: Remote, p: Other): void {
    this.sign(r.slot, `${p.username || 'Player'}'s PLOT`)
    const base = parse(p.base) as OtherPlot | null
    this.state.setPlot(r.slot, base)
  }

  private sync(id: string, p: Other, mine: number): void {
    const r = this.list.get(id) ?? this.create(id, p)
    const slot = (p.plot - mine + PLOT_COUNT) % PLOT_COUNT
    if (slot !== r.slot) {
      if (r.slot >= 0) this.clearPlot(r.slot)
      r.slot = slot
      r.base = '\0' // applied to the new plot below
    }
    const name = p.username || 'Player'
    if (name !== r.name) {
      r.name = name
      r.base = '\0'
      this.nameTag(r, name)
    }
    r.uid = p.uid
    if (p.base !== r.base) {
      r.base = p.base
      this.plot(r, p)
    }
    if (p.look !== r.look) {
      r.look = p.look
      void this.dress(r, p.look)
    }
  }

  update(dt: number, myLayer: number): void {
    this.time += dt
    const seen = new Map<string, Other>()
    const mine = this.net.others((p, id) => seen.set(id, p))
    if (mine >= 0) {
      for (const [id, p] of seen) this.sync(id, p, mine)
      this.first = false
    } else this.first = true
    for (const r of [...this.list.values()]) if (!seen.has(r.id)) this.remove(r)
    // Plots nobody holds say so.
    for (let slot = 1; slot < PLOT_COUNT; slot++) if (![...this.list.values()].some((r) => r.slot === slot)) this.sign(slot, 'EMPTY PLOT')

    const k = 1 - Math.exp(-12 * dt)
    const meDeep = player.renderPosition.y < DEEP
    for (const r of this.list.values()) {
      const p = seen.get(r.id)!
      const flags = p.flags
      this.flags.set(r.id, flags)
      const deep = p.y < DEEP
      const turn = deep ? 0 : plotAngle(r.slot)
      r.target.set(p.x, p.y, p.z).applyAxisAngle(UP, turn)
      if (!r.placed && flags & 32) {
        r.placed = true
        r.pos.copy(r.target)
        r.yaw = p.yaw + turn
      }
      // Smooth toward what was reported; a jump (respawn, dive) snaps.
      if (r.pos.distanceTo(r.target) > 14) r.pos.copy(r.target)
      else r.pos.lerp(r.target, k)
      const dy = p.yaw + turn - r.yaw
      r.yaw += Math.atan2(Math.sin(dy), Math.cos(dy)) * k
      // Another layer is another shaft: only shown where it is the same one.
      const shown = r.placed && (deep || meDeep ? deep && meDeep && p.layer === myLayer : true)
      r.group.visible = shown
      r.group.position.copy(r.pos)
      r.group.rotation.y = r.yaw
      r.egg = p.egg ? (p.egg as EggId) : null
      if (r.egg) {
        const back = deep || !(flags & 16)
        r.held.set(back ? 0 : -0.3, back ? 1.02 : 1.15, back ? -0.42 : 0.35).applyAxisAngle(UP, r.yaw).add(r.pos)
      }

      const training = !!(flags & 2)
      const a = r.animator
      a.carrying = !!(flags & 16) && !deep
      a.diving = !!(flags & 4)
      a.limp = !!(flags & 8)
      a.lift = training ? { press: this.press(), dip: 0, strain: 0.2 } : null
      a.update(dt, { grounded: !!(flags & 1), speed: p.speed, verticalVelocity: p.vy, turn: 0 })

      const free = !!(flags & 1) && !(flags & 6) && p.speed <= 0.6
      if (r.walk && flags & 1 && !(flags & 6) && p.speed > 0.6 && p.speed <= PHYSICS.walkSpeed + 0.5) r.walker.play(r.walk)
      else r.walker.stop()
      r.walker.update(dt, p.speed / PHYSICS.walkSpeed)
      const emote = free ? p.emote : ''
      if (emote !== r.emote) {
        r.emote = emote
        if (!emote) r.emotes.stop()
        else void loadEmotes().then((all: Map<string, unknown>) => r.emote === emote && all.has(emote) && r.emotes.play(all.get(emote)))
      }
      r.emotes.update(dt)

      if (r.tag) {
        r.tag.visible = shown
        r.tag.position.set(r.pos.x, r.pos.y + PLAYER_DIMS.height + 0.7, r.pos.z)
      }
    }
  }

  // The same lift rhythm as hub/gym.ts, one for everybody.
  private press(): number {
    const t = (this.time / 1.35) % 1
    return t < 0.24 ? 0 : t < 0.46 ? 1 - (1 - (t - 0.24) / 0.22) ** 3 : t < 0.62 ? 1 : Math.max(0, 1 - (t - 0.62) / 0.3)
  }

  // Which plots are being trained on, for their barbells (hub/gym.ts).
  training(): Map<number, { press: number; at: Vector3 }> {
    const out = new Map<number, { press: number; at: Vector3 }>()
    for (const r of this.list.values()) {
      const flags = this.flags.get(r.id) ?? 0
      if (flags & 2) out.set(r.slot, { press: this.press(), at: r.pos })
    }
    return out
  }
}
