import type { Kind } from './kit'
import { around, piece as p, trail } from './sections'
import type { Coin, Piece, Section } from './sections'

// Ways to fill 40 m of shaft. Each is a handmade idea with a few dials; a layer
// (themes.ts) picks its ten and more, sets the dials and gives them names. All
// leave a way through at normal speed; the harder versions close the lazy line.

const lamps = (a: number): Piece[] => [p('glowcap', a, 19.2, 12), p('glowcap', a + 170, 19.2, 27)]
const section = (name: string, a: number, pieces: Piece[], coins: Coin[], easy: Piece[], normal: Piece[], hard: Piece[]): Section => ({ name, pieces: [...pieces, ...lamps(a)], coins, easy, normal, hard })

// Platforms winding down around the wall.
export const spiral = (name: string, k: Kind, n: number, r: number, more: Partial<Piece> = {}): Section => {
  const step = 360 / Math.max(5, n)
  const drop = 28 / n
  return section(name, 20, Array.from({ length: n }, (_, i) => p(k, i * step, r, 6 + i * drop, more)), trail(14, [0, r - 2, 4], [(n - 1) * step, r - 2, 4 + (n - 1) * drop]),
    [p('bowl', 200, 4, 35)], [p('ring', 0, 0, 16), p('thorn', 90, 4, 25)], [p('thorn', 0, 0, 13, { spin: 40 }), p('thorn', 90, 5, 24), p('rotten', 0, 0, 35)])
}
// Big steps from side to side.
export const steps = (name: string, k: Kind, a: number, r = 10): Section =>
  section(name, a + 40, [p(k, a, r, 8), p(k, a + 180, r, 16), p(k, a + 90, r, 24), p(k, a + 270, r, 32), p('beetle', a + 180, r, 16), p('rotten', 0, 0, 20)], [...trail(6, [a, r, 2], [a + 120, 7, 15]), ...trail(6, [a + 180, 3, 18], [a + 270, r - 1, 30])],
    [p('bowl', a, 12, 34)], [p('branch', a + 45, 5, 12), p('rotten', a, 11, 34)], [p('branch', a + 45, 4, 12), p('thorn', a + 135, 3, 27), p('beetle', a + 270, r, 32)])
// A crossfire of bars that all break.
export const lattice = (name: string, n: number, turn: number): Section => {
  const bars = Array.from({ length: n }, (_, i) => p('branch', i * turn, 5, 6 + (i * 27) / n))
  return section(name, 80, bars, bars.slice(0, 5).flatMap((b) => trail(4, [b.a, 5, b.d - 4], [b.a, 5, b.d - 1.4])),
    [], [p('branch', 90, 10, 15), p('branch', 270, 10, 25)], [p('branch', 90, 10, 15), p('thorn', 0, 0, 36), p('thorn', 150, 11, 20)])
}
// Rings to weave through, hazards for those who do not.
export const slalom = (name: string, n: number, r: number, turn: number): Section => {
  const at = Array.from({ length: n }, (_, i) => ({ a: i * turn, d: 6 + (i * 30) / Math.max(1, n - 1) }))
  const between = at.slice(1).map(({ a, d }, i) => p('thorn', 0, 0, (d + at[i].d) / 2, { turn: a + 45 }))
  return section(name, 0, at.map(({ a, d }) => p('ring', a, r, d)), trail(15, [turn * 0.3, r, 8], [(n - 1.3) * turn, r, 34]), [], between.filter((_, i) => i % 2 === 0), between)
}
// Beams out of the wall that nothing breaks.
export const crossing = (name: string, r: number, turn: number, extra: Kind = 'rotten'): Section =>
  section(name, 130, [p('trunk', 0, r + 1, 9), p('trunk', turn, r, 16), p('trunk', turn * 2, r + 0.5, 24), p('trunk', turn * 3, r, 31), p(extra, 0, 0, 20), p('beetle', 0, r + 1, 9)], [...trail(5, [turn, 6, 6], [turn, r, 14.5]), ...trail(6, [turn * 2, 4, 12], [turn * 2, r, 22.5])],
    [p('bowl', 0, 9, 32)], [p('trunk', turn * 4 + 30, r + 1, 20)], [p('trunk', turn * 4 + 30, r, 20), p('trunk', turn * 5, r, 33), p('thorn', 30, 5, 28)])
