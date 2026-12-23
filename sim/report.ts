import { CONTENT, DIVE, FARM, HOLE_END, LAYERS, LINES, SHARE, TARGET_HOURS, WORLDS } from '../src/hole/balance'
import { LINE_IDS, divePay, layerEnd, linePrice, toughnessGate, toughnessPrice } from '../src/hole/economy'
import type { Levels } from '../src/hole/economy'
import { CASUAL, EFFICIENT, STRESS, TYPICAL } from './players'
import type { Persona } from './players'
import { gaps, median, quantile, simulate } from './simulate'
import type { Activity, Run } from './simulate'

const PLAYERS = 200 // simulated per persona
const END = LAYERS.length
const opensAt = [...LAYERS.map((l) => l.opensAt), TARGET_HOURS.typical * 60]
const play = (p: Persona, n: number, seed: number): Run[] => Array.from({ length: n }, (_, i) => simulate(p, seed + i))
const hours = (r: Run): number => r.opens[END] / 60
const top = (list: number[]): number => list.reduce((a, b) => Math.max(a, b), -Infinity)
const total = (list: number[]): number => list.reduce((a, b) => a + b, 0)
const longest = (times: number[]): number => Math.max(...gaps(times))
const within = (runs: Run[], pick: (r: Run) => number[], limit: number): number => {
  const all = runs.flatMap((r) => gaps(pick(r)))
  return all.filter((g) => g <= limit).length / all.length
}

// Fits each layer's price so a typical player takes as long as the table says.
export function tune(): number[] {
  for (let round = 0; round < 40; round++) {
    const runs = play(TYPICAL, 60, 1000)
    LAYERS.forEach((l, i) => {
      const took = median(runs.map((r) => r.opens[i + 1] - r.opens[i]))
      l.price *= ((opensAt[i + 1] - opensAt[i]) / took) ** 0.8
      l.price = Math.min(10, Math.max(0.3, l.price))
    })
  }
  return LAYERS.map((l) => Math.round(l.price * 100) / 100)
}

const h = (n: number): string => `${n.toFixed(1)} h`
const min = (n: number): string => `${n.toFixed(1)} min`
const pct = (n: number): string => `${(n * 100).toFixed(1)}%`
const clock = (m: number): string => `${Math.floor(Math.round(m) / 60)}:${String(Math.round(m) % 60).padStart(2, '0')}`

export interface Check {
  rule: string
  ok: boolean
  result: string
}

