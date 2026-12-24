# The 48-hour simulation

*Written by `npm run sim`. Do not edit: change `src/hole/balance.ts` or `sim/players.ts` and run it again.*

200 typical, 200 efficient and 200 casual players, plus 4 kinds of extreme player, each play the whole game dive by dive on the real rules (`src/hole/economy.ts`).

**What it proves:** the prices, rewards and amount of content fit together. **What it cannot prove:** that real people play like `sim/players.ts` assumes, or that it is fun. The layer prices were fitted to the "Opens at" table, so those times match by design; the other rules are results. Layers 1-4 must be compared with real playtests in Phase 4.

## Rules

| Rule | Result | |
|---|---|---|
| Layers open within 10% of the table (typical) | worst -2.0% | pass |
| Typical player finishes in about 48 h | 47.9 h (middle 90%: 47.3-48.6) | pass |
| Efficient player needs at least 40 h | 45.4 h (middle 90%: 42.9-47.4) | pass |
| Casual player needs 55-60 h | 58.5 h (middle 90%: 57.7-59.3) | pass |
| Nobody can rush below 40 h (stress players) | 43.8 h, 44.5 h, 53.0 h, 66.1 h | pass |
| Time split within 2 points of 60/12/12/8/8 | dive 61.0%, boss 12.0%, pets 12.9%, gym 7.8%, secrets 6.5% | pass |
| First dive lasts 20-40 s | 24-32 s | pass |
| Dives from World 3 on usually last 2-4 min | median 2.4 min | pass |
| No dive is longer than 6 min | 5.8 min | pass |
| A knocked-out dive keeps at least 40% | 69.4% | pass |
| Efficient player buys at least every 4 dives on average, in every layer | 0.8-3.3 dives | pass |
| Longest wait for a purchase (efficient) is 4 dives | 4 dives, 15.0 min | pass |
| Something new at least every 20 min | 100.0% (longest usually 17 min), 99.9% (longest usually 19 min), 100.0% (longest usually 17 min) | **FAIL** |
| A small goal done every 5 min | 98.8% of the time | pass |
| A medium goal done every 30 min | 99.9% of the time | pass |
| A big goal done every 3 h | longest 2:59 | pass |
| No required goal takes more than 5 dives (anyone) | most 5 | pass |
| Never more than 5 dives of one kind in a row | most 5 | pass |
| One toughness level costs at most 5 dives (typical, casual) | 4.3, 4.8 | pass |
| Farm + offline income at most 25% of active | typical 14.8%, highest 24.2% | pass |
| Each tool is affordable within 30 min (typical) | 10/3/3/3/4/4 min | pass |
| 108 different pets | 108 | pass |
| Depths and prices only ever rise | yes | pass |

## Time to reach each layer

Active time (h:mm), median player. "Dives" and "Money buys" are for the typical player inside that layer.

