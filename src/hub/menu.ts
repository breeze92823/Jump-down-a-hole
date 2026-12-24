import { LAYERS, LINES, PET_RULES, WINS_SHOP, WORLDS } from '../hole/balance'
import type { Line } from '../hole/balance'
import { PET_KINDS, challengesOf, discoveriesIn, eggId, eggKind, petKind } from '../hole/catalog'
import type { PetId } from '../hole/catalog'
import { eggPrice, isFree, lineCap, toughnessGate } from '../hole/economy'
import { PET_ROOM, bossWaits, challengeDone, challengesDone, finished, helpText, itemOnSale, masteryOf, ownsTool, petPays, teamSlots, toolOnSale, tripSlots } from '../hole/game'
import type { Pet } from '../hole/game'
import { LAYER_LOOKS } from '../hole/themes'
import { TOOL_ICONS, TOOL_TEXT } from '../hole/tools'
import type { HubAudio } from './audio'
import { eggIcon } from './eggs'
import type { PetIcons } from './petIcons'
import type { Progress } from './progress'
import { RARITY, cash, depthText, perSecond, petName, short } from './state'
import type { HubState } from './state'

// The Hub's one window, with a page each for upgrades, pets, the map, the shop
// and the Discovery Book. It shows the save and sends commands; every rule is in
// hole/game.ts. Everything costs Money or Wins, never anything else.