export function report(): { markdown: string; checks: Check[] } {
  // Other seeds than tune() uses, so the fit is checked on players it never saw.
  const typical = play(TYPICAL, PLAYERS, 50_000)
  const efficient = play(EFFICIENT, PLAYERS, 60_000)
  const casual = play(CASUAL, PLAYERS, 70_000)
  const stress = STRESS.map((p, i) => ({ p, runs: play(p, PLAYERS / 2, 80_000 + i * 1000) }))
  const main = [typical, efficient, casual]
  const everyone = [...main, ...stress.map((s) => s.runs)].flat()
  const mid = (runs: Run[], f: (r: Run) => number): number => median(runs.map(f))
  const opens = (runs: Run[], i: number): number => mid(runs, (r) => r.opens[i])

  const off = opensAt.map((want, i) => (i === 0 ? 0 : opens(typical, i) / want - 1))
  const worst = off.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a))
  const shares = (Object.keys(SHARE) as Activity[]).map((k) => ({ k, want: SHARE[k], got: mid(typical, (r) => r.spent[k] / total(Object.values(r.spent))) }))
  const diveGap = (r: Run): number => longest([0, ...r.buys.map((b) => b.dive)])
  const divesPerBuy = LAYERS.map((_, i) => mid(efficient, (r) => r.dives[i] / r.buys.filter((b) => b.layer === i).length))
  const lengths = (runs: Run[], i: number): number[] => runs.flatMap((r) => r.diveSeconds[i])
  const late = lengths(typical, 8).concat(...LAYERS.slice(9).map((_, i) => lengths(typical, i + 9)))
  const first = typical.map((r) => r.diveSeconds[0][0])
  const everyDive = LAYERS.flatMap((_, i) => lengths(typical, i))
  const full = Object.fromEntries(LINE_IDS.map((id) => [id, 0])) as Levels
  const clean = divePay(0, full, { kind: 'push', reach: 0.6, combo: 0.5, knockedOut: false })
  const out = divePay(0, full, { kind: 'push', reach: 0.6, combo: 0.5, knockedOut: true })
  const pets = [...LAYERS.flatMap((l) => l.pets), ...WORLDS.flatMap((w) => [w.boss.pet, w.secretPet])]
  const names = new Set(pets.map((p) => p[0]))
  let rising = true
  for (let i = 1; i < toughnessGate(END - 1); i++) rising &&= toughnessPrice(i) >= toughnessPrice(i - 1)
  for (const id of LINE_IDS) for (let i = 1; i <= END - LINES[id].fromLayer; i++) rising &&= linePrice(id, i) >= linePrice(id, i - 1)
  const farm = Math.max(...everyone.map((r) => r.farm / r.active))
  const range = (runs: Run[]): string => `${h(median(runs.map(hours)))} (middle 90%: ${quantile(runs.map(hours), 0.05).toFixed(1)}-${quantile(runs.map(hours), 0.95).toFixed(1)})`

  const checks: Check[] = [
    { rule: 'Layers open within 10% of the table (typical)', ok: off.every((o) => Math.abs(o) <= 0.1), result: `worst ${worst > 0 ? '+' : ''}${pct(worst)}` },
    { rule: 'Typical player finishes in about 48 h', ok: Math.abs(mid(typical, hours) - 48) <= 1, result: range(typical) },
    { rule: 'Efficient player needs at least 40 h', ok: quantile(efficient.map(hours), 0.05) >= TARGET_HOURS.efficientMin, result: range(efficient) },
    { rule: 'Casual player needs 55-60 h', ok: mid(casual, hours) >= TARGET_HOURS.casual[0] && mid(casual, hours) <= TARGET_HOURS.casual[1], result: range(casual) },
    { rule: 'Nobody can rush below 40 h (stress players)', ok: stress.every((s) => mid(s.runs, hours) >= 40), result: stress.map((s) => h(mid(s.runs, hours))).join(', ') },
    { rule: 'Time split within 2 points of 60/12/12/8/8', ok: shares.every((s) => Math.abs(s.got - s.want) <= 0.02), result: shares.map((s) => `${s.k} ${pct(s.got)}`).join(', ') },
    { rule: 'First dive lasts 20-40 s', ok: quantile(first, 0.02) >= 20 && quantile(first, 0.98) <= 40, result: `${quantile(first, 0.02).toFixed(0)}-${quantile(first, 0.98).toFixed(0)} s` },
    { rule: 'Dives from World 3 on usually last 2-4 min', ok: median(late) >= 120 && quantile(late, 0.9) <= 240, result: `median ${(median(late) / 60).toFixed(1)} min` },
    { rule: 'No dive is longer than 6 min', ok: top(everyDive) <= 360, result: min(top(everyDive) / 60) },
    { rule: 'A knocked-out dive keeps at least 40%', ok: out / clean >= 0.4 && DIVE.knockoutKeeps >= 0.4, result: pct(out / clean) },
    { rule: 'Efficient player buys at least every 4 dives on average, in every layer', ok: divesPerBuy.every((d) => d <= 4), result: `${Math.min(...divesPerBuy).toFixed(1)}-${Math.max(...divesPerBuy).toFixed(1)} dives` },
    { rule: 'Longest wait for a purchase (efficient) is 4 dives', ok: mid(efficient, diveGap) <= 4, result: `${mid(efficient, diveGap)} dives, ${min(mid(efficient, (r) => longest(r.buys.map((b) => b.t))))}` },
    { rule: 'Something new at least every 20 min', ok: main.every((runs) => within(runs, (r) => r.news, 20) >= 0.999), result: main.map((runs) => `${pct(within(runs, (r) => r.news, 20))} (longest usually ${mid(runs, (r) => longest(r.news)).toFixed(0)} min)`).join(', ') },
    { rule: 'A small goal done every 5 min', ok: within(typical, (r) => r.small, 5) >= 0.95, result: `${pct(within(typical, (r) => r.small, 5))} of the time` },
    { rule: 'A medium goal done every 30 min', ok: within(typical, (r) => r.medium, 30) >= 0.99, result: `${pct(within(typical, (r) => r.medium, 30))} of the time` },
    { rule: 'A big goal done every 3 h', ok: mid(typical, (r) => longest(r.big)) <= 180, result: `longest ${clock(mid(typical, (r) => longest(r.big)))}` },
    { rule: 'No required goal takes more than 5 dives (anyone)', ok: everyone.every((r) => r.sameGoal <= CONTENT.maxSameDives), result: `most ${Math.max(...everyone.map((r) => r.sameGoal))}` },
    { rule: 'Never more than 5 dives of one kind in a row', ok: everyone.every((r) => r.streak <= CONTENT.maxSameDives), result: `most ${Math.max(...everyone.map((r) => r.streak))}` },
    { rule: 'One toughness level costs at most 5 dives (typical, casual)', ok: mid(typical, (r) => r.levelCost) <= 5 && mid(casual, (r) => r.levelCost) <= 5, result: `${mid(typical, (r) => r.levelCost).toFixed(1)}, ${mid(casual, (r) => r.levelCost).toFixed(1)}` },
    { rule: 'Farm + offline income at most 25% of active', ok: farm <= FARM.limit + 1e-9, result: `typical ${pct(mid(typical, (r) => r.farm / r.active))}, highest ${pct(farm)}` },
    { rule: 'Each tool is affordable within 30 min (typical)', ok: WORLDS.every((_, i) => mid(typical, (r) => r.tools[i]) <= 30), result: WORLDS.map((_, i) => mid(typical, (r) => r.tools[i]).toFixed(0)).join('/') + ' min' },
    { rule: '108 different pets', ok: pets.length === 108 && names.size === 108, result: String(names.size) },
    { rule: 'Depths and prices only ever rise', ok: rising && LAYERS.every((l, i) => layerEnd(i) > l.from) && layerEnd(END - 1) === HOLE_END, result: rising ? 'yes' : 'no' },
  ]

  const md: string[] = [
    '# The 48-hour simulation',
    '',
    '*Written by `npm run sim`. Do not edit: change `src/hole/balance.ts` or `sim/players.ts` and run it again.*',
    '',
    `${PLAYERS} typical, ${PLAYERS} efficient and ${PLAYERS} casual players, plus ${stress.length} kinds of extreme player, each play the whole game dive by dive on the real rules (\`src/hole/economy.ts\`).`,
    '',
    '**What it proves:** the prices, rewards and amount of content fit together. **What it cannot prove:** that real people play like `sim/players.ts` assumes, or that it is fun. The layer prices were fitted to the "Opens at" table, so those times match by design; the other rules are results. Layers 1-4 must be compared with real playtests in Phase 4.',
    '',
    '## Rules',
    '',
    '| Rule | Result | |',
    '|---|---|---|',
    ...checks.map((c) => `| ${c.rule} | ${c.result} | ${c.ok ? 'pass' : '**FAIL**'} |`),
    '',
    '## Time to reach each layer',
    '',
    'Active time (h:mm), median player. "Dives" and "Money buys" are for the typical player inside that layer.',
    '',
    '| # | Layer | Target | Typical | Off | Efficient | Casual | Dives | Dive length | Money buys |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...LAYERS.map((l, i) => `| ${i + 1} | ${l.name} | ${clock(l.opensAt)} | ${clock(opens(typical, i))} | ${i ? `${off[i] > 0 ? '+' : ''}${pct(off[i])}` : '-'} | ${clock(opens(efficient, i))} | ${clock(opens(casual, i))} | ${mid(typical, (r) => r.dives[i])} | ${clock(median(lengths(typical, i)))} | ${mid(typical, (r) => r.buys.filter((b) => b.layer === i).length)} |`),
    `| | THE VERY END | ${clock(opensAt[END])} | ${clock(opens(typical, END))} | ${off[END] > 0 ? '+' : ''}${pct(off[END])} | ${clock(opens(efficient, END))} | ${clock(opens(casual, END))} | ${mid(typical, (r) => total(r.dives))} in all | | ${mid(typical, (r) => r.buys.length)} in all |`,
    '',
    'Dive length is m:ss.',
    '',
    '## Players compared',
    '',
    '| Player | Finishes | Dives | Longest without a Money purchase | Longest without anything new | Farm / active income | Layer pets found (of 96) |',
    '|---|---|---|---|---|---|---|',
    ...[{ p: TYPICAL, runs: typical }, { p: EFFICIENT, runs: efficient }, { p: CASUAL, runs: casual }, ...stress].map(({ p, runs }) => `| ${p.name} | ${h(mid(runs, hours))} | ${mid(runs, (r) => total(r.dives))} | ${mid(runs, diveGap)} dives, ${min(mid(runs, (r) => longest(r.buys.map((b) => b.t))))} | ${min(mid(runs, (r) => longest(r.news)))} | ${pct(mid(runs, (r) => r.farm / r.active))} | ${mid(runs, (r) => r.pets)} |`),
    '',
    '## Not simulated',
    '',
    'Expeditions, pet abilities and team bonuses, daily quests and rewards, the daily modifier, and what the Wins upgrades do to a dive. Each of these makes players faster, so rebalance when it is built. Bounties and the income upgrades are simulated.',
    '',
  ]
  return { markdown: md.join('\n'), checks }
}
