import './hud.css'
import type { HubAudio } from './audio'
import { eggIcon } from './eggs'
import { eggKind } from '../hole/catalog'
import { RARITY, eggLabel } from './state'
import type { HubState } from './state'

function el(tag: string, className: string, html = ''): HTMLElement {
  const e = document.createElement(tag)
  e.className = className
  e.innerHTML = html
  return e
}
// Reacts on press, for finger, pen and mouse alike, and never takes key focus.
function press(e: HTMLElement, fn: () => void): void {
  e.tabIndex = -1
  e.addEventListener('pointerdown', (ev) => {
    ev.preventDefault()
    ev.stopPropagation()
    fn()
  })
}

const SPEAKER = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="waves" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/><path class="cross" d="m16 9.5 5 5M21 9.5l-5 5"/></svg>'
const MOTION = '<svg viewBox="0 0 24 24"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a3 3 0 1 1-3 3"/><path class="cross" d="M4 4l16 16"/></svg>'
const MORE = '<svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4.5"/></svg>'
const CALM_KEY = 'hub.calm'
const PHONE_SLOTS = 5 // narrow landscape phones only show these (more if filled); portrait shows filled ones only

// DOM side of the Hub: hotbar, interact prompt / button, toast and mute.
export class Hotbar {
  readonly root = el('div', 'hud')
  private slots: HTMLElement[] = []
  private name = el('div', 'held-name')
  private toastBox = el('div', 'toast')
  private promptBox = el('button', 'interact', '<kbd>E</kbd><span></span>')
  private promptText = this.promptBox.querySelector('span')!
  private shown = ''
  private toastTimer = 0

  constructor(private state: HubState, private audio: HubAudio, onInteract: () => void) {
    const bar = el('div', 'hotbar')
    state.hotbar.forEach((_, i) => {
      const slot = el('button', 'slot')
      press(slot, () => this.pick(i))
      this.slots.push(slot)
      bar.append(slot)
    })
    const mute = el('button', 'mute', SPEAKER)
    mute.setAttribute('aria-label', 'Mute sound')
    const showMute = (): void => {
      mute.classList.toggle('off', audio.muted)
      mute.setAttribute('aria-pressed', String(audio.muted))
    }
    this.toggleMute = () => {
      audio.toggleMute()
      showMute()
      audio.play('click', 0.6)
    }
    press(mute, this.toggleMute)
    showMute()
    // Reduced motion: no camera shake, flashes or FOV changes. Follows the system until it is switched here.
    const motion = el('button', 'mute motion', MOTION)
    motion.setAttribute('aria-label', 'Reduced motion')
    let calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      const saved = localStorage.getItem(CALM_KEY)
      if (saved) calm = saved === '1'
    } catch {
      // Storage can be blocked in an embedded frame.
    }
    const showCalm = (): void => {
      this.calm = calm
      motion.classList.toggle('off', calm)
      motion.setAttribute('aria-pressed', String(calm))
    }
    press(motion, () => {
      calm = !calm
      try {
        localStorage.setItem(CALM_KEY, calm ? '1' : '0')
      } catch {
        // Not remembered, but it works.
      }
      showCalm()
      audio.play('click', 0.6)
      this.toast(calm ? 'Reduced motion on' : 'Reduced motion off')
    })
    showCalm()
    // Portrait phones fold the corner buttons (these and touch.js's) behind this one.
    const more = el('button', 'mute more', MORE)
    more.setAttribute('aria-label', 'More buttons')
    const showMore = (open: boolean): void => {
      document.body.classList.toggle('more-open', open)
      more.setAttribute('aria-expanded', String(open))
    }
    press(more, () => showMore(!document.body.classList.contains('more-open')))
    showMore(false)
    window.addEventListener('pointerdown', (e) => {
      if (!(e.target instanceof Element && e.target.closest('.mute, .touch-top'))) showMore(false)
    }, { capture: true })
    press(this.promptBox, onInteract)
    this.promptBox.hidden = true
    this.toastBox.setAttribute('role', 'status')
    this.root.append(bar, this.name, this.toastBox, this.promptBox, mute, motion, more)
    document.body.append(this.root)
    state.on((e) => e.type === 'hotbar' && this.draw())
    this.draw()
  }
  toggleMute: () => void
  calm = false // reduced motion

  pick(slot: number): void {
    this.state.select(slot)
    this.audio.play('select', 0.7, 1 + slot * 0.03)
  }

  private draw(): void {
    this.state.hotbar.forEach((egg, i) => {
      const slot = this.slots[i]
      const on = i === this.state.selected
      slot.className = `slot${egg ? ' full' : i >= PHONE_SLOTS ? ' spare' : ''}${on ? ' on' : ''}`
      slot.setAttribute('aria-label', `Slot ${i + 1}: ${egg ? eggLabel(egg) : 'empty'}`)
      slot.setAttribute('aria-pressed', String(on))
      if (egg) {
        slot.style.setProperty('--rarity', RARITY[eggKind(egg.id).rarity].color)
        slot.innerHTML = `<b>${i + 1}</b><img alt="" draggable="false" src="${eggIcon(egg.id)}"><small>${Math.round(egg.size * 100)}%</small>`
      } else slot.innerHTML = `<b>${i + 1}</b>EMPTY`
    })
    const held = this.state.heldEgg
    this.name.textContent = held ? eggLabel(held) : ''
    if (held) this.name.style.color = RARITY[eggKind(held.id).rarity].color
  }

  // Called every frame; touches the DOM only when something changed.
  prompt(text: string, enabled: boolean, x: number, y: number): void {
    const key = text && `${text}|${enabled}`
    if (key !== this.shown) {
      this.shown = key
      this.promptBox.hidden = !text
      this.promptText.textContent = text
      this.promptBox.classList.toggle('off', !enabled)
      this.root.classList.toggle('near-station', !!text)
    }
    if (text) this.promptBox.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`
  }

  toast(text: string): void {
    this.toastBox.textContent = text
    this.toastBox.classList.add('show')
    clearTimeout(this.toastTimer)
    this.toastTimer = window.setTimeout(() => this.toastBox.classList.remove('show'), 1700)
  }
}
