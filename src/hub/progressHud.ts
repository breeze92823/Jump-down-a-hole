import { Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import type { HubAudio } from './audio'
import type { Hotbar } from './hotbar'
import { HOLE_END, LAYERS } from '../hole/balance'
import { RUN } from '../hole/run'
import { finished } from '../hole/game'
import type { Progress } from './progress'
import { depthText, short } from './state'

function el(className: string, html = ''): HTMLElement {
  const e = document.createElement('div')
  e.className = className
  e.innerHTML = html
  return e
}
const money = (n: number): string => (n < 100_000 ? Math.round(n).toLocaleString('en-US') : short(n))
// Restarts a CSS animation class.
function replay(e: HTMLElement, name: string): void {
  e.classList.remove(name)
  void e.offsetWidth
  e.classList.add(name)
}

// Health, money, best depth, the guide's goal and pop-ups. The dive has its own
// screen (hole/hud.ts); health and money are shared.
// Writes to the DOM only when a value changed.
export class ProgressHud {
  private top = el('depth-top', '<div class="best">BEST DEPTH: <b></b></div><div class="next"><i></i><span></span></div><div class="next-row"><span>NEXT</span><em></em><b></b></div>')
  private best = this.top.querySelector<HTMLElement>('.best b')!
  private nextFill = this.top.querySelector<HTMLElement>('.next i')!
  private nextText = this.top.querySelector<HTMLElement>('.next span')!
  private nextName = this.top.querySelector<HTMLElement>('.next-row em')!
  private nextDepth = this.top.querySelector<HTMLElement>('.next-row b')!
  private health = el('health', '<i></i><u></u><span></span>')
  private healthFill = this.health.querySelector('i')!
  private threat = this.health.querySelector<HTMLElement>('u')!
  private regen = el('regen', `+${RUN.regen * 100}%/s`)
  private healthText = this.health.querySelector('span')!
  private cash = el('cash', '<b>$</b><span></span>')
  private cashText = this.cash.querySelector('span')!
  private goal = el('goal')
  private wins = el('wins', '<svg viewBox="0 0 24 24"><path d="M7 3h10v2h4v3a5 5 0 0 1-5 5 5 5 0 0 1-3 2v3h4v3H7v-3h4v-3a5 5 0 0 1-3-2 5 5 0 0 1-5-5V5h4z"/></svg><span></span>')
  private winsText = this.wins.querySelector('span')!
  private shownMoney: number
  private written = new Map<HTMLElement, string>()
  private at = new Vector3()

  constructor(private progress: Progress, private hotbar: Hotbar, audio: HubAudio) {
    this.shownMoney = progress.money
    hotbar.root.append(this.top, this.health, this.regen, this.cash, this.wins, this.goal)
    progress.on((e) => {
      if (e.type === 'rep') replay(this.health, 'bump')
      if (e.type === 'goal') {
        replay(this.goal, 'arrive')
        audio.play('goal', 0.5)
      }
      if (e.type === 'dive') replay(this.cash, 'bump')
      if (e.type === 'loaded') this.shownMoney = progress.money
    })
  }

  private write(e: HTMLElement, text: string): void {
    if (this.written.get(e) === text) return
    this.written.set(e, text)
    e.textContent = text
  }

  toast(text: string): void {
    this.hotbar.toast(text)
  }
  // Floating text that starts at a point in the world.
  pop(text: string, x: number, y: number, z: number, big: boolean): void {
    this.at.set(x, y, z).project(this.camera!)
    if (this.at.z > 1) return
    const e = el(`pop${big ? ' big' : ''}`)
    e.textContent = text
    e.style.left = `${(this.at.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 7}%`
    e.style.top = `${Math.max(14, (0.5 - this.at.y * 0.5) * 100)}%`
    e.addEventListener('animationend', () => e.remove())
    this.hotbar.root.append(e)
  }
  camera: PerspectiveCamera | null = null

  // dive: what the run is worth so far, and the share of health the next landing may cost.
  update(errand: string | null, dt: number, health: number, training: boolean, dive: { loot: number; threat: number }): void {
    const p = this.progress
    this.write(this.best, depthText(p.best))
    this.write(this.winsText, short(p.wins))
    this.wins.classList.toggle('on', p.wins > 0)
    const here = LAYERS[p.layer]
    const next = LAYERS[p.layer + 1] ?? { name: 'The End', from: HOLE_END }
    const reach = p.save.reach[p.layer]
    this.top.classList.toggle('no-next', !p.dives || training) // clear of the rack's sign
    this.write(this.nextText, finished(p.save) ? 'THE END' : p.save.clears[p.layer] ? 'BOTTOM REACHED' : `${depthText(here.from + (next.from - here.from) * reach)} / ${depthText(next.from)}`)
    this.nextFill.style.transform = `scaleX(${reach})`
    this.write(this.nextName, next.name)
    this.write(this.nextDepth, depthText(next.from))
    this.write(this.healthText, `${short(Math.ceil(p.maxHp * health))} / ${short(p.maxHp)}`)
    this.healthFill.style.transform = `scaleX(${health})`
    const cost = Math.min(health, dive.threat / p.maxHp)
    this.threat.style.transform = `translateX(${((health - cost) * 100).toFixed(1)}%) scaleX(${cost.toFixed(3)})`
    this.health.classList.toggle('low', health < 0.3)
    this.regen.classList.toggle('on', health < 1)
    this.shownMoney += (p.money - this.shownMoney) * (1 - Math.exp(-6 * dt))
    if (Math.abs(p.money - this.shownMoney) < 1) this.shownMoney = p.money
    this.write(this.cashText, money(this.shownMoney))
    const loot = dive.loot ? `+${money(dive.loot)}` : ''
    if (this.cash.dataset.loot !== loot) this.cash.dataset.loot = loot
    this.write(this.goal, errand ?? p.goalText)
  }
}
