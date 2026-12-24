import type { Line } from '../src/hole/balance'

// How simulated people play. These are ASSUMPTIONS, not balance: correct them
// from real playtests (layers 1-4 first) and run `npm run sim` again.
export interface Persona {
  name: string
  skill: number // 0..1: combo quality and how deep a dive gets
  knockout: number // chance a dive ends knocked out
  weightless?: true // never buys a weight
  challengeStep: number // share of a challenge one dive finishes
  bossPhase: number // chance to win a boss phase at the first try
  pace: number // x on menus, walking, hatching and training
  diveTime: number // x on the length of a dive
  between: number // s in the Hub between two dives, besides the results
  extras: number // share of optional runs (hunts, trials, secrets, mastery) played
  eggs: number // share of the layer's eggs hatched
  skips: Line[] // upgrade lines ignored
  session: number // minutes of play per sitting
  away: number // hours until the next one
}

export const TYPICAL: Persona = { name: 'Typical', skill: 0.6, knockout: 0.3, challengeStep: 0.4, bossPhase: 0.55, pace: 1, diveTime: 1, between: 6, extras: 1, eggs: 1, skips: [], session: 75, away: 20 }
export const EFFICIENT: Persona = { name: 'Efficient', skill: 0.9, knockout: 0.14, challengeStep: 0.55, bossPhase: 0.75, pace: 0.85, diveTime: 0.95, between: 3, extras: 0.6, eggs: 0.7, skips: ['luck', 'airControl'], session: 120, away: 14 }
export const CASUAL: Persona = { name: 'Casual', skill: 0.35, knockout: 0.45, challengeStep: 0.3, bossPhase: 0.4, pace: 1.25, diveTime: 1.03, between: 14, extras: 1, eggs: 1, skips: [], session: 40, away: 30 }

// Chance that a dive to the bottom gets there with only `ready` of the layer's weights (economy.ts
// readiness, below 1). Fitted to what sim/browser/bot.js measured in the real game at skill 0.6-1.
export function dareChance(skill: number, ready: number): number {
  const x = -5 + 9 * (skill - 0.6) + 2.4 * ready
  return 1 / (1 + Math.exp(-x))
}

// Players who could break the economy.
export const STRESS: Persona[] = [
  { ...EFFICIENT, name: 'Offline abuser: 15 min, then 8 h away', session: 15, away: 8 },
  { ...EFFICIENT, name: 'Speedrunner: no optional content', skill: 1, knockout: 0.05, extras: 0, eggs: 0.3, session: 240 },
  { ...TYPICAL, name: 'Typical without any farm income', away: 0 },
  { ...CASUAL, name: 'Struggling: knocked out 70% of dives', skill: 0.2, knockout: 0.7, challengeStep: 0.25, bossPhase: 0.3 },
]
