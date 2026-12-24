import type { LayerLook } from '../layer'
import { LORE, RARE_NAMES } from '../lore'
import { buildArt, buildWalls } from './models'
import { ROOT_SECTIONS } from './sections'

const BARK = ['#a9592f', '#8b4526', '#bd6c38', '#ffb66c']

export const ROOT_HOLLOW: LayerLook = {
  index: 0,
  fog: '#3d2618',
  text: '#a8d98a',
  bar: '#7cc95c',
  streak: '#ffe9c4',
  mote: '#ffcf6a',
  light: '#ff9d2e',
  sections: ROOT_SECTIONS,
  fractures: {
    stump: { wedges: ['#ffe9a9', '#fbbd6c'], splinters: 14, chunks: 7, colors: BARK, dust: '#e0b27a', sound: 'smashBig' },
    sap: { wedges: ['#ffb51f', '#ffd04a'], splinters: 10, chunks: 5, colors: BARK, dust: '#ffcf6a', sound: 'smashBig' },
    rotten: { wedges: ['#c98a4a', '#b87a3e', '#dba05a'], splinters: 10, chunks: 2, colors: ['#c98a4a', '#ffb66c', '#7a3a20'], dust: '#d8a56c', sound: 'smash' },
    branch: { splinters: 18, chunks: 5, leaves: 6, colors: [...BARK, '#78d62b'], dust: '#d8a56c', sound: 'smash' },
    ledge: { chunks: 16, leaves: 3, colors: ['#7d5236', '#6c452d', '#8d6040', '#5a7b30'], dust: '#b08a68', sound: 'crumble' },
    panel: { chunks: 18, leaves: 6, colors: ['#6a4530', '#5b3a29', '#4d6a2a'], dust: '#b08a68', sound: 'smashBig' },
    bowl: { leaves: 12, colors: ['#9be82e', '#7fd927', '#b5f03a'], dust: '#c8f08a', sound: 'bounce' },
    beetle: { chunks: 6, splinters: 4, colors: ['#e2502c', '#ffd34a', '#5a2418'], dust: '#ffb08a', sound: 'squish' },
    thorn: { splinters: 6, colors: ['#ff4b63', '#74304a'], dust: '#c98a9a', sound: 'hurt' },
  },
  eyesFrom: 430,
  discoveries: LORE[0],
  rare: RARE_NAMES[0],
  rules: { hint: 'Hold DIVE to smash through stumps!' },
  music: { root: 50, minor: true, pace: 112, voice: 'triangle' },
  build: buildArt,
  walls: buildWalls,
}
