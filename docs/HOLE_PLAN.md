# The Hole: image analysis and plan (Phase 1)

Images are numbered in the order they were supplied (1-7), all 1920 x 991. Sizes marked ~ are read off the screenshots by eye, not solved like the Hub's (`HUB_ANALYSIS.md`). The images decide the look, the brief decides the gameplay.

## 1. What the images show

### Shaft and platforms

| Object | Seen in | Look | Implied behaviour |
|---|---|---|---|
| Shaft wall | all | Large flat-shaded blocks set at odd angles; dark brown, mid brown and moss green, about 1 in 3 green near the top. No visible texture up close | Solid; curved, wider than any platform |
| First ring of stumps | 1, 5, 6, 7 | At least 6 cut trunks around the wall, ~9 m across, cream and tan rings, red-brown bark rim, bent roots underneath | First landing level; HUD reads 17m on it |
| Leaf bowls | 1, 3, 5, 7 | Bright green faceted bowls with a brown vine rim, held on roots | Softer, smaller targets nearer the middle; often hold an egg |
| Broken trunks | 2, 3, 4 | Orange-brown split logs with lighter end faces and lime moss stripes, growing out of the wall | Landing levels below the stumps |
| Roots, vines, leaf clumps | all | Red-brown bent beams; bright green strings of leaves; small loose clumps | Decoration |
| Next layer far below | 3 | Grey stone, pink and yellow specks in a bright disc | You can see the next place long before you reach it |
| Dust motes, wind lines | 2, 3, 5 | Soft brown puffs; thin white vertical lines while falling | Speed feedback |

### Marks in the world

| Mark | Seen in | Look | Meaning |
|---|---|---|---|
| Red target | 1-5, 7 | Two thin rings and a dot on each platform, not always in the middle | Land in the centre for less damage / PERFECT |
| Landing cross | 3, 5 | Small green X under the player | Where you will land |
| Yellow arc | 1, 2, 3 | Thick glowing yellow ring around the shaft with bright beads | Best depth line ("YOUR BEST") |
| Yellow-green light pillar | 1, 6, 7 | See-through cylinder on the edge or on the next platform | Where to go next; "DROP HERE!" with a green arrow above |
| White chevrons | 1, 5, 6 | Glowing, in threes, flowing to the pillar | Guide |
| Egg | 1, 3, 4, 5, 7 | Brown cracked-pattern egg, white outline and warm glow when near | Pick up; image 2 shows an E prompt above a row of pet silhouettes |

### Screen

| Element | Place | Look |
|---|---|---|
| Depth | top centre | Huge cream numbers, thick dark outline ("34m"); layer name below in soft green; news line below that ("Past your best!", "Shop Restocked!") |
| Best depth | top centre, in the Hub | "BEST DEPTH: 34m" |
| Depth bar | right edge, y 15-70% | Dark rounded frame, 8-9 coloured segments, tan marker with a depth tag on its left, green BEST tick on its right, round heads of other players |
| Health | bottom centre, ~510 x 60 | Red gradient, 10 ticks, "198 / 198"; dark part = damage the next landing would do; "+5%/s" on the left while healing |
| Predicted damage | above health | Green "33-65 DMG" with an arrow |
| Damage taken | centre | Large pink "-27" |
| END RUN | bottom right | Green with "+$94" when standing; grey "Land first!" in the air |
| Money | bottom left | Green "$ 185" on a dark see-through panel |
| Egg slot | bottom centre | One see-through square: "EMPTY" or "Forest Egg [130%]" |
| Side buttons | right, Hub only | Blue squares: FARM, UPGRADE, MOUNTS |
| Hint | lower centre | White handwritten text, black outline |

Lighting: warm and bright near the surface with soft contact shadows; deeper platforms keep full colour against a darker wall. Fonts match the Hub's Lilita One / Fredoka with outlines.

### Numbers read from the images
- Landing levels are 17 m apart: 17, 34, 51.
- END RUN pays $0, $40 and $94 at those levels.
- Landing at 17 m cost 15 of 100 health; damage is shown as a range whose top is about twice its bottom (27-54, 33-65).
- 5% of health returns per second while standing.

## 2. Unclear points and what I assume

| Unclear | Assumption |
|---|---|
| Image 6 pays +$0 at 17 m, the brief says every dive pays | The brief wins: the first level already pays a little |
| MOUNTS button, but no mounts in the brief | That button becomes PETS, so there is no dead button |
| "Shop Restocked!" | The egg shop on the shop deck restocks on a timer, for Money |
| "[130%]" on the egg | The egg's size: the pet that hatches earns that much more. Deeper eggs are bigger |
| The bar has 8-9 colours, the game has 24 layers | It shows the current world's 4 layers and a "???" piece |
| Hub image price of $50K for a hatching station; the brief says Wins buy stations | Wins. The sign changes with the shop in Phase 3 |
| Players start with $0 in the images, $250 in the code | $0; the first dive pays for the first upgrade |
| "Enough Strength or Armour" | Their levels are added together, so spending on both can never get a player stuck |
| World 6 needs a boss in its last layer and the game a final boss | The same fight: The Maker, at 1,000,000 m |
| "Thousands of metres per second" | Reached while diving in the last layers: 1 real metre shows as ~46 m there, and the planned top dive speed is ~44 m/s |
| The Hub's 6 test pets | Replaced in Phase 2 by Root Hollow's four (Mouse, Ant, Squirrel, Owl); the old models are kept for later layers |
| Farm "at most 25%" plus 8 h offline | See section 4: one shared limit |

