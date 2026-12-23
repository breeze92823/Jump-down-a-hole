import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { PerspectiveCamera, Scene } from 'three'
import { fontReady } from '../propkit.js'
import type { HubAudio } from './audio'
import type { Effects } from './effects'
import { COLLECTOR } from './guide'
import { LOCAL_PLOT, PLOT, plotToHub } from './layout'
import type { Progress } from './progress'
import type { ProgressHud } from './progressHud'
import { cash } from './state'
import type { HubState } from './state'

const REACH = 2.4 // m from the pad's middle
const EVERY = 1 // s between payouts while standing on it
const FREE = plotToHub(LOCAL_PLOT, PLOT.freeMoneyPad.x, PLOT.freeMoneyPad.z)
const SEEN = 45 // m from which the amount can be read

// The pad on the local plot that holds what the pets earned: the amount floats
// above it, stepping on it takes the money.
export class Collector {
  private mesh: Mesh
  private map: CanvasTexture
  private ctx: CanvasRenderingContext2D
  private shown = ''
  private wait = 0
  private pop = 0
  private onFree = false

  constructor(scene: Scene, private state: HubState, private progress: Progress, private fx: Effects, private audio: HubAudio, private hud: ProgressHud) {
    const canvas = document.createElement('canvas')
    canvas.width = 384
    canvas.height = 96
    this.ctx = canvas.getContext('2d')!
    this.map = new CanvasTexture(canvas)
    this.map.colorSpace = SRGBColorSpace
    this.mesh = new Mesh(new PlaneGeometry(3.6, 0.9), new MeshBasicMaterial({ map: this.map, transparent: true, depthWrite: false }))
    this.mesh.position.set(COLLECTOR.x, 1.3, COLLECTOR.z)
    scene.add(this.mesh)
    fontReady.then(() => (this.shown = ''))
  }

  private draw(text: string, full: boolean): void {
    const { ctx } = this
    ctx.clearRect(0, 0, 384, 96)
    ctx.font = '74px "Lilita One", Fredoka, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 15
    ctx.strokeStyle = '#1d1512'
    ctx.strokeText(text, 192, 50, 360)
    ctx.fillStyle = full ? '#ffd84a' : '#8df046'
    ctx.fillText(text, 192, 50, 360)
    this.map.needsUpdate = true
  }

  // The green pad: a little for nothing, every ten minutes.
  private freePad(x: number, y: number, z: number): void {
    if (y < -0.5 || y > 2 || Math.hypot(x - FREE.x, z - FREE.z) > 1.7) {
      this.onFree = false
      return
    }
    if (this.onFree) return
    this.onFree = true
    const { session } = this.state
    const before = this.progress.money
    if (session.do({ do: 'free' })) {
      const left = Math.ceil((session.save.free - session.now()) / 1000)
      return this.hud.toast(`Free money again in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)
    }
    this.hud.pop(`+${cash(this.progress.money - before)}`, FREE.x, 2.2, FREE.z, true)
    this.fx.burst(FREE.x, 0.6, FREE.z, '#7dff2a', 1.6)
    this.audio.play('cash', 0.9)
  }

  update(dt: number, x: number, y: number, z: number, camera: PerspectiveCamera): void {
    this.wait -= dt
    this.freePad(x, y, z)
    const d = Math.hypot(x - COLLECTOR.x, z - COLLECTOR.z)
    this.mesh.visible = y > -5 && d < SEEN
    if (!this.mesh.visible) return
    if (d < REACH && y > -0.5 && y < 2 && this.wait <= 0 && this.state.bank >= 1) {
      this.wait = EVERY
      const amount = this.state.collect()
      this.hud.pop(`+${cash(amount)}`, COLLECTOR.x, 2.2, COLLECTOR.z, amount >= 20)
      this.fx.burst(COLLECTOR.x, 0.6, COLLECTOR.z, '#8df046', amount >= 20 ? 1.4 : 0.5)
      this.audio.play('cash', amount >= 20 ? 0.8 : 0.35)
      this.pop = 1
    }
    const full = this.state.rate > 0 && this.state.bank >= this.state.store
    const text = `${cash(this.state.bank)}${full ? ' FULL' : ''}`
    if (text !== this.shown) {
      this.shown = text
      this.draw(text, full)
    }
    this.pop *= Math.exp(-6 * dt)
    this.mesh.scale.setScalar(1 + this.pop * 0.4)
    this.mesh.quaternion.copy(camera.quaternion)
  }
}
