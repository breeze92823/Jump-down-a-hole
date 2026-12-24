# The 48-hour simulation

*Written by `npm run sim`. Do not edit: change `src/hole/balance.ts` or `sim/players.ts` and run it again.*

200 typical, 200 efficient and 200 casual players, plus 4 kinds of extreme player, each play the whole game dive by dive on the real rules (`src/hole/economy.ts`).

**What it proves:** the prices, rewards and amount of content fit together. **What it cannot prove:** that real people play like `sim/players.ts` assumes, or that it is fun. The layer prices were fitted to the "Opens at" table, so those times match by design; the other rules are results. Layers 1-4 must be compared with real playtests in Phase 4.

## Rules

| Rule | Result | |
|---|---|---|
| Layers open within 10% of the table (typical) | worst -2.3% | pass |
| Typical player finishes in about 48 h | 48.0 h (middle 90%: 47.3-48.7) | pass |
| Efficient player needs at least 40 h | 46.9 h (middle 90%: 45.5-48.5) | pass |
| Casual player needs 55-60 h | 57.5 h (middle 90%: 56.7-58.3) | pass |
| Nobody can rush below 40 h (stress players) | 46.0 h, 44.5 h, 52.8 h, 65.4 h | pass |
| Time split within 2 points of 60/12/12/8/8 | dive 59.2%, boss 12.8%, pets 12.8%, gym 7.8%, secrets 7.5% | pass |
| First dive lasts 20-40 s | 24-32 s | pass |
| Dives from World 3 on usually last 2-4 min | median 2.4 min | pass |
| No dive is longer than 6 min | 5.8 min | pass |
| A knocked-out dive keeps at least 40% | 69.4% | pass |
| Efficient player buys at least every 4 dives on average, in every layer | 0.8-2.7 dives | pass |
| Longest wait for a purchase (efficient) is 4 dives | 4 dives, 17.9 min | pass |
| Something new at least every 20 min | 100.0% (longest usually 17 min), 99.9% (longest usually 19 min), 100.0% (longest usually 18 min) | pass |
| A small goal done every 5 min | 99.0% of the time | pass |
| A medium goal done every 30 min | 99.6% of the time | pass |
| A big goal done every 3 h | longest 2:44 | pass |
| No required goal takes more than 5 dives (anyone) | most 5 | pass |
| Never more than 5 dives of one kind in a row | most 5 | pass |
| One toughness level costs at most 5 dives (typical, casual) | 3.4, 3.9 | pass |
| Farm + offline income at most 25% of active | typical 13.6%, highest 20.2% | pass |
| Each tool is affordable within 30 min (typical) | 10/4/5/4/5/5 min | pass |
| 108 different pets | 108 | pass |
| Depths and prices only ever rise | yes | pass |

## Time to reach each layer

Active time (h:mm), median player. "Dives" and "Money buys" are for the typical player inside that layer.