// A pile to drill through in one go.
export const stack = (name: string, n: number, step: number, side: Kind = 'stump'): Section =>
  section(name, 150, [...Array.from({ length: n }, (_, i) => p('rotten', 0, 0, 10 + i * step)), p('ring', 0, 0, 34), p(side, 60, 14, 26), p('bowl', 240, 12, 24)], [...trail(5, [0, 0, 3], [0, 0, 8.5]), ...trail(6, [240, 12, 14], [240, 12, 22])],
    [], [p('thorn', 0, 9, 22), p('thorn', 180, 9, 22)], [...around(3, 'thorn', 0, 8, 22), p('thorn', 90, 6, 36)])
// Something springy everywhere.
export const garden = (name: string, n: number, r: number): Section =>
  section(name, 180, [...Array.from({ length: n }, (_, i) => p('bowl', i * 137, r - (i % 2) * 3, 9 + (i * 24) / n)), p('moth', 90, 6, 14), p('moth', 200, 7, 24)], Array.from({ length: Math.min(4, n) }, (_, i) => trail(5, [i * 137, r - (i % 2) * 3, 2 + (i * 24) / n], [i * 137, r - (i % 2) * 3, 7 + (i * 24) / n])).flat(),
    [], [p('branch', 90, 3, 26), p('thorn', 200, 13, 30)], [p('branch', 90, 3, 26), p('thorn', 0, 0, 21), p('thorn', 200, 13, 30), p('thorn', 320, 12, 18)])
// Arms sweeping round.
export const spinners = (name: string, speed: number, arms: number, rest: Kind = 'stump'): Section => {
  const fan = (n: number, d: number, v: number): Piece[] => Array.from({ length: n }, (_, i) => p('thorn', (i * 360) / n, 5.5, d, { spin: v, turn: 90 }))
  return section(name, 135, [...fan(arms, 12, speed), p(rest, 45, 14.5, 20), p(rest, 225, 14.5, 20), ...fan(1, 29, -speed * 1.15), p('beetle', 45, 14.5, 20)], [...trail(8, [0, 10, 6], [180, 10, 17]), ...trail(5, [0, 2, 33], [180, 2, 38])],
    [p('bowl', 135, 12, 35)], [...fan(2, 29, -speed * 1.15).slice(1), p('rotten', 0, 0, 36)], [...fan(3, 29, -speed * 1.15).slice(1), p('thorn', 90, 13, 36, { spin: speed * 0.6 })])
}
// Air that lifts, and what hides in it.
export const chimney = (name: string, r = 0, rest: Kind = 'stump'): Section =>
  section(name, 90, [p('draft', 0, r, 34), p('rotten', 90, 11, 12), p('rotten', 270, 11, 18), p(rest, 0, 14.5, 25), p('moth', 0, 3, 16), p('moth', 180, 4, 22)], trail(16, [0, 3, 10], [900, 3, 33]),
    [p('bowl', 180, 12, 33)], [p('thorn', 90, 9, 26), p('thorn', 270, 9, 26)], [p('thorn', 90, 8, 22), p('thorn', 270, 8, 22), p('thorn', 180, 9, 30)])
// The locals are out for a walk.
export const parade = (name: string, k: Kind, turn: number): Section =>
  section(name, 310, [0, 1, 2].flatMap((i) => [p(k, i * turn, 9 + (i % 2), 11 + i * 8), p('beetle', i * turn, 9 + (i % 2), 11 + i * 8), ...(i === 1 ? [p('beetle', turn, 10, 19, { spin: 1 })] : [])]).concat(p('branch', 60, 5, 34)), [...trail(4, [0, 9, 5], [0, 9, 9]), ...trail(6, [turn * 0.3, 9, 13], [turn * 0.9, 10, 17.5]), ...trail(5, [turn * 1.3, 9, 21], [turn * 1.9, 9, 25.5])],
    [], [p('thorn', 60, 6, 16)], [p('thorn', 60, 6, 16), p('thorn', 190, 7, 24), p('thorn', 320, 9, 33)])