export type Page = 'upgrades' | 'pets' | 'map' | 'shop' | 'book'
const PAGES: { id: Page; name: string; icon: string }[] = [
  { id: 'upgrades', name: 'UPGRADE', icon: 'M12 3l8 9h-5v9H9v-9H4z' },
  { id: 'pets', name: 'PETS', icon: 'M12 21c-4 0-7-2-7-5 0-3 4-3 7-6 3 3 7 3 7 6 0 3-3 5-7 5zM5 11a2 2.500 0 1 1 0-5 2 2.500 0 0 1 0 5zM19 11a2 2.500 0 1 1 0-5 2 2.500 0 0 1 0 5zM9 7a2 2.500 0 1 1 0-5 2 2.500 0 0 1 0 5zM15 7a2 2.500 0 1 1 0-5 2 2.500 0 0 1 0 5z' },
  { id: 'map', name: 'MAP', icon: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16' },
  { id: 'shop', name: 'SHOP', icon: 'M4 9h16l-1 12H5zM8 9a4 4 0 0 1 8 0' },
  { id: 'book', name: 'BOOK', icon: 'M4 4h7a2 2 0 0 1 1 1 2 2 0 0 1 1-1h7v15h-7l-1 1-1-1H4zM12 5v15' },
]
const LINE_ICONS: Record<'weight' | Line, string> = {
  weight: 'M2 9v6M5 6v12M19 6v12M22 9v6M5 12h14',
  lootValue: 'M12 3v18M16.5 7.5C15 5.500 8 5 8 8.500s8.500 3 8.500 7S9 19 7.500 16.500',
  magnet: 'M5 4v8a7 7 0 0 0 14 0V4h-5v8a2 2 0 0 1-4 0V4zM5 8h5M14 8h5',
  luck: 'M12 3c4 0 6.500 6 6.500 11a6.500 7 0 0 1-13 0C5.500 9 8 3 12 3zM9 13l3-2 3 2',
  airControl: 'M12 3v18M12 3 8 7M12 3l4 4M12 21l-4-4M12 21l4-4M3 12h18M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  combo: 'M13 2 5 14h6l-1 8 8-12h-6z',
  petPower: 'M12 21C5 16 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 16 12 21z',
  farm: 'M3 21V10l9-6 9 6v11zM9 21v-6h6v6',
}
const svg = (d: string): string => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`
const pct = (n: number): string => `${Math.round(n * 100)}%`
const clock = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const WHY: Record<string, string> = { poor: 'Not enough yet', max: 'You have it all', locked: 'Not yet', full: 'No room', 'too-few': 'You need three of the same', 'too-early': 'Not back yet', unknown: 'Not possible right now' }

export class Menu {
  page: Page = 'upgrades'
  readonly bar = document.createElement('div')
  private window = document.createElement('div')
  private body!: HTMLElement
  private title!: HTMLElement
  private buttons = new Map<Page, HTMLElement>()
  private picked = 0 // pet number
  private bookLayer = 0
  private old = true
  private tick = 0
  private sure = false // "start anew" needs a second press

  constructor(root: HTMLElement, private progress: Progress, private state: HubState, private icons: PetIcons, private audio: HubAudio, private toast: (text: string) => void) {
    this.bar.className = 'menu-bar'
    this.bar.innerHTML = PAGES.filter((p) => p.id !== 'book').map((p) => `<button type="button" tabindex="-1" data-page="${p.id}" class="menu-button ${p.id}">${svg(p.icon)}<span>${p.name}</span></button>`).join('')
    this.window.className = 'menu'
    this.window.hidden = true
    this.window.innerHTML = `<div class="sheet"><h2></h2><button type="button" class="close" aria-label="Close">✕</button><nav>${PAGES.map((p) => `<button type="button" data-page="${p.id}" aria-label="${p.name}">${svg(p.icon)}</button>`).join('')}</nav><div class="page"></div></div>`
    this.body = this.window.querySelector('.page')!
    this.title = this.window.querySelector('h2')!
    root.append(this.bar, this.window)
    for (const b of this.bar.querySelectorAll<HTMLElement>('button')) {
      this.buttons.set(b.dataset.page as Page, b)
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        e.stopPropagation()
        this.toggle(b.dataset.page as Page)
      })
    }
    // Clicks, not presses: the pages scroll under a finger.
    this.window.addEventListener('pointerdown', (e) => e.stopPropagation())
    this.window.addEventListener('wheel', (e) => e.stopPropagation())
    this.window.addEventListener('click', (e) => {
      const target = e.target as HTMLElement
      const page = target.closest<HTMLElement>('nav [data-page]')
      const act = target.closest<HTMLElement>('[data-do]')
      if (page) this.show(page.dataset.page as Page)
      else if (act) this.act(act.dataset.do!, act.dataset.arg ?? '', act)
      else if (target === this.window || target.closest('.close')) this.close()
    })
    const redraw = (): void => {
      this.old = true
    }
    progress.on(redraw)
    state.on(redraw)
  }

  get open(): boolean {
    return !this.window.hidden
  }
  toggle(page: Page): void {
    if (this.open && this.page === page) return this.close()
    this.show(page)
  }
  show(page: Page): void {
    if (!this.open) document.exitPointerLock?.()
    this.page = page
    this.sure = false
    this.window.hidden = false
    if (page === 'book') this.bookLayer = Math.min(this.bookLayer, this.progress.layer)
    this.draw()
    this.body.scrollTop = 0
    this.audio.play('click', 0.6)
  }
  close(): void {
    if (!this.open) return
    this.window.hidden = true
    this.body.innerHTML = ''
    this.audio.play('click', 0.5)
  }

  update(dt: number): void {
    // Trips count down while one looks at them.
    if (this.open && this.page === 'pets' && this.progress.save.trips.length && (this.tick -= dt) <= 0) {
      this.tick = 1
      this.old = true
    }
    if (!this.old) return
    this.old = false
    this.marks()
    if (this.open) this.draw()
  }

  // A red mark on the buttons that have something waiting.
  private marks(): void {
    const { progress: p, state } = this
    const s = p.save
    const upgrades = p.canUpgrade || (Object.keys(LINES) as Line[]).some((id) => {
      const price = p.linePrice(id)
      return price != null && p.money >= price
    })
    const tool = WORLDS.some((w, i) => !ownsTool(s, i) && toolOnSale(s, i) && s.wins >= w.tool.wins)
    const pets = s.trips.some((t) => state.session.now() >= t.until) || s.pets.some((a) => this.same(a).length >= PET_RULES.mergeCount)
    const on: Record<Page, boolean> = { upgrades, shop: tool || p.shopNews, pets, map: false, book: false }
    this.buttons.forEach((b, id) => b.classList.toggle('can', on[id]))
    this.buttons.get('pets')!.hidden = !s.petCount
    this.buttons.get('shop')!.hidden = !s.wins && !s.shop && !s.tools && s.layer < 1
    this.buttons.get('map')!.hidden = !s.dives
  }

  private same(pet: Pet): Pet[] {
    const s = this.progress.save
    return pet.stars >= PET_RULES.evolutions ? [] : s.pets.filter((p) => p.id === pet.id && p.stars === pet.stars && !s.trips.some((t) => t.n === p.n))
  }

  // --- What a button does -----------------------------------------------------------
  // Rewarded ads and video items (main wiring in ads.ts).
  ads: { available: boolean; reward: number; crate: number; video: { n: number; of: number } | null; busy: boolean; watch(kind: 'money' | 'crate'): void } | null = null
  refreshSoon(): void {
    this.old = true
  }

  private act(what: string, arg: string, button: HTMLElement): void {
    if (what === 'ad') return this.ads?.watch(arg as 'money' | 'crate')
    const { session } = this.progress
    const n = Number(arg)
    let no: string | null = null
    let sound: Parameters<HubAudio['play']>[0] = 'upgrade'
    switch (what) {
      case 'boss':
        this.progress.goAroundBoss(!this.progress.avoidBoss)
        this.toast(this.progress.avoidBoss ? 'Next dive: no boss, earn and train first' : 'Next dive: the boss!')
        this.old = true
        sound = 'goal'
        break
      case 'weight':
        no = session.do({ do: 'weight' })
        break
      case 'line':
        no = session.do({ do: 'line', id: arg as Line })
        break
      case 'item':
        no = session.do({ do: 'item', i: n })
        break
      case 'tool':
        no = session.do({ do: 'tool', world: n })
        break
      case 'egg':
        no = session.do({ do: 'egg' })
        sound = 'cash'
        break
      case 'pick':
        this.picked = this.picked === n ? 0 : n
        sound = 'select'
        this.old = true
        break
      case 'team':
        no = session.do({ do: 'team', n })
        sound = 'pet'
        break
      case 'send':
        no = session.do({ do: 'send', n })
        sound = 'whoosh'
        break
      case 'back':
        no = session.do({ do: 'back', n })
        sound = 'Uncommon'
        break
      case 'merge': {
        const p = this.progress.save.pets.find((q) => q.n === n)
        no = p ? session.do({ do: 'merge', id: p.id, stars: p.stars }) : 'unknown'
        sound = 'Epic'
        break
      }
      case 'start':
        no = session.do({ do: 'start', layer: n })
        if (!no) this.toast(`The Hole now leads to ${LAYERS[n].name}`)
        sound = 'goal'
        break
      case 'layer':
        this.bookLayer = n
        this.old = true
        sound = 'select'
        break
      case 'again':
        if (!this.sure) {
          this.sure = true
          button.textContent = 'Really start anew?'
          return
        }
        no = session.do({ do: 'again' })
        if (!no) this.close()
        sound = 'Legendary'
    }
    if (no) {
      const { save } = session
      const price = Number(button.dataset.price)
      this.toast(no === 'poor' && price ? `You need ${button.dataset.wins ? `${short(Math.ceil(price - save.wins))} more Wins` : `${cash(price - save.money)} more`}` : (WHY[no] ?? 'Not possible right now'))
      this.audio.play('deny', 0.5)
    } else this.audio.play(sound, 0.8)
  }

  // --- Pages -------------------------------------------------------------------------
  private draw(): void {
    const { name } = PAGES.find((p) => p.id === this.page)!
    this.title.innerHTML = `${{ upgrades: 'Upgrades', pets: 'Pets', map: 'The Hole', shop: 'Shop', book: 'Discovery Book' }[this.page] ?? name}<small><b class="m">${cash(this.progress.money)}</b><b class="w">${short(this.progress.wins)} Wins</b></small>`
    for (const b of this.window.querySelectorAll<HTMLElement>('nav button')) b.classList.toggle('on', b.dataset.page === this.page)
    const top = this.body.scrollTop
    this.body.innerHTML = { upgrades: () => this.upgrades(), pets: () => this.pets(), map: () => this.map(), shop: () => this.shop(), book: () => this.book() }[this.page]()
    this.body.scrollTop = top
  }

  private row(icon: string, name: string, text: string, button: string): string {
    return `<div class="row">${icon}<p><b>${name}</b><span>${text}</span></p>${button}</div>`
  }
  private buy(what: string, arg: string | number, price: number | null, wins = false, none = 'MAX'): string {
    const { save } = this.progress
    if (price == null) return `<button type="button" class="max" disabled>${none}</button>`
    const can = (wins ? save.wins : save.money) >= price
    return `<button type="button" data-do="${what}" data-arg="${arg}" data-price="${price}" ${wins ? 'data-wins="1"' : ''} class="${can ? '' : 'poor'} ${wins ? 'win' : ''}">${wins ? `${price.toLocaleString('en-US')} Wins` : cash(price)}</button>`
  }

  private effect(id: Line, level: number): string {
    switch (id) {
      case 'magnet':
        return `Coins fly to you from ${(3.1 + level * 0.7).toFixed(1)} m`
      case 'lootValue':
        return `Dives pay +${pct(1.05 ** level - 1)}`
      case 'luck':
        return `Rare pets hatch +${level * 6}% more often`
      case 'airControl':
        return `Steering and braking +${level * 8}%`
      case 'combo':
        return `Combos last +${level * 2}% longer and pay more`
      case 'petPower':
        return `Your team helps +${level * 4}% more`
      case 'farm':
        return `Pets earn +${level * 2}%`
    }
  }
  private upgrades(): string {
    const { progress: p } = this
    const next = p.nextWeight
    const now = p.weightAt(p.weight)
    const lbs = (n: number): string => `${n.toLocaleString('en-US')}lbs`
    const need = toughnessGate(p.layer) - p.save.toughness
    const goal = need > 0 && !isFree(p.layer) && LAYERS[p.layer + 1] ? ` · ${need} more recommended here` : ''
    const rows = [this.row(svg(LINE_ICONS.weight), 'Training Weight', next ? `${lbs(now.lbs)} > ${lbs(next.lbs)}: +${short(next.hp)} HP per lift${goal}` : `${lbs(now.lbs)}: +${short(now.hp)} HP per lift`, this.buy('weight', '', next?.price ?? null))]
    for (const id of Object.keys(LINES) as Line[]) {
      if (lineCap(id, p.layer) < 1) continue
      const price = p.linePrice(id)
      const level = p.lines[id]
      rows.push(this.row(svg(LINE_ICONS[id]), `${LINES[id].name} <i>${level}</i>`, this.effect(id, level + (price == null ? 0 : 1)), this.buy('line', id, price, false, 'NEXT LAYER')))
    }
    return `<div class="rows">${rows.join('')}</div>`
  }

  private card(p: Pet, note = ''): string {
    const s = this.progress.save
    const { rarity } = petKind(p.id)
    const trip = s.trips.some((t) => t.n === p.n)
    return `<button type="button" class="pet ${this.picked === p.n ? 'on' : ''} ${trip ? 'away' : ''}" style="--rarity:${RARITY[rarity].color}" data-do="pick" data-arg="${p.n}"><img alt="" draggable="false" src="${this.icons.get(p.id)}"><b>${petName(p)}</b><span>${note || perSecond(petPays(s, p))}</span>${s.team.includes(p.n) ? '<em>TEAM</em>' : ''}${this.same(p).length >= PET_RULES.mergeCount ? '<em class="merge">x3</em>' : ''}</button>`
  }
  private pets(): string {
    const { state } = this
    const s = this.progress.save
    const now = state.session.now()
    const picked = s.pets.find((p) => p.n === this.picked)
    const list = [...s.pets].sort((a, b) => petPays(s, b) - petPays(s, a) || a.n - b.n)
    const known = new Set(s.pets.map((p) => p.id)).size
    let detail = `<p class="hint">The best 4 at home earn money. Your team of ${teamSlots(s)} helps you on every dive. Tap a pet!</p>`
    if (picked) {
      const same = this.same(picked)
      const trip = s.trips.find((t) => t.n === picked.n)
      const inTeam = s.team.includes(picked.n)
      const buttons = trip
        ? now >= trip.until ? `<button type="button" data-do="back" data-arg="${picked.n}">OPEN GIFT</button>` : `<button type="button" class="max" disabled>BACK IN ${clock(trip.until - now)}</button>`
        : `<button type="button" data-do="team" data-arg="${picked.n}" class="${!inTeam && s.team.length >= teamSlots(s) ? 'poor' : ''}">${inTeam ? 'LEAVE TEAM' : 'JOIN TEAM'}</button>
           <button type="button" data-do="send" data-arg="${picked.n}" class="${s.trips.length >= tripSlots(s) ? 'poor' : ''}">EGG HUNT · 30 min</button>
           ${picked.stars < PET_RULES.evolutions ? `<button type="button" data-do="merge" data-arg="${picked.n}" class="${same.length >= PET_RULES.mergeCount ? '' : 'poor'}">MERGE ${Math.min(same.length, 3)}/3</button>` : ''}`
      detail = `<div class="detail" style="--rarity:${RARITY[petKind(picked.id).rarity].color}"><img alt="" src="${this.icons.get(picked.id)}"><p><b>${petName(picked)}</b><i>${petKind(picked.id).rarity} · ${pct(picked.size)}</i><span>${perSecond(petPays(s, picked))} · team ${helpText(s, picked)}</span></p><div class="acts">${buttons}</div></div>`
    }
    const trips = s.trips.map((t) => s.pets.find((p) => p.n === t.n)).filter((p) => !!p)
    return `${detail}<div class="facts"><span>Farm ${perSecond(state.rate)}</span><span>Team ${s.team.length}/${teamSlots(s)}</span><span>Egg hunts ${trips.length}/${tripSlots(s)}</span><span>Kinds ${known}/${PET_KINDS.length}</span><span>Room ${s.pets.length}/${PET_ROOM}</span></div><div class="pets">${list.map((p) => this.card(p, s.trips.some((t) => t.n === p.n) ? 'on an egg hunt' : '')).join('')}</div>`
  }

  private map(): string {
    const { progress: p } = this
    const s = p.save
    const here = LAYERS[s.layer]
    const next = LAYERS[s.layer + 1]
    const tick = (ok: boolean, text: string, of = ''): string => `<li class="${ok ? 'ok' : ''}"><i></i><span>${text}</span><b>${of}</b></li>`
    const danger = p.danger(s.layer)
    const long = p.longWay(s.start)
    const way = long ? `<p class="way long">The long way: your jump starts in ${LAYERS[long.from].name} and goes on to ${LAYERS[long.to].name} without healing. ${long.need} more ${long.need > 1 ? 'weights open' : 'weight opens'} the ${long.name} shortcut.</p>` : s.start ? `<p class="way">Shortcut open: you drop straight to ${LAYERS[s.start].name}.</p>` : ''
    const challenges = (n: number): string => challengesOf(n).map((c, i) => tick(challengeDone(s, n, i), c.text, `${s.challenges[n][i] ?? 0}/${c.goal}`)).join('')
    const need = finished(s) ? '' : `<div class="need"><h3>${next ? `To open ${next.name}` : 'To reach the end'}</h3><ul>
      ${tick(s.clears[s.layer] > 0, `Reach the bottom of ${here.name}`, pct(s.reach[s.layer]))}
      ${s.layer % 4 === 3 ? tick(s.bosses >= here.world, `Beat ${WORLDS[here.world - 1].boss.name}`, bossWaits(s) ? 'waiting!' : '') : ''}
      </ul>${danger ? `<p class="danger">${danger.word}! ${danger.have} of ${danger.of} recommended weights. You may go on without them, but it is much harder and pays less Money.</p>` : ''}<h3>Challenges (extra Wins)</h3><ul>${challenges(s.layer)}</ul></div>`
    // Left behind on the way down, still worth their Wins.
    const extra = LAYERS.map((l, n) => (n < s.layer && n >= s.layer - 4 && challengesDone(s, n) < challengesOf(n).length ? `<div class="need"><h3>${l.name}: extra Wins</h3><ul>${challenges(n)}</ul></div>` : '')).join('')
    const again = finished(s) ? `<div class="need end"><h3>You reached the end of the Hole</h3><p>Nobody dug it. It was waiting for visitors, and you came.${s.again ? ` You have done it ${s.again + 1} times.` : ''}</p><p>You can start anew from the grass: money, weights and layers begin again, your pets, tools, Wins and discoveries stay, and all loot is worth 25% more, for good.</p><button type="button" data-do="again">${this.sure ? 'Really start anew?' : 'JUMP IN ANEW'}</button></div>` : ''
    const worlds = WORLDS.map((w, i) => {
      if (LAYERS[i * 4].world > here.world + 1) return ''
      const layers = LAYERS.slice(i * 4, i * 4 + 4).map((l, k) => {
        const n = i * 4 + k
        if (n > s.layer) return `<div class="stop locked"><i style="background:${n === s.layer + 1 ? LAYER_LOOKS[n].bar : '#5a5450'}"></i><p><b>${n === s.layer + 1 ? l.name : '???'}</b><span>${depthText(l.from)}</span></p></div>`
        const stars = '★'.repeat(masteryOf(s, n)) + ((s.dares >>> n) & 1 ? ' DAREDEVIL' : '')
        const boss = n === s.layer && s.start === n && bossWaits(s) ? `<button type="button" data-do="boss">${p.avoidBoss ? 'FIGHT BOSS' : 'LEAVE BOSS'}</button>` : ''
        return `<div class="stop ${s.start === n ? 'on' : ''}"><i style="background:${LAYER_LOOKS[n].bar}"></i><p><b>${l.name} <em>${stars}</em></b><span>${depthText(l.from)} · ${s.clears[n] ? 'bottom reached' : `${pct(s.reach[n])} seen`} · ${l.mechanic}</span></p>${boss ? boss : s.start === n ? '<button type="button" class="max" disabled>HERE</button>' : `<button type="button" data-do="start" data-arg="${n}">JUMP HERE</button>`}</div>`
      })
      return `<h3>${i * 4 > s.layer ? '???' : w.name}</h3>${layers.join('')}`
    })
    return again + (way ? `<div class="need">${way}</div>` : '') + need + worlds.join('') + extra
  }

  private shop(): string {
    const s = this.progress.save
    const egg = eggKind(eggId(s.layer, 0))
    const rows = [this.row(`<img alt="" src="${eggIcon(egg.id)}">`, egg.name, 'One egg from this layer, delivered', this.buy('egg', '', eggPrice(s.layer)))]
    WORLDS.forEach((w, i) => {
      if (!toolOnSale(s, i) && !ownsTool(s, i)) {
        if (i * 4 <= s.layer + 4 && i * 4 + 1 > s.layer) rows.push(this.row(svg(TOOL_ICONS[i]), i * 4 <= s.layer ? w.tool.name : 'Tool: ???', `On sale from ${i * 4 + 1 === s.layer + 1 ? LAYERS[i * 4 + 1].name : `layer ${i * 4 + 2}`} on`, this.buy('', '', null, true, 'SOON')))
        return
      }
      rows.push(this.row(svg(TOOL_ICONS[i]), `Tool: ${w.tool.name}`, TOOL_TEXT[i], !ownsTool(s, i) ? this.buy('tool', i, w.tool.wins, true) : s.tool === i ? this.buy('', '', null, true, 'IN HAND') : `<button type="button" data-do="tool" data-arg="${i}">TAKE IT</button>`))
    })
    let soon = 2
    WINS_SHOP.forEach((it, i) => {
      if ((s.shop >>> i) & 1) return
      const [name, text = ''] = it.name.split(': ')
      if (itemOnSale(s, i)) rows.push(this.row(svg('M7 3h10v7a5 5 0 0 1-10 0zM12 15v4M8 21h8'), name, text || (name.startsWith('Hatching') ? 'Hatch one more egg at a time' : name.startsWith('Pet slot') ? 'One more pet in your team' : 'One more pet out on an egg hunt'), this.buy('item', i, it.wins, true)))
      else if (soon-- > 0) rows.push(this.row(svg('M7 3h10v7a5 5 0 0 1-10 0zM12 15v4M8 21h8'), name, `On sale from layer ${it.fromLayer} on`, this.buy('', '', null, true, 'SOON')))
    })
    const ads = this.ads
    if (ads?.available) {
      const film = svg('M4 6h16v12H4zM10 9l5 3-5 3z')
      const watch = (kind: string, label: string): string => `<button type="button" data-do="ad" data-arg="${kind}"${ads.busy ? ' disabled' : ''}>${label}</button>`
      if (ads.video) rows.unshift(this.row(film, 'Cash Crate', `${cash(ads.crate)} after ${ads.video.of} videos (${ads.video.n}/${ads.video.of})`, watch('crate', 'WATCH')))
      rows.unshift(this.row(film, 'Free money', `Watch a video, get ${cash(ads.reward)}`, watch('money', 'WATCH AD')))
    }
    return `<p class="hint">Wins come from new depths, perfect landings, challenges, discoveries and bosses.</p><div class="rows">${rows.join('')}</div>`
  }

  private book(): string {
    const s = this.progress.save
    const n = this.bookLayer
    const total = LAYERS.reduce((sum, _, i) => sum + discoveriesIn(i), 0)
    const tabs = LAYERS.slice(0, s.layer + 1).map((l, i) => `<button type="button" data-do="layer" data-arg="${i}" class="${i === n ? 'on' : ''}" style="--c:${LAYER_LOOKS[i].bar}" aria-label="${l.name}">${i + 1}</button>`).join('')
    const pets = PET_KINDS.filter((p) => p.layer === n && p.id.startsWith('p'))
    const have = new Set(s.pets.map((p) => p.id))
    const picture = (id: PetId): string => `<figure class="${have.has(id) ? '' : 'dark'}"><img alt="" src="${this.icons.get(id)}"><figcaption>${have.has(id) ? petKind(id).name : '???'}</figcaption></figure>`
    const entries = LAYER_LOOKS[n].discoveries.map((d, i) => (s.found.includes(`${n}.${i}`) ? `<div class="entry"><b>${d.name}</b><span>${d.text}</span></div>` : `<div class="entry dark"><b>???</b><span>${['Hidden behind the wall', 'Hidden behind the wall', 'Hidden behind the wall', 'Half way down, in the middle', 'It walks here', 'It flies here', 'Deep down, in the dark'][i] ?? 'Written on a stone somewhere'}</span></div>`))
    return `<div class="tabs">${tabs}</div><h3>${LAYERS[n].name}</h3><div class="figures">${pets.map((p) => picture(p.id)).join('')}</div>${entries.join('')}<p class="hint">${s.found.length} of ${total} discoveries. Fill a whole world and somebody moves in with you.</p>`
  }
}
