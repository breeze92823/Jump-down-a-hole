import { FARM, WINS_SHOP } from '../hole/balance'
import type { Rarity } from '../hole/balance'
import { eggKind, petKind } from '../hole/catalog'
import type { EggId } from '../hole/catalog'
import { farmStore } from '../hole/economy'
import { BAG, bankAt, farmPets, farmRate, petIncome, stationsOpen } from '../hole/game'
import type { Egg, Pet, Save } from '../hole/game'
import { LOCAL_PLOT, STATIONS } from './layout'
import type { StationStart } from './layout'
import type { Session } from './session'

// The local plot as the Hub's views read it: the egg bag, the hatching stations
// and the pets. The rules are in hole/game.ts; this keeps what is only of this
// screen (the egg in the hand) and passes on what happened.

export type { Egg, EggId, Pet, Rarity }
export { petIncome }

export const RARITY: Record<Rarity, { color: string; power: number }> = {
  Common: { color: '#b9f27c', power: 1 },
  Uncommon: { color: '#4fe3b0', power: 1.3 },
  Rare: { color: '#5cc8ff', power: 1.7 },
  Epic: { color: '#cf8bff', power: 2.3 },
  Legendary: { color: '#ffc53d', power: 2.8 },
  Mythic: { color: '#ff6b8f', power: 3.2 },
  Secret: { color: '#ffffff', power: 3.6 },
}

export const HOTBAR_SLOTS = BAG
export const FARM_CAPACITY = FARM.pets
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi']
// 950, 12.4K, 3.06M: short enough for every sign.
export function short(n: number): string {
  let i = 0
  while (n >= 999.5 && i < UNITS.length - 1) {
    n /= 1000
    i++
  }
  return `${i ? n.toFixed(n < 9.995 ? 2 : n < 99.95 ? 1 : 0).replace(/\.0+$|(\.\d*[1-9])0+$/, '$1') : Math.floor(n)}${UNITS[i]}`
}
// Depths, the same way: 419m, 5K, 12.5K, 1M. Rounded down, so nobody is told a depth they have not reached.
export function depthText(m: number): string {
  if (m < 1000) return `${Math.floor(m)}m`
  const [k, unit] = m < 1_000_000 ? [m / 1000, 'K'] : [m / 1_000_000, 'M']
  const tenth = k < 10 ? 100 : k < 100 ? 10 : 1
  return `${Math.floor(k * tenth + 1e-6) / tenth}${unit}`
}
export const cash = (n: number): string => `$${n < 100_000 ? Math.floor(n).toLocaleString('en-US') : short(n)}`
export const eggLabel = (e: Egg): string => `${eggKind(e.id).name} [${Math.round(e.size * 100)}%]`
export const perSecond = (rate: number): string => `$${rate < 10 ? rate.toFixed(2) : short(rate)}/s`
export const petName = (p: Pet): string => `${petKind(p.id).name}${p.stars ? ` ${'★'.repeat(p.stars)}` : ''}`

export interface Incubation {
  egg: EggId
  size: number
  placedAt: number // s, session clock
  hatchAt: number
}
// Why an egg can or cannot go into a station right now.
export type PlaceCheck = 'ok' | 'not-yours' | 'locked' | 'for-sale' | 'busy' | 'no-egg'

export type HubEvent =
  | { type: 'hotbar' }
  | { type: 'placed'; plot: number; station: number; egg: EggId }
  | { type: 'hatched'; plot: number; station: number; egg: EggId; pet: Pet; isNew: boolean }
  | { type: 'left'; pet: Pet; gift: number } // no more room for it
  | { type: 'pets' }
  | { type: 'stations' }
  | { type: 'collected'; amount: number }
  | { type: 'loaded' }
  | { type: 'plot'; plot: number } // another player's plot changed
  | { type: 'gone'; plot: number; station: number } // an egg there hatched or left

// What another player's plot holds, as they tell it (net.ts `base`). Times in ms.
export interface OtherPlot {
  s: ({ i: EggId; z: number; f: number; u: number } | null)[]
  o: number // stations open
  t: number // training weights bought
  r: number // $/s
  pets: Pet[]
}

export class HubState {
  selected = -1 // bag slot, -1 = nothing in hand
  readonly localPlot = LOCAL_PLOT
  private listeners: ((e: HubEvent) => void)[] = []
  private others = new Map<number, OtherPlot>()

  other(plot: number): OtherPlot | null {
    return this.others.get(plot) ?? null
  }
  setPlot(plot: number, next: OtherPlot | null): void {
    const before = this.others.get(plot)
    if (!before && !next) return
    if (next) this.others.set(plot, next)
    else this.others.delete(plot)
    for (let station = 0; station < STATIONS.length; station++) {
      const a = before?.s[station]
      const b = next?.s[station]
      if (a?.f === b?.f && a?.i === b?.i) continue
      if (a) this.emit({ type: 'gone', plot, station })
      if (b) this.emit({ type: 'placed', plot, station, egg: b.i })
    }
    this.emit({ type: 'plot', plot })
  }
  // What this player tells the others about their own plot.
  plotReport(): OtherPlot {
    const s = this.save
    return {
      s: s.stations.map((c) => c && { i: c.id, z: c.size, f: c.from, u: c.until }),
      o: stationsOpen(s),
      t: s.toughness,
      r: Math.round(this.rate * 100) / 100,
      pets: this.farm.map((p) => ({ ...p })),
    }
  }

