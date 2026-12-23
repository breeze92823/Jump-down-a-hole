import { around, piece as p, trail } from '../sections'
import type { LayerSections, Section } from '../sections'

// Root Hollow, 500 m: the opening, 14 sections in three versions, the landmark.
// Every section leaves a way through at normal speed; the harder versions close
// the lazy line down the middle.

// The way in: the ring of stumps from the reference images at 17 m, then leaf
// bowls, then the first trunks.
const mouth: Section = {
  name: 'The Mouth',
  pieces: [
    ...around(6, 'stump', 0, 14.4, 17),
    p('bowl', 30, 7.5, 25),
    p('bowl', 210, 7.5, 25),
    p('rotten', 120, 4, 29),
    p('trunk', 90, 13.5, 34),
    p('trunk', 270, 13.5, 34),
    p('glowcap', 45, 19.2, 22),
    p('glowcap', 190, 19.2, 30),
    p('beetle', 180, 14.4, 17),
  ],
  coins: [...trail(6, [0, 3, 9], [0, 3, 21]), ...trail(5, [30, 7.5, 21.5], [30, 7.5, 24]), ...trail(5, [120, 4, 24], [120, 4, 36])],
}

const steppingStumps: Section = {
  name: 'Stepping Stumps',
  pieces: [p('stump', 0, 10, 8), p('stump', 180, 10, 16), p('stump', 90, 10, 24), p('stump', 270, 10, 32), p('rotten', 0, 0, 20), p('beetle', 180, 10, 16), p('glowcap', 300, 19.2, 12)],
  coins: [...trail(6, [0, 10, 2], [120, 7, 15]), ...trail(6, [180, 3, 18], [270, 9, 30])],
  easy: [p('bowl', 0, 12, 34)],
  normal: [p('branch', 45, 5, 12), p('rotten', 0, 11, 34)],
  hard: [p('branch', 45, 4, 12), p('thorn', 135, 3, 27), p('rotten', 0, 11, 34), p('beetle', 270, 10, 32)],
}
const rottenStack: Section = {
  name: 'Rotten Stack',
  pieces: [p('rotten', 0, 0, 12), p('rotten', 0, 0, 15), p('rotten', 0, 0, 18), p('rotten', 0, 0, 21), p('ring', 0, 0, 30), p('stump', 60, 14, 26), p('bowl', 240, 12, 24), p('glowcap', 150, 19.2, 18)],
  coins: [...trail(5, [0, 0, 5], [0, 0, 10.5]), ...trail(6, [240, 12, 14], [240, 12, 22])],
  easy: [p('rotten', 150, 11, 18)],
  normal: [p('thorn', 0, 9, 22), p('thorn', 180, 9, 22), p('rotten', 0, 0, 24)],
  hard: [...around(3, 'thorn', 0, 8, 22), p('rotten', 0, 0, 24), p('rotten', 0, 0, 27), p('thorn', 90, 6, 35)],
}
const branchLattice: Section = {
  name: 'Branch Lattice',
  pieces: [p('branch', 0, 5, 8), p('branch', 120, 5, 13), p('branch', 240, 5, 18), p('branch', 60, 5, 23), p('branch', 180, 5, 28), p('ledge', 300, 15, 32), p('glowcap', 80, 19.2, 26)],
  coins: [...trail(4, [0, 5, 3], [0, 5, 6.5]), ...trail(4, [120, 5, 9], [120, 5, 11.6]), ...trail(4, [240, 5, 14], [240, 5, 16.6])],
  easy: [p('branch', 300, 6, 33)],
  normal: [p('branch', 300, 3, 33), p('branch', 90, 10, 15), p('branch', 270, 10, 25)],
  hard: [p('branch', 300, 3, 33), p('branch', 90, 10, 15), p('branch', 270, 10, 25), p('thorn', 0, 0, 36), p('thorn', 150, 11, 20)],
}
const thornGate: Section = {
  name: 'Thorn Gate',
  pieces: [p('thorn', 0, 5, 14), p('thorn', 180, 5, 14), p('ring', 90, 8, 14.5), p('thorn', 90, 5, 28), p('thorn', 270, 5, 28), p('ring', 0, 8, 28.5), p('stump', 200, 14.5, 20), p('glowcap', 100, 19.2, 12), p('glowcap', 10, 19.2, 26)],
  coins: [...trail(5, [90, 8, 6], [90, 8, 13]), ...trail(6, [80, 8, 18], [10, 8, 27])],
  easy: [p('rotten', 0, 8, 35)],
  normal: [p('thorn', 0, 0, 21, { turn: 45 }), p('rotten', 0, 8, 35)],
  hard: [p('thorn', 0, 12, 14, { turn: 90 }), p('thorn', 180, 12, 14, { turn: 90 }), p('thorn', 0, 0, 21, { turn: 45 }), p('thorn', 90, 12, 28, { turn: 90 }), p('thorn', 270, 12, 28, { turn: 90 })],
}
const leafBowls: Section = {
  name: 'Leaf Bowls',
  pieces: [p('bowl', 0, 8, 12), p('bowl', 140, 9, 18), p('bowl', 260, 8, 24), p('bowl', 40, 11, 30), p('moth', 90, 6, 14), p('moth', 200, 7, 22), p('glowcap', 180, 19.2, 20)],
  coins: [...trail(5, [0, 8, 5], [0, 8, 10]), ...trail(5, [140, 9, 11], [140, 9, 16]), ...trail(5, [260, 8, 17], [260, 8, 22])],
  easy: [p('bowl', 200, 3, 34)],
  normal: [p('branch', 90, 3, 26), p('thorn', 200, 13, 28)],
  hard: [p('branch', 90, 3, 26), p('thorn', 0, 0, 21), p('thorn', 200, 13, 28), p('thorn', 320, 12, 18)],
}
const mossSlide: Section = {
  name: 'The Slide',
  pieces: [p('slab', 0, 13, 9, { tilt: 28 }), p('slab', 90, 13, 17, { tilt: 28 }), p('slab', 180, 13, 25, { tilt: 28 }), p('sap', 280, 12, 33), p('ring', 45, 5, 22), p('glowcap', 45, 19.2, 14)],
  coins: [...trail(5, [0, 11, 6], [0, 6, 11]), ...trail(5, [90, 11, 14], [90, 6, 19]), ...trail(5, [180, 11, 22], [180, 6, 27])],
  easy: [p('rotten', 0, 0, 32)],
  normal: [p('rotten', 0, 0, 14), p('thorn', 300, 6, 21)],
  hard: [p('rotten', 0, 0, 14), p('thorn', 300, 6, 21), p('thorn', 0, 1, 31, { spin: 40 })],
}
const sapDrips: Section = {
  name: 'Sap Drips',
  pieces: [p('sap', 30, 11, 10), p('sap', 170, 11, 18), p('sap', 290, 11, 26), p('rotten', 0, 0, 14), p('rotten', 0, 0, 30), p('moth', 90, 9, 24), p('glowcap', 240, 19.2, 16)],
  coins: [...trail(8, [30, 11, 5], [170, 11, 16]), ...trail(6, [170, 6, 20], [290, 9, 25])],
  easy: [],
  normal: [p('thorn', 100, 7, 23), p('beetle', 170, 11, 18)],
  hard: [p('thorn', 100, 7, 23), p('thorn', 230, 6, 14), p('thorn', 0, 7, 33), p('beetle', 170, 11, 18)],
}
const vineSwing: Section = {
  name: 'Vine Swing',
  pieces: [p('vine', 0, 7, 6), p('vine', 180, 7, 10), p('thorn', 90, 6, 27), p('thorn', 270, 6, 27), p('stump', 0, 14.5, 28), p('stump', 180, 14.5, 30), p('ring', 90, 13, 22), p('ring', 270, 13, 22), p('glowcap', 0, 19.2, 18)],
  coins: [...trail(4, [0, 7, 2], [0, 7, 11]), ...trail(5, [40, 11, 18], [140, 11, 18]), ...trail(5, [220, 11, 18], [320, 11, 18])],
  easy: [p('rotten', 0, 0, 34)],
  normal: [p('thorn', 0, 0, 27, { turn: 90 }), p('vine', 90, 8, 8)],
  hard: [p('thorn', 0, 0, 27, { turn: 90 }), p('thorn', 45, 12, 34), p('thorn', 225, 12, 34), p('vine', 90, 8, 8)],
}
const chimney: Section = {
  name: 'The Chimney',
  pieces: [p('draft', 0, 0, 34), p('rotten', 90, 11, 12), p('rotten', 270, 11, 18), p('stump', 0, 14.5, 25), p('moth', 0, 3, 16), p('moth', 180, 4, 22), p('glowcap', 90, 19.2, 24), p('glowcap', 270, 19.2, 10)],
  coins: trail(16, [0, 3, 10], [900, 3, 33]),
  easy: [p('bowl', 180, 12, 33)],
  normal: [p('thorn', 90, 9, 26), p('thorn', 270, 9, 26)],
  hard: [p('thorn', 90, 8, 22), p('thorn', 270, 8, 22), p('thorn', 180, 9, 30), p('thorn', 0, 8, 35)],
}
const crumbleStairs: Section = {
  name: 'Crumbling Stairs',
  pieces: [...around(6, 'ledge', 0, 13, 6, {}, 5), p('ring', 0, 0, 16), p('rotten', 0, 0, 26), p('glowcap', 30, 19.2, 20), p('glowcap', 210, 19.2, 8)],
  coins: trail(12, [0, 13, 4], [300, 13, 29.5]),
  easy: [p('stump', 330, 13, 36)],
  normal: [p('branch', 0, 4, 21), p('branch', 180, 4, 31)],
  hard: [p('branch', 0, 4, 21), p('branch', 180, 4, 31), p('thorn', 90, 5, 12), p('thorn', 270, 5, 35)],
}
const trunkCrossing: Section = {
  name: 'Trunk Crossing',
  pieces: [p('trunk', 0, 12.5, 9), p('trunk', 180, 11, 16), p('trunk', 80, 12, 24), p('trunk', 260, 11, 31), p('rotten', 0, 0, 20), p('beetle', 0, 12.5, 9), p('glowcap', 130, 19.2, 14)],
  coins: [...trail(5, [180, 6, 6], [180, 11, 14.5]), ...trail(6, [80, 4, 12], [80, 12, 22.5]), ...trail(4, [260, 6, 22], [260, 11, 29.5])],
  easy: [p('bowl', 0, 9, 32)],
  normal: [p('trunk', 300, 12, 20), p('rotten', 0, 9, 32)],
  hard: [p('trunk', 300, 11, 20), p('trunk', 130, 11, 33), p('thorn', 30, 5, 28)],
}
const ringSlalom: Section = {
  name: 'Ring Slalom',
  pieces: [p('ring', 0, 6, 7), p('ring', 90, 7, 14), p('ring', 180, 7, 21), p('ring', 270, 7, 28), p('ring', 0, 6, 35), p('trunk', 45, 14.5, 18), p('trunk', 225, 14.5, 25), p('glowcap', 0, 19.2, 30)],
  coins: trail(15, [20, 6.2, 8.5], [340, 6.2, 33.5]),
  easy: [],
  normal: [p('branch', 0, 0, 17, { turn: 45 }), p('branch', 0, 0, 31, { turn: -45 })],
  hard: [p('thorn', 0, 0, 10, { turn: 45 }), p('thorn', 0, 0, 17, { turn: -45 }), p('thorn', 0, 0, 24, { turn: 45 }), p('thorn', 0, 0, 31, { turn: -45 })],
}
const spinningRoots: Section = {
  name: 'Spinning Roots',
  pieces: [p('thorn', 0, 5, 12, { spin: 55, turn: 90 }), p('stump', 45, 14.5, 20), p('stump', 225, 14.5, 20), p('thorn', 180, 5, 28, { spin: -65, turn: 90 }), p('rotten', 0, 0, 20), p('beetle', 45, 14.5, 20), p('glowcap', 135, 19.2, 22)],
  coins: [...trail(8, [0, 10, 8], [180, 10, 17]), ...trail(5, [0, 2, 32], [180, 2, 38])],
  easy: [p('bowl', 135, 12, 34)],
  normal: [p('thorn', 180, 5, 12, { spin: 55, turn: 90 }), p('rotten', 0, 0, 35)],
  hard: [p('thorn', 180, 5, 12, { spin: 70, turn: 90 }), p('thorn', 0, 5, 28, { spin: -80, turn: 90 }), p('thorn', 90, 13, 36, { spin: 35 })],
}
const beetleParade: Section = {
  name: 'Beetle Parade',
  pieces: [p('stump', 0, 8, 11), p('beetle', 0, 8, 11), p('stump', 130, 10, 19), p('beetle', 130, 10, 19), p('beetle', 130, 10, 19, { spin: 1 }), p('stump', 250, 9, 27), p('beetle', 250, 9, 27), p('branch', 60, 5, 34), p('glowcap', 310, 19.2, 14)],
  coins: [...trail(4, [0, 8, 5], [0, 8, 9]), ...trail(6, [30, 9, 13], [110, 10, 17.5]), ...trail(5, [160, 9, 21], [230, 9, 25.5])],
  easy: [p('bowl', 200, 4, 35)],
  normal: [p('thorn', 60, 6, 16), p('rotten', 200, 5, 35)],
  hard: [p('thorn', 60, 6, 16), p('thorn', 190, 7, 24), p('rotten', 200, 5, 35), p('thorn', 320, 9, 33)],
}
const oldFloor: Section = {
  name: 'The Old Floor',
  pieces: [...around(5, 'rotten', 0, 8, 14), p('rotten', 0, 0, 14), ...around(5, 'rotten', 36, 8, 24), p('rotten', 0, 0, 24), p('stump', 90, 14.5, 33), p('glowcap', 0, 19.2, 20), p('glowcap', 160, 19.2, 30)],
  coins: [...trail(6, [0, 8, 16], [72, 8, 22.5]), ...trail(6, [180, 8, 16], [250, 8, 22.5])],
  easy: [],
  normal: [p('ring', 0, 0, 19), ...around(5, 'rotten', 0, 8, 34)],
  hard: [p('thorn', 0, 0, 19, { spin: 45 }), ...around(5, 'rotten', 0, 8, 34), p('rotten', 0, 0, 34)],
}

