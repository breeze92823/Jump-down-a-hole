import { WORLDS } from './balance'

// One tool per world, bought with Wins (balance.ts WORLDS). What each does is in
// dive.ts useTool(); this is what the player reads about it.
export const TOOL_TEXT = ['Pulls you onto the nearest platform below', 'A blast of water: up you go, and the brake is full again', 'Nothing burns, freezes or stings you for a while', 'Soft landings, and every coin around comes to you', 'Falls upward for a moment', 'The world slows down, you do not']
export const TOOL_ICONS = ['M12 3v9M12 12a5 5 0 1 0 5 5M8 6l4-3 4 3', 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', 'M6 4v9a6 6 0 0 0 12 0V4h-4v9a2 2 0 0 1-4 0V4z', 'M7 21V8l-4 4M7 8l4 4M17 3v13l-4-4M17 16l4-4', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2']
export const TOOL = { cooldown: 15, shield: 5, boots: 7, slow: 3.6, grapple: 46 } // s, s, s, s, m
export const toolName = (world: number): string => WORLDS[world].tool.name
