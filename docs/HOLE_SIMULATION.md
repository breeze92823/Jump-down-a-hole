# The 48-hour simulation

*Written by `npm run sim`. Do not edit: change `src/hole/balance.ts` or `sim/players.ts` and run it again.*

200 typical, 200 efficient and 200 casual players, plus 4 kinds of extreme player, each play the whole game dive by dive on the real rules (`src/hole/economy.ts`).

**What it proves:** the prices, rewards and amount of content fit together. **What it cannot prove:** that real people play like `sim/players.ts` assumes, or that it is fun. The layer prices were fitted to the "Opens at" table, so those times match by design; the other rules are results. Layers 1-4 must be compared with real playtests in Phase 4.

## Rules

| Rule | Result | |
|---|---|---|
| Layers open within 10% of the table (typical) | worst +0.9% | pass |
| Typical player finishes in about 48 h | 48.0 h (middle 90%: 47.6-48.6) | pass |
| Efficient player needs at least 40 h | 46.2 h (middle 90%: 45.8-46.6) | pass |
| Casual player needs 55-60 h | 57.6 h (middle 90%: 56.9-58.4) | pass |
| Nobody can rush below 40 h (stress players) | 45.1 h, 43.5 h, 53.0 h, 65.1 h | pass |
| Time split within 2 points of 60/12/12/8/8 | dive 60.1%, boss 12.0%, pets 13.1%, gym 7.7%, secrets 7.0% | pass |
| First dive lasts 20-40 s | 23-33 s | pass |
| Dives from World 3 on usually last 2-4 min | median 2.6 min | pass |
| No dive is longer than 6 min | 5.8 min | pass |
| A knocked-out dive keeps at least 40% | 69.4% | pass |
| Efficient player buys at least every 4 dives on average, in every layer | 1.0-3.0 dives | pass |
| Longest wait for a purchase (efficient) is 4 dives | 4 dives, 16.0 min | pass |
| Something new at least every 20 min | 100.0% (longest usually 17 min), 100.0% (longest usually 16 min), 100.0% (longest usually 18 min) | pass |
| A small goal done every 5 min | 98.8% of the time | pass |
| A medium goal done every 30 min | 99.9% of the time | pass |
| A big goal done every 3 h | longest 2:30 | pass |
| No required goal takes more than 5 dives (anyone) | most 5 | pass |
| Never more than 5 dives of one kind in a row | most 5 | pass |
| One toughness level costs at most 5 dives (typical, casual) | 3.6, 4.2 | pass |
| Farm + offline income at most 25% of active | typical 14.6%, highest 22.0% | pass |
| Each tool is affordable within 30 min (typical) | 3/3/3/3/3/3 min | pass |
| 108 different pets | 108 | pass |
| Depths and prices only ever rise | yes | pass |

## Time to reach each layer

Active time (h:mm), median player. "Dives" and "Money buys" are for the typical player inside that layer.

