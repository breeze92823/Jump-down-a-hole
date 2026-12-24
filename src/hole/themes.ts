import { buildGlimpse, buildThemeArt, buildThemeWalls } from './art'
import type { Theme } from './art'
import { LAYERS } from './balance'
import type { Kind } from './kit'
import type { Fracture, LayerLook, LayerRules } from './layer'
import * as L from './layouts'
import { LORE, RARE_NAMES } from './lore'
import { ROOT_HOLLOW } from './rootHollow'
import type { Section } from './sections'

// The 23 layers below Root Hollow, as data: what they are made of (art.ts), what
// is different there (layer.ts LayerRules) and which sections they hold
// (layouts.ts). LAYER_LOOKS[i] belongs to LAYERS[i] in balance.ts.

interface Def {
  fog: string
  text: string
  bar: string
  streak: string
  mote: string
  music: LayerLook['music']
  rules: LayerRules
  theme: Theme
  sections: Section[]
  entry?: [ring: Kind, below: Kind]
  floor?: [ring: Kind, middle: Kind]
}

const DEFS: Def[] = [
  // --- World 1 ------------------------------------------------------------------------
  { // Burrow City
    fog: '#3a2a1c', text: '#ffcf8a', bar: '#d8a35c', streak: '#ffe8c8', mote: '#ffd27a', music: { root: 48, minor: false, pace: 118, voice: 'square' },
    rules: { hint: 'Fly into a tunnel to take the short way down!' },
    theme: { wall: ['#7d5638', '#8d6343', '#6b4930', '#99704c'], patch: ['#5f7a34', '#c98f55'], patches: 0.2, wallStyle: 'strata', deco: ['signs', 'chains', 'plants'], body: ['#8a5a36', '#6d452a', '#a97348'], dark: '#3a2416', top: ['#f0cf9a', '#d8a868', '#b9824a', '#c8553a'], topStyle: 'tiles', under: 'roots', beam: 'rock', brittle: ['#d3a56c', '#c08f58', '#e2bb84'], bowl: 'drum', bowlColors: ['#f0d6a8', '#c8553a', '#e8a83a'], hazard: 'spikes', hazardColors: ['#6d4a30', '#e8dcc8'], lamp: 'lantern', light: '#ffc04a', monument: 'hall', walker: 'p1-0', flyer: 'p1-2', ride: 'p1-1', orb: '#8ae0ff' },
    sections: [L.tunnels('Two Front Doors', 120, 18.4), L.steps('Porch Steps', 'stump', 0), L.lattice('Washing Lines', 6, 100), L.tunnels('The Short Cut', 200, 18.4), L.spiral('Main Street', 'ledge', 7, 13), L.parade('Rush Hour', 'stump', 130), L.garden('Market Awnings', 5, 10), L.crossing('Support Beams', 11.5, 100), L.stack('Loose Paving', 5, 3, 'sap'), L.slalom('Letter Rings', 5, 7, 80), L.floors('Shared Cellars', 2, 11), L.slides('Mud Slide', 26, 100)],
  },
  { // Mushroom Glow
    fog: '#1c1f3a', text: '#8affd0', bar: '#a06bff', streak: '#c8fff0', mote: '#7affc8', music: { root: 53, minor: false, pace: 100, voice: 'sine' },
    rules: { hint: 'Bounce from cap to cap: every bounce keeps your combo!', bounce: 1.35 },
    theme: { wall: ['#3a3560', '#443d70', '#2f2b52', '#4c4580'], patch: ['#2f7a6a', '#6a3f7a'], patches: 0.3, wallStyle: 'soft', deco: ['plants', 'lights'], body: ['#f0dcd0', '#d8b8b0', '#c89aa0'], dark: '#241c38', top: ['#ffd8e8', '#ff8ab8', '#d85a90', '#7affd0'], topStyle: 'scales', under: 'stalk', beam: 'arm', brittle: ['#b8a0e0', '#9a82cc', '#d0bcf0'], bowl: 'cap', bowlColors: ['#ff6a9a', '#fff0e0', '#ffffff'], hazard: 'thorn', hazardColors: ['#4a7a3a', '#c8ff5a'], lamp: 'mushroom', light: '#5affd8', monument: 'mushroom', walker: 'p2-0', flyer: 'p2-1', ride: 'p2-3', orb: '#7affd0' },
    sections: [L.garden('Trampoline Meadow', 6, 11), L.garden('Cap Staircase', 7, 9), L.spiral('Stalk Walk', 'stump', 5, 12), L.chimney('Spore Breath', 0, 'bowl'), L.lattice('Fallen Stems', 7, 77), L.steps('Big Caps', 'bowl', 45), L.parade('Snail Race', 'stump', 120), L.lifts('Breathing Caps', 'bowl', 5, 2.4), L.stack('Puffball Pile', 6, 2.6), L.slalom('Fairy Rings', 6, 7, 70), L.floors('Rotten Gills', 2, 12), L.spinners('Dancing Thorns', 50, 2, 'bowl')],
    entry: ['stump', 'bowl'],
  },
  { // Spider Silk Chasm
    fog: '#22182e', text: '#e0ccff', bar: '#7cc6ff', streak: '#f0e8ff', mote: '#d8c0ff', music: { root: 45, minor: true, pace: 96, voice: 'triangle' },
    rules: { hint: 'Land on a tight web and it slings you across!', touch: true },
    theme: { wall: ['#3e3050', '#4a3a60', '#332742', '#554470'], patch: ['#6a5488', '#2a2038'], patches: 0.2, wallStyle: 'shards', deco: ['webs', 'webs', 'eyes'], body: ['#6a5880', '#54446a', '#8a78a4'], dark: '#1c1428', top: ['#f4eeff', '#d0c0ea', '#a890cc', '#ff5a8a'], topStyle: 'facets', under: 'strands', beam: 'rock', brittle: ['#c8b8e0', '#b0a0cc', '#e0d4f4'], bowl: 'web', bowlColors: ['#ffffff', '#d8c8f0', '#ff5a8a'], hazard: 'spikes', hazardColors: ['#3a1a34', '#ff5a8a'], lamp: 'pod', light: '#d890ff', monument: 'web', walker: 'p3-0', flyer: 'p3-1', ride: 'p3-3', orb: '#ff9ad0' },
    sections: [L.slings('Cat\'s Cradle', 3, 12), L.slings('The Long Shot', 4, 13), L.spiral('Sticky Stair', 'sap', 5, 12), L.garden('Loose Webs', 5, 10), L.swings('Silk Swing', 'vine', 7), L.lattice('Taut Threads', 7, 67), L.parade('Spiderlings', 'stump', 110), L.spinners('The Weaver', 60, 2), L.steps('Wrapped Rocks', 'sap', 30), L.crossing('Bridges She Allows', 11, 85), L.slalom('Dew Drops', 6, 8, 65), L.floors('Old Cocoons', 2, 11)],
    floor: ['stump', 'sap'],
  },
  // --- World 2 ------------------------------------------------------------------------
  { // Crystal Caves
    fog: '#1a2248', text: '#9adcff', bar: '#6fd8ff', streak: '#d8f4ff', mote: '#a8e8ff', music: { root: 52, minor: false, pace: 108, voice: 'sine' },
    rules: { hint: 'Break one crystal and the ones around it go too!', chain: 9 },
    theme: { wall: ['#3a4a8a', '#46589e', '#2f3c74', '#5668b4'], patch: ['#7a5ad0', '#4aa0d8'], patches: 0.25, wallStyle: 'shards', deco: ['crystals', 'crystals'], body: ['#5a6ab8', '#7a5ad0', '#8ab0f0'], dark: '#1c2450', top: ['#e0f4ff', '#9ad0ff', '#6a9af0', '#e08aff'], topStyle: 'facets', under: 'spikes', beam: 'prism', brittle: ['#c8f0ff', '#a0d8ff', '#e8c8ff'], bowl: 'drum', bowlColors: ['#d8f0ff', '#8a6ae0', '#ffd06a'], hazard: 'spikes', hazardColors: ['#4a3a90', '#ff8af0'], lamp: 'crystal', light: '#7ae8ff', monument: 'prism', walker: 'p4-1', flyer: 'p4-0', ride: 'p4-3', orb: '#8ae8ff' },
    sections: [L.stack('Glass Tower', 8, 2.4), L.floors('Crystal Ceiling', 3, 8), L.lattice('Light Beams', 8, 52), L.spiral('Shard Steps', 'rotten', 9, 11), L.steps('Geode Halves', 'stump', 60), L.crossing('Prism Bridges', 11.5, 75, 'rotten'), L.slalom('Ringing Rings', 6, 7, 60), L.spinners('Splinter Mill', 55, 2, 'rotten'), L.garden('Singing Drums', 5, 10), L.parade('Crab Polish', 'stump', 125), L.slides('Polished Faces', 30, 95), L.blinkers('Flicker Quartz', 'rotten', 6, 3)],
  },
  { // Sunken Sea
    fog: '#0c3a4c', text: '#7affea', bar: '#3ac8c0', streak: '#c8fff8', mote: '#a0fff0', music: { root: 50, minor: false, pace: 88, voice: 'sine' },
    rules: { hint: 'Under water you sink slowly. Ride the currents!', fall: 0.74, steer: 1.25, field: 'current' },
    theme: { wall: ['#1f5a6a', '#27697a', '#184a58', '#30788a'], patch: ['#e08a7a', '#3a9a6a'], patches: 0.22, wallStyle: 'soft', deco: ['shells', 'plants'], body: ['#d87a6a', '#b85a5a', '#e8a88a'], dark: '#12343e', top: ['#fff0d8', '#f0c8a0', '#e09a80', '#ff7a9a'], topStyle: 'cells', under: 'strands', beam: 'arm', brittle: ['#f0b8a8', '#e09a90', '#ffd0c0'], bowl: 'jelly', bowlColors: ['#ffb0e0', '#ffd8f0', '#c88af0'], hazard: 'spikes', hazardColors: ['#3a1a4a', '#c87aff'], lamp: 'pod', light: '#5affe8', monument: 'anchor', walker: 'p5-0', flyer: 'p5-2', ride: 'p5-3', orb: '#8affff' },
    sections: [L.currents('The Slipstream', 3, 110), L.currents('Whirlpool', 4, 90, 'sap'), L.garden('Jelly Garden', 6, 10), L.spiral('Coral Stair', 'stump', 6, 12), L.lifts('Rising Shells', 'stump', 5, 3), L.swings('Manta Taxi', 'ride', 8), L.lattice('Driftwood', 6, 88), L.slalom('Bubble Rings', 7, 8, 55), L.spinners('Urchin Wheel', 40, 3), L.stack('Brain Coral', 5, 3, 'sap'), L.parade('Axolotl Walk', 'stump', 135), L.chimney('Vent', 4)],
  },
  { // Frozen Abyss
    fog: '#1c3a5c', text: '#c8f0ff', bar: '#8ac8ff', streak: '#ffffff', mote: '#e8f8ff', music: { root: 57, minor: true, pace: 92, voice: 'triangle' },
    rules: { hint: 'Do not stand still: you freeze! And mind the ice.', slip: true, meter: { name: 'COLD', color: '#8adcff', seconds: 9, by: 'move' } },
    theme: { wall: ['#8ab8dc', '#9ac6e6', '#78a6cc', '#aed4ee'], patch: ['#dff2ff', '#5a8ab8'], patches: 0.3, wallStyle: 'blocks', deco: ['icicles', 'icicles'], body: ['#7aaad4', '#5a8ac0', '#a8d0f0'], dark: '#2a5078', top: ['#ffffff', '#d0ecff', '#9ad0f4', '#6affd8'], topStyle: 'facets', under: 'spikes', beam: 'prism', brittle: ['#e0f6ff', '#c0e6ff', '#ffffff'], bowl: 'cloud', bowlColors: ['#ffffff', '#e4f2ff', '#b8d8f0'], hazard: 'ice', hazardColors: ['#5a90c0', '#e0fbff'], lamp: 'crystal', light: '#6affdc', monument: 'sleeper', walker: 'p6-0', flyer: 'p6-3', ride: 'p6-2', orb: '#ffb04a' },
    sections: [L.slides('The Luge', 30, 90), L.slides('Black Ice', 34, 130), L.floors('Thin Ice', 3, 8), L.spiral('Frozen Falls', 'stump', 6, 12), L.lattice('Icicle Fence', 7, 80), L.garden('Snow Drifts', 5, 10), L.steps('Floes', 'stump', 20), L.spinners('Blizzard', 65, 2), L.stack('Ice Cubes', 7, 2.6), L.slalom('Halo Rings', 6, 8, 62), L.parade('Penguin Slide', 'slab', 115), L.crossing('Glacier Teeth', 11.5, 95)],
  },
  { // Fossil Graveyard
    fog: '#3a2e20', text: '#f0e0b0', bar: '#e0c88a', streak: '#fff4d8', mote: '#ffe0a0', music: { root: 43, minor: true, pace: 104, voice: 'square' },
    rules: { hint: 'The old bones still move. Land when they are level!' },
    theme: { wall: ['#8a7250', '#9a8260', '#786244', '#a8906c'], patch: ['#5a4a34', '#c8ac7a'], patches: 0.25, wallStyle: 'strata', deco: ['bones', 'bones', 'shells'], body: ['#f0e6cc', '#d8c8a0', '#c0aa80'], dark: '#3a2e1e', top: ['#fff8e4', '#e8d8b0', '#c8b080', '#d8803a'], topStyle: 'rings', under: 'rock', beam: 'bone', brittle: ['#e8d8b4', '#d0bc90', '#f8ecd0'], bowl: 'drum', bowlColors: ['#e8c89a', '#a8703a', '#f0e6cc'], hazard: 'spikes', hazardColors: ['#8a7048', '#fff8e8'], lamp: 'torch', light: '#ffb04a', monument: 'skull', walker: 'p7-0', flyer: 'p7-2', ride: 'p7-3', orb: '#ffd06a' },
    sections: [L.orbit('Turning Vertebrae', 'stump', 4, 16), L.lifts('The Breathing Ribs', 'trunk', 5, 3), L.crossing('Rib Cage', 11, 72), L.lattice('Finger Bones', 8, 55), L.hammers('Snapping Jaws', 4, 8), L.orbit('Tail Swing', 'trunk', 3, 20, 12), L.parade('Raptor Pack', 'stump', 120), L.stack('Skull Pile', 5, 3), L.steps('Hip Bones', 'stump', 75), L.spinners('Claw Wheel', 60, 2), L.floors('Shell Beds', 2, 11), L.slalom('Neck Bones', 6, 7, 58)],
  },
  // --- World 3 ------------------------------------------------------------------------
  { // Ember Tunnels
    fog: '#2e1610', text: '#ffb07a', bar: '#ff8a4a', streak: '#ffd8a8', mote: '#ff9a4a', music: { root: 45, minor: true, pace: 120, voice: 'sawtooth' },
    rules: { hint: 'It gets hotter all the time. Fly through rings to cool down!', meter: { name: 'HEAT', color: '#ff6a2e', seconds: 28, by: 'ring' } },
    theme: { wall: ['#3a3034', '#46393c', '#2e272b', '#544446'], patch: ['#7a3a22', '#1e1a1e'], patches: 0.18, wallStyle: 'blocks', deco: ['veins', 'chains'], body: ['#4a3e42', '#362e32', '#5e4e50'], dark: '#1a1416', top: ['#7a686a', '#5a4a4c', '#ff7a2e', '#ffb04a'], topStyle: 'tiles', under: 'rock', beam: 'rock', brittle: ['#6a5254', '#584446', '#ff9a5a'], bowl: 'drum', bowlColors: ['#ff9a4a', '#4a3438', '#ffcf5a'], hazard: 'fire', hazardColors: ['#3a2a2c', '#ff6a1e'], lamp: 'torch', light: '#ff8a2e', monument: 'furnace', walker: 'p8-0', flyer: 'p8-2', ride: 'p8-3', orb: '#7ae8ff' },
    sections: [L.slalom('Cooling Rings', 7, 7, 58), L.slalom('Out of the Fire', 6, 9, 72), L.hammers('Bellows', 4, 9), L.steps('Coal Heaps', 'stump', 0), L.lattice('Charred Beams', 8, 64), L.spiral('Ash Stair', 'ledge', 7, 12), L.chimney('Hot Draught', 0), L.stack('Cinder Blocks', 6, 2.8), L.crossing('Mine Props', 11.5, 88), L.spinners('Fire Wheel', 55, 2), L.parade('Rat Run', 'stump', 118), L.floors('Burnt Boards', 2, 11)],
  },
  { // Magma Falls
    fog: '#3a120a', text: '#ffcf6a', bar: '#ff5a2e', streak: '#ffe0a0', mote: '#ffb03a', music: { root: 41, minor: true, pace: 126, voice: 'sawtooth' },
    rules: { hint: 'Hot air lifts you over the lava. Watch the bursts!' },
    theme: { wall: ['#4a3430', '#563c36', '#3c2a28', '#624640'], patch: ['#c8401a', '#2a1c1c'], patches: 0.14, wallStyle: 'columns', deco: ['veins', 'veins'], body: ['#4a3834', '#38282a', '#6a4a40'], dark: '#200f0c', top: ['#8a6a5a', '#6a4c42', '#ff6a1e', '#ffcf3a'], topStyle: 'cells', under: 'spikes', beam: 'column', brittle: ['#8a4a34', '#743c2c', '#ffa05a'], bowl: 'jelly', bowlColors: ['#ff8a3a', '#ffcf6a', '#c8401a'], hazard: 'fire', hazardColors: ['#5a1e10', '#ffa02e'], lamp: 'pod', light: '#ff7a1e', monument: 'fall', walker: 'p9-0', flyer: 'p9-3', ride: 'p9-2', orb: '#7ae8ff' },
    sections: [L.chimney('The Updraft', 0), L.chimney('Two Vents', 8, 'sap'), L.blinkers('Lava Bursts', 'stump', 5, 3.6), L.orbs('Between the Falls', 0, 5), L.crossing('Basalt Bridges', 11, 90), L.garden('Cooling Bubbles', 6, 10), L.swings('Lava Ray', 'ride', 7), L.spiral('Black Terraces', 'stump', 6, 12.5), L.hammers('Geysers', 5, 8), L.lattice('Crust', 8, 48), L.steps('Islands', 'stump', 50), L.spinners('Fire Whirl', 62, 3)],
  },
  { // Obsidian Forge
    fog: '#1c1a2c', text: '#ffb87a', bar: '#8a8ab8', streak: '#ffd8b0', mote: '#ff9a4a', music: { root: 40, minor: true, pace: 116, voice: 'square' },
    rules: { hint: 'The hammers keep time. Slip through on the back stroke!' },
    theme: { wall: ['#3a3a50', '#46465e', '#2e2e42', '#54546e'], patch: ['#7a4a34', '#232334'], patches: 0.16, wallStyle: 'panels', deco: ['chains', 'pipes', 'gears'], body: ['#5a5c74', '#44465c', '#787a94'], dark: '#181826', top: ['#a8acc4', '#7e8298', '#50526a', '#ffa04a'], topStyle: 'plates', under: 'struts', beam: 'girder', brittle: ['#6a6c88', '#565872', '#8a8ca8'], bowl: 'drum', bowlColors: ['#c8a070', '#5a4438', '#d8dce8'], hazard: 'blade', hazardColors: ['#44465c', '#c8d0e0'], lamp: 'torch', light: '#ff8a2e', monument: 'anvil', walker: 'p10-0', flyer: 'p10-2', ride: 'p10-1', orb: '#ffd06a' },
    sections: [L.hammers('The Trip Hammers', 6, 9), L.hammers('Double Time', 8, 7), L.steps('Anvils', 'stump', 35), L.lattice('Red Bars', 7, 90), L.spinners('Grinding Wheels', 70, 2), L.crossing('Crane Arms', 11.5, 80), L.stack('Reject Pile', 6, 2.6), L.lifts('Presses', 'stump', 5, 3), L.spiral('Gantry', 'ledge', 7, 13), L.parade('Shift Change', 'stump', 125), L.garden('Bellows Room', 5, 9), L.slalom('Links', 6, 8, 66)],
  },
  { // Dragon Hollow
    fog: '#24203c', text: '#ffd87a', bar: '#ff6a6a', streak: '#ffe8b0', mote: '#ffcf5a', music: { root: 47, minor: true, pace: 124, voice: 'sawtooth' },
    rules: { hint: 'Grab a dragon and let it carry you down!' },
    theme: { wall: ['#4a4a6a', '#58587c', '#3c3c58', '#66668c'], patch: ['#3a7a5a', '#c89a3a'], patches: 0.2, wallStyle: 'blocks', deco: ['crystals', 'bones', 'signs'], body: ['#3f8a6a', '#2f6a54', '#d8a83a'], dark: '#1e1c30', top: ['#ffe08a', '#e0b04a', '#a87a2a', '#e2483a'], topStyle: 'scales', under: 'dome', beam: 'arm', brittle: ['#c8b070', '#b09a5a', '#e0ca8a'], bowl: 'flower', bowlColors: ['#e2483a', '#ff8a4a', '#ffd84a'], hazard: 'spikes', hazardColors: ['#4a2430', '#ffcf5a'], lamp: 'torch', light: '#ffa03a', monument: 'egg', walker: 'p11-0', flyer: 'p11-1', ride: 'p11-3', orb: '#ff8a5a' },
    sections: [L.swings('Dragon Flight', 'ride', 7), L.swings('Flight School', 'ride', 9), L.spiral('Scaled Stair', 'stump', 6, 12), L.garden('Nests', 5, 10), L.hammers('Fire Breath', 5, 9), L.steps('Hoards', 'sap', 15), L.lattice('Claw Marks', 7, 74), L.parade('Hatchlings', 'stump', 110), L.crossing('Tails', 11, 84), L.spinners('Wing Beat', 58, 2), L.stack('Shield Pile', 6, 2.8), L.slalom('Crowns', 6, 8, 60)],
  },
  // --- World 4 ------------------------------------------------------------------------
  { // Buried Temple
    fog: '#2e2a1c', text: '#ffe08a', bar: '#e8c04a', streak: '#fff0c0', mote: '#ffe08a', music: { root: 46, minor: true, pace: 98, voice: 'triangle' },
    rules: { hint: 'Touch the green rune to open the door below!' },
    theme: { wall: ['#b89a68', '#c8aa78', '#a48858', '#d4b888'], patch: ['#3a8a78', '#8a6c40'], patches: 0.14, wallStyle: 'panels', deco: ['signs', 'plants', 'eyes'], body: ['#c8a870', '#a88850', '#e0c48c'], dark: '#4a3820', top: ['#f8e8b8', '#e0c480', '#b89450', '#2ec4a6'], topStyle: 'tiles', under: 'pillar', beam: 'column', brittle: ['#d8bc88', '#c4a670', '#ecd4a4'], bowl: 'drum', bowlColors: ['#2ec4a6', '#d8a83a', '#8a5a2a'], hazard: 'spikes', hazardColors: ['#7a6038', '#e8f0f4'], lamp: 'torch', light: '#ffb83a', monument: 'idol', walker: 'p12-0', flyer: 'p12-3', ride: 'p12-1', orb: '#5affc8' },
    sections: [L.gates('The Rune Door', 0, 0), L.gates('The Second Seal', 90, 2), L.hammers('Dart Hall', 6, 8), L.steps('Altars', 'stump', 25), L.floors('Trick Floor', 3, 8), L.crossing('Fallen Columns', 11.5, 90), L.spiral('Procession', 'stump', 6, 12.5), L.lattice('Shutters', 7, 92), L.blinkers('Sliding Slabs', 'stump', 5, 4), L.parade('Scarab Road', 'stump', 128), L.spinners('Blade Mill', 60, 2), L.slalom('Sun Discs', 6, 7, 64)],
  },
  { // Clockwork City
    fog: '#2c2014', text: '#ffd08a', bar: '#d8963a', streak: '#ffe8c0', mote: '#ffd890', music: { root: 48, minor: false, pace: 120, voice: 'square' },
    rules: { hint: 'Everything turns. Time your landing!' },
    theme: { wall: ['#8a6234', '#9a7040', '#765228', '#a87c4a'], patch: ['#5a6a78', '#c89a4a'], patches: 0.22, wallStyle: 'panels', deco: ['gears', 'gears', 'pipes'], body: ['#b8843e', '#94682e', '#d8a85a'], dark: '#3a2612', top: ['#ffe0a0', '#e0b060', '#a87a34', '#5ad8d0'], topStyle: 'plates', under: 'struts', beam: 'girder', brittle: ['#d0a868', '#b89050', '#e8c488'], bowl: 'drum', bowlColors: ['#f0d8a8', '#5a6a78', '#e0a040'], hazard: 'blade', hazardColors: ['#6a4a22', '#e8d8b0'], lamp: 'lantern', light: '#ffd05a', monument: 'spring', walker: 'p13-0', flyer: 'p13-1', ride: 'p13-3', orb: '#7af0e8' },
    sections: [L.orbit('The Great Gears', 'stump', 5, 20), L.orbit('Minute and Hour', 'trunk', 4, 26, 12), L.blinkers('Timed Gates', 'stump', 6, 3), L.lifts('Pistons', 'stump', 6, 3.4), L.hammers('Strike Twelve', 6, 8), L.spinners('Second Hand', 75, 1), L.lattice('Rails', 7, 90), L.spiral('Winding Stair', 'ledge', 8, 12.5), L.stack('Spare Parts', 6, 2.8), L.parade('Wind-Ups', 'stump', 120), L.gates('Ticket Barrier', 45, 0), L.slalom('Cogs', 7, 8, 55)],
  },
  { // Storm Reactor
    fog: '#141c38', text: '#ffe86a', bar: '#5a8aff', streak: '#e0f0ff', mote: '#8ad8ff', music: { root: 44, minor: true, pace: 132, voice: 'sawtooth' },
    rules: { hint: 'Lightning strikes in a rhythm. Magnets pull you in!', field: 'pull' },
    theme: { wall: ['#3a4870', '#465682', '#2e3a5c', '#546698'], patch: ['#c8a83a', '#222c48'], patches: 0.12, wallStyle: 'panels', deco: ['pipes', 'lights'], body: ['#5a6a94', '#445276', '#7e90bc'], dark: '#161e38', top: ['#c8d8f8', '#92a8d8', '#5a70a8', '#ffe04a'], topStyle: 'plates', under: 'struts', beam: 'tube', brittle: ['#7a8cb8', '#6476a0', '#9aacd4'], bowl: 'drum', bowlColors: ['#ffe04a', '#3a4870', '#9ab0e0'], hazard: 'arc', hazardColors: ['#c88a3a', '#7ae0ff'], lamp: 'bulb', light: '#7ad8ff', monument: 'coil', walker: 'p14-0', flyer: 'p14-3', ride: 'p14-1', orb: '#ffe86a' },
    sections: [L.currents('Magnet Row', 3, 120), L.blinkers('Live Wires', 'stump', 5, 2.6), L.currents('The Poles', 4, 90), L.slalom('Discharge', 7, 7, 52), L.spinners('Dynamo', 80, 2), L.crossing('Cable Trays', 11, 86), L.lattice('Fuses', 8, 45), L.steps('Batteries', 'stump', 10), L.hammers('Sparks', 6, 9), L.stack('Insulators', 6, 2.7), L.lifts('Capacitors', 'stump', 5, 2.8), L.parade('Ferret Loose', 'stump', 115)],
  },
  { // Mirror Labyrinth
    fog: '#283048', text: '#e8f0ff', bar: '#c8d8ff', streak: '#ffffff', mote: '#e8f8ff', music: { root: 54, minor: false, pace: 96, voice: 'sine' },
    rules: { hint: 'Half of what you see is only a reflection. Fly through a mirror!', orb: 'slow' },
    theme: { wall: ['#8a98b8', '#9aa8c8', '#7886a4', '#aebcd8'], patch: ['#c8b0f0', '#5a6888'], patches: 0.2, wallStyle: 'panels', deco: ['lights', 'crystals'], body: ['#b8c8e8', '#94a4c8', '#dce8ff'], dark: '#3a4460', top: ['#ffffff', '#dce8ff', '#a8b8e0', '#d08aff'], topStyle: 'facets', under: 'dome', beam: 'prism', brittle: ['#e8f4ff', '#d0e0f8', '#f8ecff'], bowl: 'jelly', bowlColors: ['#e8f0ff', '#d0b8ff', '#ffffff'], hazard: 'laser', hazardColors: ['#7a88a8', '#ff7ae0'], lamp: 'crystal', light: '#d8a0ff', monument: 'mirrors', walker: 'p15-1', flyer: 'p15-0', ride: 'p15-3', orb: '#e0c0ff' },
    sections: [L.mirage('True or False', 'stump', 6), L.mirage('The Honest Half', 'stump', 8), L.tunnels('Through the Glass', 180, 14), L.tunnels('And Back', 90, 12), L.floors('Glass Floors', 3, 8), L.steps('Pedestals', 'stump', 40), L.slalom('Frames', 6, 8, 60), L.lattice('Light Bars', 7, 70), L.spinners('Turning Doors', 50, 2), L.blinkers('Blink', 'stump', 6, 3.4), L.parade('Fox and Fox', 'stump', 180), L.garden('Lenses', 5, 10)],
  },
  // --- World 5 ------------------------------------------------------------------------
  { // Crashed Mothership
    fog: '#142a30', text: '#7affe0', bar: '#5ae0c8', streak: '#d0fff4', mote: '#7affd8', music: { root: 42, minor: true, pace: 112, voice: 'sawtooth' },
    rules: { hint: 'Hit the green switch and the lasers below go out!' },
    theme: { wall: ['#6a7a88', '#788a98', '#5a6876', '#8a9caa'], patch: ['#2a8a8a', '#3a4652'], patches: 0.16, wallStyle: 'panels', deco: ['pipes', 'lights', 'signs'], body: ['#8a9cac', '#6a7c8c', '#b0c2d0'], dark: '#22303a', top: ['#e8f4fa', '#b8ccd8', '#7a92a4', '#5affd0'], topStyle: 'plates', under: 'dome', beam: 'tube', brittle: ['#a0b4c0', '#88a0ae', '#c0d4e0'], bowl: 'jelly', bowlColors: ['#8affb8', '#d0ffe0', '#3ac88a'], hazard: 'laser', hazardColors: ['#4a5a68', '#ff4a6a'], lamp: 'bulb', light: '#5affd0', monument: 'core', walker: 'p16-0', flyer: 'p16-2', ride: 'p16-1', orb: '#7affe0' },
    sections: [L.gates('Security Check', 0, 4), L.gates('The Bridge', 120, 6), L.hammers('Laser Hall', 6, 8), L.spinners('Scanner', 60, 2), L.lifts('Loading Bay', 'stump', 5, 3), L.stack('Cargo', 6, 2.7), L.crossing('Hull Beams', 11.5, 82), L.swings('Lifeboat', 'ride', 8), L.lattice('Vent Grilles', 7, 90), L.parade('Crew', 'stump', 122), L.orbit('Docking Ring', 'stump', 4, 18), L.slalom('Portholes', 6, 8, 60)],
  },
  { // Alien Hive
    fog: '#3a1430', text: '#ffb0e0', bar: '#ff7ac8', streak: '#ffd8f0', mote: '#ff9ae0', music: { root: 39, minor: true, pace: 104, voice: 'sine' },
    rules: { hint: 'Gravity changes in the rings of light: slow, then sudden!', field: 'light' },
    theme: { wall: ['#7a3458', '#8a3e66', '#682a4a', '#9a4c76'], patch: ['#b8c83a', '#4a1c38'], patches: 0.15, wallStyle: 'soft', deco: ['eyes', 'veins', 'plants'], body: ['#c86a94', '#a84e78', '#e890b4'], dark: '#3a1028', top: ['#ffd8e8', '#f0a0c4', '#c8608e', '#c8f03a'], topStyle: 'cells', under: 'strands', beam: 'arm', brittle: ['#f0c0a0', '#dca488', '#ffdcc0'], bowl: 'jelly', bowlColors: ['#c8f03a', '#f0ffb0', '#8ab81e'], hazard: 'thorn', hazardColors: ['#5a1a3c', '#c8ff3a'], lamp: 'pod', light: '#c8ff4a', monument: 'brood', walker: 'p17-0', flyer: 'p17-1', ride: 'p17-3', orb: '#ff9ae8' },
    sections: [L.currents('The Slow Breath', 3, 115), L.currents('Weightless', 4, 88, 'sap'), L.garden('Jelly Cells', 6, 10), L.spiral('Comb Walk', 'stump', 7, 12), L.lifts('Pulsing Cells', 'stump', 6, 3), L.hammers('Feelers', 6, 9), L.stack('Wax Seals', 7, 2.5), L.steps('Brood Pots', 'sap', 55), L.parade('Workers', 'stump', 116), L.lattice('Fibres', 8, 63), L.floors('Membranes', 3, 8), L.spinners('Mandibles', 66, 2)],
  },
  { // Spore Jungle
    fog: '#12301e', text: '#a8ff8a', bar: '#6ae07a', streak: '#e0ffd0', mote: '#d0ff7a', music: { root: 50, minor: true, pace: 110, voice: 'triangle' },
    rules: { hint: 'The walls are alive. Keep to the middle when they reach out!' },
    theme: { wall: ['#2e6a3c', '#387a48', '#245832', '#469058'], patch: ['#d85a9a', '#8ac83a'], patches: 0.18, wallStyle: 'soft', deco: ['plants', 'plants', 'eyes'], body: ['#7a5a3a', '#5e442a', '#5aa04a'], dark: '#1a3020', top: ['#d8f8a0', '#a0d860', '#6aac3c', '#ff7ac0'], topStyle: 'petals', under: 'roots', beam: 'arm', brittle: ['#c8d87a', '#acbe5e', '#e0ec9a'], bowl: 'flower', bowlColors: ['#ff7ac0', '#ffb0dc', '#ffe04a'], hazard: 'thorn', hazardColors: ['#3a5a2a', '#ff5a9a'], lamp: 'pod', light: '#e8ff5a', monument: 'flower', walker: 'p18-3', flyer: 'p18-2', ride: 'p18-1', orb: '#ff9ad8' },
    sections: [L.hammers('Grabbing Vines', 7, 10), L.hammers('The Hungry Wall', 8, 8), L.garden('Blossoms', 7, 10), L.swings('Lianas', 'vine', 8), L.spiral('Leaf Stair', 'stump', 7, 12), L.steps('Lily Pads', 'bowl', 20), L.lattice('Creepers', 8, 71), L.chimney('Pollen Cloud', 0, 'bowl'), L.parade('Prowl', 'stump', 119), L.stack('Seed Pods', 6, 2.8), L.orbs('Honey Trap', 40, 6), L.slides('Dewy Leaves', 28, 105)],
  },
  { // Neon Nebula
    fog: '#1a1040', text: '#ff9af0', bar: '#b06aff', streak: '#f0d8ff', mote: '#ffd0ff', music: { root: 53, minor: false, pace: 128, voice: 'sawtooth' },
    rules: { hint: 'The islands circle. Wait for yours to come round!', fall: 0.9 },
    theme: { wall: ['#2e1e64', '#3a2878', '#241652', '#48338e'], patch: ['#e04aa8', '#2a8ad8'], patches: 0.12, wallStyle: 'shards', deco: ['lights', 'crystals'], body: ['#5a3ab0', '#442a90', '#7a5ad8'], dark: '#140a34', top: ['#ffd0ff', '#d08aff', '#8a5ae0', '#5af0ff'], topStyle: 'spiral', under: 'rock', beam: 'prism', brittle: ['#c898ff', '#a878e8', '#ffb0f0'], bowl: 'jelly', bowlColors: ['#5af0ff', '#c8fbff', '#ff7ae0'], hazard: 'laser', hazardColors: ['#442a90', '#ff5ac8'], lamp: 'star', light: '#ff8af0', monument: 'sun', walker: 'p19-2', flyer: 'p19-0', ride: 'p19-1', orb: '#8af0ff' },
    sections: [L.orbit('Inner Planets', 'stump', 5, 24), L.orbit('Outer Planets', 'stump', 6, 17, 13), L.orbit('Binary Stars', 'bowl', 4, 30, 9), L.slalom('Saturn', 8, 8, 48), L.currents('Solar Wind', 3, 118), L.swings('Comet Tail', 'ride', 8), L.lattice('Star Lines', 8, 66), L.spinners('Pulsar', 90, 1), L.lifts('Moons', 'stump', 6, 3.2), L.stack('Space Rocks', 7, 2.5), L.blinkers('Twinkle', 'stump', 6, 2.8), L.garden('Soft Moons', 5, 11)],
  },
  // --- World 6 ------------------------------------------------------------------------
  { // Dream Rift
    fog: '#4a3a6a', text: '#ffd8f4', bar: '#ffb0e0', streak: '#fff0fa', mote: '#ffe0f8', music: { root: 55, minor: false, pace: 84, voice: 'sine' },
    rules: { hint: 'Take the dream bubble: you turn tiny and slip through anything!', orb: 'small', fall: 0.94, bounce: 1.2 },
    theme: { wall: ['#b8a0d8', '#c8b0e4', '#a68ec8', '#d8c4f0'], patch: ['#ffc8e4', '#a0d0f0'], patches: 0.35, wallStyle: 'soft', deco: ['lights', 'books'], body: ['#f0d0f0', '#d8b0e0', '#ffe4f8'], dark: '#6a5490', top: ['#ffffff', '#ffe0f4', '#e0b8f0', '#8ad0ff'], topStyle: 'spiral', under: 'dome', beam: 'arm', brittle: ['#ffe8d0', '#ffd4e8', '#e8e0ff'], bowl: 'cloud', bowlColors: ['#ffffff', '#ffe8f8', '#d8c8f8'], hazard: 'spikes', hazardColors: ['#6a4a90', '#ff8ac8'], lamp: 'star', light: '#ffe08a', monument: 'moon', walker: 'p20-1', flyer: 'p20-2', ride: 'p20-3', orb: '#ffb0f0' },
    sections: [L.orbs('Very Small', 0, 7), L.orbs('Smaller Still', 120, 8), L.garden('Pillow Fight', 7, 10), L.spiral('Endless Stair', 'stump', 8, 12), L.swings('Cloud Whale', 'ride', 8), L.lifts('Floating Beds', 'stump', 6, 3), L.stack('Toy Blocks', 7, 2.6), L.parade('Counting Sheep', 'stump', 120), L.mirage('Was It There?', 'stump', 6), L.slalom('Hoops', 7, 8, 56), L.steps('Teacups', 'bowl', 70), L.lattice('Pencils', 7, 83)],
  },
  { // Time Fracture
    fog: '#16303a', text: '#8affe8', bar: '#5ac8d8', streak: '#e0fffa', mote: '#ffe08a', music: { root: 49, minor: true, pace: 90, voice: 'triangle' },
    rules: { hint: 'Blue orbs slow time. Once a dive, time takes back a knock-out.', orb: 'slow', rewind: true },
    theme: { wall: ['#3a6a78', '#467a8a', '#2e5866', '#548c9c'], patch: ['#d8a84a', '#23424e'], patches: 0.16, wallStyle: 'columns', deco: ['gears', 'books', 'signs'], body: ['#d8b060', '#b08c40', '#5a98a8'], dark: '#1c3640', top: ['#fff4d0', '#f0d088', '#c8a04a', '#5affe0'], topStyle: 'rings', under: 'pillar', beam: 'column', brittle: ['#e8d8a8', '#d0be8a', '#f8ecc8'], bowl: 'drum', bowlColors: ['#8affe8', '#c89a3a', '#fff4d0'], hazard: 'blade', hazardColors: ['#6a5424', '#e8fffa'], lamp: 'lantern', light: '#8affe0', monument: 'clock', walker: 'p21-1', flyer: 'p21-0', ride: 'p21-3', orb: '#7ad8ff' },
    sections: [L.orbs('The Long Second', 30, 7), L.blinkers('Then and Now', 'stump', 7, 3), L.blinkers('Half Past', 'stump', 6, 2.4), L.spinners('Clock Hands', 85, 2), L.orbit('Yesterday\'s Path', 'stump', 5, 22), L.lifts('Pendulums', 'stump', 5, 3.6), L.tunnels('Earlier', 160, 14), L.hammers('Every Minute', 7, 8), L.steps('Hour Marks', 'stump', 30), L.stack('Lost Days', 7, 2.6), L.parade('Late Again', 'stump', 124), L.slalom('Ticks', 8, 7, 45)],
  },
  { // The Void
    fog: '#07060e', text: '#c8b0ff', bar: '#5a4a8a', streak: '#b8a0ff', mote: '#8a6aff', music: { root: 36, minor: true, pace: 80, voice: 'sine' },
    rules: { hint: 'Light, shadow, light. Each path is only there half the time.', orb: 'shield' },
    theme: { wall: ['#1c1830', '#242040', '#141124', '#2c2750'], patch: ['#4a3a90', '#0c0a18'], patches: 0.1, wallStyle: 'shards', deco: ['lights', 'eyes'], body: ['#2e2850', '#201c3a', '#443c74'], dark: '#08060f', top: ['#e8e0ff', '#5a4e90', '#2a2448', '#b06aff'], topStyle: 'spiral', under: 'spikes', beam: 'prism', brittle: ['#5a4e8a', '#463c70', '#7a6cb0'], bowl: 'jelly', bowlColors: ['#8a6aff', '#c8b8ff', '#4a3a90'], hazard: 'arc', hazardColors: ['#2a2448', '#b87aff'], lamp: 'star', light: '#a87aff', monument: 'lamp', walker: 'p22-0', flyer: 'p22-2', ride: 'p22-1', orb: '#ffe08a' },
    sections: [L.blinkers('Light Path', 'stump', 7, 3.2), L.blinkers('Shadow Path', 'stump', 8, 2.8), L.mirage('Is and Is Not', 'stump', 7), L.orbs('Carry a Light', 60, 8), L.orbit('Orbits of Nothing', 'stump', 5, 20), L.currents('The Pull', 3, 122), L.spinners('Dark Mill', 70, 3), L.lifts('Unmoored', 'stump', 6, 3.4), L.tunnels('In One Side', 180, 13), L.slalom('Last Lights', 7, 8, 50), L.steps('Ledges at the End', 'stump', 45), L.stack('Forgotten Things', 7, 2.6)],
  },
  { // Heart of the Hole
    fog: '#4a1428', text: '#fff0d0', bar: '#ff7a8a', streak: '#fff0e0', mote: '#ffd0a0', music: { root: 48, minor: false, pace: 72, voice: 'triangle' },
    rules: { hint: 'Everything you have learned, all at once. It is glad you came.', orb: 'shield', field: 'light', chain: 6 },
    theme: { wall: ['#a83a50', '#b8465c', '#942e44', '#c8566c'], patch: ['#ffb07a', '#6a1c34'], patches: 0.2, wallStyle: 'soft', deco: ['veins', 'plants', 'crystals'], body: ['#8a5a3a', '#a8703e', '#e08a7a'], dark: '#4a1424', top: ['#fff4d8', '#ffd08a', '#e8a05a', '#ff5a7a'], topStyle: 'petals', under: 'roots', beam: 'arm', brittle: ['#ffd8c0', '#ffc0a8', '#ffe8d8'], bowl: 'flower', bowlColors: ['#ff7a8a', '#ffc0b0', '#ffe27a'], hazard: 'thorn', hazardColors: ['#5a1c30', '#ffd05a'], lamp: 'pod', light: '#ffd06a', monument: 'heart', walker: 'p23-1', flyer: 'p23-0', ride: 'p23-2', orb: '#fff0a0' },
    sections: [L.stack('Where It Began', 8, 2.4), L.garden('Every Bounce', 7, 10), L.slings('Every Leap', 4, 12), L.tunnels('Every Door', 150, 15), L.orbit('Every Turn', 'stump', 5, 22), L.gates('Every Lock', 60, 4), L.blinkers('Every Chance', 'stump', 7, 3), L.currents('Every Drift', 3, 115), L.hammers('Heartbeat', 8, 8), L.swings('Every Friend', 'ride', 8), L.orbs('Every Light', 0, 7), L.slalom('Every Ring', 8, 8, 48), L.spinners('Every Danger', 78, 3)],
  },
]

