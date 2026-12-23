# Hub: image analysis and layout list

Work order step 1. Images are numbered in the order they were supplied (1-12).

## How the sizes were measured
The references are third-person screenshots, so the camera can be recovered. Known plot corners, seen in seven images, were solved together with each camera's position. The solve returned a 70.9 degree field of view (Roblox uses 70) with typical errors of 1.4 to 5.7 px per image. Image 7 was then solved only from the plot on the far side and gave the same hole and ring sizes.

Units are metres, with a 1.8 m avatar. Absolute scale depends on that avatar height; proportions do not. Origin = centre of the Hole. In a plot, **x** is sideways (+ = gym side) and **z** is distance from the Hole.

## 1. Objects

| Object | Position | Size | Colour |
|---|---|---|---|
| Hole | centre | radius 20.6, visible depth about 15 (estimate) | brown / dark brown / green blocks |
| Target stumps (3) | in the Hole, about 8 down (estimate) | radius 4.6 | cream and tan rings, red target |
| Roots, vines | shaft wall | 6-11 / 3.5-6.5 long | red-brown / bright green |
| Grass collar | around the Hole | out to radius 27 | bright green |
| Gravel ring | around the collar | radius 27 to 33.5 | beige |
| Plot path | x -2.4 to 2.4 | 4.8 wide | beige, dark red-brown edging |
| Gym deck | x 2.4 to 19.75, z 39.1 to 51.95 | 17.4 x 12.9 | orange wood |
| Shop deck | mirrored | 17.4 x 12.9 | orange wood |
| Gym mat | x 4 to 18.5, z 42.1 to 48.95 | 14.5 x 6.9 | near-black, two yellow lines |
| UPGRADES pad | x 7, z 45.6 | 3 x 3 | grey, red-brown frame |
| Weight rack | x 16 to 18, z 43.9 to 47.45 | 4.9 high | rusty steel, dark panel, pale bar |
| Shop hut | x -19.4 to -15.8, z 42.2 to 49.2 | eaves 3.8, ridge 6.2 | orange logs, tan sign |
| Free money pad | x -9.6, z 41.5 | 2.3 x 2.1 | glowing green |
| Money bags | x -14.4, z 50.2 | about 1 | gold |
| Station beds (2) | x +-5.15 to 19.75, z 54.5 to 61.4 | 14.6 x 6.9 | dusty pink |
| Collector deck and pad | x 0, z 55.9 to 61.55 | 5.3 x 5.65 | light wood, grey pad |
| FARM sign | x 0, z 61.75 | 3.7 wide, 2.2 high | dark wood |
| Owner sign | x -10.5 to -7.2, z about 35 | 3 high | dark wood |
| BEST DEPTH boards (3) | radius 35.1, every second gap between plots | 4.7 wide, 6 high | red-brown |
| Pines | landmark trees in the gaps, forest behind the plots | 10 to 26 high | mid green, pink-brown trunks |
| Rocks | along deck edges | 0.5 to 1.5 | grey-lilac |
| Leafy plants | both sides of each path mouth | about 1 | dark green |
| Grass tufts, yellow flowers, hedges | plot edges and field | small | greens, yellow |

## 2. Plot layout
- **6 plots, 60 degrees apart**, all the same shape. The local player's plot is on +Z.
- **8 stations per plot**, 4 on each bed, zigzagging in two rows (z 56.8 and 58.9), about 3 m apart sideways. Hexagonal, radius 1.65, 0.8 high.
- Starting state in the images: 2 open (EMPTY, glowing yellow), 1 for sale ($50K), 5 LOCKED.
- **Fence**: 3 rails, 1.3 high, posts every 2.45 m. It closes the back pen (x +-20.2, z 61.5 to 76.3). Pets go in this pen.
- **Paths**: the plot path meets the gravel ring; a 2.5 m gravel strip separates decks and beds.

## 3. Look
- Low-poly, flat-shaded, saturated; soft wood grain, grass and gravel textures.
- Bright blue sky with large painted cream and pink clouds.
- Warm high sun, soft shadows, strong fill light: shaded sides stay colourful.
- Glow only on open stations, the free-money pad and shop lamps.

## 4. Unclear points and assumptions

| Unclear | Assumption |
|---|---|
| "Each plot has stations (empty at start)", but most show LOCKED or $50K | Follow the images: 2 open, 1 for sale, 5 locked |
| Other players' upgraded gyms, eggs and pets appear in the images | That is player progress, so all plots start as the basic version |
| The free-money pad asks for a like and group join | Keep the pad, drop that text |
| The screen UI (health, money, FARM / UPGRADE / MOUNTS) is not in the brief | Health and money came with the gym and dive; the three side buttons are still left out |
| "JUMP HERE" beam and white arrows lead into the Hole | Arrows added with the guide; no beam |
| Hole depth is hidden | 15 m decorated top, then an endless shaft |
| Exact places of far trees | Seeded forest; only landmark trees are measured |
| Real player names on the signs | Neutral names: YOUR PLOT, PLOT 2 to 6 |
| Prices | Money only, never premium currency (project rule) |

## 5. Known differences from the images
- Clouds and the forest are painted / seeded, so their exact shapes and places differ. Pines are simpler than the originals.
- Wood, grass and gravel are generated textures, slightly coarser than the originals.
- The shop says NEW STOCK SOON (no stock timer yet); leaderboard rows are blank (no scores yet).
- No side buttons (see section 4).
- Every other plot is at the starting level, without upgrades, eggs or pets.