// A level: a nearly closed floor of great stumps. Nobody falls past it by
// accident, so this is where health, braking and aim count. Eggs like it here.
const level: Section = {
  name: 'Stump Level',
  pieces: [...around(6, 'stump', 0, 13.3, 20, { s: 1.32 }), p('glowcap', 30, 19.2, 14), p('glowcap', 210, 19.2, 14)],
  coins: [...trail(8, [0, 13.3, 8], [240, 13.3, 17]), ...trail(5, [30, 7, 21], [30, 7, 32])],
  easy: [p('stump', 0, 0, 25, { s: 1.15 })],
  normal: [p('stump', 0, 0, 25, { s: 1.25 }), p('beetle', 120, 13.3, 20)],
  hard: [p('stump', 0, 0, 25, { s: 1.3 }), p('beetle', 120, 13.3, 20), p('thorn', 45, 7, 33, { spin: 30 })],
}

// The heart of the old tree hangs in the middle of the shaft (models.ts).
const oldHeart: Section = {
  name: 'The Old Heart',
  pieces: [p('heart', 0, 0, 11), p('stump', 60, 15, 12), p('stump', 240, 15, 12), p('ring', 150, 13.5, 20), p('ring', 330, 13.5, 20), p('bowl', 0, 13.5, 30), p('bowl', 180, 13.5, 30), p('moth', 0, 12, 10), p('moth', 120, 12, 16), p('moth', 240, 12, 24), ...around(4, 'glowcap', 20, 19.2, 18, {}, 3)],
  coins: trail(18, [150, 13.5, 13], [510, 13.5, 28]),
  normal: [p('rotten', 90, 14, 35), p('rotten', 270, 14, 35)],
  hard: [p('thorn', 90, 13, 26, { spin: 30 }), p('thorn', 270, 13, 26, { spin: 30 })],
}

export const ROOT_SECTIONS: LayerSections = {
  first: mouth,
  landmark: oldHeart,
  level,
  random: [steppingStumps, rottenStack, branchLattice, thornGate, leafBowls, mossSlide, sapDrips, vineSwing, chimney, crumbleStairs, trunkCrossing, ringSlalom, spinningRoots, beetleParade, oldFloor],
  roomSlots: [3, 10],
  rooms: 3,
}
