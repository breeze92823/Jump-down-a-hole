import { CONTENT, DIVE, EGGS, FARM, HOLE_END, LAYERS, WINS_SHOP, WORLDS } from '../src/hole/balance'
import { LINE_IDS, carryShare, divePay, dropPay, dropSeconds, eggPrice, eggSize, eggTier, farmFactor, farmStore, hatchSlot, isFree, isWorldEnd, isWorldStart, layerContent, lineCap, linePrice, missingFor, petRate, readiness, shownDepth, toughnessCap, toughnessGate, toughnessPrice, wayFrom, winsFor } from '../src/hole/economy'
import type { DiveKind, Levels } from '../src/hole/economy'
import { dareChance } from './players'
import type { Persona } from './players'

// Plays the whole game once, activity by activity, on the real rules.

export type Activity = 'dive' | 'boss' | 'pets' | 'gym' | 'secrets'
export interface Run {
  opens: number[] // active minutes at which each layer opened; [24] = the ending
  dives: number[] // per layer
  spent: Record<Activity, number> // s
  spentByLayer: Record<Activity, number>[]
  diveSeconds: number[][] // per layer, all kinds
  buys: { t: number; dive: number; layer: number }[] // Money purchases
  tools: number[] // minutes from going on sale to being bought
  winsBuys: number[]
  winsLeft: number
  news: number[] // minutes at which something new appeared
  small: number[]
  medium: number[]
  big: number[]
  sameGoal: number // most dives any single required goal took (checkpoint, challenge, boss)
  levelCost: number // most dives one toughness level costs when nothing else is bought
  streak: number // most dives of the same kind in a row
  active: number // Money earned by playing
  farm: number // Money paid out by the farm
  pets: number // of the 96 layer pets
  long: number // jumps that went the long way
  early: number[] // readiness with which each layer's bottom was reached
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// x on the odds of a layer's bottom for whoever comes hurt from the one above. An assumption:
// the bot got too few people that far to measure it (bot.odds).
const LEG = 0.5
const HARD_STOP = 200 * 3600 // s; a run this long is stuck

export function simulate(p: Persona, seed: number): Run {
  const rand = mulberry32(seed)
  const around = (x: number, spread: number): number => x * (1 + (rand() * 2 - 1) * spread)
  const zero = (): Record<Activity, number> => ({ dive: 0, boss: 0, pets: 0, gym: 0, secrets: 0 })
  const run: Run = { opens: [0], dives: LAYERS.map(() => 0), spent: zero(), spentByLayer: LAYERS.map(zero), diveSeconds: LAYERS.map(() => []), buys: [], tools: [], winsBuys: [], winsLeft: 0, news: [0], small: [0], medium: [0], big: [0], sameGoal: 0, levelCost: 0, streak: 0, active: 0, farm: 0, pets: 0, long: 0, early: [] }

  let t = 0 // active seconds
  let session = 0
  let layer = 0
  let money = 0
  let wins = 0
  let bank = 0 // in the collector
  const pets: { rate: number; layer: number }[] = [] // on the farm, Money per second of each
  const pays = (r: { rate: number; layer: number }): number => r.rate * carryShare(r.layer, toughness) ** FARM.carry
  const farmRate = (): number => pets.reduce((n, r) => n + pays(r), 0) * farmFactor(levels.farm)
  const earn = (seconds: number): void => void (bank = Math.min(farmStore(farmRate()), bank + farmRate() * seconds))
  let toughness = 0
  let totalDives = 0
  let leftBehind = 0 // discoveries and secret rooms
  const levels = Object.fromEntries(LINE_IDS.map((id) => [id, 0])) as Levels
  const shop = [...WINS_SHOP]
  let lastKind: DiveKind | null = null
  let streak = 0
  let bounty = 0
  let usual = 0 // what a dive pays, smoothed
  const tools: { world: number; wins: number; since: number }[] = []

  const mark = (list: number[]): void => void list.push(t / 60)
  const spend = (what: Activity, seconds: number): void => {
    t += seconds
    session += seconds
    run.spent[what] += seconds
    run.spentByLayer[layer][what] += seconds
    earn(seconds)
    if (session < p.session * 60) return
    session = 0
    earn(p.away * 3600 * FARM.offlineRate)
  }
  const bought = (price: number): void => {
    money -= price
    spend('gym', 5 * p.pace)
    run.buys.push({ t: t / 60, dive: totalDives, layer })
    mark(run.small)
  }

  spend('dive', 20 * p.pace) // spawn, read one line, walk to the edge

  for (layer = 0; layer < LAYERS.length; layer++) {
    const def = LAYERS[layer]
    const world = WORLDS[def.world - 1]
    const content = layerContent(layer)
    const gate = toughnessGate(layer)
    const gateBefore = gate - def.toughness
    const ready = (): boolean => isFree(layer) || toughness >= gate // has what is recommended for the bottom
    let checkpoint = false
    let best = DIVE.startReach * 0.5
    let bossBeaten = false
    let bossPhase = 0
    let bossTries = 0
    let challenges = 0
    let challengeAt = 0
    let challengeDives = 0
    let mastery = 0
    const eggs: { tier: number; size: number }[] = [] // in the bag
    const BOUGHT = { tier: 0, size: 1 }
    let hatched = 0
    let dry = 0
    let checkpointDives = 0
    let sealed = false
    const found = [false, false, false, false]
    // Optional work still to do, and how much there was.
    const total = { hunt: Math.round(content.hunts * p.extras), explore: Math.round(content.explores * p.extras), care: Math.round(content.care * p.extras), eggs: Math.max(1, Math.round(content.eggs * p.eggs)), challenge: Math.round(CONTENT.challenges * (0.2 + 0.6 * p.extras)), mastery: Math.round(CONTENT.masteryLevels * p.extras) }
    const done = { hunt: 0, explore: 0, care: 0 }
    let secrets = 0
    let discoveries = 0
    // What was rushed past further up is still there to go back for.
    const hidden: number = CONTENT.discoveries[def.world - 1] + CONTENT.rareEvents + leftBehind
    mark(run.news) // a new place and its mechanic
    if (layer > 0 && isWorldStart(layer - 1)) tools.push({ world: def.world, wins: world.tool.wins, since: t })

    const hatch = (egg: { tier: number; size: number }): void => {
      spend('pets', EGGS.handleSeconds * p.pace)
      hatched++
      const slot = hatchSlot(rand(), dry, egg.tier, levels.luck)
      if (p.away) pets.push({ rate: petRate(layer, slot, egg.size), layer })
      pets.sort((a, b) => pays(b) - pays(a))
      pets.length = Math.min(pets.length, FARM.pets)
      dry = slot === 3 ? 0 : dry + 1
      if (!found[slot]) {
        found[slot] = true
        run.pets++
        mark(run.news)
        mark(run.medium)
      }
      mark(run.small)
    }

    // Murals, notes, creatures and the rare event, met on any dive.
    const discover = (): void => {
      if (discoveries >= hidden) return
      const quiet = t / 60 - run.news[run.news.length - 1]
      if (quiet < CONTENT.hintMinutes && rand() >= 0.02) return
      discoveries++
      if (discoveries % CONTENT.muralPieces === 0) mark(run.medium)
      mark(run.news)
      mark(run.small)
    }
    const dive = (kind: DiveKind): void => {
      // The way down: past the shortcuts in one drop, then every layer without its weights in full.
      const from = wayFrom(layer, toughness)
      const drop = dropSeconds(from)
      let above = 0 // s in those layers
      let brought = 0 // Money from them
      let down = true
      for (let i = from; i < layer && down; i++) {
        // Hurt from the layers before, and nothing heals.
        down = rand() < dareChance(p.skill, readiness(i, toughness)) * (i > from ? LEG : 1)
        const got = down ? 1 : 0.5 + rand() * 0.35
        above += around(LAYERS[i].dive * (0.35 + 0.65 * got), 0.08) * p.diveTime
        brought += Math.round(divePay(i, levels, { kind: 'push', reach: got, combo: around(p.skill, 0.2), knockedOut: !down, bounty: false }) * carryShare(i, toughness) * (i === from ? dropPay(i, from) : 1))
      }
      if (from < layer) run.long++
      if (!down) {
        spend('dive', drop + above + DIVE.resultSeconds + p.between)
        run.dives[layer]++
        totalDives++
        const farm = Math.floor(bank)
        spend('pets', 4 * p.pace)
        bank -= farm
        money += brought + farm
        run.active += brought
        run.farm += farm
        mark(run.small)
        discover()
        return
      }
      const progress = Math.max(-0.5, Math.min(1, (toughness - gateBefore) / def.toughness))
      // The danger zone holds back whoever has not all the weights (0.6 to 0.7 for the bot).
      const further = progress < 1 ? 0.25 : DIVE.fullReach - DIVE.startReach
      let reach = DIVE.startReach + further * progress + (p.skill - 0.6) * (progress < 0 ? 1 : 0.2) + (rand() * 2 - 1) * 0.12
      if (ready() && !checkpoint) reach += DIVE.gritPerTry * checkpointDives
      const lastTry = !checkpoint && ready() && checkpointDives >= DIVE.gritTries - 1
      if (lastTry) reach = 1
      // Without the weights the last stretch is up to skill alone.
      const dared = !ready() && !checkpoint && kind === 'push' && rand() < dareChance(p.skill, readiness(layer, toughness)) * (from < layer ? LEG : 1)
      const knockedOut = !lastTry && !dared && kind !== 'boss' && rand() < p.knockout
      if (knockedOut) reach *= 0.85
      reach = dared ? 1 : Math.min(ready() ? 1 : 0.95, Math.max(0.2, reach))
      const length = kind === 'boss' ? world.boss.seconds * (0.7 + 0.3 * rand()) : around(def.dive * (0.35 + 0.65 * reach), 0.08) * p.diveTime
      run.diveSeconds[layer].push(length)
      const share: Activity = kind === 'boss' || kind === 'hunt' || kind === 'trial' ? 'boss' : kind === 'explore' ? 'secrets' : 'dive'
      spend(share, drop + above + length + DIVE.resultSeconds + p.between)
      run.dives[layer]++
      totalDives++
      streak = kind === lastKind ? streak + 1 : 1
      lastKind = kind
      run.streak = Math.max(run.streak, streak)

      bounty += around(0.55 + p.skill * 0.5, 0.3)
      const bountyDone = bounty >= 1
      if (bountyDone) {
        bounty = 0
        mark(run.small)
      }
      const pay = Math.round(divePay(layer, levels, { kind, reach, combo: around(p.skill, 0.2), knockedOut, bounty: bountyDone }) * carryShare(layer, toughness) * (from === layer ? dropPay(layer, from) : 1)) + brought
      // Past the collector whenever there is something worth the walk.
      const farm = bank > pay * 0.2 ? Math.floor(bank) : 0
      if (farm) spend('pets', 4 * p.pace)
      usual = usual ? usual * 0.7 + (pay + farm) * 0.3 : pay + farm
      bank -= farm
      money += pay + farm
      run.active += pay
      run.farm += farm

      const records = Math.floor(reach * 10) - Math.floor(best * 10)
      if (records > 0) {
        wins += winsFor(layer, 'record') * records
        best = reach
        mark(run.small)
      }
      wins += winsFor(layer, 'perfect') * Math.round(p.skill * 3)
      if (!checkpoint && ready()) checkpointDives++
      if (reach >= 1 && !knockedOut) {
        if (!checkpoint) {
          run.early[layer] = readiness(layer, toughness)
          if (isWorldEnd(layer)) mark(run.big) // the way to the boss is free
        }
        checkpoint = true
        run.sameGoal = Math.max(run.sameGoal, checkpointDives)
      }
      if (!knockedOut && rand() < EGGS.foundPerDive) {
        const at = Math.max(rand(), rand()) * reach
        eggs.push({ tier: eggTier(at, rand()), size: eggSize(at, rand()) })
      }

      if (kind === 'challenge') {
        challengeDives++
        challengeAt += Math.max(1 / CONTENT.maxSameDives, around(p.challengeStep, 0.35)) * (layer === 0 ? CONTENT.firstLayerEase : 1)
        mark(run.small)
        if (challengeAt >= 0.999) {
          run.sameGoal = Math.max(run.sameGoal, challengeDives)
          challengeAt = challengeDives = 0
          challenges++
          wins += winsFor(layer, 'challenge')
          mark(run.medium)
          mark(run.news) // the next one is revealed
        }
      } else if (kind === 'mastery') {
        mark(run.small)
        if (++masteryRuns >= 2) {
          masteryRuns = 0
          mastery++
          wins += winsFor(layer, 'mastery')
          mark(run.medium)
          mark(run.news) // new hazards and routes
        }
      } else if (kind === 'hunt' || kind === 'trial') {
        done.hunt++
        wins += winsFor(layer, 'hunt')
        mark(run.small)
        mark(run.medium)
      } else if (kind === 'explore') {
        done.explore++
        mark(run.small)
        while (secrets < Math.round((CONTENT.secrets * done.explore) / total.explore)) {
          secrets++
          mark(run.news)
          mark(run.medium)
        }
      } else if (kind === 'boss') {
        bossTries++
        if (bossTries === 1) mark(run.news)
        // Under-trained: no help from earlier tries, and all three hits in one fight.
        const dared = !ready()
        bossPhase = dared && rand() < dareChance(p.skill, readiness(layer, toughness)) ? CONTENT.bossPhases - 1 : dared ? 0 : bossPhase
        if (dared && !bossPhase) return
        while (bossPhase < CONTENT.bossPhases && (dared || bossTries >= CONTENT.bossTries || rand() < p.bossPhase + 0.1 * (bossTries - 1))) {
          bossPhase++
          mark(run.small)
          if (bossPhase < CONTENT.bossPhases) mark(run.news)
        }
        if (bossPhase >= CONTENT.bossPhases) {
          bossBeaten = true
          if (!dared) run.sameGoal = Math.max(run.sameGoal, Math.min(bossTries, CONTENT.bossTries))
          wins += winsFor(layer, 'boss')
          mark(run.medium)
          mark(run.news)
        }
      }
      discover()
    }
    let masteryRuns = 0

    // In the Hub between dives.
    const hub = (): void => {
      while (eggs.length && hatched < total.eggs) hatch(eggs.shift()!)
      // Spread over the layer by its toughness progress.
      const through = (toughness - gateBefore) / def.toughness
      if (done.care < total.care && done.care / total.care < through) {
        done.care++
        spend('pets', EGGS.careSeconds * p.pace)
        mark(run.small)
        mark(run.medium) // an evolution or a new team bonus
      }
      for (let shopping = true; shopping; ) {
        shopping = false
        if (!p.weightless && toughness < toughnessCap(layer) && money >= toughnessPrice(toughness)) {
          bought(toughnessPrice(toughness))
          toughness++
          if (toughness <= gate) run.levelCost = Math.max(run.levelCost, toughnessPrice(toughness - 1) / usual)
          spend('gym', content.trainSeconds * p.pace)
          mark(run.small)
          shopping = true
          if (layer + 1 >= CONTENT.sealFromLayer && !sealed && toughness - gateBefore >= def.toughness / 2) {
            sealed = true
            mark(run.big)
            mark(run.medium)
          }
          continue
        }
        // Side upgrades wait while they would hold up the next level for long.
        let pick: (typeof LINE_IDS)[number] | null = null
        for (const id of LINE_IDS) {
          if (p.skips.includes(id) || levels[id] >= lineCap(id, layer)) continue
          if (!pick || linePrice(id, levels[id]) < linePrice(pick, levels[pick])) pick = id
        }
        const lineShare = LINE_IDS.reduce((n, id) => n + (lineCap(id, layer) > 0 ? lineCap(id, layer) - levels[id] : 0), 0) / LINE_IDS.length
        if (pick && money >= linePrice(pick, levels[pick]) && lineShare > 1 - (through + 1.5 / def.toughness)) {
          bought(linePrice(pick, levels[pick]))
          levels[pick]++
          shopping = true
        } else if (hatched + eggs.length < total.eggs && (hatched + 1) / total.eggs <= through + 0.15 && money >= eggPrice(layer)) {
          bought(eggPrice(layer))
          hatch(BOUGHT)
          shopping = true
        }
      }
      // Wins: the tool first, then whatever is cheapest.
      while (tools.length && wins >= tools[0].wins) {
        const tool = tools.shift()!
        wins -= tool.wins
        run.tools.push((t - tool.since) / 60)
        run.winsBuys.push(t / 60)
        mark(run.news)
        mark(run.medium)
      }
      // In a world's first layer the shop shows the coming tool: save up for it.
      const saving = layer > 0 && isWorldStart(layer) ? world.tool.wins : 0
      if (!tools.length && shop.length && shop[0].fromLayer <= layer + 1 && wins >= shop[0].wins + saving) {
        wins -= shop.shift()!.wins
        run.winsBuys.push(t / 60)
        mark(run.medium)
      }
    }

    // What to do next: whatever has the largest share still to go.
    const next = (): DiveKind => {
      const need = missingFor(layer, { checkpoint, bossBeaten })
      // Under-trained, the boss is tried now and then; the other dives earn weights.
      if (need.length === 1 && need[0] === 'boss' && (ready() || (lastKind !== 'boss' && rand() < 0.25))) return 'boss'
      if (need.includes('checkpoint') && ready()) {
        const last: DiveKind = 'push'
        return last === lastKind && streak >= CONTENT.maxSameDives - 1 ? 'trial' : last
      }
      const through = (toughness - gateBefore) / def.toughness
      let kind: DiveKind = 'push'
      let most = through
      const offer = (k: DiveKind, doneShare: number): void => {
        const left = 1 - doneShare + rand() * 0.25
        if (doneShare < 1 && left > 1 - most) {
          most = 1 - left
          kind = k
        }
      }
      offer('challenge', (challenges + challengeAt) / total.challenge)
      if (total.mastery) offer('mastery', (mastery + masteryRuns / 2) / total.mastery)
      if (total.hunt) offer(rand() < 0.5 && !tools.length && layer > 0 ? 'trial' : 'hunt', done.hunt / total.hunt)
      if (total.explore) offer('explore', done.explore / total.explore)
      // Never the same dive all evening: hidden routes in older worlds fill in.
      if (kind === lastKind && streak >= CONTENT.maxSameDives - 1) kind = kind === 'push' ? 'trial' : 'push'
      return kind
    }

    while (missingFor(layer, { checkpoint, bossBeaten }).length) {
      dive(next())
      hub()
      if (t > HARD_STOP) throw new Error(`${p.name} is stuck in ${def.name}`)
    }
    leftBehind = hidden - discoveries + Math.max(0, CONTENT.secrets - secrets)
    run.opens.push(t / 60)
    mark(run.big)
    if (isWorldEnd(layer)) mark(run.news) // story chapter, the Hub changes
  }
  if (shownDepth(LAYERS.length - 1, Infinity) !== HOLE_END) throw new Error('The Hole does not end at its end')
  run.winsLeft = wins
  return run
}

export const median = (list: number[]): number => quantile(list, 0.5)
export function quantile(list: number[], q: number): number {
  if (!list.length) return NaN
  const s = [...list].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}
export function gaps(times: number[]): number[] {
  const s = [...times].sort((a, b) => a - b)
  return s.slice(1).map((v, i) => v - s[i])
}
