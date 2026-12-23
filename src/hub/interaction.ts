import { Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import type { HubAudio } from './audio'
import type { Hotbar } from './hotbar'
import { PLOT_COUNT, STATIONS, plotToHub } from './layout'
import type { HubState, PlaceCheck } from './state'

const REACH = 3.8 // m from a station's centre
const REPEAT = 0.25 // s before E counts again

// Something else E can do where the player stands (the gym). Empty text = nothing, and no station either.
export interface Offer {
  text: string
  enabled: boolean
  x: number
  y: number
  z: number
  run(): void
}

// Finds the station next to the player, says what can be done with it and does
// it on E or the Interact button. The rules themselves are in HubState.
export class Interaction {
  private spots = Array.from({ length: PLOT_COUNT }, (_, plot) => STATIONS.map((s) => ({ plot, station: s.id, ...plotToHub(plot, s.x, s.z) }))).flat()
  private near: (typeof this.spots)[number] | null = null
  private wait = 0
  private offer: Offer | null = null
  private at = new Vector3()

  constructor(private state: HubState, private hotbar: Hotbar, private audio: HubAudio, private other: (x: number, z: number) => Offer | null) {}

  private message(check: PlaceCheck, plot: number, station: number, now: number): string {
    switch (check) {
      case 'ok':
        return 'Place Egg'
      case 'no-egg':
        return 'Find an egg in the Hole!'
      case 'busy':
        return `Hatching: ${Math.max(1, Math.ceil(this.state.incubation(plot, station)!.hatchAt - now))}s`
      case 'not-yours':
        return `This is Plot ${plot + 1}, not yours`
      case 'for-sale':
        return this.state.stationItem ? `Open it for ${this.state.stationItem.wins} Wins` : 'Station locked'
      case 'locked':
        return 'Station locked'
    }
  }

  interact(now: number): void {
    if (this.offer) return this.offer.run()
    if (!this.near || this.wait > 0) return
    this.wait = REPEAT
    const { plot, station } = this.near
    const result = this.state.placeEgg(plot, station)
    if (result === 'ok') return
    if (result === 'for-sale') return this.openStation()
    this.hotbar.toast(this.message(result, plot, station, now))
    this.audio.play('deny', 0.5)
  }

  private openStation(): void {
    const { stationItem: it, session } = this.state
    if (!it) return
    const no = session.do({ do: 'item', i: it.i })
    if (!no) return void this.audio.play('upgrade', 0.9)
    this.hotbar.toast(no === 'locked' ? `On sale from layer ${it.fromLayer} on` : `You need ${it.wins - Math.floor(session.save.wins)} more Wins`)
    this.audio.play('deny', 0.5)
  }

  update(dt: number, now: number, x: number, z: number, camera: PerspectiveCamera): void {
    this.wait -= dt
    this.near = null
    this.offer = this.other(x, z)
    if (this.offer) return this.show(this.offer.text, this.offer.enabled, this.at.set(this.offer.x, this.offer.y, this.offer.z), camera)
    let best = Infinity
    for (const s of this.spots) {
      const d = Math.hypot(s.x - x, s.z - z)
      if (d > REACH) continue
      // A station that takes the egg wins over a nearer one that does not.
      const score = this.state.check(s.plot, s.station) === 'ok' ? d - REACH : d
      if (score < best) {
        best = score
        this.near = s
      }
    }
    // The countdown above an occupied station says it all; E still answers.
    if (!this.near || this.state.check(this.near.plot, this.near.station) === 'busy') return this.hotbar.prompt('', false, 0, 0)
    const { plot, station } = this.near
    const check = this.state.check(plot, station)
    // Just under the plate, clear of the egg and its countdown.
    this.show(this.message(check, plot, station, now), check === 'ok' || (check === 'for-sale' && !!this.state.stationItem && this.state.save.wins >= this.state.stationItem.wins), this.at.set(this.near.x, 0.75, this.near.z), camera)
  }

  private show(text: string, enabled: boolean, at: Vector3, camera: PerspectiveCamera): void {
    at.project(camera)
    const w = window.innerWidth
    const h = window.innerHeight
    const px = Math.min(w - 130, Math.max(130, (at.x * 0.5 + 0.5) * w))
    const py = Math.min(h * 0.65, Math.max(120, (0.5 - at.y * 0.5) * h))
    this.hotbar.prompt(text, enabled, px, at.z < 1 ? py : h * 0.6)
  }
}
