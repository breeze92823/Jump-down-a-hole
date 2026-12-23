import { ConeGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import type { Rig } from '../hole/balance'
import { petKind } from '../hole/catalog'
import type { PetId } from '../hole/catalog'
import { ShapeBuilder } from './shapes'

// How every pet looks. Twelve kinds of body (balance.ts `Rig`), each drawn in a
// pet's own colours with its own things to wear; the first layer's four and a few
// others are modelled by hand. All look toward +z and stand on y = 0.

const ball = new SphereGeometry(1, 10, 7)
const bead = new IcosahedronGeometry(1, 1) // for small round things
const s = (x: number, y = x, z = x): Vector3 => new Vector3(x, y, z)
const SIDES = [-1, 1]

// Chibi body shared by many pets: big head, small body.
function base(b: ShapeBuilder, coat: string, belly: string, legs = coat): void {
  b.add(ball, coat, { x: 0, y: 0.42, z: -0.12 }, s(0.36, 0.33, 0.42))
  b.add(bead, belly, { x: 0, y: 0.38, z: 0.08 }, s(0.27, 0.26, 0.27))
  b.add(ball, coat, { x: 0, y: 0.95, z: 0.12 }, s(0.46, 0.41, 0.42))
  for (const x of [-0.2, 0.2]) {
    for (const z of [-0.32, 0.12]) b.cylinder(0.1, 0.12, 0.24, 6, legs, { x, y: 0.12, z })
    b.add(bead, '#ff9aa8', { x: x * 1.6, y: 0.84, z: 0.44 }, s(0.07, 0.04, 0.03))
  }
  eyes(b, 0.21, 0.98, 0.5)
}
function eyes(b: ShapeBuilder, x: number, y: number, z: number, size = 1, color = '#241a22'): void {
  for (const k of SIDES) {
    b.add(bead, color, { x: x * k, y, z }, s(0.075 * size, 0.105 * size, 0.05 * size))
    b.add(bead, '#ffffff', { x: x * k + 0.025 * size, y: y + 0.04 * size, z: z + 0.045 * size }, s(0.028 * size))
  }
}
const muzzle = (b: ShapeBuilder, color: string, nose: string): void => {
  b.add(bead, color, { x: 0, y: 0.84, z: 0.48 }, s(0.19, 0.14, 0.14))
  b.add(bead, nose, { x: 0, y: 0.9, z: 0.61 }, s(0.06, 0.045, 0.04))
}
const cone = (b: ShapeBuilder, r: number, h: number, color: string, x: number, y: number, z: number, rx = 0, rz = 0, flat = 1): void => {
  b.add(new ConeGeometry(r, h, 6), color, { x, y, z, rx, rz }, s(1, 1, flat))
}

// --- Modelled by hand -----------------------------------------------------------
const BY_HAND: Record<PetId, (b: ShapeBuilder) => void> = {
  // mouse
  'p0-0'(b) {
    base(b, '#b98a5e', '#f3dcb8')
    muzzle(b, '#f3dcb8', '#ff8f9c')
    for (const x of [-1, 1]) {
      b.add(ball, '#b98a5e', { x: x * 0.4, y: 1.32, z: 0.02 }, s(0.25, 0.25, 0.08))
      b.add(ball, '#ffb3b0', { x: x * 0.4, y: 1.32, z: 0.07 }, s(0.17, 0.17, 0.05))
      b.beam(s(x * 0.12, 0.86, 0.56), s(x * 0.42, 0.9, 0.6), 0.018, '#5b3a26', 4)
    }
    // A root for a tail, with a leaf on it.
    b.beam(s(0, 0.3, -0.48), s(0.12, 0.34, -0.85), 0.055, '#7a4a2a', 5)
    b.beam(s(0.12, 0.34, -0.85), s(-0.04, 0.62, -1.08), 0.045, '#7a4a2a', 5)
    b.add(ball, '#7ed148', { x: -0.06, y: 0.75, z: -1.1, rz: 0.5 }, s(0.07, 0.17, 0.05))
  },
  // ant
  'p0-1'(b) {
    const [coat, dark] = ['#a5472c', '#5e2418']
    b.add(ball, coat, { x: 0, y: 0.55, z: -0.62 }, s(0.4, 0.36, 0.46))
    b.add(ball, dark, { x: 0, y: 0.58, z: -0.68 }, s(0.41, 0.3, 0.2))
    b.add(ball, coat, { x: 0, y: 0.5, z: -0.08 }, s(0.24, 0.23, 0.28))
    b.add(ball, coat, { x: 0, y: 0.88, z: 0.28 }, s(0.42, 0.38, 0.38))
    for (const x of [-1, 1]) {
      b.add(ball, '#241a22', { x: x * 0.19, y: 0.94, z: 0.6 }, s(0.085, 0.115, 0.06))
      b.add(ball, '#ffffff', { x: x * 0.19 + 0.03, y: 0.99, z: 0.65 }, s(0.03))
      b.add(ball, '#ff9a7c', { x: x * 0.31, y: 0.8, z: 0.55 }, s(0.07, 0.04, 0.03))
      b.beam(s(x * 0.14, 1.2, 0.34), s(x * 0.3, 1.52, 0.44), 0.035, dark, 5)
      b.add(ball, '#7ed148', { x: x * 0.33, y: 1.58, z: 0.47 }, s(0.08, 0.1, 0.06))
      for (let k = 0; k < 3; k++) {
        const z = 0.12 - k * 0.24
        b.beam(s(x * 0.16, 0.45, z), s(x * 0.5, 0.5, z + (1 - k) * 0.12), 0.045, dark, 5)
        b.beam(s(x * 0.5, 0.5, z + (1 - k) * 0.12), s(x * 0.6, 0.02, z + (1 - k) * 0.2), 0.04, dark, 5)
      }
    }
    // It carries a twig, of course.
    b.beam(s(-0.75, 1.32, 0.02), s(0.75, 1.24, 0.02), 0.06, '#8a5a34', 5)
    b.add(ball, '#7ed148', { x: 0.72, y: 1.4, z: 0.02, rz: -0.6 }, s(0.09, 0.19, 0.05))
  },
  // squirrel
  'p0-2'(b) {
    base(b, '#d9682b', '#ffe6c2')
    muzzle(b, '#ffe6c2', '#4a2418')
    for (const x of [-1, 1]) {
      cone(b, 0.14, 0.36, '#d9682b', x * 0.27, 1.4, 0.06, 0, -x * 0.2, 0.6)
      cone(b, 0.07, 0.22, '#ffcfa0', x * 0.27, 1.38, 0.11, 0, -x * 0.2, 0.4)
    }
    // The tail curls up behind the head.
    b.add(ball, '#b94e1c', { x: 0, y: 0.55, z: -0.66 }, s(0.25, 0.36, 0.25))
    b.add(ball, '#d9682b', { x: 0, y: 1.05, z: -0.78 }, s(0.31, 0.42, 0.27))
    b.add(ball, '#ffb06a', { x: 0, y: 1.5, z: -0.62 }, s(0.24, 0.26, 0.25))
    // Acorn hat
    b.add(ball, '#7a4a26', { x: 0, y: 1.33, z: 0.14 }, s(0.3, 0.14, 0.28))
    b.beam(s(0, 1.42, 0.14), s(0.05, 1.62, 0.12), 0.04, '#5b3418', 5)
  },
  // owl
  'p0-3'(b) {
    const [coat, dark] = ['#5fa83f', '#3d7430']
    b.add(ball, coat, { x: 0, y: 0.72, z: 0 }, s(0.52, 0.64, 0.46))
    b.add(ball, '#e6f3b8', { x: 0, y: 0.56, z: 0.16 }, s(0.38, 0.44, 0.34))
    b.add(ball, coat, { x: 0, y: 1.16, z: 0.05 }, s(0.52, 0.4, 0.42))
    for (const x of [-1, 1]) {
      b.add(ball, '#fff3cf', { x: x * 0.21, y: 1.16, z: 0.34 }, s(0.23, 0.24, 0.12))
      b.add(ball, '#ffb52e', { x: x * 0.2, y: 1.16, z: 0.43 }, s(0.14, 0.15, 0.07))
      b.add(ball, '#241a22', { x: x * 0.19, y: 1.17, z: 0.48 }, s(0.075, 0.1, 0.05))
      b.add(ball, '#ffffff', { x: x * 0.19 + 0.03, y: 1.22, z: 0.525 }, s(0.028))
      cone(b, 0.14, 0.42, dark, x * 0.36, 1.56, 0.02, 0, -x * 0.5, 0.6)
      b.add(ball, dark, { x: x * 0.53, y: 0.72, z: -0.04, rz: x * 0.25 }, s(0.1, 0.42, 0.28))
      b.add(ball, '#ff9d2e', { x: x * 0.18, y: 0.06, z: 0.18 }, s(0.13, 0.06, 0.19))
    }
    cone(b, 0.09, 0.2, '#ff9d2e', 0, 1.04, 0.52, Math.PI * 0.8)
    // Moss, and a mushroom that settled there.
    for (const [x, y, z] of [[-0.2, 1.52, 0], [0.1, 1.55, -0.1], [-0.05, 1.5, 0.2]]) b.add(ball, '#9bdc4c', { x, y, z }, s(0.17, 0.09, 0.16))
    b.cylinder(0.04, 0.05, 0.16, 6, '#fff0d6', { x: 0.12, y: 1.68, z: -0.05 })
    b.add(ball, '#ff9d2e', { x: 0.12, y: 1.78, z: -0.05 }, s(0.13, 0.08, 0.13))
  },
  // pup
  's1'(b) {
    base(b, '#d99a58', '#fff0d6')
    muzzle(b, '#fff0d6', '#3a2420')
    for (const x of [-1, 1]) b.add(ball, '#8a5430', { x: x * 0.45, y: 0.98, z: 0.08, rz: x * 0.25 }, s(0.1, 0.27, 0.16))
    b.add(ball, '#8a5430', { x: 0.19, y: 1.02, z: 0.43 }, s(0.15, 0.15, 0.07))
    b.beam(s(0, 0.5, -0.48), s(0, 0.85, -0.68), 0.13, '#d99a58', 6)
    b.box(0.5, 0.08, 0.4, '#e5483f', { x: 0, y: 0.62, z: 0.02 })
  },
  // bunny
  'p1-1'(b) {
    base(b, '#f7f1ea', '#ffffff')
    muzzle(b, '#ffffff', '#ff8fa5')
    for (const x of [-1, 1]) {
      b.add(ball, '#f7f1ea', { x: x * 0.18, y: 1.6, z: 0.02, rz: -x * 0.14 }, s(0.12, 0.4, 0.08))
      b.add(ball, '#ffb3c0', { x: x * 0.18, y: 1.6, z: 0.07, rz: -x * 0.14 }, s(0.065, 0.3, 0.05))
    }
    b.add(ball, '#ffffff', { x: 0, y: 0.5, z: -0.55 }, s(0.16))
    b.add(ball, '#6fcf50', { x: 0.27, y: 1.33, z: 0.24 }, s(0.1, 0.05, 0.1))
  },
  // penguin
  'p6-0'(b) {
    b.add(ball, '#2c5fb8', { x: 0, y: 0.65, z: 0 }, s(0.46, 0.6, 0.42))
    b.add(ball, '#f4fbff', { x: 0, y: 0.56, z: 0.13 }, s(0.36, 0.48, 0.34))
    b.add(ball, '#2c5fb8', { x: 0, y: 1.1, z: 0.04 }, s(0.43, 0.38, 0.4))
    for (const x of [-1, 1]) {
      b.add(ball, '#f4fbff', { x: x * 0.16, y: 1.1, z: 0.24 }, s(0.19, 0.22, 0.2))
      b.add(ball, '#1c1a2a', { x: x * 0.17, y: 1.14, z: 0.43 }, s(0.07, 0.1, 0.05))
      b.add(ball, '#ffffff', { x: x * 0.17 + 0.02, y: 1.18, z: 0.475 }, s(0.026))
      b.add(ball, '#2c5fb8', { x: x * 0.49, y: 0.68, z: 0, rz: x * 0.4 }, s(0.08, 0.33, 0.18))
      b.add(ball, '#ffa726', { x: x * 0.18, y: 0.06, z: 0.16 }, s(0.16, 0.06, 0.23))
    }
    cone(b, 0.1, 0.24, '#ffa726', 0, 1, 0.52, Math.PI / 2)
    for (let i = 0; i < 3; i++) cone(b, 0.07, 0.3 - i * 0.04, '#aef0ff', (i - 1) * 0.13, 1.52, 0, 0, -(i - 1) * 0.4)
  },
  // dragon
  'p11-1'(b) {
    base(b, '#ff9d2e', '#ffe9a3')
    b.add(ball, '#ffb84f', { x: 0, y: 0.85, z: 0.5 }, s(0.25, 0.16, 0.18))
    for (const x of [-1, 1]) {
      b.add(ball, '#7a2c14', { x: x * 0.08, y: 0.92, z: 0.67 }, s(0.03))
      cone(b, 0.09, 0.42, '#fff3c4', x * 0.24, 1.42, -0.02, -0.4, -x * 0.25)
      for (let k = 0; k < 3; k++) cone(b, 0.17, 0.8 - k * 0.16, '#e8482a', x * (0.6 + k * 0.05), 0.92 - k * 0.2, -0.28 - k * 0.06, 0, -x * (0.75 + k * 0.38), 0.3)
    }
    for (let k = 0; k < 4; k++) cone(b, 0.1, 0.24, '#e8482a', 0, 1.36 - k * 0.27, -0.12 - k * 0.17, -0.7)
    b.beam(s(0, 0.35, -0.45), s(0, 0.3, -0.95), 0.22, '#ff9d2e', 6)
    cone(b, 0.17, 0.32, '#e8482a', 0, 0.42, -1.08, -1)
  },
  // unicorn
  's0'(b) {
    base(b, '#fdf7ff', '#ffffff', '#f0d9ff')
    b.add(ball, '#ffd9ec', { x: 0, y: 0.82, z: 0.48 }, s(0.22, 0.16, 0.18))
    cone(b, 0.09, 0.55, '#ffd23f', 0, 1.55, 0.3, 0.35)
    for (const x of [-1, 1]) cone(b, 0.11, 0.28, '#fdf7ff', x * 0.29, 1.38, 0.05, 0, -x * 0.3)
    const mane = ['#ff7ac0', '#b67cff', '#5cc8ff', '#ffd23f']
    mane.forEach((c, k) => {
      b.add(ball, c, { x: 0.05, y: 1.35 - k * 0.2, z: -0.14 - k * 0.1 }, s(0.17, 0.19, 0.2))
      b.add(ball, c, { x: 0, y: 0.68 - k * 0.12, z: -0.6 - k * 0.05 }, s(0.13, 0.15, 0.15))
    })
  },
}

// --- Drawn from data ---------------------------------------------------------------
type Look = [coat: string, belly: string, accent: string, ...wears: string[]]
const LOOKS: Record<PetId, Look> = {
  // Burrow City
  'p1-0': ['#5b4a52', '#c9a58c', '#ff9d6a', 'claws', 'goggles'], 'p1-2': ['#6d6a72', '#f4efe6', '#ffb52e', 'stripe', 'lantern'], 'p1-3': ['#9a6b45', '#f0d7b0', '#ffcf3a', 'spikes', 'tophat'],
  // Mushroom Glow
  'p2-0': ['#ffd9b0', '#fff2dc', '#ff5f8a', 'cap'], 'p2-1': ['#58c96a', '#e8ffd0', '#ff7ac0', 'frog', 'dots'], 'p2-2': ['#35c4b5', '#d5fff2', '#b6ff5a', 'dots', 'gills'], 'p2-3': ['#7a4b62', '#f2c7b4', '#ffcf5a', 'tusks', 'mushrooms'],
  // Spider Silk Chasm
  'p3-0': ['#e9e4f7', '#ffffff', '#a58bff', 'dots'], 'p3-1': ['#b8a48c', '#f2e8d8', '#ff9d5c', 'wings'], 'p3-2': ['#6a5a9a', '#cfc4f0', '#ff6b8f', 'snout'], 'p3-3': ['#5a2648', '#ff7ab0', '#ffcf5a', 'fur', 'crown'],
  // Crystal Caves
  'p4-0': ['#5b52b8', '#cfc8ff', '#6ff0ff', 'bigears'], 'p4-1': ['#ff7a9c', '#ffd9e4', '#7de9ff', 'claws2', 'crystals'], 'p4-2': ['#6d7a99', '#b9c6e6', '#b06bff', 'crystals'], 'p4-3': ['#cfe6ff', '#ffffff', '#ff8af0', 'antlers', 'gem'],
  // Sunken Sea
  'p5-0': ['#ffb0cf', '#ffe6f0', '#ff5f9a', 'axolotl'], 'p5-1': ['#2c4f7a', '#7fb4d6', '#fff27a', 'angler', 'teeth'], 'p5-2': ['#8ad8ff', '#e4faff', '#ffb0f0', 'tentacles', 'lantern'], 'p5-3': ['#2f8fb0', '#e8fbff', '#fff4d8', 'manta', 'pearl'],
  // Frozen Abyss
  'p6-1': ['#dff4ff', '#ffffff', '#6fc6ff', 'foxears', 'bushy', 'ice'], 'p6-2': ['#7a98b8', '#dcecf8', '#fff6e0', 'walrus', 'scarf'], 'p6-3': ['#bfd8ff', '#ffffff', '#7affd0', 'tufts', 'dots', 'halo'],
  // Fossil Graveyard
  'p7-0': ['#c99a5a', '#f4e2b8', '#7a4a2a', 'raptor'], 'p7-1': ['#f2ead2', '#fffbea', '#b89a6a', 'skull'], 'p7-2': ['#ffab2e', '#ffe08a', '#7a3a12', 'horn'], 'p7-3': ['#8a5a3c', '#d9b08a', '#fff6e0', 'mammoth'],
  // Ember Tunnels
  'p8-0': ['#4a4348', '#8a7a78', '#ff7a2e', 'embers'], 'p8-1': ['#2e2a30', '#ffcf3a', '#ff6a1e', 'dots', 'flame'], 'p8-2': ['#ffb52e', '#3a2420', '#ff5a2e', 'wings', 'sting', 'stripe'], 'p8-3': ['#3a3438', '#6a5c5c', '#ff8a2e', 'roundears', 'embers'],
  // Magma Falls
  'p9-0': ['#ff6a2e', '#ffd05a', '#7a1e12', 'drip'], 'p9-1': ['#4a3430', '#ff7a2e', '#ffcf3a', 'lava'], 'p9-2': ['#e2482a', '#ffd9a0', '#ffb52e', 'manta', 'flame'], 'p9-3': ['#ff8a2e', '#ffe9a0', '#ff4a2e', 'flame', 'crest'],
  // Obsidian Forge
  'p10-0': ['#3a3a58', '#8a8ab0', '#ff8a3a', 'horn', 'gem'], 'p10-1': ['#7a8090', '#c9ced8', '#ffb54a', 'ramhorns'], 'p10-2': ['#7a5a48', '#e8c8a0', '#ff7a3a', 'frog', 'bellows'], 'p10-3': ['#4a5064', '#8a94ac', '#ffcf5a', 'rhino'],
  // Dragon Hollow
  'p11-0': ['#58b86a', '#e4ffc8', '#ffcf3a', 'shellhat'], 'p11-2': ['#3f8a6a', '#d8f0b0', '#ff5a5a', 'horns', 'frill'], 'p11-3': ['#7a3ab8', '#f0d0ff', '#ffcf3a', 'crown', 'bigwings'],
  // Buried Temple
  'p12-0': ['#ffc93a', '#fff0a0', '#2ec4b6', 'horn', 'gem'], 'p12-1': ['#b8a88a', '#d9ccb0', '#3adfb0', 'catears', 'runes'], 'p12-2': ['#8a5a34', '#f0cfa0', '#ffcf3a', 'monkey', 'idol'], 'p12-3': ['#d99a2e', '#fff0b0', '#2e6ad9', 'hood', 'sun'],
  // Clockwork City
  'p13-0': ['#c08a4a', '#8a94a8', '#5affd0', 'gear', 'glow'], 'p13-1': ['#b87a3a', '#f0d090', '#5ad8ff', 'gear', 'tophat'], 'p13-2': ['#c9a07a', '#f8e8d0', '#8a5a34', 'pug', 'pipe'], 'p13-3': ['#d9a03a', '#f8d890', '#7a4a1e', 'elephant', 'gear'],
  // Storm Reactor
  'p14-0': ['#ffe25a', '#fffbe0', '#3a8aff', 'bolt', 'mask'], 'p14-1': ['#2e4ab8', '#8ad8ff', '#fff25a', 'fins', 'bolt'], 'p14-2': ['#6a7a98', '#dce6f8', '#5af0ff', 'coils'], 'p14-3': ['#3a4a78', '#e8f0ff', '#ffe25a', 'crest', 'bolt'],
  // Mirror Labyrinth
  'p15-0': ['#c8f0ff', '#ffffff', '#ff9af0', 'wings', 'glasswings'], 'p15-1': ['#cfd8e8', '#ffffff', '#8a9ab8', 'foxears', 'bushy', 'gem'], 'p15-2': ['#7ae0a0', '#e8ffe8', '#ff7ae0', 'chameleon', 'dots'], 'p15-3': ['#5a4ae0', '#a0f0ff', '#ff9a3a', 'peacock', 'crest'],
  // Crashed Mothership
  'p16-0': ['#7aff6a', '#d8ffc8', '#ff5ae0', 'thirdeye', 'antenna'], 'p16-1': ['#a8b4c8', '#7affe0', '#ff5a7a', 'ufo'], 'p16-2': ['#f0f4ff', '#5a6a8a', '#5ac8ff', 'drone'], 'p16-3': ['#8a5ae0', '#e0c8ff', '#ffcf3a', 'octo', 'captain'],
  // Alien Hive
  'p17-0': ['#f0c890', '#fff0d0', '#e05a7a', 'rings'], 'p17-1': ['#ff7aa8', '#ffe0ea', '#7affe0', 'tentacles', 'fins'], 'p17-2': ['#a8f03a', '#f0ffc8', '#ff5a3a', 'mantis', 'drip'], 'p17-3': ['#7a2a8a', '#ff8ae0', '#c8ff3a', 'crown', 'eggs'],
  // Spore Jungle
  'p18-0': ['#4aa86a', '#ffe0b0', '#ff7ae0', 'monkey', 'flower'], 'p18-1': ['#3a9a3a', '#c8ff8a', '#ff5a8a', 'leaves', 'flower'], 'p18-2': ['#2ec8a0', '#fff0a0', '#ff9a2e', 'toucan', 'flower'], 'p18-3': ['#5a2a7a', '#d0a0ff', '#ff8ac8', 'catears', 'flower', 'dots'],
  // Neon Nebula
  'p19-0': ['#8a5aff', '#e0d0ff', '#ffe25a', 'tentacles', 'stars'], 'p19-1': ['#ff5aa0', '#ffe0f0', '#5af0ff', 'pupears', 'comet'], 'p19-2': ['#3ac8a8', '#c8fff0', '#ff9a5a', 'turtle', 'orbit'], 'p19-3': ['#ff7a5a', '#fff0f8', '#7a5aff', 'koi', 'stars'],
  // Dream Rift
  'p20-0': ['#fff4fb', '#ffd8ec', '#b89aff', 'wool', 'moon'], 'p20-1': ['#ffd0e8', '#ffffff', '#8ac8ff', 'pillow'], 'p20-2': ['#8a9aff', '#fff0ff', '#ffe08a', 'nightcap'], 'p20-3': ['#a8d8ff', '#ffffff', '#ffb8e8', 'whale', 'cloud'],
  // Time Fracture
  'p21-0': ['#3a3a5a', '#8a8ab8', '#5affe0', 'glow', 'tail2'], 'p21-1': ['#a8804a', '#ffe8b0', '#ffcf3a', 'turtle', 'hourglass'], 'p21-2': ['#d8b080', '#fff4e0', '#e05a3a', 'clock'], 'p21-3': ['#2e6a8a', '#e0ffff', '#ffd05a', 'clock', 'bigwings', 'horns'],
  // The Void
  'p22-0': ['#241a3a', '#4a3a6a', '#b06bff', 'catears', 'gloweyes'], 'p22-1': ['#1e1a38', '#6a4ab8', '#5ac8ff', 'manta', 'stars', 'gloweyes'], 'p22-2': ['#2e2848', '#8a7ab8', '#ff5ac8', 'wings', 'gloweyes'], 'p22-3': ['#1a1a28', '#3a3a58', '#ffb03a', 'pupears', 'bushy', 'halo', 'gloweyes'],
  // Heart of the Hole
  'p23-0': ['#ff5a7a', '#ffd0d8', '#ffe25a', 'halo', 'hearts'], 'p23-1': ['#8a6a4a', '#c8ff8a', '#ff7aa0', 'sprout', 'hearts'], 'p23-2': ['#3a4ab8', '#e8f0ff', '#ffe25a', 'whale', 'stars'], 'p23-3': ['#fff8e8', '#ffd05a', '#ff5ae0', 'unknown', 'halo', 'stars'],
  // From the bosses
  b0: ['#f0e8ff', '#ffffff', '#ff5a8a', 'crown', 'dots', 'fur'], b1: ['#f4ecd4', '#c8b88a', '#5af0ff', 'skull', 'ribs'], b2: ['#e2402a', '#ffd88a', '#ffb52e', 'bigwings', 'flame', 'horns'], b3: ['#d8e4f8', '#ffffff', '#8a5aff', 'crown', 'gem'], b4: ['#3a2a7a', '#b8a0ff', '#ffe25a', 'tentacles', 'stars', 'teeth'], b5: ['#1e1430', '#ff5a7a', '#ffd05a', 'bigwings', 'halo', 'gloweyes', 'crown'],
  // From the secrets
  s2: ['#ffcf3a', '#fff6c0', '#ff6a2e', 'flame', 'halo'], s3: ['#e2402a', '#ffe05a', '#3a8aff', 'parrot', 'explorer'], s4: ['#8affd0', '#e8fff8', '#ff8ac8', 'thirdeye', 'heartsign'], s5: ['#78c850', '#e8c8a0', '#8a6a50', 'you'],
}

const RIGS: Record<Rig, (b: ShapeBuilder, look: Look, wears: ReadonlySet<string>) => void> = {
  beast(b, [coat, belly, accent], w) {
    base(b, coat, belly, w.has('mammoth') || w.has('elephant') ? belly : coat)
    if (w.has('mammoth') || w.has('elephant')) {
      b.beam(s(0, 0.86, 0.5), s(0, 0.5, 0.82), 0.17, coat, 6).beam(s(0, 0.5, 0.82), s(0, 0.36, 1), 0.13, coat, 6)
      for (const x of SIDES) b.add(bead, coat, { x: x * 0.52, y: 0.98, z: 0.02 }, s(0.1, 0.3, 0.26))
    } else muzzle(b, belly, w.has('walrus') ? accent : '#33201f')
    if (w.has('catears') || w.has('foxears') || w.has('tufts')) for (const x of SIDES) {
      cone(b, 0.17, w.has('foxears') ? 0.42 : 0.3, coat, x * 0.29, 1.36, 0.08, 0, -x * 0.25, 0.6)
      cone(b, 0.09, 0.2, accent, x * 0.29, 1.35, 0.14, 0, -x * 0.25, 0.4)
      if (w.has('tufts')) cone(b, 0.04, 0.2, accent, x * 0.35, 1.58, 0.08, 0, -x * 0.25)
    }
    else if (w.has('monkey') || w.has('roundears') || w.has('pug')) for (const x of SIDES) {
      b.add(bead, coat, { x: x * (w.has('monkey') ? 0.48 : 0.34), y: w.has('monkey') ? 1 : 1.3, z: 0.04 }, s(0.16, 0.16, 0.08))
      b.add(bead, belly, { x: x * (w.has('monkey') ? 0.48 : 0.34), y: w.has('monkey') ? 1 : 1.3, z: 0.1 }, s(0.1, 0.1, 0.04))
    }
    else if (w.has('ramhorns')) for (const x of SIDES) b.add(new TorusGeometry(0.17, 0.07, 5, 9, 5), accent, { x: x * 0.46, y: 1.08, z: 0.02, ry: Math.PI / 2 })
    else if (w.has('antlers')) for (const x of SIDES) b.beam(s(x * 0.15, 1.28, 0.05), s(x * 0.38, 1.7, 0), 0.06, accent, 5).beam(s(x * 0.27, 1.5, 0.02), s(x * 0.14, 1.75, 0.1), 0.045, accent, 4).beam(s(x * 0.38, 1.7, 0), s(x * 0.52, 1.9, 0.05), 0.045, accent, 4)
    else if (!w.has('mammoth') && !w.has('elephant')) for (const x of SIDES) b.add(bead, coat, { x: x * 0.42, y: 1.06, z: 0.04, rz: x * 0.3 }, s(0.1, 0.24, 0.14))
    if (w.has('wool')) for (let i = 0; i < 9; i++) b.add(bead, coat, { x: Math.sin(i * 0.7) * 0.36, y: 0.5 + (i % 3) * 0.12, z: -0.12 + Math.cos(i * 0.7) * 0.36 }, s(0.19))
    if (w.has('bushy')) b.add(bead, coat, { x: 0, y: 0.68, z: -0.72, rx: 0.7 }, s(0.2, 0.4, 0.2)).add(bead, accent, { x: 0, y: 0.95, z: -0.93, rx: 0.7 }, s(0.14, 0.18, 0.14))
    else b.beam(s(0, 0.5, -0.48), s(0, 0.78, -0.72), 0.1, coat, 5).add(bead, accent, { x: 0, y: 0.82, z: -0.75 }, s(0.1))
  },
  rodent(b, [coat, belly, accent], w) {
    base(b, coat, belly)
    muzzle(b, belly, accent)
    for (const x of SIDES) {
      b.add(bead, coat, { x: x * 0.36, y: 1.27, z: 0.04 }, s(0.17, 0.17, 0.08))
      b.add(bead, accent, { x: x * 0.36, y: 1.27, z: 0.09 }, s(0.11, 0.11, 0.05))
    }
    b.beam(s(0, 0.32, -0.46), s(0.16, 0.42, -0.92), 0.07, accent, 5)
    if (w.has('coils')) for (let i = 0; i < 3; i++) b.add(new TorusGeometry(0.4 - i * 0.05, 0.045, 5, 12), accent, { x: 0, y: 0.5 + i * 0.03, z: -0.3 + i * 0.2 })
  },
  hopper(b, [coat, belly, accent], w) {
    base(b, coat, belly)
    if (w.has('frog') || w.has('axolotl')) {
      if (w.has('frog')) for (const x of SIDES) b.add(ball, coat, { x: x * 0.24, y: 1.3, z: 0.2 }, s(0.17)).add(bead, '#ffffff', { x: x * 0.24, y: 1.32, z: 0.31 }, s(0.11, 0.12, 0.07)).add(bead, '#241a22', { x: x * 0.24, y: 1.32, z: 0.37 }, s(0.06, 0.08, 0.04))
      else for (const x of SIDES) for (let k = 0; k < 3; k++) cone(b, 0.08, 0.38, accent, x * 0.56, 1.14 - k * 0.17, 0, 0, -x * (1 + k * 0.35), 0.5)
      b.box(0.3, 0.03, 0.05, accent, { x: 0, y: 0.8, z: 0.52 })
      for (const x of SIDES) b.add(bead, coat, { x: x * 0.36, y: 0.24, z: -0.3 }, s(0.17, 0.2, 0.26))
    } else {
      muzzle(b, belly, accent)
      if (!w.has('you')) for (const x of SIDES) {
        b.add(bead, coat, { x: x * 0.18, y: 1.6, z: 0.02, rz: -x * 0.14 }, s(0.12, 0.4, 0.08))
        b.add(bead, accent, { x: x * 0.18, y: 1.6, z: 0.07, rz: -x * 0.14 }, s(0.06, 0.28, 0.05))
      }
      b.add(bead, belly, { x: 0, y: 0.5, z: -0.55 }, s(0.16))
    }
  },
  insect(b, [coat, belly, accent], w) {
    b.add(ball, coat, { x: 0, y: 0.58, z: -0.5 }, s(0.42, 0.38, 0.5))
    if (w.has('stripe')) for (const z of [-0.35, -0.65]) b.add(new TorusGeometry(z < -0.5 ? 0.37 : 0.4, 0.06, 5, 14), belly, { x: 0, y: 0.58, z })
    else b.box(0.03, 0.05, 0.8, belly, { x: 0, y: 0.95, z: -0.5 })
    b.add(ball, coat, { x: 0, y: 0.86, z: 0.2 }, s(0.4, 0.37, 0.36))
    eyes(b, 0.19, 0.92, 0.52)
    for (const x of SIDES) {
      b.beam(s(x * 0.13, 1.16, 0.28), s(x * 0.3, 1.5, 0.42), 0.035, belly, 4).add(bead, accent, { x: x * 0.31, y: 1.54, z: 0.43 }, s(0.08))
      for (let k = 0; k < 3; k++) b.beam(s(x * 0.25, 0.45, 0.05 - k * 0.28), s(x * 0.56, 0.02, 0.15 - k * 0.32), 0.05, belly, 4)
      if (w.has('wings')) for (let k = 0; k < 2; k++) b.add(bead, w.has('glasswings') && k ? accent : w.has('glasswings') ? belly : k ? accent : belly, { x: x * (0.62 + k * 0.05), y: 1.12 - k * 0.42, z: -0.35 - k * 0.12, rz: x * (0.5 - k * 0.7) }, s(0.46 - k * 0.1, 0.3 - k * 0.05, 0.035))
      if (w.has('mantis')) b.beam(s(x * 0.3, 0.6, 0.2), s(x * 0.45, 0.85, 0.6), 0.08, accent, 5).beam(s(x * 0.45, 0.85, 0.6), s(x * 0.3, 0.45, 0.75), 0.09, accent, 5)
    }
    if (w.has('snout')) b.beam(s(0, 0.8, 0.5), s(0, 0.6, 0.82), 0.09, belly, 5)
    if (w.has('horn')) b.beam(s(0, 1.1, 0.42), s(0, 1.5, 0.72), 0.12, accent, 5).add(bead, accent, { x: 0, y: 1.52, z: 0.74 }, s(0.1))
    if (w.has('sting')) cone(b, 0.1, 0.35, accent, 0, 0.55, -1.1, -1.6)
  },
  spider(b, [coat, belly, accent], w) {
    b.add(ball, coat, { x: 0, y: 0.72, z: -0.35 }, s(0.52, 0.48, 0.52))
    b.add(ball, coat, { x: 0, y: 0.62, z: 0.25 }, s(0.4, 0.36, 0.36))
    b.add(bead, belly, { x: 0, y: 0.95, z: -0.55 }, s(0.26, 0.24, 0.26))
    eyes(b, 0.17, 0.72, 0.56, 1.1)
    eyes(b, 0.28, 0.9, 0.42, 0.6)
    for (const x of SIDES) {
      for (let k = 0; k < 4; k++) {
        const z = 0.3 - k * 0.22
        b.beam(s(x * 0.3, 0.6, z), s(x * 0.72, 0.85, z * 1.5), 0.075, w.has('fur') && k % 2 ? belly : coat, 5).beam(s(x * 0.72, 0.85, z * 1.5), s(x * 0.9, 0, z * 1.9), 0.06, accent, 5)
      }
      if (w.has('claws2')) b.beam(s(x * 0.3, 0.5, 0.45), s(x * 0.55, 0.6, 0.8), 0.1, coat, 5).add(bead, accent, { x: x * 0.55, y: 0.68, z: 0.92 }, s(0.17, 0.2, 0.14))
    }
    if (w.has('eggs')) for (let i = 0; i < 5; i++) b.add(bead, accent, { x: Math.sin(i * 1.3) * 0.3, y: 1.12, z: -0.45 + Math.cos(i * 1.3) * 0.28 }, s(0.13, 0.17, 0.13))
  },
  bird(b, [coat, belly, accent], w) {
    b.add(ball, coat, { x: 0, y: 0.62, z: 0 }, s(0.42, 0.5, 0.42))
    b.add(bead, belly, { x: 0, y: 0.54, z: 0.15 }, s(0.32, 0.38, 0.32))
    b.add(ball, coat, { x: 0, y: 1.14, z: 0.06 }, s(0.4, 0.37, 0.38))
    eyes(b, 0.18, 1.18, 0.4, 1.15)
    const long = w.has('toucan') || w.has('parrot') ? 0.5 : 0.24
    b.add(new ConeGeometry(0.12, long, 6), accent, { x: 0, y: 1.05, z: 0.42 + long / 2, rx: Math.PI / 2 + 0.15 })
    for (const x of SIDES) {
      b.add(bead, w.has('bigears') ? belly : coat, { x: x * (w.has('bigears') ? 0.62 : 0.45), y: 0.7, z: -0.06, rz: x * (w.has('bigears') ? 1 : 0.35) }, s(w.has('bigears') ? 0.13 : 0.09, 0.4, 0.26))
      b.add(bead, accent, { x: x * 0.16, y: 0.05, z: 0.12 }, s(0.12, 0.05, 0.18))
      if (w.has('bigears')) cone(b, 0.17, 0.5, coat, x * 0.27, 1.55, 0, 0, -x * 0.25, 0.5)
    }
    if (w.has('peacock')) for (let i = -3; i <= 3; i++) b.add(bead, i % 2 ? belly : accent, { x: Math.sin(i * 0.36) * 0.95, y: 0.62 + Math.cos(i * 0.36) * 0.95, z: -0.42, rz: -i * 0.36 }, s(0.13, 0.42, 0.04))
    else for (let i = -1; i <= 1; i++) b.add(bead, i ? coat : accent, { x: i * 0.13, y: 0.42, z: -0.52, rx: -0.9, ry: i * 0.3 }, s(0.09, 0.3, 0.05))
    if (w.has('crest')) for (let i = 0; i < 3; i++) cone(b, 0.07, 0.32 - i * 0.05, accent, 0, 1.55 - i * 0.07, 0.05 - i * 0.14, -0.3 - i * 0.35)
  },
  fish(b, [coat, belly, accent], w) {
    const y = 0.8 // swims through the air
    if (w.has('manta')) {
      b.add(ball, coat, { x: 0, y, z: 0 }, s(0.46, 0.26, 0.55)).add(bead, belly, { x: 0, y: y - 0.08, z: 0.05 }, s(0.4, 0.2, 0.46))
      for (const x of SIDES) b.add(bead, coat, { x: x * 0.62, y: y + 0.05, z: -0.08, rz: x * 0.25 }, s(0.5, 0.07, 0.34)).beam(s(x * 0.2, y, 0.5), s(x * 0.24, y + 0.05, 0.75), 0.08, accent, 4)
      b.beam(s(0, y, -0.5), s(0, y + 0.15, -1.25), 0.06, accent, 4)
      return eyes(b, 0.3, y + 0.12, 0.42)
    }
    if (w.has('octo')) {
      b.add(ball, coat, { x: 0, y: 1, z: 0 }, s(0.48, 0.52, 0.46))
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.28
        b.beam(s(Math.sin(a) * 0.28, 0.66, Math.cos(a) * 0.28), s(Math.sin(a) * 0.5, 0.18, Math.cos(a) * 0.5), 0.16, coat, 5).add(bead, belly, { x: Math.sin(a) * 0.56, y: 0.12, z: Math.cos(a) * 0.56 }, s(0.13, 0.1, 0.13))
      }
      return eyes(b, 0.19, 1.02, 0.42, 1.3)
    }
    const big = w.has('whale') ? 1.25 : 1
    b.add(ball, coat, { x: 0, y, z: 0 }, s(0.42 * big, 0.42 * big, 0.55 * big)).add(bead, belly, { x: 0, y: y - 0.14, z: 0.08 }, s(0.35 * big, 0.3 * big, 0.45 * big))
    eyes(b, 0.32 * big, y + 0.08, 0.36 * big, 1.1)
    for (const x of SIDES) {
      b.add(bead, accent, { x: x * 0.5 * big, y: y - 0.1, z: 0, rz: -x * 0.6 }, s(0.2, 0.05, 0.14))
      b.add(bead, accent, { x: x * (w.has('whale') ? 0.24 : 0.03), y: y + (w.has('whale') ? 0.1 : x * 0.2), z: -0.75 * big, rx: w.has('whale') ? 0 : x * 0.5, ry: w.has('whale') ? x * 0.5 : 0 }, w.has('whale') ? s(0.26, 0.05, 0.16) : s(0.05, 0.26, 0.18))
    }
    if (!w.has('whale')) b.add(bead, accent, { x: 0, y: y + 0.45, z: -0.08, rx: -0.4 }, s(0.04, 0.2, 0.28))
    if (w.has('angler')) b.beam(s(0, y + 0.38, 0.15), s(0, y + 0.75, 0.55), 0.04, coat, 4).add(bead, accent, { x: 0, y: y + 0.72, z: 0.66 }, s(0.13))
    if (w.has('koi')) for (const [x, k] of [[0.2, 0.1], [-0.24, -0.2], [0.1, -0.36]]) b.add(bead, belly, { x, y: y + 0.36, z: k }, s(0.15, 0.08, 0.15))
  },
  blob(b, [coat, belly, accent], w) {
    b.add(ball, coat, { x: 0, y: 0.5, z: 0 }, s(0.58, 0.52, 0.54)).add(bead, coat, { x: 0, y: 0.14, z: 0.04 }, s(0.68, 0.16, 0.62)).add(bead, belly, { x: 0, y: 0.4, z: 0.2 }, s(0.4, 0.3, 0.38))
    eyes(b, 0.19, 0.66, 0.46, 1.3)
    b.box(0.16, 0.03, 0.05, accent, { x: 0, y: 0.48, z: 0.56 })
    if (w.has('rings')) for (let i = 0; i < 3; i++) b.add(ball, i % 2 ? coat : belly, { x: 0, y: 0.38, z: -0.5 - i * 0.26 }, s(0.42 - i * 0.08, 0.36 - i * 0.07, 0.22))
    if (w.has("walrus")) for (const x of SIDES) b.add(new ConeGeometry(0.07, 0.36, 6), accent, { x: x * 0.12, y: 0.34, z: 0.58, rx: Math.PI }).add(bead, coat, { x: x * 0.6, y: 0.2, z: 0.2, ry: x * 0.5 }, s(0.26, 0.07, 0.16))
    if (w.has('drip')) for (let i = 0; i < 5; i++) b.add(bead, accent, { x: Math.sin(i * 1.3) * 0.36, y: 0.86 - (i % 2) * 0.08, z: Math.cos(i * 1.3) * 0.3 }, s(0.13, 0.09, 0.13))
  },
  serpent(b, [coat, belly, accent], w) {
    // A tail in a curl, the head up.
    for (let i = 0; i < 8; i++) {
      const a = i * 0.72
      const r = 0.5 - i * 0.02
      b.add(i < 2 ? bead : ball, i % 2 ? coat : w.has('skull') ? belly : coat, { x: Math.sin(a) * r, y: 0.16 + i * 0.045, z: -0.1 + Math.cos(a) * r }, s(0.12 + i * 0.013))
    }
    b.add(ball, coat, { x: 0, y: 0.72, z: 0.1 }, s(0.21, 0.36, 0.21)).add(bead, belly, { x: 0, y: 0.7, z: 0.2 }, s(0.15, 0.3, 0.15))
    b.add(ball, coat, { x: 0, y: 1.14, z: 0.2 }, s(0.36, 0.3, 0.38))
    eyes(b, 0.21, 1.2, 0.48, 1.05)
    b.box(0.05, 0.02, 0.2, accent, { x: 0, y: 1.02, z: 0.62 })
    if (w.has('hood')) for (const x of SIDES) b.add(bead, x < 0 ? coat : coat, { x: x * 0.3, y: 0.95, z: 0.05 }, s(0.2, 0.42, 0.07)).add(bead, accent, { x: x * 0.3, y: 0.95, z: 0.11 }, s(0.1, 0.24, 0.04))
    if (w.has('frill') || w.has('gills') || w.has('fins')) for (const x of SIDES) for (let k = 0; k < 3; k++) cone(b, 0.07, 0.34, accent, x * 0.42, 1.32 - k * 0.17, 0.05, 0, -x * (0.7 + k * 0.4), 0.4)
    if (w.has('leaves')) for (let i = 0; i < 5; i++) b.add(bead, accent === '#ff5a8a' ? '#8ae04a' : accent, { x: Math.sin(i * 1.4) * 0.52, y: 0.4, z: Math.cos(i * 1.4) * 0.45, rz: i }, s(0.16, 0.04, 0.09))
    if (w.has('chameleon')) b.add(new TorusGeometry(0.17, 0.06, 5, 10, 5), accent, { x: 0, y: 0.5, z: -0.72, ry: Math.PI / 2 })
  },
  dragon(b, [coat, belly, accent], w) {
    base(b, coat, belly)
    b.add(bead, belly, { x: 0, y: 0.85, z: 0.5 }, s(0.25, 0.16, 0.18))
    const wing = w.has('bigwings') ? 1.35 : 1
    for (const x of SIDES) {
      b.add(bead, '#3a1c14', { x: x * 0.08, y: 0.92, z: 0.67 }, s(0.03))
      if (w.has('raptor')) b.beam(s(x * 0.26, 0.55, 0.15), s(x * 0.3, 0.42, 0.42), 0.07, accent, 4)
      else for (let k = 0; k < 3; k++) cone(b, 0.17 * wing, (0.8 - k * 0.16) * wing, accent, x * (0.6 + k * 0.05) * wing, 0.95 - k * 0.2, -0.28 - k * 0.06, 0, -x * (0.75 + k * 0.38), 0.3)
    }
    for (let k = 0; k < 4; k++) cone(b, 0.09, 0.22, accent, 0, 1.36 - k * 0.27, -0.12 - k * 0.17, -0.7)
    b.beam(s(0, 0.35, -0.45), s(0, 0.3, -0.95), 0.2, coat, 6)
    cone(b, 0.15, 0.3, accent, 0, 0.4, -1.08, -1)
    if (w.has('shellhat')) b.add(new ConeGeometry(0.4, 0.3, 7), '#fff6e0', { x: 0, y: 1.42, z: 0.08 })
  },
  golem(b, [coat, belly, accent], w) {
    const block = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, ry = 0): void => void b.box(sx, sy, sz, c, { x, y, z, ry })
    if (w.has('turtle')) {
      b.add(ball, coat, { x: 0, y: 0.5, z: -0.1 }, s(0.6, 0.42, 0.6)).add(bead, belly, { x: 0, y: 0.26, z: -0.08 }, s(0.55, 0.16, 0.56)).add(ball, belly, { x: 0, y: 0.66, z: 0.55 }, s(0.3, 0.28, 0.3))
      for (let i = 0; i < 6; i++) b.add(bead, accent, { x: Math.sin(i * 1.05) * 0.36, y: 0.78, z: -0.1 + Math.cos(i * 1.05) * 0.36 }, s(0.14, 0.09, 0.14))
      for (const x of SIDES) for (const z of [-0.42, 0.25]) b.cylinder(0.11, 0.13, 0.22, 6, belly, { x: x * 0.4, y: 0.11, z })
      return eyes(b, 0.13, 0.72, 0.8)
    }
    block(0, 0.52, -0.05, 0.72, 0.56, 0.6, coat, 0.04)
    block(0, 0.5, 0.24, 0.44, 0.34, 0.1, belly)
    block(0, 1.06, 0.06, 0.78, 0.56, 0.62, coat, -0.03)
    for (const x of SIDES) {
      block(x * 0.24, 0.14, 0.05, 0.24, 0.28, 0.3, belly)
      block(x * 0.52, 0.56, 0.05, 0.22, 0.42, 0.26, coat)
      block(x * 0.19, 1.1, 0.375, 0.16, 0.17, 0.05, accent)
      block(x * 0.19, 1.1, 0.4, 0.07, 0.12, 0.05, '#241a22')
      if (w.has('catears')) cone(b, 0.15, 0.3, coat, x * 0.27, 1.48, 0.06, 0, 0, 0.7)
    }
    if (w.has('rhino')) cone(b, 0.13, 0.5, accent, 0, 1.18, 0.6, 0.7)
    if (w.has('elephant')) b.beam(s(0, 1, 0.38), s(0, 0.55, 0.62), 0.18, coat, 6).beam(s(0, 0.55, 0.62), s(0, 0.45, 0.85), 0.14, accent, 6)
    if (w.has('elephant')) for (const x of SIDES) block(x * 0.52, 1.1, 0, 0.08, 0.46, 0.4, belly)
    if (w.has('runes') || w.has('lava') || w.has('ribs')) for (let i = 0; i < 3; i++) block(0, 0.38 + i * 0.13, 0.3, 0.4 - i * 0.06, 0.045, 0.06, accent)
  },
  floater(b, [coat, belly, accent], w) {
    const y = 0.95
    if (w.has('ufo')) b.add(ball, coat, { x: 0, y: y - 0.1, z: 0 }, s(0.72, 0.2, 0.72)).add(ball, belly, { x: 0, y: y + 0.1, z: 0 }, s(0.4, 0.36, 0.4)).add(new TorusGeometry(0.62, 0.05, 5, 16).rotateX(Math.PI / 2), accent, { x: 0, y: y - 0.12, z: 0 })
    else if (w.has('drone')) {
      b.box(0.62, 0.5, 0.56, coat, { x: 0, y, z: 0 }).box(0.5, 0.26, 0.06, belly, { x: 0, y: y + 0.04, z: 0.29 })
      for (const x of SIDES) b.beam(s(x * 0.3, y + 0.2, 0), s(x * 0.58, y + 0.38, 0), 0.06, belly, 4).cylinder(0.26, 0.26, 0.03, 10, accent, { x: x * 0.58, y: y + 0.42, z: 0 }).beam(s(x * 0.2, y - 0.25, 0.1), s(x * 0.3, y - 0.5, 0.25), 0.06, belly, 4)
    } else b.add(ball, coat, { x: 0, y, z: 0 }, s(0.46, 0.44, 0.46)).add(bead, belly, { x: 0, y: y - 0.12, z: 0.14 }, s(0.32, 0.26, 0.34))
    if (w.has('tentacles')) for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28
      b.beam(s(Math.sin(a) * 0.26, y - 0.3, Math.cos(a) * 0.26), s(Math.sin(a + 0.4) * 0.3, y - 0.62, Math.cos(a + 0.4) * 0.3), 0.08, belly, 4).beam(s(Math.sin(a + 0.4) * 0.3, y - 0.62, Math.cos(a + 0.4) * 0.3), s(Math.sin(a) * 0.22, 0.08, Math.cos(a) * 0.22), 0.055, accent, 4)
    }
    if (w.has('unknown')) {
      b.add(new TorusGeometry(0.17, 0.07, 6, 12, 4.4), accent, { x: 0, y: y + 0.1, z: 0.42, rz: -0.6 }).add(bead, accent, { x: 0, y: y - 0.26, z: 0.42 }, s(0.075))
      return
    }
    eyes(b, 0.17, y + 0.06, w.has('drone') ? 0.33 : 0.42, 1.2, w.has('drone') ? accent : '#241a22')
  },
}

