// Dev only. A stand-in player for testing in the browser: paste into the
// console (or import('/sim/browser/bot.js')) and call bot.dives(10, { skill: 1 }).
// It uses the same inputs as a person and looks only at what is ahead.
//   skill 0 = falls straight down, 0.3 = a newcomer: slow, inexact and short-sighted, 1 = never misses
const g = window.__game
const dive = g.gameplay.dive
const { session } = g.gameplay
// bot.manual = true: the bot turns the game's crank itself, without pictures. Works in a
// background tab, where browsers slow their own clock down, and is the fastest way.
const crank = (n) => {
  for (let i = 0; i < n; i++) {
    g.step(1 / 60)
    session.skew += 1000 / 60
  }
}
const sleep = async (ms) => (window.bot.manual ? crank(Math.ceil(ms / 16)) : new Promise((r) => setTimeout(r, ms)))
const frame = async () => (window.bot.manual ? crank(4) : new Promise((r) => requestAnimationFrame(r)))

function steer(x, z) {
  const yaw = g.getYaw()
  const d = Math.hypot(x, z)
  if (d < 0.01) return (g.input.move.x = g.input.move.z = 0)
  x /= Math.max(1, d)
  z /= Math.max(1, d)
  g.input.move.z = -x * Math.sin(yaw) - z * Math.cos(yaw)
  g.input.move.x = x * Math.cos(yaw) - z * Math.sin(yaw)
}

// How bad it is to be at (x, z) at height y.
function danger(x, z, y, ahead, dives) {
  let bad = 0
  for (const it of dive.world.items) {
    if (it.broken || it.y > y || it.y < y - ahead || it.piece.fake) continue
    const near = 1 - (y - it.y) / ahead
    if (it.kind === 'thorn') {
      const dx = x - it.x
      const dz = z - it.z
      const along = Math.max(-4.6, Math.min(4.6, dx * Math.cos(it.yaw) - dz * Math.sin(it.yaw)))
      const d = Math.hypot(dx - along * Math.cos(it.yaw), dz + along * Math.sin(it.yaw))
      bad += Math.max(0, 3 - d) * 4 * near
    } else if (it.collider && it.rule.solid) {
      const edge = dive.world.edge(it, x, z)
      const breaks = it.rule.break && it.rule.break < (dives ? 30 : 17)
      if (breaks) bad -= edge < 0 ? 1.2 * near : 0
      else if (edge < 1.2 && it.kind !== 'gate') bad += (1.2 - Math.max(edge, -2)) * 3 * near
    } else if (it.kind === 'ring' && !it.used) bad -= Math.max(0, 3 - Math.hypot(x - it.x, z - it.z)) * 0.8 * near
  }
  if (dives !== null && !dive.run?.egg) for (const e of dive.world.eggs) if (!e.taken && e.y < y && e.y > y - ahead) bad -= Math.max(0, 6 - Math.hypot(x - e.x, z - e.z)) * 0.7
  return bad + Math.max(0, Math.hypot(x, z) - 17.5) * 3
}

