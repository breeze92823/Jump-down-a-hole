import type { HubAudio } from '../hub/audio'
import type { LayerLook } from './layer'

// The shaft's running sounds: wind that follows the speed, and a layer's music
// in two parts that fade in with speed and combo. Both parts are rendered once,
// off the main thread, and loop in step.

const RATE = 22050
const BARS = 8
const hz = (note: number): number => 440 * 2 ** ((note - 69) / 12)

// Steps above a layer's own note, a bar each: one row for minor layers, one for major ones.
// From there every layer goes its own way: key, pace, the voice of the tune, and its order.
const MINOR = [[0, 7, 12, 15], [0, 7, 10, 15], [5, 9, 12, 17], [-2, 5, 10, 14], [0, 7, 12, 15], [3, 7, 10, 15], [5, 9, 12, 17], [7, 10, 14, 19]]
const MAJOR = [[0, 7, 12, 16], [-3, 4, 9, 12], [5, 12, 17, 21], [7, 11, 14, 19], [0, 7, 12, 16], [4, 7, 11, 16], [5, 9, 12, 17], [7, 14, 17, 19]]
const TUNES = [
  [0, -1, 2, -1, 3, 2, -1, 1, 0, -1, 3, -1, 2, -1, 1, -1],
  [0, 1, 2, 3, -1, 2, 1, -1, 3, -1, 2, -1, 1, 2, -1, -1],
  [3, -1, -1, 2, -1, -1, 1, -1, 0, -1, 1, -1, 2, -1, 3, -1],
  [0, -1, 0, 2, -1, 3, -1, 2, 1, -1, 1, 3, -1, 2, -1, -1],
]

function pluck(ctx: OfflineAudioContext, at: number, note: number, volume: number, length: number, type: OscillatorType, bright: number): void {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0008, at + length)
  gain.connect(ctx.destination)
  for (const [k, v] of [[1, 1], [bright, 0.22]]) {
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = hz(note) * k
    const g = ctx.createGain()
    g.gain.value = v
    o.connect(g).connect(gain)
    o.start(at)
    o.stop(at + length)
  }
}
function hit(ctx: OfflineAudioContext, noise: AudioBuffer, at: number, volume: number, length: number, type: BiquadFilterType, frequency: number): void {
  const s = ctx.createBufferSource()
  s.buffer = noise
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  const g = ctx.createGain()
  g.gain.setValueAtTime(volume, at)
  g.gain.exponentialRampToValueAtTime(0.0008, at + length)
  s.connect(f).connect(g).connect(ctx.destination)
  s.start(at, (at * 0.37) % 0.5, length)
}
function drum(ctx: OfflineAudioContext, at: number, volume: number): void {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.frequency.setValueAtTime(130, at)
  o.frequency.exponentialRampToValueAtTime(46, at + 0.13)
  g.gain.setValueAtTime(volume, at)
  g.gain.exponentialRampToValueAtTime(0.0008, at + 0.3)
  o.connect(g).connect(ctx.destination)
  o.start(at)
  o.stop(at + 0.32)
}

async function render(part: 'calm' | 'rush', { index, music }: LayerLook): Promise<AudioBuffer> {
  const BEAT = 60 / music.pace
  const LENGTH = BARS * 4 * BEAT
  const TUNE = TUNES[index % TUNES.length]
  const rows = music.minor ? MINOR : MAJOR
  const ctx = new OfflineAudioContext(1, Math.round(LENGTH * RATE), RATE)
  const noise = ctx.createBuffer(1, RATE, RATE)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  for (let bar = 0; bar < BARS; bar++) {
    const chord = rows[(bar * (index % 3 === 2 ? 3 : 1)) % BARS].map((n) => n + music.root)
    const t0 = bar * 4 * BEAT
    if (part === 'calm') {
      for (const [beat, k] of [[0, 0], [1.5, 1], [2.5, 0], [3.5, 1]]) pluck(ctx, t0 + beat * BEAT, chord[k] - 12, 0.34, 0.55, 'triangle', 2)
      TUNE.forEach((k, i) => {
        if (k < 0 || (bar % 2 && i > 11)) return
        pluck(ctx, t0 + (i / 4) * BEAT, chord[k] + 12, (music.voice === 'sine' || music.voice === 'triangle' ? 0.17 : 0.07) + (i % 4 ? 0 : 0.05), 0.42, index ? music.voice : 'sine', 3.93)
      })
      if (bar % 4 === 3) pluck(ctx, t0 + 3.5 * BEAT, chord[3] + 24, 0.08, 0.9, 'sine', 2.76)
    } else {
      for (let i = 0; i < 8; i++) {
        if (i % 4 === 0 || (bar % 2 && i === 3) || i === 6) drum(ctx, t0 + (i / 2) * BEAT, i ? 0.42 : 0.55)
        if (i % 4 === 2) hit(ctx, noise, t0 + (i / 2) * BEAT, 0.32, 0.13, 'bandpass', 1700)
      }
      for (let i = 0; i < 16; i++) {
        hit(ctx, noise, t0 + (i / 4) * BEAT, i % 4 === 2 ? 0.12 : 0.055, 0.045, 'highpass', 6500)
        pluck(ctx, t0 + (i / 4) * BEAT, chord[(i * 3 + bar) % 4] + 24, 0.055, 0.2, 'triangle', 2)
      }
      for (const beat of [0, 0.75, 1.5, 2.5, 3.25]) pluck(ctx, t0 + beat * BEAT, chord[0] - 12, 0.2, 0.3, 'sawtooth', 2)
    }
  }
  const buffer = await ctx.startRendering()
  // Many notes at once can go over the top: turned down as a whole.
  const d = buffer.getChannelData(0)
  let top = 0
  for (let i = 0; i < d.length; i++) top = Math.max(top, Math.abs(d[i]))
  if (top > 0.8) for (let i = 0; i < d.length; i++) d[i] *= 0.8 / top
  return buffer
}

