// Dev only. What a frame costs, also when the browser slows its own clock down:
//   JSON.stringify(await (await import('/sim/browser/perf.js')).cost([2, 18]))
// Falls for `seconds` of game time and times every frame including the graphics card.
export async function cost(layers, seconds = 8) {
  await import('/sim/browser/bot.js')
  const g = window.__game
  const { session, dive } = g.gameplay
  const { hpCap, newSave } = await import('/src/hole/game.ts')
  const { toughnessGate } = await import('/src/hole/economy.ts')
  const info = g.renderer.info.render
  const rows = []
  for (const layer of layers) {
    if (dive.phase !== 'idle') {
      g.teleport(0, 1, 41)
      for (let i = 0; i < 5; i++) g.frame()
      document.querySelector('.results .close')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    }
    Object.assign(session.save, newSave(Date.now(), 5 + layer))
    window.bot.be({ layer, toughness: toughnessGate(layer), hp: hpCap(toughnessGate(layer)) * 50, bosses: Math.floor(layer / 4), dives: 9, goal: 5 })
    for (let i = 0; i < 20; i++) g.frame()
    g.teleport(0, 4, 0)
    const ms = []
    let [calls, tris, at] = [0, 0, 0]
    for (let i = 0; i < seconds * 60; i++) {
      // Off every platform, toward the middle.
      if (g.player.grounded && i > 30) window.bot.push()
      const t = performance.now()
      g.frame()
      ms.push(performance.now() - t)
      calls = Math.max(calls, info.calls)
      if (info.triangles > tris) [tris, at] = [info.triangles, Math.round(g.player.position.y)]
    }
    const sorted = ms.sort((a, b) => a - b)
    const p = (q) => +sorted[Math.floor((sorted.length - 1) * q)].toFixed(1)
    rows.push({ layer: layer + 1, reached: Math.round(-g.player.position.y), median: p(0.5), p99: p(0.99), worst: p(1), calls, tris, at })
    await new Promise((r) => setTimeout(r, 0))
  }
  g.input.move.x = g.input.move.z = 0
  return rows
}
// Goes through all layers twice and counts what stays behind.
export async function leaks() {
  await import('/sim/browser/bot.js')
  const g = window.__game
  const count = () => ({ geometries: g.renderer.info.memory.geometries, textures: g.renderer.info.memory.textures, bodies: g.bodies(), heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) })
  const out = []
  for (let round = 0; round < 2; round++) {
    for (let layer = 0; layer < 24; layer++) {
      window.bot.be({ layer, bosses: Math.floor(layer / 4) })
      await new Promise((r) => setTimeout(r, 90))
    }
    window.bot.be({ layer: 0, bosses: 0 })
    await new Promise((r) => setTimeout(r, 300))
    out.push(count())
  }
  return out
}
