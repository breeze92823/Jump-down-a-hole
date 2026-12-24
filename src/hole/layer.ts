import type { BufferGeometry } from 'three'
import type { SoundId } from '../hub/audio'
import type { Kind } from './kit'
import type { LayerSections } from './sections'

// What a playable layer is made of. Root Hollow (rootHollow/index.ts) is the
// first; the engine (dive.ts, world.ts) knows nothing about any single layer.

export interface Model {
  solid?: BufferGeometry // drawn with the shared surface material
  glow?: BufferGeometry // unlit
}
export const SHARDS = ['wedge', 'splinter', 'chunk', 'leaf'] as const
export type Shard = (typeof SHARDS)[number]

// How a kind comes apart: numbers of shards, their colours and its sound.
export interface Fracture {
  wedges?: readonly string[] // the whole disc splits into slices of these colours
  splinters?: number
  chunks?: number
  leaves?: number
  colors: readonly string[]
  dust: string
  sound: SoundId
}
export interface Discovery {
  name: string
  text: string
}
export interface LayerArt {
  models: Record<Kind, Model>
  walls: { top: BufferGeometry; a: BufferGeometry; b: BufferGeometry; door: BufferGeometry }
  rooms: Model[]
  eyes: Model
  shards: Record<Shard, BufferGeometry>
  coin: BufferGeometry
  target: BufferGeometry
  bestLine: BufferGeometry
}
// What a layer does differently. Everything left out works as in Root Hollow.
export interface LayerRules {
  hint: string // one line the first time somebody comes here
  chain?: number // m: what breaks takes everything breakable this near with it
  slip?: boolean // nothing has any grip
  fall?: number // x on all fall speeds
  steer?: number // x on steering
  bounce?: number // x on bowls
  // Fills while you go on, hurts when full; `by` = what empties it.
  meter?: { name: string; color: string; seconds: number; by: 'ring' | 'orb' | 'move' }
  orb?: 'cool' | 'slow' | 'small' | 'shield'
  field?: 'current' | 'light' | 'heavy' | 'pull'
  rewind?: boolean // once per dive, time takes back a knock-out
  touch?: boolean // hazards cling: they pull instead of push
}
export interface LayerLook {
  index: number // in LAYERS
  fog: string
  text: string // HUD colour of its name
  bar: string // its colour on the depth bar
  streak: string
  mote: string // drifting lights
  light: string // of its lamps
  sections: LayerSections
  fractures: Partial<Record<Kind, Fracture>>
  eyesFrom: number // the glimpse of something bigger, m down
  discoveries: Discovery[] // lore.ts, in catalog.ts order
  rare: string // name of the rare event
  rules: LayerRules
  music: { root: number; minor: boolean; pace: number; voice: OscillatorType } // music.ts
  build(): LayerArt
  walls(): Omit<LayerArt['walls'], 'door'> // only these, for the shortcut past it
  // What shows through the floor: the first look at the layer below (world.ts).
  glimpse?: { name: string; color: string; build(): Model }
}