export class HoleMusic {
  private ctx: AudioContext | null = null
  private wind: { gain: GainNode; source: AudioBufferSourceNode } | null = null
  private calm: GainNode | null = null
  private rush: GainNode | null = null
  private wait = 0
  private look: LayerLook | null = null
  private playing: AudioBufferSourceNode[] = []
  private out: GainNode | null = null
  private at = 0 // which request is the newest

  constructor(private audio: HubAudio) {
    audio.onStart = (ctx, out) => void this.start(ctx, out)
  }

  private loop(buffer: AudioBuffer, out: GainNode, at: number): { gain: GainNode; source: AudioBufferSourceNode } {
    const source = this.ctx!.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = this.ctx!.createGain()
    gain.gain.value = 0
    source.connect(gain).connect(out)
    source.start(at)
    return { gain, source }
  }

  private async start(ctx: AudioContext, out: GainNode): Promise<void> {
    this.ctx = ctx
    const n = RATE * 4
    const buffer = ctx.createBuffer(1, n, RATE)
    const d = buffer.getChannelData(0)
    let [a, b] = [0, 0]
    for (let i = 0; i < n; i++) {
      a += (Math.random() * 2 - 1 - a) * 0.16
      b += (a - b) * 0.3
      d[i] = b * 1.6 * Math.min(1, i / 900, (n - i) / 900) // fades hide the seam
    }
    this.wind = this.loop(buffer, out, 0)
    this.out = out
    if (this.look) void this.play(this.look)
  }

  // Another layer, another tune. Calculated off the main thread, then swapped in.
  async play(look: LayerLook): Promise<void> {
    this.look = look
    const { ctx, out } = this
    if (!ctx || !out) return
    const mine = ++this.at
    const [calm, rush] = await Promise.all([render('calm', look), render('rush', look)])
    if (mine !== this.at) return
    for (const old of this.playing.splice(0)) old.stop(ctx.currentTime + 0.05)
    const at = ctx.currentTime + 0.05
    const tunes = this.audio.music ?? out
    const [a, b] = [this.loop(calm, tunes, at), this.loop(rush, tunes, at)]
    this.calm = a.gain
    this.rush = b.gain
    this.playing.push(a.source, b.source)
  }

  // inside 0..1 = how much the player is in the shaft, speed m/s, heat 0..1 = combo.
  update(dt: number, inside: number, speed: number, heat: number): void {
    this.wait -= dt
    if (!this.ctx || this.wait > 0) return
    this.wait = 0.08
    const now = this.ctx.currentTime
    const v = Math.min(1, speed / 34)
    this.wind?.gain.gain.setTargetAtTime(inside * v * v * 0.95, now, 0.12)
    this.wind?.source.playbackRate.setTargetAtTime(0.55 + v * 1.15, now, 0.15)
    this.calm?.gain.setTargetAtTime(inside * 0.42, now, 0.5)
    this.rush?.gain.setTargetAtTime(inside * Math.min(1, heat * 0.75 + Math.max(0, v - 0.5) * 0.9) * 0.42, now, 0.35)
    this.audio.ambience?.gain.setTargetAtTime(0.22 * (1 - inside * 0.9), now, 0.5)
  }
}