| # | Layer | Target | Typical | Off | Efficient | Casual | Dives | Dive length | Money buys |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Root Hollow | 0:00 | 0:00 | - | 0:00 | 0:00 | 9 | 0:39 | 8 |
| 2 | Burrow City | 0:10 | 0:10 | +0.1% | 0:07 | 0:13 | 25 | 0:41 | 13 |
| 3 | Mushroom Glow | 0:40 | 0:40 | -0.3% | 0:30 | 0:50 | 32 | 1:00 | 15 |
| 4 | Spider Silk Chasm | 1:30 | 1:30 | +0.4% | 1:12 | 1:53 | 43 | 1:21 | 23 |
| 5 | Crystal Caves | 3:00 | 3:02 | +0.9% | 2:24 | 3:42 | 25 | 1:38 | 16 |
| 6 | Sunken Sea | 4:00 | 4:01 | +0.3% | 3:15 | 4:52 | 30 | 1:44 | 17 |
| 7 | Frozen Abyss | 5:15 | 5:15 | +0.1% | 4:16 | 6:21 | 29 | 1:52 | 17 |
| 8 | Fossil Graveyard | 6:30 | 6:31 | +0.3% | 5:19 | 7:49 | 30 | 2:02 | 20 |
| 9 | Ember Tunnels | 8:00 | 7:59 | -0.2% | 6:33 | 9:41 | 31 | 2:10 | 18 |
| 10 | Magma Falls | 9:30 | 9:31 | +0.2% | 7:54 | 11:27 | 35 | 2:11 | 19 |
| 11 | Obsidian Forge | 11:15 | 11:17 | +0.3% | 9:28 | 13:33 | 34 | 2:15 | 19 |
| 12 | Dragon Hollow | 13:00 | 13:03 | +0.3% | 11:03 | 15:40 | 36 | 2:21 | 21 |
| 13 | Buried Temple | 15:00 | 15:00 | +0.0% | 12:49 | 18:04 | 37 | 2:25 | 19 |
| 14 | Clockwork City | 17:00 | 17:03 | +0.3% | 14:44 | 20:27 | 40 | 2:27 | 20 |
| 15 | Storm Reactor | 19:15 | 19:16 | +0.1% | 16:50 | 23:10 | 40 | 2:31 | 20 |
| 16 | Mirror Labyrinth | 21:30 | 21:32 | +0.2% | 18:59 | 25:53 | 41 | 2:37 | 22 |
| 17 | Crashed Mothership | 24:00 | 24:02 | +0.2% | 21:17 | 28:56 | 41 | 2:41 | 21 |
| 18 | Alien Hive | 26:30 | 26:32 | +0.1% | 23:47 | 31:55 | 46 | 2:40 | 22 |
| 19 | Spore Jungle | 29:15 | 29:18 | +0.1% | 26:30 | 35:13 | 45 | 2:43 | 22 |
| 20 | Neon Nebula | 32:00 | 32:02 | +0.1% | 29:15 | 38:31 | 47 | 2:46 | 23 |
| 21 | Dream Rift | 35:00 | 35:02 | +0.1% | 32:14 | 42:08 | 48 | 2:49 | 23 |
| 22 | Time Fracture | 38:00 | 38:03 | +0.1% | 35:29 | 45:41 | 48 | 2:49 | 23 |
| 23 | The Void | 41:00 | 41:02 | +0.1% | 38:39 | 49:16 | 55 | 2:51 | 25 |
| 24 | Heart of the Hole | 44:30 | 44:33 | +0.1% | 42:28 | 53:27 | 53 | 2:54 | 25 |
| | THE VERY END | 48:00 | 48:00 | -0.0% | 46:12 | 57:36 | 901 in all | | 473 in all |

Dive length is m:ss.

## Players compared

| Player | Finishes | Dives | Longest without a Money purchase | Longest without anything new | Farm / active income | Layer pets found (of 96) |
|---|---|---|---|---|---|---|
| Typical | 48.0 h | 901 | 4 dives, 14.8 min | 17.0 min | 14.6% | 84 |
| Efficient | 46.2 h | 953 | 4 dives, 16.0 min | 16.3 min | 14.5% | 72 |
| Casual | 57.6 h | 1013 | 5 dives, 17.7 min | 17.7 min | 17.8% | 84 |
| Offline abuser: 15 min, then 8 h away | 45.1 h | 924 | 4 dives, 15.8 min | 16.5 min | 18.3% | 72 |
| Speedrunner: no optional content | 43.5 h | 926 | 4 dives, 15.2 min | 16.9 min | 8.8% | 51 |
| Typical without any farm income | 53.0 h | 1046 | 5 dives, 16.1 min | 16.9 min | 0.0% | 84 |
| Struggling: knocked out 70% of dives | 65.1 h | 1208 | 5 dives, 20.3 min | 28.6 min | 18.6% | 83 |

## Not simulated

Expeditions, pet abilities and team bonuses, daily quests and rewards, the daily modifier, and what the Wins upgrades do to a dive. Each of these makes players faster, so rebalance when it is built. Bounties and the income upgrades are simulated.