// What pets wear, whatever their body. `top` = height of the head's top.
function dress(b: ShapeBuilder, rig: Rig, [, belly, accent]: Look, w: ReadonlySet<string>): void {
  const top = { beast: 1.34, rodent: 1.34, hopper: 1.34, insect: 1.2, spider: 1, bird: 1.5, fish: w.has('octo') ? 1.5 : 1.25, blob: 1, serpent: 1.42, dragon: 1.34, golem: w.has('turtle') ? 0.95 : 1.34, floater: 1.38 }[rig]
  const face = { beast: 0.5, rodent: 0.5, hopper: 0.5, insect: 0.5, spider: 0.6, bird: 0.42, fish: 0.5, blob: 0.5, serpent: 0.52, dragon: 0.5, golem: 0.38, floater: 0.45 }[rig]
  const back = rig === 'insect' || rig === 'spider' ? -0.5 : -0.25
  if (w.has('crown')) {
    b.cylinder(0.2, 0.18, 0.12, 8, '#ffcf3a', { x: 0, y: top + 0.05, z: 0.05 })
    for (let i = 0; i < 5; i++) cone(b, 0.05, 0.16, i % 2 ? '#ffe27a' : '#ffcf3a', Math.sin(i * 1.257) * 0.17, top + 0.17, 0.05 + Math.cos(i * 1.257) * 0.17)
  }
  if (w.has('tophat')) b.cylinder(0.28, 0.28, 0.04, 10, '#2a2230', { x: 0, y: top + 0.02, z: 0.05 }).cylinder(0.18, 0.17, 0.28, 10, '#2a2230', { x: 0, y: top + 0.17, z: 0.05 }).cylinder(0.185, 0.185, 0.06, 10, accent, { x: 0, y: top + 0.07, z: 0.05 })
  if (w.has('captain')) b.cylinder(0.3, 0.24, 0.14, 10, '#f4f4ff', { x: 0, y: top + 0.07, z: 0.02 }).cylinder(0.25, 0.25, 0.05, 10, '#2a2a4a', { x: 0, y: top, z: 0.04 }).add(bead, accent, { x: 0, y: top + 0.06, z: 0.27 }, s(0.06))
  if (w.has('explorer')) b.cylinder(0.34, 0.36, 0.04, 10, '#c8a060', { x: 0, y: top - 0.02, z: 0.05 }).add(ball, '#d8b070', { x: 0, y: top, z: 0.05 }, s(0.24, 0.2, 0.24))
  if (w.has('nightcap')) b.add(new ConeGeometry(0.28, 0.5, 8), accent, { x: 0.05, y: top + 0.16, z: 0, rz: -0.35 }).add(bead, '#ffffff', { x: 0.2, y: top + 0.42, z: 0 }, s(0.09))
  if (w.has('cap')) b.add(ball, accent, { x: 0, y: top + 0.02, z: -0.18 }, s(0.6, 0.38, 0.56)).add(bead, '#ffffff', { x: 0.2, y: top + 0.3, z: 0.05 }, s(0.1)).add(bead, '#ffffff', { x: -0.24, y: top + 0.26, z: -0.1 }, s(0.12)).add(bead, '#ffffff', { x: 0.05, y: top + 0.36, z: -0.3 }, s(0.08))
  if (w.has('mushrooms')) for (const [x, k] of [[-0.12, 1], [0.1, 0.7]]) b.cylinder(0.04, 0.05, 0.16 * k, 6, '#fff0d6', { x, y: 0.8, z: -0.35 }).add(bead, accent, { x, y: 0.9, z: -0.35 }, s(0.14 * k, 0.09 * k, 0.14 * k))
  if (w.has('horns')) for (const x of SIDES) cone(b, 0.08, 0.4, '#fff3c4', x * 0.24, top + 0.08, -0.02, -0.4, -x * 0.25)
  if (w.has('tusks') || w.has('mammoth') || w.has('elephant')) for (const x of SIDES) cone(b, 0.05, 0.3, '#fff6e0', x * 0.17, 0.76, 0.6, 0.9, x * 0.25)
  if (w.has('teeth')) for (const x of [-0.12, 0, 0.12]) cone(b, 0.04, 0.1, '#ffffff', x, 0.72, face, Math.PI)
  if (w.has('gem')) b.add(new IcosahedronGeometry(0.11, 0), accent, { x: 0, y: top - 0.16, z: face - 0.05 }, s(1, 1.3, 0.7))
  if (w.has('halo')) b.add(new TorusGeometry(0.27, 0.04, 5, 16).rotateX(Math.PI / 2), accent, { x: 0, y: top + 0.28, z: 0.02 })
  if (w.has('orbit') || w.has('heartsign')) b.add(new TorusGeometry(0.8, 0.03, 4, 20).rotateX(1.3), accent, { x: 0, y: 0.65, z: 0 }).add(bead, accent, { x: 0.78, y: 0.7, z: 0.15 }, s(0.1))
  if (w.has('goggles')) for (const x of SIDES) b.add(new TorusGeometry(0.12, 0.035, 5, 10), '#ffcf3a', { x: x * 0.21, y: 1.0, z: 0.5 })
  if (w.has('mask')) b.box(0.62, 0.16, 0.06, accent, { x: 0, y: 1, z: 0.46 })
  if (w.has('lantern')) b.beam(s(0.3, 0.75, 0.3), s(0.46, 0.75, 0.5), 0.05, '#5a4030', 4).add(new IcosahedronGeometry(0.13, 0), '#ffd84a', { x: 0.48, y: 0.6, z: 0.52 }).box(0.16, 0.04, 0.16, '#5a4030', { x: 0.48, y: 0.74, z: 0.52 })
  if (w.has('flame') || w.has('comet')) for (let i = 0; i < 3; i++) cone(b, 0.15 - i * 0.035, 0.46 - i * 0.08, ['#ff5a1e', '#ffa02e', '#ffe05a'][i], 0, (rig === 'floater' || rig === 'fish' ? 1.35 : 0.72) + i * 0.05, (rig === 'floater' ? 0 : -0.62) + i * 0.04, w.has('comet') ? -1.2 : -0.3)
  if (w.has('embers')) for (let i = 0; i < 6; i++) b.add(new IcosahedronGeometry(0.07, 0), accent, { x: Math.sin(i * 2.1) * 0.33, y: 0.45 + (i % 3) * 0.12, z: -0.2 + Math.cos(i * 2.1) * 0.36 })
  if (w.has('crystals')) for (let i = 0; i < 5; i++) b.add(new ConeGeometry(0.1, 0.4 - (i % 2) * 0.12, 4), i % 2 ? accent : belly, { x: (i - 2) * 0.15, y: (rig === 'spider' ? 1.2 : 0.9) - Math.abs(i - 2) * 0.05, z: back, rz: -(i - 2) * 0.25, rx: -0.3 })
  if (w.has('spikes')) for (let i = 0; i < 12; i++) cone(b, 0.07, 0.3, i % 2 ? accent : '#5a3a28', Math.sin(i * 2.4) * 0.27, 0.62 + (i % 4) * 0.08, -0.36 - (i % 3) * 0.07, -1.1, Math.sin(i * 2.4) * -0.8)
  if (w.has('dots')) for (let i = 0; i < 6; i++) b.add(bead, accent, { x: Math.sin(i * 1.9) * 0.3, y: 0.55 + (i % 2) * 0.1 + (rig === 'spider' ? 0.35 : 0), z: back + Math.cos(i * 1.9) * 0.24 - 0.05 }, s(0.075))
  if (w.has('stripe') && rig === 'beast') b.add(bead, belly, { x: 0, y: 1.2, z: 0.14 }, s(0.1, 0.2, 0.38))
  if (w.has('gear') || w.has('clock') || w.has('sun')) {
    const [x, y, z] = w.has('sun') ? [0, 1.45, -0.05] : [0, 0.62, back - 0.28]
    b.add(new TorusGeometry(0.22, 0.06, 5, 12), accent, { x, y, z })
    for (let i = 0; i < 8; i++) b.box(0.08, 0.1, 0.08, w.has('clock') ? '#ffcf3a' : accent, { x: x + Math.sin(i * 0.785) * 0.3, y: y + Math.cos(i * 0.785) * 0.3, z, rz: -i * 0.785 })
    if (w.has('clock')) b.cylinder(0.2, 0.2, 0.04, 14, '#fff8e8', { x, y, z, rx: Math.PI / 2 }).box(0.03, 0.15, 0.06, '#2a2230', { x, y: y + 0.06, z })
  }
  if (w.has('hourglass')) for (const d of SIDES) b.add(new ConeGeometry(0.17, 0.26, 8), d < 0 ? '#ffe08a' : '#e8f8ff', { x: 0, y: 1.12 + d * 0.12, z: -0.1, rx: d > 0 ? Math.PI : 0 }).cylinder(0.2, 0.2, 0.04, 8, '#8a5a2e', { x: 0, y: 1.12 + d * 0.26, z: -0.1 })
  if (w.has('pipe') || w.has('bellows')) b.cylinder(0.09, 0.09, 0.34, 7, '#b87a3a', { x: 0.16, y: 0.88, z: -0.34, rx: -0.3 }).cylinder(0.12, 0.12, 0.06, 7, '#ffcf5a', { x: 0.16, y: 1.05, z: -0.39, rx: -0.3 }).add(bead, '#f4f4f8', { x: 0.18, y: 1.26, z: -0.46 }, s(0.12))
  if (w.has('bolt')) for (const x of SIDES) b.box(0.07, 0.24, 0.05, accent, { x: x * 0.42, y: 0.62, z: -0.2, rz: 0.5 }).box(0.07, 0.24, 0.05, accent, { x: x * 0.48, y: 0.45, z: -0.2, rz: -0.4 })
  if (w.has('flower')) {
    for (let i = 0; i < 5; i++) b.add(bead, accent, { x: 0.24 + Math.sin(i * 1.257) * 0.12, y: top + 0.02 + Math.cos(i * 1.257) * 0.12, z: 0.16 }, s(0.09, 0.09, 0.04))
    b.add(bead, '#ffe25a', { x: 0.24, y: top + 0.02, z: 0.2 }, s(0.06))
  }
  if (w.has('sprout')) b.beam(s(0, top, 0.05), s(0, top + 0.28, 0.05), 0.05, '#5aa03a', 4).add(bead, '#8ae04a', { x: 0.13, y: top + 0.32, z: 0.05, rz: 0.4 }, s(0.16, 0.06, 0.09)).add(bead, '#8ae04a', { x: -0.13, y: top + 0.32, z: 0.05, rz: -0.4 }, s(0.16, 0.06, 0.09))
  if (w.has('stars')) for (const [x, y, z] of [[-0.55, 1.2, 0], [0.6, 0.9, -0.2], [0.35, 1.6, -0.3]]) b.add(new IcosahedronGeometry(0.09, 0), accent, { x, y, z })
  if (w.has('hearts')) for (const x of SIDES) b.add(bead, accent, { x: x * 0.075, y: 0.62, z: rig === 'golem' ? 0.33 : 0.4, rz: x * 0.6 }, s(0.09, 0.13, 0.05))
  if (w.has('antenna') || w.has('thirdeye')) b.beam(s(0, top - 0.05, 0), s(0, top + 0.3, 0.05), 0.045, accent, 4).add(bead, '#ffffff', { x: 0, y: top + 0.38, z: 0.06 }, s(0.13)).add(bead, '#241a22', { x: 0, y: top + 0.39, z: 0.17 }, s(0.06))
  if (w.has('scarf')) b.add(new TorusGeometry(0.42, 0.09, 6, 14).rotateX(Math.PI / 2), '#e5483f', { x: 0, y: 0.42, z: 0.08 }).box(0.14, 0.3, 0.06, '#e5483f', { x: 0.22, y: 0.28, z: 0.52 })
  if (w.has('ice')) for (let i = 0; i < 3; i++) cone(b, 0.06, 0.26, '#aef0ff', (i - 1) * 0.13, top + 0.08, 0.05, 0, -(i - 1) * 0.4)
  if (w.has('idol')) b.add(new TorusGeometry(0.24, 0.045, 5, 12).rotateX(1.2), accent, { x: 0, y: 0.62, z: 0.12 }).add(new IcosahedronGeometry(0.08, 0), '#2ec4b6', { x: 0, y: 0.5, z: 0.34 })
  if (w.has('pearl')) b.add(ball, accent, { x: 0, y: 1.08, z: 0 }, s(0.16))
  if (w.has('moon')) b.add(new TorusGeometry(0.16, 0.05, 5, 10, 3.6), '#ffe27a', { x: 0.1, y: top + 0.26, z: 0, rz: 0.8 })
  if (w.has('pillow')) b.add(bead, '#ffffff', { x: 0, y: 0.72, z: -0.42 }, s(0.36, 0.2, 0.16)).add(bead, accent, { x: 0, y: 0.72, z: -0.42 }, s(0.38, 0.05, 0.17))
  if (w.has('cloud')) for (let i = 0; i < 5; i++) b.add(bead, '#ffffff', { x: Math.sin(i * 1.26) * 0.45, y: 0.24, z: Math.cos(i * 1.26) * 0.4 }, s(0.26, 0.16, 0.26))
  if (w.has('gloweyes')) eyes(b, rig === 'insect' ? 0.19 : rig === 'fish' ? 0.3 : 0.21, rig === 'insect' ? 0.92 : rig === 'fish' ? 0.92 : 0.98, face + 0.04, 1.05, accent)
  if (w.has('claws')) for (const x of SIDES) for (let k = 0; k < 3; k++) cone(b, 0.035, 0.16, '#fff6e0', x * 0.2 + (k - 1) * 0.06, 0.06, 0.3, 1.5)
  if (w.has('tail2')) for (let i = 0; i < 3; i++) b.add(bead, accent, { x: 0, y: 0.6 - i * 0.05, z: -0.75 - i * 0.24 }, s(0.13 - i * 0.03, 0.05, 0.15))
  if (w.has('glow')) b.add(bead, accent, { x: 0, y: 0.5, z: 0.36 }, s(0.09))
  if (w.has('you')) b.box(0.5, 0.08, 0.46, accent, { x: 0, y: 1.34, z: 0.08 }).box(0.56, 0.3, 0.12, accent, { x: 0, y: 1.2, z: -0.26 }).box(0.5, 0.26, 0.4, '#78c850', { x: 0, y: 0.5, z: -0.1 })
}

const cache = new Map<PetId, BufferGeometry>()
export function petModel(id: PetId): BufferGeometry {
  let g = cache.get(id)
  if (!g) {
    const b = new ShapeBuilder()
    const { rig } = petKind(id)
    const look = LOOKS[id]
    if (BY_HAND[id]) BY_HAND[id](b)
    else {
      const wears = new Set(look.slice(3))
      RIGS[rig](b, look, wears)
      dress(b, rig, look, wears)
    }
    cache.set(id, (g = b.build()))
  }
  return g
}