export async function play({ skill = 1, sprint = false, limit = 180, speed = 1, home = false } = {}) {
  if (!window.bot.manual) g.fast(speed)
  const t0 = performance.now()
  const p = g.player.position
  let standing = 0
  let restFrom = 0
  let lowest = Infinity
  let lowAt = 0
  let last = null
  let damage = 0
  let lands = 0
  let hp = dive.run?.health
  let bestDx = 0
  let bestDz = 0
  let off = null
  let decideAt = 0
  while (dive.phase === 'idle' && performance.now() - t0 < 5000) await frame()
  let place = ''
  while (dive.active && performance.now() - t0 < limit * 1000) {
    if (dive.phase === 'drop' || dive.phase === 'passed') {
      steer(0, 0)
      g.input.dive = g.input.brake = false
      await frame()
      continue
    }
    if (place !== `${dive.layer}`) {
      place = `${dive.layer}`
      lowest = Infinity
      lowAt = 0
    }
    window.botAt = [dive.layer + 1, Math.round(p.y), g.player.grounded]
    // No way down for half a minute of game time: says where and why.
    const now0 = session.now()
    if (p.y < lowest - 1 || !lowAt) {
      lowest = p.y
      lowAt = now0
    } else if (now0 - lowAt > 35000 && dive.run) {
      const on = dive.on
      const near = dive.world.items.filter((it) => !it.broken && Math.abs(it.y - p.y) < 5 && Math.hypot(it.x - p.x, it.z - p.z) < 9).map((it) => `${it.kind}@${it.piece.a},${it.piece.r}${it.piece.spin ? ' spin' : ''}${it.piece.bob ? ' bob' : ''}${it.piece.blink ? ' blink' : ''} dy${(it.y - p.y).toFixed(1)} d${Math.hypot(it.x - p.x, it.z - p.z).toFixed(1)}`)
      ;(window.stuckAt ??= []).push({ layer: dive.layer + 1, at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), v: { ...g.player.velocity }, held: g.player.held, grounded: g.player.grounded, phase: dive.phase, trip: dive.trip?.kind, swing: !!dive.swing, on: on?.kind, move: { ...g.input.move }, hp: Math.round((100 * dive.run.health) / dive.run.maxHealth), near })
      break
    }
    await frame()
    const run = dive.run
    if (!run) break
    if (hp !== undefined && run.health < hp - 0.5) damage += hp - run.health
    hp = run.health
    last = { depth: run.depth, combo: run.bestCombo, coins: run.tally.coins, smash: run.tally.smash, near: run.tally.near, perfect: run.tally.perfect, rings: run.tally.ring, egg: run.egg?.id }
    if (g.player.grounded) {
      // home: takes the first egg back up.
      if (home && run.egg) dive.end()
      if (!standing) lands++
      standing++
      if (standing === 1) restFrom = session.now()
      const by = dive.look.rules.meter?.by
      const rest = skill > 0 && by !== 'ring' && run.health < run.maxHealth * 0.55 && session.now() - restFrom < 9000
      // Walk to the open middle.
      const d = Math.hypot(p.x, p.z) || 1
      if (rest) by === 'move' ? steer(Math.sin(session.now() / 400) * 0.6, Math.cos(session.now() / 400) * 0.6) : steer(0, 0)
      else {
        // Off the platform: to the middle of the shaft, or straight on when it is in the middle.
        if (standing === 1 || !off) off = d < 5.5 ? [Math.sin(lands * 2), Math.cos(lands * 2)] : [-p.x / d, -p.z / d]
        steer(off[0], off[1])
      }
      g.input.dive = false
      continue
    }
    standing = 0
    g.input.brake = false
    if (skill === 0) {
      steer(0, 0)
      continue
    }
    const now = session.now()
    if (now < decideAt) {
      steer(bestDx, bestDz)
      continue
    }
    decideAt = now + (1 - skill) * 900 * (0.5 + Math.random())
    const ahead = 8 + skill * 18
    let best = Infinity
    for (let i = 0; i < 17; i++) {
      const a = (i / 16) * Math.PI * 2
      const r = i === 16 ? 0 : i % 2 ? 4 : 8
      const x = p.x + Math.sin(a) * r
      const z = p.z + Math.cos(a) * r
      const score = danger(x, z, p.y, ahead, sprint) + r * 0.12 + (Math.random() - 0.5) * (1 - skill) * 9
      if (score < best) {
        best = score
        bestDx = Math.sin(a) * r
        bestDz = Math.cos(a) * r
      }
    }
    steer(bestDx, bestDz)
    // Anyone but a newcomer brakes before a landing.
    const under = skill >= 0.5 ? dive.world.below(p.x, p.y, p.z, 20) : null
    g.input.brake = !!under && under.rule.break !== 8 && under.rule.break !== 11 && under.kind !== 'bowl'
    g.input.dive = sprint && danger(p.x, p.z, p.y, 30, true) < 1
  }
  // Out of time: that is a finding too.
  const stuck = dive.active
  if (stuck) g.teleport(0, 1, 41)
  g.fast(1)
  g.input.dive = g.input.brake = false
  steer(0, 0)
  return { ...last, seconds: +((performance.now() - t0) / 1000).toFixed(1), lands, damage: Math.round(damage), stuck }
}

