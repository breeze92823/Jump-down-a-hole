// The player's own numbers as the Hub's views read them: health, money, gym,
// upgrades and the guide's goal. The rules are in hole/game.ts; this only asks
// and passes on what happened.
import { DIVE, LAYERS, WINS_SHOP, WORLDS } from '../hole/balance'
import type { Line } from '../hole/balance'
import { challengesOf } from '../hole/catalog'
import { lineCap, linePrice, toughnessCap, toughnessGate, toughnessPrice } from '../hole/economy'
import type { Levels } from '../hole/economy'
import { GOALS, TRAIN_GOAL, bossWaits, challengeDone, challengesDone, finished, hpCap, missing, repHp, weightLbs } from '../hole/game'
import type { DiveOutcome, Goal, Save } from '../hole/game'
import type { Session } from './session'

export type { Goal }
export interface Weight {
  lbs: number
  hp: number // max health per lift
  price: number // money (never premium currency) to move up to this weight
}
export type ProgressEvent =
  | { type: 'rep'; hp: number }
  | { type: 'weight' }
  | { type: 'line'; id: Line }
  | { type: 'money' }
  | { type: 'goal' }
  | { type: 'opened'; layer: number }
  | { type: 'loaded' }
  | { type: 'dive'; result: DiveOutcome; best: boolean }

export class Progress {
  private listeners: ((e: ProgressEvent) => void)[] = []

  constructor(readonly session: Session) {
    session.game.on((e) => {
      switch (e.type) {
        case 'rep':
        case 'weight':
        case 'line':
        case 'goal':
        case 'opened':
        case 'loaded':
          return this.emit(e)
        case 'dive':
          return this.emit({ type: 'dive', result: e.result, best: e.result.best })
        case 'money':
        case 'collected':
        case 'free':
        case 'item':
        case 'tool':
          return this.emit({ type: 'money' })
      }
    })
  }
  on(fn: (e: ProgressEvent) => void): void {
    this.listeners.push(fn)
  }
  private emit(e: ProgressEvent): void {
    for (const fn of this.listeners) fn(e)
  }

  get save(): Save {
    return this.session.save
  }
  get maxHp(): number {
    return this.save.hp
  }
  get money(): number {
    return this.save.money
  }
  get wins(): number {
    return this.save.wins
  }
  get best(): number {
    return this.save.best
  }
  get dives(): number {
    return this.save.dives
  }
  get lines(): Levels {
    return this.save.lines
  }
  get layer(): number {
    return this.save.layer
  }
  // Where the next jump starts.
  get start(): number {
    return this.save.start
  }
  get goal(): Goal {
    return GOALS[this.save.goal]
  }
  // Share of all damage Grit takes away on the next dive.
  get grit(): number {
    return Math.min(this.save.tries, DIVE.gritTries - 1) * DIVE.gritPerTry
  }

  // --- Gym ---------------------------------------------------------------------------
  get weight(): number {
    return this.save.toughness
  }
  weightAt(n: number): Weight {
    return { lbs: weightLbs(n), hp: repHp(n), price: n ? toughnessPrice(n - 1) : 0 }
  }
  get nextWeight(): Weight | null {
    return this.weight >= toughnessCap(this.layer) ? null : this.weightAt(this.weight + 1)
  }
  get canUpgrade(): boolean {
    const next = this.nextWeight
    return !!next && this.money >= next.price
  }
  get atCap(): boolean {
    return this.maxHp >= hpCap(this.weight)
  }
  rep(): number {
    const before = this.maxHp
    this.session.do({ do: 'rep' })
    return this.maxHp - before
  }
  upgrade(): boolean {
    return !this.session.do({ do: 'weight' })
  }

  // Price of a line's next level, or null while there is none on sale.
  linePrice(id: Line): number | null {
    return this.lines[id] >= lineCap(id, this.layer) ? null : linePrice(id, this.lines[id])
  }
  buyLine(id: Line): boolean {
    return !this.session.do({ do: 'line', id })
  }

  // --- What to do next --------------------------------------------------------------
  get trained(): number {
    return this.save.trained
  }
  get goalText(): string {
    switch (this.goal) {
      case 'first-dive':
        return 'Jump into the Hole!'
      case 'train':
        return `Train to increase health (${this.trained}/${TRAIN_GOAL.train})`
      case 'buy': {
        const price = this.nextWeight?.price ?? 0
        return this.canUpgrade ? `Buy a heavier weight ($${price})` : `Dive to earn $${price} for a heavier weight`
      }
      case 'train-more':
        return `Train more (${this.trained}/${TRAIN_GOAL['train-more']})`
      case 'dive-deeper':
        return "You're tougher now. Jump in and dive deeper!"
      case 'free':
        return this.nextText
    }
  }
  // Always the one thing that is still missing for the next layer.
  get nextText(): string {
    const s = this.save
    if (finished(s)) return ''
    const { world } = LAYERS[s.layer]
    const name = LAYERS[s.layer + 1]?.name ?? 'the end'
    if (bossWaits(s)) return `Jump in and defeat ${WORLDS[world - 1].boss.name}!`
    const need = missing(s)
    if (need.includes('toughness')) {
      const left = toughnessGate(s.layer) - s.toughness
      if (this.canUpgrade) return `Buy a heavier weight (${left} more for ${name})`
      if (!this.atCap) return 'Train at the gym with your new weight'
      return `${left} more ${left > 1 ? 'weights' : 'weight'} to open ${name}`
    }
    if (need.includes('checkpoint')) return `Reach the bottom of ${LAYERS[s.layer].name}!`
    if (need.includes('challenges')) {
      const i = challengesOf(s.layer).findIndex((_, k) => !challengeDone(s, s.layer, k))
      const c = challengesOf(s.layer)[i]
      return `Challenge: ${c.text} (${s.challenges[s.layer][i] ?? 0}/${c.goal})`
    }
    return ''
  }
  get challengesDone(): number {
    return challengesDone(this.save, this.layer)
  }
  get shopNews(): boolean {
    return WINS_SHOP.some((it, i) => !((this.save.shop >>> i) & 1) && this.layer + 1 >= it.fromLayer && this.wins >= it.wins)
  }
}
