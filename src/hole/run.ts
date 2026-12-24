import { DARE, LAYERS } from './balance'
import type { Tally } from './catalog'
import { carryShare, divePay, dropPay, layerEnd, perilAt, restAt, safeReach, shownDepth, strainAt, toughnessGate } from './economy'
import { speedOf } from './fall'
import { bountyOf, gritOf, guard, hpCap, lootFactor, owns, parOf, teamHelp } from './game'
import type { DiveReport, Egg, Save } from './game'

// The rules of one dive while it lasts: health, damage, combo, loot. Pure:
// dive.ts feeds it events and shows what comes back. What the dive is worth in
// the end is decided by game.ts from report().

export const RUN = {
  safe: 8.5, // m/s of landing that never hurts
  damage: 3, // % of health per m/s above it, at the top of the layer, for a newcomer
  deeper: 1.5, // that much more of it at the bottom
  centre: 0.5, // share of the damage in the middle of the target
  perfect: 1, // m from the middle that counts as PERFECT: no damage at all
  regen: 0.05, // of max health per second on your feet
  comboTime: 3.4, // s to keep a combo going
  comboStep: 4, // chain length per half a multiplier
  maxMultiplier: 5,
  smash: 0.18, // share of a landing's damage that breaking through something big costs
  mercy: 0.8, // s without damage after a hit
  revive: 0.5, // health after a Second Wind
}

// What comes along from the layer above on the long way down.
export interface Carried {
  health: number // 0..1
  revives: number
  egg: Egg | null
}

export class Run {
  health: number
  readonly maxHealth: number
  fallen = 0 // deepest point, physical m below the layer's start
  combo = 0
  bestCombo = 0
  comboLeft = 0 // s
  points = 0
  hits = 0 // on the boss
  revives: number
  readonly tally: DiveReport['tally'] = { smash: 0, coins: 0, near: 0, perfect: 0, combo: 0, ring: 0, stomp: 0 }
  readonly bounty: ReturnType<typeof bountyOf>
  readonly found: string[] = []
  egg: Egg | null = null // carried, kept only by getting home on your own feet
  eggIndex = -1 // which of the shaft's eggs it is
  readonly comboTime: number
  readonly regen: number
  private readonly toughness: number
  private readonly speed: number
  private safe = 0 // s
  private taken = 0 // all damage, in shares of max health, also what went beyond the last bit
  private rested = 0 // the same for healing

  // passed = layers the shortcut went past on the way here.
  constructor(readonly layer: number, private save: Save, seed: number, readonly boss: boolean, private passed = 0, readonly above: Carried | null = null) {
    this.maxHealth = save.hp
    this.health = above ? Math.max(1, Math.round(save.hp * above.health)) : save.hp
    this.bounty = bountyOf(seed)
    this.toughness = (guard(layer, save.hp) * (1 + teamHelp(save, 'armour'))) / (1 - gritOf(save, layer, boss))
    this.speed = speedOf(layer)
    this.comboTime = RUN.comboTime * (1 + teamHelp(save, 'combo') + 0.02 * save.lines.combo + (owns(save, 'Long Combo') ? 0.35 : 0))
    this.regen = above ? 0 : RUN.regen * (1 + teamHelp(save, 'heal') * 3)
    this.revives = above ? above.revives : owns(save, 'Second Wind') ? 1 : 0
    this.egg = above?.egg ?? null
  }

  get reach(): number {
    return Math.min(1, this.fallen / LAYERS[this.layer].shaft)
  }
  get depth(): number {
    return Math.floor(shownDepth(this.layer, this.fallen))
  }
  get left(): number {
    return layerEnd(this.layer) - this.depth
  }
  get multiplier(): number {
    return Math.min(RUN.maxMultiplier, 1 + Math.floor(this.combo / RUN.comboStep) * 0.5)
  }
  get dead(): boolean {
    return this.health <= 0
  }
  get bountyDone(): boolean {
    return this.tally[this.bounty.id] >= this.bounty.goal
  }

  // What the dive is worth if it ends now (game.ts endDive does the same).
  pay(knockedOut: boolean): number {
    const reach = this.boss ? Math.max(this.reach, this.hits / 3) : this.reach
    const combo = Math.min(1, this.points / (parOf(this.layer) * Math.max(0.15, this.reach)))
    return Math.round(divePay(this.layer, this.save.lines, { kind: this.boss ? 'boss' : 'push', reach, combo, knockedOut, bounty: this.bountyDone }) * lootFactor(this.save) * carryShare(this.layer, this.save.toughness) * dropPay(this.layer, this.passed))
  }

