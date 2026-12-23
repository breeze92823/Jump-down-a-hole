import { mulberry32 } from '../textures.js'
import { SECTION, isLevel, landmarkSlot } from './catalog'
import type { Kind } from './kit'

// The format of a handmade stretch of shaft, and the picker that strings them
// together. Pure data and rules.
//
// Positions are cylindrical: `a` = degrees around the shaft, `r` = metres from
// its middle, `d` = metres below the section's top. Local +z points to the wall.

export interface Piece {
  k: Kind
  a: number
  r: number
  d: number
  s?: number // scale
  turn?: number // extra degrees about the vertical
  tilt?: number // degrees; + = the wall side is higher
  roll?: number // degrees about the line to the wall
  spin?: number // degrees/s around the shaft's middle
  bob?: number // m of up and down movement
  pump?: number // m it shoots toward the middle and back
  blink?: number // s: comes and goes in this rhythm
  beat?: number // 0..1, where in its rhythm it starts
  fake?: boolean // looks solid, is not
  to?: [a: number, r: number, d: number] // where a portal comes out
}
export interface Coin {
  a: number
  r: number
  d: number
}
export interface Section {
  name: string
  pieces: Piece[] // in every version
  coins: Coin[]
  easy?: Piece[]
  normal?: Piece[]
  hard?: Piece[]
}
export type Difficulty = 0 | 1 | 2

export { SECTION }
export const piece = (k: Kind, a: number, r: number, d: number, more: Partial<Piece> = {}): Piece => ({ k, a, r, d, ...more })
// n pieces spread around the shaft, each a little lower than the last if `drop` is set.
export const around = (n: number, k: Kind, a: number, r: number, d: number, more: Partial<Piece> = {}, drop = 0): Piece[] => Array.from({ length: n }, (_, i) => piece(k, a + (i * 360) / n, r, d + i * drop, more))
// A line of coins from one point to another, evenly spaced along the spiral between them.
export const trail = (n: number, from: [a: number, r: number, d: number], to: [a: number, r: number, d: number]): Coin[] =>
  Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0
    return { a: from[0] + (to[0] - from[0]) * t, r: from[1] + (to[1] - from[1]) * t, d: from[2] + (to[2] - from[2]) * t }
  })

export interface Placed {
  section: Section
  difficulty: Difficulty
  top: number // m below the layer's start
  turn: number // degrees the whole section is turned...
  mirror: boolean // ...and whether it is flipped
}
export interface LayerSections {
  first: Section // always the same, so the way in is familiar
  landmark: Section
  level: Section // nearly closed floors (catalog.ts isLevel)
  random: Section[]
  roomSlots: [number, number] // a secret room hides somewhere between these
  rooms: number
}
export interface Shaft {
  seed: number
  placed: Placed[]
  room: { index: number; top: number; side: number } // which secret room, m below the start, wall side 0..23
  rare: number // slot in which the rare event starts, -1 = none this time
}

export const RARE_CHANCE = 1 / 12

// One dive's shaft: the same seed always gives the same one. `mastery` 0..1 is
// how much of the layer the player has already beaten; it brings the harder versions.
export function buildShaft(index: number, layer: LayerSections, length: number, seed: number, mastery: number): Shaft {
  const rand = mulberry32(seed)
  const slots = Math.floor(length / SECTION)
  const deck: Section[] = []
  const placed: Placed[] = []
  let last: Section | null = null
  for (let i = 0; i < slots; i++) {
    const fixed = i === 0 ? layer.first : i === landmarkSlot(index) ? layer.landmark : isLevel(index, i) ? layer.level : null
    if (!fixed && !deck.length) {
      deck.push(...layer.random)
      for (let k = deck.length - 1; k > 0; k--) {
        const j = Math.floor(rand() * (k + 1))
        ;[deck[k], deck[j]] = [deck[j], deck[k]]
      }
      if (deck[deck.length - 1] === last) deck.unshift(deck.pop()!)
    }
    const section = fixed ?? deck.pop()!
    if (!fixed) last = section
    const level = (i / slots) * 1.5 + mastery * 0.9 + (rand() - 0.5) * 0.6
    placed.push({
      section,
      difficulty: fixed === layer.first ? 0 : (Math.max(0, Math.min(2, Math.floor(level + 0.25))) as Difficulty),
      top: i * SECTION,
      turn: fixed === layer.first ? 0 : Math.floor(rand() * 24) * 15,
      mirror: !fixed && rand() < 0.5,
    })
  }
  const [from, to] = layer.roomSlots
  let slot = from + Math.floor(rand() * (to - from + 1))
  while (slot === landmarkSlot(index) || isLevel(index, slot)) slot++
  return {
    seed,
    placed,
    room: { index: Math.floor(rand() * layer.rooms), top: slot * SECTION + 20, side: Math.floor(rand() * 24) },
    rare: rand() < RARE_CHANCE ? 2 + Math.floor(rand() * (slots - 4)) : -1,
  }
}

const VERSIONS = ['easy', 'normal', 'hard'] as const
export function piecesOf(p: Placed): Piece[] {
  const extra = p.section[VERSIONS[p.difficulty]] ?? []
  return [...p.section.pieces, ...extra].map((o) => ({ ...o, a: angleIn(p, o.a), turn: o.turn && (p.mirror ? -o.turn : o.turn), roll: o.roll && (p.mirror ? -o.roll : o.roll), spin: o.spin && (p.mirror ? -o.spin : o.spin), to: o.to && ([angleIn(p, o.to[0]), o.to[1], o.to[2] + p.top] as [number, number, number]), d: o.d + p.top }))
}
export const coinsOf = (p: Placed): Coin[] => p.section.coins.map((c) => ({ a: angleIn(p, c.a), r: c.r, d: c.d + p.top }))
const angleIn = (p: Placed, a: number): number => (p.mirror ? -a : a) + p.turn