| # | Layer | Target | Typical | Off | Efficient | Casual | Dives | Dive length | Money buys |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Root Hollow | 0:00 | 0:00 | - | 0:00 | 0:00 | 4 | 0:35 | 7 |
| 2 | Burrow City | 0:05 | 0:05 | +1.4% | 0:04 | 0:07 | 29 | 0:37 | 14 |
| 3 | Mushroom Glow | 0:40 | 0:39 | -2.3% | 0:24 | 0:49 | 31 | 0:55 | 15 |
| 4 | Spider Silk Chasm | 1:30 | 1:29 | -0.6% | 0:53 | 1:52 | 41 | 1:14 | 23 |
| 5 | Crystal Caves | 3:00 | 2:59 | -0.5% | 2:12 | 3:41 | 24 | 1:29 | 16 |
| 6 | Sunken Sea | 4:00 | 3:59 | -0.5% | 3:03 | 4:49 | 28 | 1:35 | 18 |
| 7 | Frozen Abyss | 5:15 | 5:13 | -0.7% | 3:58 | 6:18 | 26 | 1:43 | 18 |
| 8 | Fossil Graveyard | 6:30 | 6:28 | -0.6% | 5:06 | 7:46 | 28 | 1:53 | 20 |
| 9 | Ember Tunnels | 8:00 | 7:58 | -0.3% | 6:28 | 9:34 | 28 | 1:59 | 18 |
| 10 | Magma Falls | 9:30 | 9:28 | -0.4% | 7:16 | 11:21 | 32 | 2:01 | 19 |
| 11 | Obsidian Forge | 11:15 | 11:11 | -0.5% | 8:55 | 13:27 | 32 | 2:05 | 19 |
| 12 | Dragon Hollow | 13:00 | 12:57 | -0.4% | 10:33 | 15:34 | 33 | 2:10 | 21 |
| 13 | Buried Temple | 15:00 | 14:58 | -0.3% | 12:43 | 18:03 | 34 | 2:13 | 19 |
| 14 | Clockwork City | 17:00 | 16:55 | -0.5% | 13:43 | 20:21 | 38 | 2:15 | 21 |
| 15 | Storm Reactor | 19:15 | 19:07 | -0.7% | 16:09 | 23:03 | 38 | 2:19 | 21 |
| 16 | Mirror Labyrinth | 21:30 | 21:23 | -0.5% | 18:19 | 25:46 | 38 | 2:24 | 23 |
| 17 | Crashed Mothership | 24:00 | 23:55 | -0.3% | 21:22 | 28:51 | 39 | 2:27 | 21 |
| 18 | Alien Hive | 26:30 | 26:20 | -0.6% | 22:44 | 31:46 | 43 | 2:27 | 23 |
| 19 | Spore Jungle | 29:15 | 29:04 | -0.6% | 25:36 | 35:02 | 42 | 2:29 | 23 |
| 20 | Neon Nebula | 32:00 | 31:50 | -0.5% | 28:33 | 38:18 | 46 | 2:33 | 25 |
| 21 | Dream Rift | 35:00 | 34:57 | -0.1% | 32:38 | 41:58 | 45 | 2:34 | 23 |
| 22 | Time Fracture | 38:00 | 37:46 | -0.6% | 34:26 | 45:30 | 46 | 2:35 | 24 |
| 23 | The Void | 41:00 | 40:49 | -0.4% | 38:10 | 49:04 | 52 | 2:36 | 25 |
| 24 | Heart of the Hole | 44:30 | 44:21 | -0.3% | 41:46 | 53:14 | 52 | 2:41 | 26 |
| | THE VERY END | 48:00 | 48:00 | -0.0% | 46:56 | 57:29 | 854 in all | | 480 in all |

Dive length is m:ss.

## Players compared

| Player | Finishes | Dives | Longest without a Money purchase | Longest without anything new | Farm / active income | Layer pets found (of 96) |
|---|---|---|---|---|---|---|
| Typical | 48.0 h | 854 | 4 dives, 15.2 min | 17.3 min | 13.6% | 83 |
| Efficient | 46.9 h | 789 | 4 dives, 17.9 min | 19.1 min | 13.3% | 69 |
| Casual | 57.5 h | 964 | 4 dives, 19.6 min | 17.6 min | 16.4% | 83 |
| Offline abuser: 15 min, then 8 h away | 46.0 h | 765 | 4 dives, 17.8 min | 19.1 min | 16.0% | 68 |
| Speedrunner: no optional content | 44.5 h | 652 | 4 dives, 17.7 min | 19.4 min | 8.8% | 51 |
| Typical without any farm income | 52.8 h | 985 | 5 dives, 16.4 min | 17.5 min | 0.0% | 83 |
| Struggling: knocked out 70% of dives | 65.4 h | 1164 | 5 dives, 24.8 min | 17.5 min | 17.5% | 83 |

## Not simulated

Expeditions, pet abilities and team bonuses, daily quests and rewards, the daily modifier, and what the Wins upgrades do to a dive. Each of these makes players faster, so rebalance when it is built. Bounties and the income upgrades are simulated.