// Puts the save into a certain state: bot.be({ layer: 5, toughness: 40, hp: 1200 }). Only for guests on a dev server.
export function be(changes) {
  Object.assign(session.save, changes)
  if (changes.layer !== undefined) {
    session.save.start = changes.start ?? changes.layer
    for (let i = 0; i < changes.layer; i++) {
      session.save.clears[i] = 1
      session.save.reach[i] = 1
    }
  }
  session.game.replace(session.save)
}

export async function dives(n, options) {
  const out = []
  for (let i = 0; i < n; i++) {
    if (dive.phase === 'results') document.querySelector('.results .close').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    g.teleport(0, 4, 0)
    const r = await play(options)
    await sleep(700)
    const shown = document.querySelector('.results h2')?.textContent
    out.push({ ...r, end: shown })
  }
  return out
}
// Every layer as somebody who just arrived and as somebody who has trained all of it.
export async function survey({ from = 0, to = 24, n = 1, skill = 0.6, speed = 16, limit = 30 } = {}) {
  const { hpCap, newSave } = await import('/src/hole/game.ts')
  const { toughnessGate } = await import('/src/hole/economy.ts')
  const out = (window.surveyed = { rows: [], done: false })
  try {
    for (let layer = from; layer < to; layer++) {
      for (const full of [false, true]) {
        const toughness = full ? toughnessGate(layer) : layer ? toughnessGate(layer - 1) : 0
        const row = [layer + 1, full ? 'trained' : 'arrives']
        for (let i = 0; i < n; i++) {
          await sleep(60)
          document.querySelector('.results .close')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
          Object.assign(session.save, newSave(Date.now(), (Math.random() * 2 ** 31) | 0))
          be({ layer, toughness, hp: !layer && !full ? 100 : hpCap(toughness), bosses: Math.floor(layer / 4), dives: 9, goal: 5 })
          const [r] = await dives(1, { skill, speed, limit })
          const { shaft } = (await import('/src/hole/balance.ts')).LAYERS[layer]
          row.push(`${Math.round(((session.save.reach[layer] || 0) * 100))}% ${r.stuck ? 'STUCK' : r.end?.slice(0, 8)} ${Math.round((r.seconds * speed))}s smash${r.smash} coin${r.coins} near${r.near} perf${r.perfect} ring${r.rings} x${r.combo}`, shaft)
          row.pop()
        }
        out.rows.push(row)
      }
    }
  } catch (e) {
    out.error = String(e.stack)
  }
  out.done = true
}
// Walks toward (or past) the middle of the shaft.
const push = () => {
  const p = g.player.position
  const d = Math.hypot(p.x, p.z)
  d > 6 ? steer(-p.x / d, -p.z / d) : steer(1, 0)
}
// People at the start of a layer, dive after dive until its bottom (at most `most`), for about
// `seconds`. tries = how many it took ('-' = never), reach = % of the first dive, money = what it paid.
//   bot.newcomer({ layer: 0 })  nothing but starting health
//   bot.newcomer({ layer: 1, toughness: 12, hp: 226 }, { most: 1 })
export async function newcomer(state = { layer: 0 }, { skill = 0.3, most = 8, seconds = 30 } = {}) {
  const { newSave } = await import('/src/hole/game.ts')
  window.bot.manual = true
  const out = { tries: [], reach: [], money: [], stuck: 0 }
  const close = () => document.querySelector('.results .close')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  const { layer } = state
  const until = performance.now() + seconds * 1000
  while (performance.now() < until) {
    close()
    Object.assign(session.save, newSave(Date.now(), (Math.random() * 2 ** 31) | 0), { goal: 5 })
    be(state)
    let n = 0
    while (n < most && !session.save.clears[layer]) {
      const [r] = await dives(1, { skill, limit: 15 })
      if (r.stuck) out.stuck++
      if (!n++) {
        out.reach.push(Math.round(session.save.reach[layer] * 100))
        out.money.push(session.save.money)
      }
      await new Promise((r) => setTimeout(r)) // the page stays alive
    }
    out.tries.push(session.save.clears[layer] ? n : '-')
  }
  close()
  return out
}
// Lets the page live without a timer: those are held back in background tabs.
const breath = () => new Promise((r) => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => r(port1.close())
  port2.postMessage(0)
})
// How often a single dive reaches the bottom with only a part of the layer's weights
// (share as economy.ts readiness; null = not one weight), for up to `seconds`.
//   bot.odds([[1, null, 0.6], [2, 0.5, 1]]) -> window.odds.rows: layer, weights, skill, bottoms/dives, usual reach
let heard = () => {}
session.game.on((e) => e.type === 'dive' && heard(e.result))
export async function odds(cases, { n = 20, seconds = 50 } = {}) {
  const { hpCap, newSave } = await import('/src/hole/game.ts')
  const { toughnessGate } = await import('/src/hole/economy.ts')
  const { LAYERS } = await import('/src/hole/balance.ts')
  window.bot.manual = true
  const seen = cases.map(() => [])
  // Where the long way ended: layer -> dives.
  const deepest = cases.map(() => ({}))
  const until = performance.now() + seconds * 1000
  const out = (window.odds = { rows: [], done: false })
  for (let i = 0; i < n && performance.now() < until; i++)
    for (const [k, [layer, share, skill]] of cases.entries()) {
      const toughness = share === null ? 0 : Math.round(toughnessGate(layer - 1) + share * LAYERS[layer].toughness)
      document.querySelector('.results .close')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      Object.assign(session.save, newSave(Date.now(), (Math.random() * 2 ** 31) | 0), { goal: 5, dives: 9 })
      be({ layer, toughness, hp: hpCap(toughness), bosses: Math.floor(layer / 4) })
      let last = null
      heard = (r) => (last = r)
      await dives(1, { skill, limit: 15 })
      deepest[k][last.layer] = (deepest[k][last.layer] ?? 0) + 1
      seen[k].push(session.save.clears[layer] ? 101 : Math.round(session.save.reach[layer] * 100))
      out.rows[k] = `${layer} w${toughness} (${share}) skill ${skill}: ${seen[k].filter((r) => r > 100).length}/${seen[k].length}, usual ${[...seen[k]].sort((a, b) => a - b)[seen[k].length >> 1]}%, ended in ${JSON.stringify(deepest[k])}`
      await breath()
    }
  out.done = true
}
window.bot = { play, dives, be, survey, push, newcomer, odds }
// Puts the player into the gap between a platform and the wall; true = got out by itself.
export async function wedge() {
  window.bot.manual = true
  document.querySelector('.results .close')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  const { setDown } = await import('/src/player.js')
  g.teleport(0, 4, 0)
  crank(80)
  const it = dive.world.items.find((i) => i.kind === 'stump' && Math.hypot(i.x, i.z) > 13 && i.y < -60)
  const r = Math.hypot(it.x, it.z)
  setDown((it.x / r) * 14, it.y + 12, (it.z / r) * 14)
  crank(40)
  dive.run.health = 1e12
  setDown((it.x / r) * 19.7, it.y + 0.6, (it.z / r) * 19.7)
  crank(12)
  const stuck = [g.player.position.y - it.y, Math.hypot(g.player.position.x, g.player.position.z)].map((v) => +v.toFixed(2))
  crank(120)
  const out = [g.player.position.y - it.y, Math.hypot(g.player.position.x, g.player.position.z)].map((v) => +v.toFixed(2))
  return { stuck, out, grounded: g.player.grounded }
}
