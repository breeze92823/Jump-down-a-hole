---
canDie: true
hasScore: true
rewards: true
videoItems: true
leaderboards:
  - depth
  - hatched
clientDir: .
buildCommand: npm run build
distDir: dist
notApplicable:
  gems: "No Gems or other premium currency, by design: everything is bought with Wins or money (project rule)."
  revive: "A knock-out ends the dive; the game sells no revive."
  crazyGames: "The game ships on Boxity only."
---

# Jump Down a Hole: Boxity integration

| Feature | Where |
|---|---|
| SDK v1, init, loading steps, `loadingEnd`, `gameplayStart`/`End` | `index.html`, `src/bloxity.js` |
| Auth, settings (graphics, camera, fps, fullscreen, master + music volume), customizer changes, Escape menu, Reset Character | `src/bloxity.js`, `src/main.js`, `src/hub/audio.ts` |
| Server identity: the server verifies `auth.getToken()` and uses only `user._id` | `src/hub/net.ts`, backend `src/boxity.ts` |
| Saves: on the server only | `src/hub/session.ts`, backend `src/rooms/WorldRoom.ts` |
| Matchmaker, room size 6, party play through the matchmaker, `updateRoom`, `?roomId=`, friend toasts | `src/hub/net.ts`, `src/hub/remotes.ts`, backend deploy workflow |
| Open Rooms reporting | backend `src/legion-room-reporter.ts` |
| Leaderboards and profile stats (server-reported) | `src/config.js`, backend `src/platform.ts` |
| Game ribbons (badges) | backend `src/platform.ts` |
| Live events (Hub walk speed, jump power) | backend `src/platform.ts`, `src/hub/gameplay.ts` |
| Looks of every player: character kit, else custom character / skin, parts, accessories | `src/avatar/look.js`, `src/avatar/loader.js` |
| Emotes and walks, replicated to the room | `src/avatar/emotes.js`, `src/main.js`, `src/hub/remotes.ts` |
| Chat bubbles | `src/main.js`, `src/hub/remotes.ts` |
| Ad breaks pause and mute; screen ads (`panel`, `results`, `gameplay`) | `src/main.js`, `src/bloxity.js` |
| Rewarded ad (free money) and video item (Cash Crate), server-verified | `src/hub/ads.ts`, backend `WorldRoom` |
| Death screen on knock-out | `src/hole/dive.ts` |
| HUD stays out of the reserved areas | `src/main.js` |
