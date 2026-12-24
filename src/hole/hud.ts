import './hud.css'
import { Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import type { HubAudio } from '../hub/audio'
import { eggIcon } from '../hub/eggs'
import { depthText, eggLabel, short } from '../hub/state'
import type { Diver } from '../hub/net'
import type { Progress } from '../hub/progress'
import type { Egg } from '../hub/state'
import { LAYERS, WORLDS } from './balance'
import { challengesOf } from './catalog'
import { layerEnd, toughnessGate } from './economy'
import type { DiveOutcome, Save } from './game'
import type { LayerLook } from './layer'
import type { Run } from './run'
import { LAYER_LOOKS } from './themes'
import { TOOL_ICONS, toolName } from './tools'

function el(className: string, html = '', tag = 'div'): HTMLElement {
  const e = document.createElement(tag)
  e.className = className
  e.innerHTML = html
  return e
}
const money = (n: number): string => (n < 100_000 ? Math.round(n).toLocaleString('en-US') : short(n))
function replay(e: HTMLElement, name: string): void {
  e.classList.remove(name)
  void e.offsetWidth
  e.classList.add(name)
}
function press(e: HTMLElement, fn: () => void): void {
  e.tabIndex = -1
  e.addEventListener('pointerdown', (ev) => {
    ev.preventDefault()
    ev.stopPropagation()
    fn()
  })
}
const touch = (): boolean => document.body.classList.contains('touch-ui')

const HINTS = {
  steer: ['WASD steer  |  SHIFT dive  |  SPACE brake', 'Steer with the stick. Hold DIVE or BRAKE!'],
  fast: ['Hold SHIFT to smash through stumps!', 'Hold DIVE to smash through stumps!'],
  egg: ['Pick up an egg', 'Pick up an egg'],
  home: ['Press E on a platform to take your egg home!', 'Tap END RUN on a platform to take your egg home!'],
  drop: ['Drop down to the next level', 'Drop down to the next level'],
} as const

// The screen during a dive and after it. Writes to the DOM only when a value changed.
export class DiveHud {
  onEnd: () => void = () => {}
  onClose: () => void = () => {}
  onTool: () => void = () => {}
  camera: PerspectiveCamera | null = null
  loot = 0 // what the run is worth so far, for the money panel
  threatShare = 0 // 0..1 of max health the next landing may cost, for the health bar
  calm = false

  private top = el('fall-depth', '<b>0m</b><i></i><p></p>')
  private depthText = this.top.querySelector('b')!
  private layerText = this.top.querySelector('i')!
  private newsText = this.top.querySelector('p')!
  private bar = el('fall-bar', '<div class="segments"></div><div class="tag"><b></b></div><div class="best">BEST</div>')
  private segments = this.bar.querySelector<HTMLElement>('.segments')!
  private tag = this.bar.querySelector<HTMLElement>('.tag')!
  private tagText = this.tag.querySelector('b')!
  private bestTick = this.bar.querySelector<HTMLElement>('.best')!
  private combo = el('fall-combo', '<b></b><span></span><i><u></u></i>')
  private comboText = this.combo.querySelector('b')!
  private comboCount = this.combo.querySelector('span')!
  private comboTime = this.combo.querySelector('u')!
  private endButton = el('fall-end', '<b>END RUN</b><span></span><kbd>E</kbd>', 'button')
  private endText = this.endButton.querySelector('span')!
  private threatText = el('fall-threat')
  private hintText = el('fall-hint')
  private wayText = el('fall-way', 'DROP HERE!<i></i>')
  private meter = el('fall-breath fall-meter', '<span></span><i></i>')
  private meterFill = this.meter.querySelector('i')!
  private meterName = this.meter.querySelector('span')!
  private toolButton = el('fall-tool', '<svg viewBox="0 0 24 24"><path/></svg><i></i><kbd>Q</kbd>', 'button')
  private toolWait = this.toolButton.querySelector('i')!
  private bossBar = el('fall-boss', '<b></b><p><i></i><i></i><i></i></p>')
  private heads = Array.from({ length: 5 }, () => el('fall-head'))
  private breath = el('fall-breath', '<span>BRAKE</span><i></i>')
  private breathFill = this.breath.querySelector('i')!
  private slot = el('fall-egg', '<b>1</b><span>EMPTY</span>')
  private eggName = el('fall-egg-name')
  private wild: { x: number; y: number; z: number } | null = null
  private bigText = el('fall-big')
  private hurtGlow = el('fall-hurt')
  private card = el('fall-card', '<em>NEW DISCOVERY</em><b></b><span></span>')
  private black = el('fall-black')
  private panel = el('results')
  private written = new Map<HTMLElement, string>()
  private at = new Vector3()
  private wayAt: { x: number; y: number; z: number } | null = null
  private newsLeft = 0
  private hintLeft = 0
  private shownPay = 0
  private brought = 0
  private count: { t: number; result: DiveOutcome; run: Run; ticks: number } | null = null
  private layer = 0

  constructor(private root: HTMLElement, private audio: HubAudio) {
    root.prepend(this.black, this.hurtGlow)
    root.append(this.top, this.bar, this.combo, this.threatText, this.endButton, this.hintText, this.wayText, this.breath, this.meter, this.toolButton, this.bossBar, this.slot, this.eggName, this.bigText, this.card, this.panel)
    this.panel.hidden = true
    this.bar.append(...this.heads)
    press(this.toolButton, () => this.onTool())
    press(this.endButton, () => this.onEnd())
    this.panel.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button')
      if (!b) return
      e.preventDefault()
      this.onClose()
    })
  }

  private write(e: HTMLElement, text: string): void {
    if (this.written.get(e) === text) return
    this.written.set(e, text)
    e.textContent = text
  }
  // Follows a point in the world; false when it is behind the camera.
  private pin(e: HTMLElement, x: number, y: number, z: number): boolean {
    this.at.set(x, y, z).project(this.camera!)
    if (this.at.z > 1) return false
    const px = Math.min(innerHeight > innerWidth ? 0.78 : 0.88, Math.max(innerHeight > innerWidth ? 0.22 : 0.12, this.at.x * 0.5 + 0.5)) * innerWidth
    const py = Math.min(0.62, Math.max(innerHeight > innerWidth ? 0.41 : innerHeight < 480 ? 0.5 : 0.33, 0.5 - this.at.y * 0.5)) * innerHeight
    e.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`
    return true
  }

  // --- During the dive -----------------------------------------------------------
  // brought = Money of the layers above on the long way, which is already the player's.
  begin(run: Run, name: string, look: LayerLook, save: Save, brought = 0): void {
    this.layer = run.layer
    this.brought = brought
    this.loot = 0
    this.shownPay = brought
    this.root.classList.add('in-dive')
    this.bossBar.classList.remove('on')
    const { meter } = look.rules
    if (meter) {
      this.write(this.meterName, meter.name)
      this.meterFill.style.background = meter.color
    }
    this.toolButton.classList.toggle('on', save.tool >= 0)
    if (save.tool >= 0) {
      this.toolButton.querySelector('path')!.setAttribute('d', TOOL_ICONS[save.tool])
      this.toolButton.setAttribute('aria-label', toolName(save.tool))
    }
    this.egg(run.egg)
    this.place(name, look.text)
    this.combo.classList.remove('on')
    this.endButton.classList.add('off')
    this.write(this.endText, 'Land first!')
    this.breath.classList.remove('on')
    this.meter.classList.remove('on')
    const { world } = LAYERS[run.layer]
    // The current world's layers; what has not been reached yet stays a secret.
    this.segments.innerHTML = LAYERS.flatMap((l, k) => (l.world === world ? [`<s style="background:${LAYER_LOOKS[k].bar}"><span>${k <= save.layer + 1 ? l.name : '???'}</span></s>`] : [])).join('') + `<s class="beyond"><span>${world < WORLDS.length ? '???' : 'THE END'}</span></s>`
    this.bar.classList.add('names')
    setTimeout(() => this.bar.classList.remove('names'), 4200)
  }
  place(name: string, color: string): void {
    this.write(this.layerText, name)
    this.layerText.style.color = color
  }
  // On the shortcut: the metres race by.
  passing(name: string, color: string, layer: number, through: number): void {
    this.place(name, color)
    const { from } = LAYERS[layer]
    const depth = from + (layerEnd(layer) - from) * through
    this.write(this.depthText, depthText(depth))
    this.write(this.tagText, depthText(depth))
    this.tag.style.top = `${this.onBar(depth) * 100}%`
  }
  // 0..1 down the bar: every layer is as tall as the others.
  private onBar(metres: number): number {
    const { world } = LAYERS[this.layer]
    const first = LAYERS.findIndex((l) => l.world === world)
    let k = first
    while (LAYERS[k + 1]?.world === world && metres >= LAYERS[k + 1].from) k++
    const { from } = LAYERS[k]
    return Math.min(1, (k - first + Math.min(1, Math.max(0, (metres - from) / (layerEnd(k) - from)))) / 5)
  }

  news(text: string, color: string): void {
    this.write(this.newsText, text)
    this.newsText.style.color = color
    this.newsLeft = 2.6
    replay(this.newsText, 'show')
  }
  hint(id: keyof typeof HINTS): void {
    // The way down matters less than an egg.
    if (id === 'drop' && this.hintLeft > 0) return
    this.write(this.hintText, HINTS[id][touch() ? 1 : 0])
    this.hintLeft = 4.5
    this.hintText.classList.add('on')
  }
  // Any other line at the hint's place.
  say(text: string): void {
    this.write(this.hintText, text)
    this.hintLeft = 5
    this.hintText.classList.add('on')
  }
  boss(name: string, hits: number): void {
    this.write(this.bossBar.querySelector('b')!, name)
    this.bossBar.classList.add('on')
    this.bossBar.querySelectorAll('i').forEach((e, i) => e.classList.toggle('gone', i >= 3 - hits))
    if (hits) replay(this.bossBar, 'bump')
  }
  // wait = 1 just used .. 0 ready
  tool(tool: number, wait: number): void {
    if (tool < 0) return
    this.toolButton.classList.toggle('wait', wait > 0)
    this.toolWait.style.transform = `scaleY(${wait.toFixed(2)})`
  }
  // The others in this world, as heads on the depth bar.
  divers(list: Diver[]): void {
    const { world } = LAYERS[this.layer]
    let n = 0
    for (const d of list) {
      const e = this.heads[n]
      if (!e) break
      const first = LAYERS.findIndex((l) => l.world === world)
      if (d.depth < LAYERS[first].from || (LAYERS[first + 4] && d.depth >= LAYERS[first + 4].from)) continue
      e.style.top = `${this.onBar(d.depth) * 100}%`
      const key = d.pfp || d.name
      if (e.dataset.key !== key) {
        e.dataset.key = key
        e.title = d.name
        e.style.backgroundImage = d.pfp ? `url("${encodeURI(d.pfp)}")` : ''
        e.textContent = d.pfp ? '' : (d.name[0] ?? '?').toUpperCase()
      }
      n++
    }
    this.heads.forEach((e, i) => e.classList.toggle('on', i < n))
  }
  hintOff(): void {
    this.hintLeft = 0
    this.hintText.classList.remove('on')
  }
  big(text: string): void {
    this.write(this.bigText, text)
    replay(this.bigText, 'show')
  }
  damage(n: number): void {
    this.pop(`-${n}`, 0, 0, 0, false, 'ouch')
    if (!this.calm) replay(this.hurtGlow, 'show')
  }
  near(): void {
    this.pop('CLOSE!', 0, 0, 0, false, 'close')
  }
  comboUp(): void {
    replay(this.combo, 'bump')
  }
  coin(): void {
    replay(this.endButton, 'bump')
  }
  discovery(name: string, text: string): void {
    this.card.querySelector('b')!.textContent = name
    this.card.querySelector('span')!.textContent = text
    replay(this.card, 'show')
  }

  private pops = 0
  pop(text: string, x: number, y: number, z: number, large: boolean, kind = ''): void {
    if (this.pops > 7) return
    const e = el(`pop ${large ? 'big' : ''} ${kind}`)
    e.textContent = text
    if (kind) {
      e.style.left = kind === 'close' ? `${34 + Math.random() * 32}%` : '50%'
      e.style.top = kind === 'close' ? '58%' : '45%'
    } else {
      this.at.set(x, y, z).project(this.camera!)
      const front = this.at.z < 1
      e.style.left = `${front ? Math.min(80, Math.max(20, (this.at.x * 0.5 + 0.5) * 100)) : 50}%`
      e.style.top = `${front ? Math.min(62, Math.max(30, (0.5 - this.at.y * 0.5) * 100)) : 40}%`
    }
    this.pops++
    e.addEventListener('animationend', () => {
      this.pops--
      e.remove()
    })
    this.root.append(e)
  }

  threat(kind: '' | 'damage' | 'smash' | 'bounce' | 'soft', low: number, high: number): void {
    this.threatShare = kind === 'damage' ? high : 0
    this.threatText.className = `fall-threat ${kind}`
    this.write(this.threatText, kind === 'damage' ? (high > 0 ? `${low}-${high} DMG` : 'SAFE') : kind === 'smash' ? 'SMASH!' : kind === 'bounce' ? 'BOUNCE' : kind === 'soft' ? 'SOFT' : '')
  }
  // The one slot for what you carry home.
  egg(egg: Egg | null): void {
    this.slot.innerHTML = `<b>1</b>${egg ? `<img alt="" draggable="false" src="${eggIcon(egg.id)}"><span>${eggLabel(egg)}</span>` : '<span>EMPTY</span>'}`
    this.slot.classList.toggle('full', !!egg)
    if (egg) replay(this.slot, 'bump')
  }
  nearEgg(name: string | null, at: { x: number; y: number; z: number } | null): void {
    this.wild = at
    if (name) this.write(this.eggName, name)
  }
  way(at: { x: number; y: number; z: number } | null): void {
    if (at && !this.wayAt) this.hint('drop')
    this.wayAt = at
  }
  fade(on: boolean): void {
    this.black.classList.toggle('on', on)
  }

  update(dt: number, run: Run, s: { standing: boolean; best: number; breath: number; meter: number }): void {
    this.write(this.depthText, depthText(run.depth))
    this.write(this.tagText, depthText(run.depth))
    this.tag.style.top = `${this.onBar(run.depth) * 100}%`
    this.bestTick.style.top = `${this.onBar(Math.max(s.best, run.depth)) * 100}%`
    const pay = this.brought + run.pay(false)
    this.shownPay += (pay - this.shownPay) * (1 - Math.exp(-9 * dt))
    if (Math.abs(pay - this.shownPay) < 0.6) this.shownPay = pay
    this.loot = Math.round(this.shownPay - this.brought)
    this.endButton.classList.toggle('off', !s.standing)
    this.write(this.endText, s.standing ? `+$${money(this.shownPay)}` : 'Land first!')
    this.combo.classList.toggle('on', run.combo >= 2)
    if (run.combo >= 2) {
      this.write(this.comboText, `x${run.multiplier}`)
      this.write(this.comboCount, `${run.combo} COMBO`)
      this.comboTime.style.transform = `scaleX(${Math.max(0, Math.min(1, run.comboLeft / run.comboTime)).toFixed(3)})`
      this.combo.style.setProperty('--heat', String(Math.min(1, run.combo / 24)))
    }
    this.root.classList.toggle('standing', s.standing)
    this.meter.classList.toggle('on', s.meter >= 0)
    if (s.meter >= 0) this.meterFill.style.transform = `scaleX(${s.meter.toFixed(3)})`
    this.meter.classList.toggle('full', s.meter > 0.75)
    this.breath.classList.toggle('on', s.breath < 0.99)
    if (s.breath < 0.99) this.breathFill.style.transform = `scaleX(${s.breath.toFixed(3)})`
  }

  // Every frame, also in the Hub.
  tick(dt: number): void {
    if (this.newsLeft > 0 && (this.newsLeft -= dt) <= 0) this.write(this.newsText, '')
    if (this.hintLeft > 0 && (this.hintLeft -= dt) <= 0) this.hintText.classList.remove('on')
    const way = this.wayAt
    const { wild } = this
    const named = !!wild && this.pin(this.eggName, wild.x, wild.y + 2, wild.z)
    this.eggName.classList.toggle('on', named)
    // One label at a time: the egg first, then the way down.
    this.wayText.classList.toggle('on', !named && !!way && this.pin(this.wayText, way.x, way.y + 3.6, way.z))
    if (this.count) this.countUp(dt)
  }

  // --- Results -----------------------------------------------------------------------
  leave(): void {
    this.root.classList.remove('in-dive', 'standing')
    this.combo.classList.remove('on')
    this.bossBar.classList.remove('on')
    this.threat('', 0, 0)
    this.way(null)
    this.hintText.classList.remove('on')
    this.hintLeft = 0
    this.loot = 0
    this.card.classList.remove('show')
  }
  // legs = the layers passed on the long way before the last one.
  results(last: DiveOutcome, run: Run, progress: Progress, legs: DiveOutcome[] = []): void {
    const result = { ...last, best: last.best || legs.some((l) => l.best), money: legs.reduce((n, l) => n + l.money, last.money), wins: legs.reduce((n, l) => n + l.wins, last.wins), found: [...legs.flatMap((l) => l.found), ...last.found] }
    this.leave()
    this.root.classList.add('results-open')
    document.exitPointerLock?.()
    const { layer, out, egg, lost, full } = result
    const { world, name } = LAYERS[layer]
    const boss = WORLDS[world - 1].boss.name
    const title = result.beaten ? `${boss} is beaten!` : result.boss && !out ? `${boss} got away!` : result.cleared ? `${name} cleared!` : out ? 'Knocked out!' : 'Run complete!'
    const row = (label: string, id: string): string => `<li><span>${label}</span><b data-id="${id}"></b></li>`
    const eggText = egg ? (full ? 'Your egg bag is full: hatch some eggs first' : `${eggLabel(egg)}: hatch it in your plot!`) : lost ? `You dropped your ${eggLabel(lost)}. END RUN keeps it safe!` : ''
    const done = [...legs, last].flatMap((l) => l.challenges.map((i) => `<div class="bounty done"><i></i>Challenge done: ${challengesOf(l.layer)[i].text}</div>`)).join('')
    const long = out ? progress.longWay(progress.start) : null
    const tough = out && !!progress.danger(layer)
    const rescue = tough ? run.rescue : null
    const reached = `You reached ${Math.floor(run.reach * 100)}%!`
    const close = result.boss && !result.beaten
      ? `${boss} had ${3 - result.hits} of 3 hits left!${progress.danger(layer) ? ` ${toughnessGate(layer) - progress.weight} more weights would make this much easier.` : ''}`
      : !tough ? '' : rescue === null ? `${reached} Heavier weights take you deeper.` : rescue === 0 ? `${reached} Training to full health would have saved you.` : `${reached} ${rescue} more ${rescue > 1 ? 'weights' : 'weight'}, trained, would have saved you.`
    const shownEgg = egg && !full ? `<img alt="" src="${eggIcon(egg.id)}">` : ''
    this.panel.innerHTML = `<div class="sheet ${out ? 'out' : ''} ${result.cleared || result.beaten ? 'cleared' : ''}">
      <h2>${title}</h2>
      <div class="big" data-id="depth">0m</div>
      ${result.best ? '<em class="new-best">NEW BEST!</em>' : ''}
      <ul>${row('Loot', 'money')}${result.wins ? row('Wins', 'wins') : ''}${row('Best combo', 'combo')}${row('Smashed', 'smash')}${row('Perfect landings', 'perfect')}</ul>
      ${done || `<div class="bounty ${run.bountyDone ? 'done' : ''}"><i></i>${run.bounty.text}</div>`}
      ${eggText ? `<div class="egg ${shownEgg ? '' : 'lost'}">${shownEgg}<span>${eggText}</span></div>` : ''}
      ${result.found.length ? `<div class="found"><span>New discoveries</span>${result.found.map((id) => `<b>${LAYER_LOOKS[Number(id.split('.')[0])].discoveries[Number(id.split('.')[1])].name}</b>`).join('')}</div>` : ''}
      ${out && progress.grit ? `<div class="grit">Grit: ${Math.round(progress.grit * 100)}% less damage next dive</div>` : ''}
      ${legs.length || long ? `<div class="long">The long way: ${legs.length} ${legs.length === 1 ? 'layer' : 'layers'} passed.${long ? ` ${long.need} more ${long.need > 1 ? 'weights open' : 'weight opens'} the ${long.name} shortcut!` : ''}</div>` : ''}
      ${result.dare ? '<div class="dare">DAREDEVIL! Hardly any weights!</div>' : ''}
      ${close ? `<div class="needs"><b>${close}</b>${layer === progress.layer && !result.boss ? `<p>To open ${LAYERS[layer + 1]?.name ?? 'the end'}:</p>` : ''}${(layer === progress.layer && !result.boss ? progress.needs : []).map((n) => `<span class="${n.ok ? 'ok' : ''}">${n.text} <i>${n.have}</i></span>`).join('')}</div>` : `<div class="to-next">${progress.nextText}</div>`}
      <button class="close" type="button" aria-label="Close">✕</button>
    </div>`
    this.panel.hidden = false
    this.count = { t: 0, result, run, ticks: 0 }
    if (result.best) this.audio.play('Common', 0.6)
  }

  private countUp(dt: number): void {
    const c = this.count!
    const { result, run } = c
    const before = c.t
    c.t += dt
    const part = (from: number, length: number): number => {
      const k = Math.min(1, Math.max(0, (c.t - from) / length))
      return 1 - (1 - k) ** 3
    }
    const set = (id: string, text: string): void => {
      const e = this.panel.querySelector<HTMLElement>(`[data-id="${id}"]`)
      if (e && e.textContent !== text) e.textContent = text
    }
    set('depth', depthText(result.depth * part(0.1, 0.8)))
    set('money', `+$${money(result.money * part(0.45, 0.8))}`)
    set('wins', `+${+(result.wins * part(0.6, 0.6)).toFixed(result.wins % 1 ? 1 : 0)}`)
    set('combo', String(Math.round(run.bestCombo * part(0.7, 0.5))))
    set('smash', String(Math.round(run.tally.smash * part(0.85, 0.5))))
    set('perfect', String(Math.round(run.tally.perfect * part(1, 0.4))))
    if (c.t < 1.3 && Math.floor(c.t / 0.055) > c.ticks) {
      c.ticks = Math.floor(c.t / 0.055)
      this.audio.play('tick', 0.35, 0.8 + c.t * 0.5, 0)
    }
    if (before < 1.25 && c.t >= 1.25) this.audio.play('cash', 0.8)
    if (c.t > 1.6) this.count = null
  }
  get open(): boolean {
    return !this.panel.hidden
  }
  close(): void {
    this.root.classList.remove('results-open')
    this.panel.hidden = true
    this.panel.innerHTML = ''
    this.count = null
  }
}