// Whole floors that give way.
export const floors = (name: string, n: number, gap: number): Section => {
  const floor = (d: number, turn: number): Piece[] => [...around(5, 'rotten', turn, 8, d), p('rotten', 0, 0, d)]
  return section(name, 0, [...Array.from({ length: n }, (_, i) => floor(12 + i * gap, i * 36)).flat(), p('stump', 90, 14.5, 34)], [...trail(6, [0, 8, 14], [72, 8, 20]), ...trail(6, [180, 8, 14], [250, 8, 20])], [], [p('ring', 0, 0, 12 + gap / 2)], [p('thorn', 0, 0, 12 + gap / 2, { spin: 45 }), ...floor(35, 18).slice(0, 4)])
}
export const slides = (name: string, tilt: number, turn: number): Section =>
  section(name, 45, [0, 1, 2].map((i) => p('slab', i * turn, 13, 9 + i * 8, { tilt })).concat(p('sap', 280, 12, 34), p('ring', 45, 5, 22)), [0, 1, 2].flatMap((i) => trail(5, [i * turn, 11, 6 + i * 8], [i * turn, 6, 11 + i * 8])), [p('rotten', 0, 0, 33)], [p('rotten', 0, 0, 14), p('thorn', 300, 6, 21)], [p('thorn', 300, 6, 21), p('thorn', 0, 1, 31, { spin: 40 })])
// Something to hold on to.
export const swings = (name: string, k: 'vine' | 'ride', r: number): Section =>
  section(name, 0, [p(k, 0, r, 6), p(k, 180, r, 10), p('thorn', 90, 6, 27), p('thorn', 270, 6, 27), p('stump', 0, 14.5, 28), p('stump', 180, 14.5, 30), p('ring', 90, 13, 22), p('ring', 270, 13, 22)], [...trail(4, [0, r, 2], [0, r, 11]), ...trail(5, [40, 11, 18], [140, 11, 18]), ...trail(5, [220, 11, 18], [320, 11, 18])],
    [p('rotten', 0, 0, 35)], [p('thorn', 0, 0, 27, { turn: 90 }), p(k, 90, r + 1, 8)], [p('thorn', 0, 0, 27, { turn: 90 }), p('thorn', 45, 12, 35), p('thorn', 225, 12, 35), p(k, 90, r + 1, 8)])
// Holes in the wall (or in the glass): in here, out there.
export const tunnels = (name: string, turn: number, r: number): Section =>
  section(name, 250, [p('portal', 0, r, 9, { to: [turn, r - 4, 27] }), p('portal', 180, r, 14, { to: [180 + turn, r - 4, 33] }), p('stump', 90, 13.5, 19), p('rotten', 0, 0, 16), p('trunk', 270, 13, 24)], [...trail(6, [0, 5, 3], [0, r - 1.5, 8.5]), ...trail(6, [180, 5, 8], [180, r - 1.5, 13.5]), ...trail(8, [turn, r - 4, 29], [turn + 200, 6, 38])],
    [p('bowl', 200, 6, 32)], [p('thorn', 45, 7, 24), p('thorn', 225, 7, 24)], [p('thorn', 45, 7, 24), p('thorn', 225, 7, 24), p('thorn', 0, 0, 30, { spin: 50 }), p('beetle', 90, 13.5, 19)])
// The switch comes first, then what it opens.
export const gates = (name: string, a: number, bars: number): Section =>
  section(name, a + 60, [p('switch', a, 9, 9), p('stump', a + 180, 13.5, 13), p('door', 0, 0, 27), ...around(bars, 'thorn', 30, 9, 20, { beat: -1 }), p('stump', a + 90, 15, 33, { s: 0.85 })], [...trail(7, [a, 9, 1], [a, 9, 7.5]), ...trail(8, [0, 2, 29], [360, 5, 38])],
    [p('switch', a + 180, 9, 11)], [p('beetle', a + 180, 13.5, 13)], [p('thorn', a, 5, 6), p('thorn', 0, 0, 34, { spin: 45 })])
