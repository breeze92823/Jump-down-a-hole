// Dev only. Measures the sound output without ears: plays a storm of overlapping
// sounds through the real output chain into a buffer.
//   JSON.stringify(await (await import('/sim/browser/sound.js')).storm())
import { outputChain } from '/src/hub/audio.ts'
export async function storm(perSecond = 60, seconds = 4) {
  const { audio } = window.__game.gameplay
  const all = [...audio.buffers.entries()]
  const measure = async (chain) => {
    const ctx = new OfflineAudioContext(1, 48000 * seconds, 48000)
    const master = ctx.createGain()
    master.gain.value = 0.7
    master.connect(chain ? outputChain(ctx).input : ctx.destination)
    for (let i = 0; i < perSecond * seconds; i++) {
      const s = ctx.createBufferSource()
      s.buffer = all[(i * 7) % all.length][1]
      s.playbackRate.value = 0.8 + (i % 7) * 0.2
      s.connect(master)
      s.start(i / perSecond)
    }
    const d = (await ctx.startRendering()).getChannelData(0)
    let [peak, over, high, sum, last] = [0, 0, 0, 0, 0]
    for (const v of d) {
      peak = Math.max(peak, Math.abs(v))
      if (Math.abs(v) >= 0.999) over++
      high += (v - last) ** 2
      sum += v * v
      last = v
    }
    return { peak: +peak.toFixed(2), clippedSamples: over, highShare: +(high / sum).toFixed(4) }
  }
  const loudest = Math.max(...all.map(([, b]) => b.getChannelData(0).reduce((m, v) => Math.max(m, Math.abs(v)), 0)))
  return { sounds: all.length, loudestSound: +loudest.toFixed(2), raw: await measure(false), out: await measure(true) }
}