const fractures = (t: Theme): Partial<Record<Kind, Fracture>> => {
  const glass = t.beam === 'prism' || t.topStyle === 'facets'
  const big = 'smashBig' as const
  const small = 'smash' as const
  const body = [...t.body, t.top[1]]
  const dust = t.top[0]
  return {
    stump: { wedges: [t.top[0], t.top[1]], splinters: glass ? 6 : 12, chunks: 9, colors: body, dust, sound: big },
    sap: { wedges: [t.light, t.top[1]], splinters: 8, chunks: 6, colors: body, dust: t.light, sound: big },
    rotten: { wedges: t.brittle, splinters: 10, chunks: 2, colors: t.brittle, dust: t.brittle[0], sound: small },
    branch: { splinters: 18, chunks: 6, colors: body, dust, sound: small },
    ledge: { chunks: 16, colors: [...t.wall, t.brittle[0]], dust: t.wall[0], sound: 'crumble' },
    panel: { chunks: 20, colors: t.wall, dust: t.wall[0], sound: big },
    bowl: { leaves: 12, colors: t.bowlColors, dust: t.bowlColors[1], sound: 'bounce' },
    sling: { leaves: 8, colors: t.top, dust: t.top[0], sound: 'bounce' },
    door: { chunks: 14, splinters: 10, colors: body, dust, sound: big },
    beetle: { chunks: 8, leaves: 4, colors: [t.top[3], t.light, '#ffffff'], dust: t.light, sound: 'squish' },
    thorn: { splinters: 6, colors: t.hazardColors, dust: t.hazardColors[1], sound: 'hurt' },
  }
}

export const LAYER_LOOKS: LayerLook[] = [
  { ...ROOT_HOLLOW, glimpse: { name: LAYERS[1].name, color: DEFS[0].text, build: () => buildGlimpse(DEFS[0].theme) } },
  ...DEFS.map((d, i): LayerLook => {
    const index = i + 1
    const { fog, text, bar, streak, mote, music, rules, theme } = d
    return {
      index, fog, text, bar, streak, mote, music, rules,
      light: theme.light,
      sections: { first: L.mouth(...(d.entry ?? (['stump', 'bowl'] as [Kind, Kind]))), landmark: L.landmark(LORE[index][3].name, 'stump'), level: L.level(...(d.floor ?? (['stump', 'stump'] as [Kind, Kind]))), random: d.sections, roomSlots: [3, Math.floor(LAYERS[index].shaft / 40) - 4], rooms: 3 },
      fractures: fractures(theme),
      eyesFrom: LAYERS[index].shaft * 0.86,
      discoveries: LORE[index],
      rare: RARE_NAMES[index],
      build: () => buildThemeArt(theme),
      walls: () => buildThemeWalls(theme),
    }
  }),
]