// Things that shoot out of the wall and back.
export const hammers = (name: string, n: number, reach: number): Section =>
  section(name, 15, [...Array.from({ length: n }, (_, i) => p('thorn', (i * 360) / n, 16, 8 + (i * 24) / n, { pump: reach, turn: 90, beat: i / n })), p('stump', 0, 0, 21, { s: 0.8 }), p('ring', 0, 0, 12)], trail(16, [0, 5, 5], [720, 5, 36]), [], [p('thorn', 45, 16, 33, { pump: reach, turn: 90 })], [p('thorn', 45, 16, 33, { pump: reach, turn: 90 }), p('thorn', 225, 16, 18, { pump: reach, turn: 90, beat: 0.5 }), p('thorn', 0, 6, 27, { spin: 60 })])
// Now you stand on it, now you do not.
export const blinkers = (name: string, k: Kind, n: number, seconds: number): Section =>
  section(name, 60, [...Array.from({ length: n }, (_, i) => p(k, i * 72, i % 2 ? 5 : 11, 7 + (i * 27) / n, { blink: seconds, beat: i % 2 ? 0.5 : 0 })), p('ring', 36, 8, 19)], Array.from({ length: n }, (_, i) => trail(3, [i * 72, i % 2 ? 5 : 11, 3 + (i * 27) / n], [i * 72, i % 2 ? 5 : 11, 5.5 + (i * 27) / n])).flat(),
    [p('stump', 0, 0, 36)], [p('thorn', 0, 0, 16, { blink: seconds })], [p('thorn', 0, 0, 16, { blink: seconds }), p('thorn', 90, 0, 26, { blink: seconds, beat: 0.5 }), p('thorn', 180, 10, 35)])
// Zones that push, lift or drag.
export const currents = (name: string, n: number, turn: number, rest: Kind = 'stump'): Section =>
  section(name, 200, [...Array.from({ length: n }, (_, i) => p('field', i * turn, 9, 30 - (i * 10) / n, { turn: 90 + (i % 2) * 180 })), ...Array.from({ length: 4 }, (_, i) => p('ring', i * turn + 45, 9, 9 + i * 7)), p(rest, turn / 2, 13.5, 34)], trail(16, [0, 9, 6], [turn * 3, 9, 32]), [], [p('thorn', 0, 0, 20)], [p('thorn', 0, 3, 14), p('thorn', 180, 3, 25), p('thorn', turn, 13, 21)])
// Solid ground that will not stay where it is.
export const orbit = (name: string, k: Kind, n: number, spin: number, r = 11): Section =>
  section(name, 300, [...Array.from({ length: n }, (_, i) => p(k, (i * 360) / n, r - (i % 2) * 2, 9 + (i * 22) / n, { spin: i % 2 ? -spin : spin, s: 0.85 })), p('ring', 0, 0, 20)], trail(18, [0, r - 1, 6], [720, r - 1, 32]), [p('bowl', 0, 0, 34)], [p('thorn', 0, 0, 26, { spin: spin * 2 })], [p('thorn', 0, 0, 15, { spin: spin * 2 }), p('thorn', 0, 5, 26, { spin: -spin * 2.4 }), p('thorn', 90, 12, 35)])
export const lifts = (name: string, k: Kind, n: number, bob: number): Section =>
  section(name, 220, [...Array.from({ length: n }, (_, i) => p(k, i * 100, 12 - (i % 3) * 3, 9 + (i * 22) / n, { bob, beat: i / n, s: 0.9 })), p('rotten', 0, 0, 35)], Array.from({ length: n }, (_, i) => trail(4, [i * 100, 12 - (i % 3) * 3, 3 + (i * 22) / n], [i * 100, 12 - (i % 3) * 3, 7 + (i * 22) / n])).flat(), [], [p('thorn', 90, 6, 20)], [p('thorn', 90, 6, 20), p('thorn', 270, 6, 28), p('branch', 0, 0, 15)])
export const slings = (name: string, n: number, r: number): Section =>
  section(name, 100, [...Array.from({ length: n }, (_, i) => p('sling', i * 180 + (i > 1 ? 90 : 0), r, 9 + i * 7)), p('sap', 45, 13, 22), p('ring', 0, 0, 12), p('ring', 0, 0, 26)], Array.from({ length: n }, (_, i) => trail(7, [i * 180 + (i > 1 ? 90 : 0), r - 2, 8 + i * 7], [i * 180 + (i > 1 ? 90 : 0), -r + 3, 11 + i * 7])).flat(), [p('bowl', 225, 12, 35)], [p('thorn', 0, 0, 33)], [p('thorn', 0, 0, 33), p('thorn', 90, 6, 20), p('beetle', 45, 13, 22)])