## 3. What already exists

| Found | Consequence |
|---|---|
| `openHole()` does not exist | The real start is `src/hub/dive.ts` (the dive), `shaft.ts` (endless walls), `progress.ts` (rules) and `progressHud.ts` |
| A first version of diving already works: you fall, health drains with depth, you black out | Phase 2 replaces that drain with landing damage. Keep: wind lines, banner, knock-out, chevron guide, gym, health and money HUD |
| `progress.ts` has 6 other zones (Sewers, Magma Core...) and its own prices | Replaced by `src/hole/balance.ts` in Phase 2 (depths) and Phase 3 (prices) |
| `hole.ts` has 3 stumps in the middle, 8 m down | The images show a ring of stumps at 17 m and leaf bowls inside it: rebuild the top of the shaft in Phase 2 |
| Progress is saved in the browser (`hub.progress`) | Phase 3 moves it to the server, carrying old saves over |
| The backend | `Jump-down-a-hole-backend`. Its repo and deploy id are this game's own (`jump-down-a-hole`), but the code was a copy of Bowling Roll's: boats, engines and gems, and the client decided everything. Phase 3 replaced all of it |
| `GAME_SLUG` in `src/config.js` was still `bowling-roll` | Fixed at the start of Phase 2: now `jump-down-a-hole` |

## 4. Design decisions the simulation forced

Results: `HOLE_SIMULATION.md`. Values: `src/hole/balance.ts`.

1. **Farm bank.** Eight offline hours are worth more than a short session, so frequent short visits could skip the game. Pets now fill a collector on the plot that holds only 10 minutes of income (at half rate while away), so staying away earns almost nothing. The simulation keeps the farm at 25% of active income at most.
2. **Grit.** Weak players could need over 100 dives for one checkpoint. Each failed try now adds reach, and the fifth always succeeds. Bosses tire the same way.
3. **More discoveries late.** With 5 Discovery Book entries per layer, Worlds 5-6 ran dry for up to 50 minutes. Layers now have 5, 5, 5, 6, 10 and 13 entries by world: 176 instead of 120.
4. **Seals.** Layers 17-24 last 2.5 to 3.5 hours, so each has a half-way seal as its big goal.
5. **Bounties.** Every dive has one small goal of its own.
6. **Buy ahead.** Two toughness levels beyond the next gate are always on sale.

## 5. Plan

| Phase | Built on | New |
|---|---|---|
| 2. The fall | `dive.ts`, `shaft.ts`, `hole.ts`, `player.js`, `effects.ts`, `quality.ts` | `src/hole/`: section format and seeded picker, fall controller with shape casts, fracture pools, floating origin, HUD and results as in the images, Root Hollow at final quality |
| 3. Backend | the backend's rooms, saves, tests | Server-decided dives, purchases and hatches with checks and duplicate protection; saves; upgrades; checkpoints; correct game id |
| 4. World 1 | everything above | Layers 2-4, 16 pets, boss, Grapple Vine, challenges, Discovery Book, real playtests against the simulation |
| 5-9 | the same data formats | Worlds 2-6, then ending and prestige |
| 10 | | Balance, audio, mobile and performance pass |

### Where it stands

Phases 2 to 9 are built; phase 10 is done as far as it can be without people and real phones.

| Planned | Built |
|---|---|
| 24 layers, each with its own look, mechanic and at least 10 sections | Yes. Root Hollow by hand; the others from themes, with 12 or 13 named sections each made from 23 layouts with their own settings, plus an entrance, a landmark and closed floors |
| 108 pets | Yes: 9 modelled by hand, 99 drawn from 12 body types with their own colours and accessories |
| 6 bosses, 6 tools, challenges, mastery, Discovery Book | Yes. The bosses share one fight (dodge, wait until it is tired, dive into it, three times); it gets faster with every hit |
| Server-decided dives, purchases and hatches, saves, checkpoints | Yes, see the backend's CLAUDE.md |
| Pet team, merging, egg hunts, Wins shop | Yes |
| Ending and starting anew | Yes, +25% loot per time |
| Mounts, daily quests and rewards, daily modifier, weather, trading | Not built |
| Other players | Their heads on the depth bar and the BEST DEPTH boards. Not walking around in the Hub |

### Main risks
- **Amount of content.** 240 handmade sections in 3 versions each and 108 animated pets are the bulk of the work. The section and pet formats must make a new one mostly data; Phase 4 shows what one really costs.
- **Pacing rests on assumptions.** In a test with typical players 20% slower in menus and 10% longer in dives, the game took 52.8 hours instead of 48. Playtests with real people decide; there have been none yet.
- **Draw calls.** The Hub and the shaft share the 100 draw-call budget, so the Hub must switch off once the player is deep.
- **Real phones.** Only emulation is available here; nobody should call the mobile target met before a real mid-range phone has run it.
