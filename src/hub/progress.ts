// The player's own numbers as the Hub's views read them: health, money, gym,
// upgrades and the guide's goal. The rules are in hole/game.ts; this only asks
// and passes on what happened.
import { LAYERS, WINS_SHOP, WORLDS } from '../hole/balance'
import type { Line } from '../hole/balance'
import { isFree, isWorldEnd, lineCap, linePrice, readiness, toughnessCap, toughnessGate, toughnessPrice, wayFrom } from '../hole/economy'
import type { Levels } from '../hole/economy'
import { GOALS, TRAIN_GOAL, bossWaits, challengesDone, finished, gritOf, hpCap, repHp, weightLbs } from '../hole/game'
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
  | { type: 'boss' } // to be fought or left alone on the next dive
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
          if (e.type === 'opened' || e.type === 'loaded') this.avoidBoss = false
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
  // The layer the next jump is for...
  get start(): number {
    return this.save.start
  }
  // ...and the first one on the way there that has to be fallen through in full.
  get way(): number {
    return wayFrom(this.start, this.weight)
  }
  // Weights still missing for the first closed shortcut on the way to a layer; null = straight there.
  longWay(layer: number): { from: number; to: number; need: number; name: string } | null {
    const from = wayFrom(layer, this.weight)
    if (from >= layer) return null
    let first = 0
    while (readiness(first, this.weight) >= 1) first++
    return { from, to: layer, need: toughnessGate(first) - this.weight, name: LAYERS[first].name }
  }
  get goal(): Goal {
    return GOALS[this.save.goal]
  }
  // Share of all damage Grit takes away on the next dive.
  get grit(): number {
    return gritOf(this.save, this.start, this.facesBoss)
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
  // The most useful thing on the way to the next layer. Weights are advice, never a lock.
  get nextText(): string {
    const s = this.save
    if (finished(s)) return ''
    const { world } = LAYERS[s.layer]
    const name = LAYERS[s.layer + 1]?.name ?? 'the end'
    if (bossWaits(s)) return `Jump in and defeat ${WORLDS[world - 1].boss.name}!`
    const bottom = `Reach the bottom of ${LAYERS[s.layer].name} to open ${name}!`
    const long = this.longWay(s.layer)
    if (long) return `${long.need} more ${long.need > 1 ? 'weights open' : 'weight opens'} the ${long.name} shortcut!`
    if (!this.needsWeights) return !isFree(s.layer) && !this.atCap ? 'Train at the gym with your new weight' : bottom
    if (this.canUpgrade) return `A heavier weight makes ${LAYERS[s.layer].name} safer: buy it!`
    if (!this.atCap) return 'Train at the gym with your new weight'
    return bottom
  }
  // Fewer weights than recommended for the deepest layer.
  get needsWeights(): boolean {
    return readiness(this.layer, this.weight) < 1
  }
  // How dangerous a layer's bottom is for this player; null = they have what is recommended.
  danger(layer: number): { word: string; have: number; of: number } | null {
    const ready = readiness(layer, this.weight)
    if (ready >= 1) return null
    return { word: ready < 0.25 ? 'Very dangerous' : ready < 0.6 ? 'Dangerous' : 'Risky', have: this.weight, of: toughnessGate(layer) }
  }

  // --- The boss -----------------------------------------------------------------------
  // It waits in the deepest layer. Whoever would rather earn there first may go around it.
  avoidBoss = false
  get facesBoss(): boolean {
    return this.start === this.layer && bossWaits(this.save) && !this.avoidBoss
  }
  goAroundBoss(on: boolean): void {
    this.avoidBoss = on
    this.emit({ type: 'boss' })
  }
  // What the next layer asks for, and what is only recommended.
  get needs(): { text: string; have: string; ok: boolean }[] {
    const s = this.save
    const gate = toughnessGate(s.layer)
    return [
      { text: 'Recommended weights', have: `${Math.min(s.toughness, gate)}/${gate}`, ok: s.toughness >= gate },
      { text: 'Reach the bottom', have: `${Math.floor(s.reach[s.layer] * 100)}%`, ok: s.clears[s.layer] > 0 },
      ...(isWorldEnd(s.layer) ? [{ text: 'Beat', have: WORLDS[LAYERS[s.layer].world - 1].boss.name, ok: false }] : []),
    ]
  }
  get challengesDone(): number {
    return challengesDone(this.save, this.layer)
  }
  get shopNews(): boolean {
    return WINS_SHOP.some((it, i) => !((this.save.shop >>> i) & 1) && this.layer + 1 >= it.fromLayer && this.wins >= it.wins)
  }
}