  constructor(readonly session: Session) {
    session.game.on((e) => {
      switch (e.type) {
        case 'bag':
          if (this.selected >= 0 && !this.hotbar[this.selected]) this.selected = -1
          return this.emit({ type: 'hotbar' })
        case 'placed':
          return this.emit({ type: 'placed', plot: LOCAL_PLOT, station: e.station, egg: e.egg.id })
        case 'hatched':
          return this.emit({ type: 'hatched', plot: LOCAL_PLOT, station: e.station, egg: e.egg.id, pet: e.pet, isNew: e.isNew })
        case 'left':
        case 'collected':
        case 'pets':
          return this.emit(e)
        case 'merged':
        case 'trip':
          return this.emit({ type: 'pets' })
        case 'item':
        case 'opened':
          return this.emit({ type: 'stations' })
        case 'loaded':
          this.selected = -1
          this.emit({ type: 'loaded' })
          this.emit({ type: 'stations' })
          return this.emit({ type: 'hotbar' })
      }
    })
  }

  on(fn: (e: HubEvent) => void): void {
    this.listeners.push(fn)
  }
  private emit(e: HubEvent): void {
    for (const fn of this.listeners) fn(e)
  }

  get save(): Save {
    return this.session.save
  }
  seconds(): number {
    return this.session.now() / 1000
  }
  get hotbar(): (Egg | null)[] {
    return this.save.bag
  }
  get heldEgg(): Egg | null {
    return this.hotbar[this.selected] ?? null
  }
  get pets(): Pet[] {
    return this.save.pets
  }
  // Those that earn right now: the best few that are at home.
  get farm(): Pet[] {
    return farmPets(this.save)
  }
  get rate(): number {
    return farmRate(this.save)
  }
  get bank(): number {
    return bankAt(this.save, this.session.now())
  }
  get store(): number {
    return farmStore(this.rate)
  }

  // Selecting the slot already in hand puts it away.
  select(slot: number): void {
    if (slot < 0 || slot >= HOTBAR_SLOTS) return
    this.selected = slot === this.selected ? -1 : slot
    this.emit({ type: 'hotbar' })
  }

  access(plot: number, station: number): StationStart {
    if (plot !== LOCAL_PLOT) {
      const other = this.others.get(plot)
      return other ? (station < other.o ? 'open' : 'locked') : STATIONS[station].start
    }
    const open = stationsOpen(this.save)
    return station < open ? 'open' : station === open ? 'buyable' : 'locked'
  }
  // The shop item that opens the next station.
  get stationItem(): { i: number; wins: number; fromLayer: number } | null {
    const i = WINS_SHOP.findIndex((it) => it.name === `Hatching station ${stationsOpen(this.save) + 1}`)
    return i < 0 ? null : { i, ...WINS_SHOP[i] }
  }
  incubation(plot: number, station: number): Incubation | null {
    if (plot === LOCAL_PLOT) {
      const inc = this.save.stations[station]
      return inc && { egg: inc.id, size: inc.size, placedAt: inc.from / 1000, hatchAt: inc.until / 1000 }
    }
    const inc = this.others.get(plot)?.s[station]
    return inc ? { egg: inc.i, size: inc.z, placedAt: inc.f / 1000, hatchAt: inc.u / 1000 } : null
  }
  check(plot: number, station: number): PlaceCheck {
    if (plot !== LOCAL_PLOT) return 'not-yours'
    const access = this.access(plot, station)
    if (access === 'locked') return 'locked'
    if (access === 'buyable') return 'for-sale'
    if (this.save.stations[station]) return 'busy'
    return this.hotbar.some(Boolean) ? 'ok' : 'no-egg'
  }
  // The local plot's first station that would take an egg, or -1.
  freeStation(): number {
    const open = stationsOpen(this.save)
    const i = this.save.stations.findIndex((s, k) => k < open && !s)
    return i < open ? i : -1
  }

  // Places the egg in the hand, or else the first one in the bag.
  placeEgg(plot: number, station: number): PlaceCheck {
    const result = this.check(plot, station)
    if (result !== 'ok') return result
    const slot = this.heldEgg ? this.selected : this.hotbar.findIndex(Boolean)
    this.selected = -1
    this.session.do({ do: 'place', slot, station })
    return 'ok'
  }
  collect(): number {
    const amount = Math.floor(this.bank)
    return amount >= 1 && !this.session.do({ do: 'collect' }) ? amount : 0
  }

  // Everything that is due hatches. Not all at once after a long time away.
  private hatchIn = 0
  update(dt: number): void {
    if ((this.hatchIn -= dt) > 0) return
    const now = this.session.now()
    const i = this.save.stations.findIndex((s) => s && now >= s.until)
    if (i < 0) return
    this.hatchIn = 0.7
    this.session.do({ do: 'hatch', station: i })
  }
}
