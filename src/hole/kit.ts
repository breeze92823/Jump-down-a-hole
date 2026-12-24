// What a shaft is made of, as rules only (no three.js): the game, the section
// data and the bot all read this table. How each kind looks is up to the layer
// (rootHollow/models.ts, art.ts), and so is which ones it uses.

export type Kind =
  | 'stump' // big landing platform; only a hard dive breaks it
  | 'rotten' // cracked disc: breaks under any real fall
  | 'trunk' // broken trunk growing from the wall: never breaks
  | 'branch' // log across the shaft
  | 'bowl' // leaf bowl: bounces
  | 'ledge' // dry soil: falls away under your feet
  | 'slab' // mossy and slippery
  | 'sap' // sticky top
  | 'panel' // the cracked wall in front of a secret room
  | 'gate' // the layer's floor
  | 'thorn' // hurts
  | 'ring' // fly through it
  | 'vine' // grab it and swing
  | 'draft' // air rushing up
  | 'beetle' // walks its platform; stomp it
  | 'moth' // flutters about
  | 'heart' // the layer's landmark, in the middle of the shaft
  | 'glowcap' // glowing mushrooms, decoration
  | 'relic' // a carved stone with a story on it
  | 'portal' // tunnel mouth or mirror: comes out at the piece's `to`
  | 'sling' // stretched web: throws you across the shaft
  | 'ride' // a creature that carries you down a stretch
  | 'switch' // touch it: doors below open, beams below go out
  | 'door' // big closed floor
  | 'orb' // floats; does what the layer's `orb` says
  | 'field' // a zone of current or odd gravity, see the layer's `field`

export type Surface = 'wood' | 'bounce' | 'crumble' | 'slip' | 'sticky' | 'leaf'

export interface KindRule {
  // Collider, for kinds you can stand on or hit. Its top is the piece's origin.
  solid?: { shape: 'disc' | 'box'; x: number; y: number; z: number } // disc: x = radius; half sizes
  surface?: Surface
  break?: number // m/s of impact that smashes it
  target?: number // radius of the red target painted on top
  loot?: number // coins that burst out
  hurt?: number // damage at the top of the layer
}

export const KIT: Record<Kind, KindRule> = {
  stump: { solid: { shape: 'disc', x: 4.5, y: 0.8, z: 4.5 }, surface: 'wood', break: 28.5, target: 2.5, loot: 9 },
  rotten: { solid: { shape: 'disc', x: 3.5, y: 0.35, z: 3.5 }, surface: 'crumble', break: 8, loot: 4 },
  trunk: { solid: { shape: 'box', x: 2.5, y: 1.4, z: 6 }, surface: 'wood', target: 1.9 },
  branch: { solid: { shape: 'box', x: 8, y: 0.55, z: 0.6 }, surface: 'wood', break: 11, loot: 3 },
  bowl: { solid: { shape: 'disc', x: 3.3, y: 0.7, z: 3.3 }, surface: 'bounce', target: 1.7 },
  ledge: { solid: { shape: 'box', x: 3.2, y: 0.5, z: 2.6 }, surface: 'crumble', break: 22, loot: 3 },
  slab: { solid: { shape: 'box', x: 2.7, y: 0.3, z: 4.6 }, surface: 'slip' },
  sap: { solid: { shape: 'disc', x: 3.9, y: 0.8, z: 3.9 }, surface: 'sticky', break: 28.5, loot: 7 },
  panel: { solid: { shape: 'box', x: 2.8, y: 3.2, z: 0.6 }, surface: 'wood', break: 0, loot: 5 },
  gate: { solid: { shape: 'disc', x: 22, y: 1, z: 22 }, surface: 'wood', target: 5 },
  thorn: { hurt: 15 },
  ring: {},
  vine: {},
  draft: {},
  beetle: { loot: 6 },
  moth: { loot: 1 },
  heart: { solid: { shape: 'disc', x: 5, y: 7, z: 5 }, surface: 'wood', target: 2 },
  glowcap: {},
  relic: {},
  portal: {},
  sling: { solid: { shape: 'disc', x: 3, y: 0.3, z: 3 }, surface: 'bounce', target: 1.2 },
  ride: {},
  switch: {},
  door: { solid: { shape: 'disc', x: 8.5, y: 0.6, z: 8.5 }, surface: 'wood', target: 2.5 },
  orb: {},
  field: {},
}
export const FIELD = { radius: 6, height: 22 } // m
export const PORTAL_RADIUS = 2.2

export const THORN = { half: 4.6, radius: 0.75 } // m, at scale 1: a bar, lying along local x
export const RING_RADIUS = 2.3
export const VINE_LENGTH = 9 // m from the anchor to the grip
// A gust carries a player for so many seconds in all, then dies down: nobody hangs in it for ever.
export const DRAFT = { radius: 4, height: 24, lasts: 1.8 }
export const WALL_HEIGHT = 20 // m per wall segment
export const GLIMPSE = 2 * WALL_HEIGHT // m of the next layer that can be seen through a floor
export const DOOR = { top: 6.6, bottom: 13.4 } // m below its segment's top, always on side 0
export const ROOM = { half: 5.5, depth: 11, height: 6.8 } // behind the doorway
export const WEDGES = 9 // slices a disc breaks into