| # | Layer | Target | Typical | Off | Efficient | Casual | Dives | Dive length | Money buys |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Root Hollow | 0:00 | 0:00 | - | 0:00 | 0:00 | 4 | 0:35 | 7 |
| 2 | Burrow City | 0:05 | 0:05 | +1.4% | 0:04 | 0:07 | 31 | 0:37 | 14 |
| 3 | Mushroom Glow | 0:40 | 0:39 | -2.0% | 0:20 | 0:49 | 35 | 0:55 | 15 |
| 4 | Spider Silk Chasm | 1:30 | 1:30 | +0.2% | 0:46 | 1:53 | 46 | 1:14 | 23 |
| 5 | Crystal Caves | 3:00 | 3:01 | +0.7% | 2:04 | 3:45 | 28 | 1:29 | 16 |
| 6 | Sunken Sea | 4:00 | 4:03 | +1.3% | 2:42 | 4:55 | 32 | 1:35 | 17 |
| 7 | Frozen Abyss | 5:15 | 5:17 | +0.8% | 3:37 | 6:26 | 31 | 1:43 | 17 |
| 8 | Fossil Graveyard | 6:30 | 6:33 | +0.8% | 4:34 | 7:58 | 33 | 1:51 | 20 |
| 9 | Ember Tunnels | 8:00 | 8:03 | +0.6% | 6:19 | 9:48 | 33 | 1:58 | 18 |
| 10 | Magma Falls | 9:30 | 9:34 | +0.6% | 6:59 | 11:38 | 37 | 2:00 | 18 |
| 11 | Obsidian Forge | 11:15 | 11:18 | +0.4% | 8:19 | 13:46 | 37 | 2:03 | 19 |
| 12 | Dragon Hollow | 13:00 | 13:05 | +0.6% | 9:52 | 15:53 | 39 | 2:08 | 21 |
| 13 | Buried Temple | 15:00 | 15:07 | +0.7% | 12:27 | 18:20 | 40 | 2:12 | 19 |
| 14 | Clockwork City | 17:00 | 17:04 | +0.4% | 13:11 | 20:46 | 43 | 2:13 | 20 |
| 15 | Storm Reactor | 19:15 | 19:19 | +0.4% | 14:57 | 23:31 | 43 | 2:16 | 20 |
| 16 | Mirror Labyrinth | 21:30 | 21:33 | +0.2% | 17:11 | 26:17 | 44 | 2:22 | 23 |
| 17 | Crashed Mothership | 24:00 | 24:06 | +0.4% | 20:55 | 29:23 | 44 | 2:26 | 20 |
| 18 | Alien Hive | 26:30 | 26:33 | +0.2% | 22:03 | 32:24 | 49 | 2:25 | 22 |
| 19 | Spore Jungle | 29:15 | 29:12 | -0.1% | 24:03 | 35:44 | 48 | 2:25 | 22 |
| 20 | Neon Nebula | 32:00 | 31:54 | -0.3% | 26:50 | 39:05 | 52 | 2:29 | 24 |
| 21 | Dream Rift | 35:00 | 35:02 | +0.1% | 31:44 | 42:45 | 51 | 2:33 | 22 |
| 22 | Time Fracture | 38:00 | 37:57 | -0.2% | 33:12 | 46:16 | 51 | 2:31 | 23 |
| 23 | The Void | 41:00 | 40:53 | -0.3% | 35:50 | 49:54 | 58 | 2:31 | 24 |
| 24 | Heart of the Hole | 44:30 | 44:09 | -0.8% | 39:11 | 54:10 | 60 | 2:35 | 26 |
| | THE VERY END | 48:00 | 47:55 | -0.2% | 45:26 | 58:28 | 978 in all | | 468 in all |

Dive length is m:ss.

## Players compared

| Player | Finishes | Dives | Longest without a Money purchase | Longest without anything new | Farm / active income | Layer pets found (of 96) |
|---|---|---|---|---|---|---|
| Typical | 47.9 h | 978 | 5 dives, 14.9 min | 16.8 min | 14.8% | 83 |
| Efficient | 45.4 h | 962 | 4 dives, 15.0 min | 19.5 min | 15.3% | 70 |
| Casual | 58.5 h | 1109 | 5 dives, 18.3 min | 17.2 min | 18.2% | 83 |
| Offline abuser: 15 min, then 8 h away | 43.8 h | 924 | 4 dives, 14.7 min | 19.3 min | 19.3% | 70 |
| Speedrunner: no optional content | 44.5 h | 896 | 4 dives, 14.9 min | 19.6 min | 10.7% | 52 |
| Typical without any farm income | 53.0 h | 1141 | 6 dives, 16.2 min | 17.1 min | 0.0% | 83 |
| Struggling: knocked out 70% of dives | 66.1 h | 1326 | 6 dives, 20.0 min | 17.2 min | 19.3% | 83 |

## Not simulated

Expeditions, pet abilities and team bonuses, daily quests and rewards, the daily modifier, and what the Wins upgrades do to a dive. Each of these makes players faster, so rebalance when it is built. Bounties and the income upgrades are simulated.
