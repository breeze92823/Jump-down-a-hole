// Dev only. Pictures and numbers of every layer in one sheet:
//   const m = await import('/sim/browser/gallery.js'); m.layers({ at: 70 }) ... window.sheet.done
//   m.pets() shows all 108 pets.
import * as player from '/src/player.js'
const g = window.__game
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
function board(cols) {
  document.querySelector('#sheet')?.remove()
  const c = document.createElement('canvas')
  c.id = 'sheet'
  c.width = innerWidth
  c.height = innerHeight
  c.style.cssText = 'position:fixed;inset:0;z-index:99;width:100vw;height:100vh;background:#222;pointer-events:none'
  document.body.append(c)
  return { ctx: c.getContext('2d'), w: innerWidth / cols }
}
export async function layers({ at = 70, from = 0, to = 24, cols = 6, rows = 4, look = null } = {}) {
  const out = (window.sheet = { rows: [], done: false })
  const { ctx, w } = board(cols)
  const h = innerHeight / rows
  const { session, dive } = g.gameplay
  try {
    for (let i = from; i < to; i++) {
      g.pause(false)
      g.teleport(0, 1, 41)
      await wait(80)
      document.querySelector('.results .close')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      await wait(40)
      const t0 = performance.now()
      Object.assign(session.save, { layer: i, start: i, hp: 1e9, bosses: Math.floor(i / 4), dive: null })
      session.game.replace(session.save)
      const built = Math.round(performance.now() - t0)
      g.teleport(0, 4, 0)
      await wait(350)
      const p = g.player
      p.held = true
      const deep = typeof at === 'function' ? at(i) : at
      player.place(1, -deep, 2)
      await wait(260)
      p.held = false
      p.grounded = false
      p.velocity.x = p.velocity.z = 0
      p.velocity.y = -16
      await wait(520)
      g.pause(true)
      if (look) look(i)
      await wait(50)
      const info = g.renderer.info.render
      out.rows.push([i + 1, dive.world.look.discoveries[3].name, built, info.calls, info.triangles, dive.phase])
      g.renderer.render(g.scene, g.camera)
      const src = g.renderer.domElement
      const k = i - from
      const x = (k % cols) * w
      const y = Math.floor(k / cols) * h
      const crop = Math.min(src.width / w, src.height / h)
      ctx.drawImage(src, (src.width - w * crop) / 2, (src.height - h * crop) / 2, w * crop, h * crop, x, y, w - 3, h - 3)
      ctx.fillStyle = '#fff'
      ctx.font = `bold ${Math.round(h / 12)}px sans-serif`
      ctx.fillText(String(i + 1), x + 6, y + h / 11)
      if (dive.run) dive.run.health = 1e9
    }
  } catch (e) {
    out.error = String(e.stack)
  }
  g.pause(false)
  g.teleport(0, 1, 41)
  out.done = true
}
export async function pets() {
  const { PET_KINDS } = await import('/src/hole/catalog.ts')
  const { petModel } = await import('/src/hub/petModels.ts')
  const { ctx, w } = board(15)
  const h = innerHeight / 8
  let most = 0
  for (let i = 0; i < PET_KINDS.length; i++) {
    const kind = PET_KINDS[i]
    most = Math.max(most, petModel(kind.id).getAttribute('position').count / 3)
    const img = new Image()
    img.src = g.gameplay.menu.icons.get(kind.id)
    await img.decode()
    const s = Math.min(w, h * 0.84)
    ctx.drawImage(img, (i % 15) * w + (w - s) / 2, Math.floor(i / 15) * h, s, s)
    ctx.fillStyle = '#fff'
    ctx.font = `${Math.round(h / 9)}px sans-serif`
    ctx.fillText(kind.name, (i % 15) * w + 3, Math.floor(i / 15) * h + h * 0.95, w - 6)
  }
  return most
}