  fallTo(metres: number): void {
    this.fallen = Math.max(this.fallen, metres)
  }

  // Adds to a tally; true when that finished the bounty.
  count(what: Tally | 'stomp', n = 1): boolean {
    const before = this.bountyDone
    this.tally[what] += n
    return !before && this.bountyDone
  }

  // Something skilful happened: the chain goes on.
  chain(points: number): void {
    this.combo++
    this.comboLeft = this.comboTime
    this.points += points * this.multiplier
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    this.tally.combo = this.bestCombo
  }
  coin(): void {
    this.points += this.multiplier
    if (this.combo) this.comboLeft = Math.max(this.comboLeft, this.comboTime * 0.5)
  }

  // From percent of a newcomer's health to this player's points.
  private points100(percent: number): number {
    return Math.round((percent * (1 + RUN.deeper * this.reach) * strainAt(this.layer, this.save.toughness, this.reach) * this.maxHealth) / 100 / this.toughness)
  }
  // Damage of a landing at `speed`. centre: 0 = the platform's edge, 1 = dead centre.
  landingDamage(speed: number, centre: number): number {
    return this.points100(Math.max(0, speed / this.speed - this.softSpeed) * RUN.damage * (1 - (1 - RUN.centre) * centre))
  }
  // Bursting through something big. Never the last bit of health: that takes a landing.
  crash(speed: number): number {
    const damage = Math.max(0, Math.min(Math.ceil(this.health) - 1, Math.round(this.landingDamage(speed, 0) * RUN.smash)))
    this.health -= damage
    this.taken += damage / this.maxHealth
    return damage
  }
  land(speed: number, centre: number, perfect: boolean): number {
    if (perfect) return 0
    const damage = this.suffer(this.landingDamage(speed, centre))
    this.health -= damage
    this.safe = RUN.mercy
    return damage
  }
  // Landings up to this speed never hurt, m/s in the first layer.
  get softSpeed(): number {
    return RUN.safe - DARE.soft * perilAt(this.layer, this.save.toughness, this.reach)
  }
  // Takes what is left at most, but remembers all of it.
  private suffer(points: number): number {
    this.taken += points / this.maxHealth
    return Math.min(this.health, points)
  }
  // Deeper than the weights are good for: rests stop healing, everything hurts more.
  get tooDeep(): boolean {
    return this.reach > safeReach(this.layer, this.save.toughness)
  }
  // How many more weights, trained, would have been enough for the very same dive.
  // 0 = the ones there are, trained to the end; null = the recommended ones would not have been either.
  get rescue(): number | null {
    const { layer, save, reach } = this
    const began = this.above?.health ?? 1
    const now = guard(layer, save.hp) / strainAt(layer, save.toughness, reach)
    for (let n = 0; n <= Math.max(0, toughnessGate(layer) - save.toughness); n++) {
      const then = guard(layer, hpCap(save.toughness + n)) / strainAt(layer, save.toughness + n, reach)
      if ((this.taken * now) / then < began + this.rested) return n
    }
    return null
  }
  // Hazards, in percent. Returns the damage done, 0 while still protected.
  hurt(percent: number): number {
    if (this.safe > 0) return 0
    this.safe = RUN.mercy
    this.combo = this.comboLeft = 0
    const damage = this.suffer(this.points100(percent))
    this.health -= damage
    return damage
  }
  // Heat and cold: slow, steady, and the combo lives.
  burn(percent: number): number {
    const damage = this.suffer(Math.max(1, this.points100(percent)))
    this.health -= damage
    return damage
  }
  // Up again after a knock-out.
  rise(share: number): void {
    this.health = Math.max(1, Math.round(this.maxHealth * share))
    this.rested += share
    this.safe = 2
  }

  // True when a combo of 3 or more just ran out.
  update(dt: number, standing: boolean): boolean {
    this.safe -= dt
    if (standing) {
      const before = this.health
      this.health = Math.min(this.maxHealth, before + this.maxHealth * this.regen * restAt(this.layer, this.save.toughness, this.reach) * dt)
      this.rested += (this.health - before) / this.maxHealth
    }
    if (!this.combo) return false
    this.comboLeft -= dt
    if (this.comboLeft > 0) return false
    const lost = this.combo >= 3
    this.combo = 0
    return lost
  }

  // Into the next layer.
  get carried(): Carried {
    return { health: this.health / this.maxHealth, revives: this.revives, egg: this.egg }
  }
  report(out: boolean): DiveReport {
    return { fallen: this.fallen, points: Math.round(this.points), tally: { ...this.tally }, out, egg: this.eggIndex, found: [...this.found], hits: this.hits }
  }
}