// Take the orb, then go where you otherwise would not.
export const orbs = (name: string, a: number, n: number): Section =>
  section(name, a + 90, [p('orb', a, 7, 7), ...Array.from({ length: n }, (_, i) => p('thorn', a + i * 65, i % 2 ? 4 : 8, 13 + (i * 20) / n, { turn: i * 40 })), p('ring', a + 180, 5, 23), p('stump', a + 120, 14.5, 34)], [...trail(5, [a, 7, 1], [a, 7, 6]), ...trail(12, [a, 6, 12], [a + 400, 6, 33])], [p('orb', a + 180, 7, 20)], [], [p('thorn', a + 30, 12, 18, { spin: 35 }), p('thorn', a + 210, 12, 28, { spin: -35 })])
// Half of it is not there.
export const mirage = (name: string, k: Kind, n: number): Section =>
  section(name, 30, [...around(n, k, 0, 9.5, 12).map((o, i) => ({ ...o, fake: i % 2 === 1 })), ...around(n, k, 180 / n, 9.5, 26).map((o, i) => ({ ...o, fake: i % 2 === 0 })), p('orb', 0, 0, 7)], [...trail(5, [0, 9.5, 5], [0, 9.5, 10]), ...trail(5, [180 / n + 360 / n, 9.5, 18], [180 / n + 360 / n, 9.5, 24])], [], [p('thorn', 0, 0, 19)], [p('thorn', 0, 0, 19, { spin: 50 }), p('thorn', 90, 10, 34)])

// --- The fixed ones -------------------------------------------------------------------
export const mouth = (ring: Kind, below: Kind): Section => ({
  name: 'The Way In',
  pieces: [...around(6, ring, 0, 14.4, 17), p(below, 30, 7.5, 25), p(below, 210, 7.5, 25), p('rotten', 120, 4, 29), p('trunk', 90, 13.5, 34), p('trunk', 270, 13.5, 34), p('glowcap', 45, 19.2, 22), p('glowcap', 190, 19.2, 30), p('beetle', 180, 14.4, 17)],
  coins: [...trail(6, [0, 3, 9], [0, 3, 21]), ...trail(5, [30, 7.5, 21.5], [30, 7.5, 24]), ...trail(5, [120, 4, 24], [120, 4, 36])],
})
export const level = (k: Kind, middle: Kind): Section => ({
  name: 'A Floor',
  pieces: [...around(6, k, 0, 13.3, 20, { s: k === 'sap' ? 1.5 : 1.32 }), p('glowcap', 30, 19.2, 14), p('glowcap', 210, 19.2, 14)],
  coins: [...trail(8, [0, 13.3, 8], [240, 13.3, 17]), ...trail(5, [30, 7, 21], [30, 7, 32])],
  easy: [p(middle, 0, 0, 25, { s: 1.15 })],
  normal: [p(middle, 0, 0, 25, { s: 1.25 }), p('beetle', 120, 13.3, 20)],
  hard: [p(middle, 0, 0, 25, { s: 1.3 }), p('beetle', 120, 13.3, 20), p('thorn', 45, 7, 33, { spin: 30 })],
})
export const landmark = (name: string, side: Kind): Section => ({
  name,
  pieces: [p('heart', 0, 0, 11), p(side, 60, 15, 12), p(side, 240, 15, 12), p('ring', 150, 13.5, 20), p('ring', 330, 13.5, 20), p('bowl', 0, 13.5, 30), p('bowl', 180, 13.5, 30), p('moth', 0, 12, 10), p('moth', 120, 12, 16), p('moth', 240, 12, 24), ...around(4, 'glowcap', 20, 19.2, 18, {}, 3)],
  coins: trail(18, [150, 13.5, 13], [510, 13.5, 28]),
  normal: [p('rotten', 90, 14, 35), p('rotten', 270, 14, 35)],
  hard: [p('thorn', 90, 13, 26, { spin: 30 }), p('thorn', 270, 13, 26, { spin: 30 })],
})
