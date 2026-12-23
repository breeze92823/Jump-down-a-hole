import type { Rarity } from './state'

// All sound is synthesised once into small buffers and then replayed with a
// slightly different pitch each time. How it stays clean however much happens at
// once: every sound is levelled instead of clipped, the number of voices and the
// repeats of one sound are limited, pitch never goes past what the output can
// carry, and everything runs through a low-pass and a limiter (outputChain).
type HoleSound = 'smash' | 'smashBig' | 'splinters' | 'crumble' | 'leaves' | 'bounce' | 'sap' | 'coin' | 'ring' | 'near' | 'perfect' | 'hurt' | 'squish' | 'vine' | 'discover' | 'growl' | 'tick'
export type SoundId = 'stepGrass' | 'stepGravel' | 'stepWood' | 'select' | 'click' | 'deny' | 'jump' | 'land' | 'place' | 'wobble' | 'crack' | 'hatch' | 'pet' | 'clank' | 'heave' | 'rep' | 'upgrade' | 'goal' | 'cash' | 'whoosh' | 'knockout' | HoleSound | Rarity

const RATE = 22050
const VOICES = { Low: 9, Medium: 14, High: 20, Ultra: 22 } // at once, by quality tier
const SAME = 4 // of one sound at once...
const APART = 0.035 // ...and s between two starts of it
const PITCH = [0.4, 2] as const // beyond it, overtones fold back as noise
const PEAK = 0.85
const SMOOTH = 0.72 // one-pole low-pass on every sound: takes the sting out of noise
const TAU = Math.PI * 2
const MUTE_KEY = 'hub.muted'

const noise = (): number => Math.random() * 2 - 1
const decay = (t: number, rate: number): number => Math.exp(-t * rate) * Math.min(1, t * 400)

// Noise through a one-pole low-pass, restarted per sound.
function lowNoise(cut: number): () => number {
  let y = 0
  return () => (y += (noise() - y) * cut)
}
function step(cut: number, rate: number, body: number): (t: number) => number {
  const n = lowNoise(cut)
  return (t) => n() * decay(t, rate) * 1.4 + Math.sin(TAU * 95 * t) * decay(t, 45) * body
}
// Falling or rising tone whose pitch eases from f0 to f1.
function sweep(f0: number, f1: number, rate: number): (t: number) => number {
  let phase = 0
  return (t) => {
    phase += (TAU * (f1 + (f0 - f1) * Math.exp(-t * rate))) / RATE
    return Math.sin(phase)
  }
}
const bell = (t: number, f: number, rate: number): number => (t < 0 ? 0 : (Math.sin(TAU * f * t) + 0.45 * Math.sin(TAU * f * 2.01 * t) + 0.2 * Math.sin(TAU * f * 3.9 * t)) * decay(t, rate))
const melody = (t: number, notes: number[], gap: number, rate: number): number => notes.reduce((sum, f, i) => sum + bell(t - i * gap, f, rate), 0) * 0.3

type Recipe = [seconds: number, make: () => (t: number) => number]
const RECIPES: Record<SoundId, Recipe> = {
  stepGrass: [0.14, () => step(0.35, 34, 0.12)],
  stepGravel: [0.16, () => step(0.75, 30, 0.1)],
  stepWood: [0.16, () => step(0.12, 38, 0.75)],
  select: [0.12, () => ((s) => (t) => s(t) * decay(t, 32) * 0.7)(sweep(520, 860, 40))],
  click: [0.07, () => (t) => Math.sin(TAU * 1100 * t) * decay(t, 80) * 0.6],
  deny: [0.24, () => (t) => (Math.sin(TAU * (t < 0.1 ? 210 : 165) * t) > 0 ? 0.3 : -0.3) * decay(t % 0.1, 22)],
  jump: [0.2, () => ((s) => (t) => s(t) * decay(t, 15) * 0.4)(sweep(230, 480, 14))],
  land: [0.2, () => step(0.2, 24, 0.9)],
  place: [0.35, () => ((s, n) => (t) => s(t) * decay(t, 13) * 0.9 + n() * decay(t, 32) * 1.4)(sweep(260, 82, 22), lowNoise(0.3))],
  wobble: [0.16, () => ((s) => (t) => s(t) * decay(t, 24) * 0.55)(sweep(340, 210, 24))],
  crack: [0.22, () => (t) => noise() * (decay(t, 85) + decay(Math.max(0, t - 0.05), 95) * 0.7 * (t > 0.05 ? 1 : 0) + (t > 0.1 ? decay(t - 0.1, 70) * 0.5 : 0))],
  hatch: [0.8, () => ((s, n) => (t) => s(t) * decay(t, 8) * 0.8 + noise() * decay(t, 26) * 0.7 + n() * decay(t, 5) * 0.8)(sweep(620, 60, 11), lowNoise(0.15))],
  pet: [0.3, () => ((a) => (t) => a(t) * decay(t % 0.13, 14) * 0.5)(sweep(620, 1150, 9))],
  clank: [0.5, () => (t) => (bell(t, 830, 13) + bell(t, 1370, 17) * 0.7 + bell(t, 2210, 24) * 0.5) * 0.35 + noise() * decay(t, 90) * 0.4],
  heave: [0.28, () => ((s, n) => (t) => (s(t) * 0.35 + n() * 0.9) * Math.sin(Math.min(1, t / 0.28) * Math.PI))(sweep(120, 210, 9), lowNoise(0.25))],
  rep: [0.35, () => (t) => bell(t, 880, 12) * 0.35 + bell(t - 0.06, 1320, 11) * 0.35],
  upgrade: [1.3, () => (t) => melody(t, [392, 523, 659, 784, 1047], 0.08, 4)],
  goal: [0.7, () => (t) => melody(t, [659, 988], 0.11, 6)],
  cash: [0.6, () => (t) => melody(t, [1568, 2093, 1760, 2349], 0.06, 14)],
  whoosh: [1.1, () => ((n) => (t) => n() * Math.sin(Math.min(1, t / 1.1) * Math.PI) * 2.2)(lowNoise(0.12))],
  knockout: [0.9, () => ((s, n) => (t) => s(t) * decay(t, 4) * 0.7 + n() * decay(t, 14) * 1.6)(sweep(420, 55, 5), lowNoise(0.2))],
  smash: [0.5, () => ((s, n) => (t) => (noise() * (decay(t, 60) + (t > 0.03 ? decay(t - 0.03, 45) * 0.6 : 0)) + n() * decay(t, 13) * 2 + s(t) * decay(t, 17) * 0.9) * 0.8)(sweep(230, 70, 26), lowNoise(0.22))],
  smashBig: [0.95, () => ((s, n, m) => (t) => noise() * (decay(t, 40) * 0.8 + (t > 0.06 ? decay(t - 0.06, 26) * 0.5 : 0) + (t > 0.17 ? decay(t - 0.17, 32) * 0.3 : 0)) + n() * decay(t, 6) * 1.7 + m() * decay(t, 9) * 0.9 + s(t) * decay(t, 9) * 1.1)(sweep(180, 42, 13), lowNoise(0.08), lowNoise(0.4))],
  splinters: [0.5, () => { const ticks = Array.from({ length: 13 }, () => [0.02 + Math.random() * 0.4, 900 + Math.random() * 1900]); return (t) => ticks.reduce((v, [at, f]) => v + (t > at ? Math.sin(TAU * f * (t - at)) * decay(t - at, 110) * 0.35 : 0), 0) }],
  crumble: [0.7, () => ((n) => (t) => n() * (0.55 + 0.45 * Math.sin(t * 61) * Math.sin(t * 23)) * decay(t, 5) * 2.4)(lowNoise(0.3))],
  leaves: [0.45, () => ((n) => (t) => (noise() - n()) * decay(t, 9) * 0.28 * (0.6 + 0.4 * Math.sin(t * 90)))(lowNoise(0.5))],
  bounce: [0.55, () => ((s) => (t) => s(t) * decay(t, 6) * 0.8)(sweep(150, 520, 9))],
  sap: [0.45, () => ((s, n) => (t) => s(t) * (0.6 + 0.4 * Math.sin(t * 95)) * decay(t, 8) * 0.7 + n() * decay(t, 14))(sweep(300, 95, 9), lowNoise(0.1))],
  coin: [0.28, () => (t) => bell(t, 1319, 16) * 0.3 + bell(t - 0.035, 1976, 15) * 0.26],
  ring: [0.75, () => (t) => melody(t, [784, 1175, 1568], 0.045, 7)],
  near: [0.34, () => ((n) => (t) => (noise() * 0.4 - n()) * Math.sin(Math.min(1, t / 0.34) * Math.PI) ** 2 * 0.75)(lowNoise(0.35))],
  perfect: [1.5, () => ((s) => (t) => s(t) * decay(t, 9) * 0.7 + melody(t, [523, 784, 1047, 1319, 1568], 0.055, 3.6))(sweep(140, 50, 14))],
  hurt: [0.4, () => ((s, n) => (t) => (s(t) > 0 ? 0.35 : -0.35) * decay(t, 11) + n() * decay(t, 16) * 1.3)(sweep(330, 90, 12), lowNoise(0.4))],
  squish: [0.35, () => ((s, n) => (t) => s(t) * decay(t, 12) * 0.7 + n() * decay(t, 20) * 1.4)(sweep(720, 130, 20), lowNoise(0.25))],
  vine: [0.6, () => ((s, n) => (t) => s(t) * decay(t, 7) * 0.35 + (noise() - n()) * decay(t, 7) * 0.2)(sweep(210, 620, 5), lowNoise(0.5))],
  discover: [2.1, () => (t) => melody(t, [440, 554, 659, 880, 1109, 1319], 0.13, 2.4)],
  growl: [2.2, () => ((n) => (t) => (Math.sin(TAU * (46 + 5 * Math.sin(t * 5)) * t) * 0.8 + n() * 2.2) * (0.6 + 0.4 * Math.sin(t * 43)) * Math.sin(Math.min(1, t / 2.2) * Math.PI))(lowNoise(0.05))],
  tick: [0.05, () => (t) => Math.sin(TAU * 1650 * t) * decay(t, 110) * 0.5],
  Uncommon: [1, () => (t) => melody(t, [523, 659, 784, 988], 0.1, 6)],
  Epic: [2, () => (t) => melody(t, [523, 659, 784, 1047, 1319], 0.12, 3.4)],
  Mythic: [2.4, () => (t) => melody(t, [523, 784, 1047, 1568, 2093], 0.13, 3)],
  Secret: [2.4, () => (t) => melody(t, [440, 659, 880, 1319, 1760], 0.15, 3)],
  Common: [0.9, () => (t) => melody(t, [523, 659, 784], 0.1, 6)],
  Rare: [1.5, () => (t) => melody(t, [587, 740, 880, 1175, 1480], 0.1, 4.5)],
  Legendary: [2.9, () => (t) => melody(t, [523, 659, 784, 1047, 1319, 1568, 2093], 0.12, 2.6) + (t > 0.84 ? melody(t - 0.84, [523, 659, 784, 1047], 0, 1.7) * 0.8 : 0)],
}

// Everything goes through here on its way out: no shrill highs, no clipping.
export function outputChain(ctx: BaseAudioContext): { input: GainNode } {
  const input = ctx.createGain()
  const soft = ctx.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.value = Math.min(8500, ctx.sampleRate * 0.42)
  soft.Q.value = 0.5
  const limit = ctx.createDynamicsCompressor()
  limit.threshold.value = -14
  limit.knee.value = 10
  limit.ratio.value = 16
  limit.attack.value = 0.002
  limit.release.value = 0.16
  const out = ctx.createGain()
  out.gain.value = 0.62 // browsers add make-up gain after a compressor
  // The last few peaks that slip past the limiter are rounded off, never cut.
  const round = ctx.createWaveShaper()
  const curve = new Float32Array(1025)
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / 512) - 1) * 1.15) * 0.93
  round.curve = curve
  input.connect(soft).connect(limit).connect(out).connect(round).connect(ctx.destination)
  return { input }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

const SLICE = 3 // ms of sound-making at a time

export class HubAudio {
  muted = readMuted()
  private volume = 0.8 // the portal's master_volume
  private musicVolume = 0.8
  private held = false // an ad break is running
  music: GainNode | null = null // the Hole's tunes go in here
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private buffers = new Map<SoundId, AudioBuffer>()
  private playing = 0
  private voices = VOICES.Medium
  private same = new Map<SoundId, { n: number; last: number }>()

  constructor() {
    void this.prepare()
    // Browsers only allow sound after a gesture (and iOS can suspend it again later).
    const wake = (): void => this.wake()
    window.addEventListener('pointerdown', wake, { capture: true })
    window.addEventListener('keydown', wake, { capture: true })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend()
      else void this.ctx?.resume()
    })
  }

  private wake(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
      return
    }
    try {
      // A little more buffer: a busy phone then drops frames, not sound.
      this.ctx = new AudioContext({ latencyHint: this.voices <= VOICES.Low ? 'playback' : 'balanced' })
      this.master = this.ctx.createGain()
      this.master.gain.value = this.level()
      this.master.connect(outputChain(this.ctx).input)
      this.music = this.ctx.createGain()
      this.music.gain.value = this.musicVolume / 0.8
      this.music.connect(this.master)
      this.startAmbience()
      this.onStart?.(this.ctx, this.master)
    } catch (err) {
      console.warn('[audio] unavailable', err)
    }
  }

  // Every sound is calculated from the page's start on, a few ms at a time between
  // frames. Doing it on the first tap froze the game for over half a second.
  private async prepare(): Promise<void> {
    if (typeof AudioBuffer === 'undefined') return
    try {
      for (const id of Object.keys(RECIPES) as SoundId[]) this.buffers.set(id, await this.render(...RECIPES[id]))
      this.wind = await this.makeWind()
      this.startAmbience()
    } catch (err) {
      console.warn('[audio] unavailable', err)
    }
  }

  private async render(seconds: number, make: () => (t: number) => number): Promise<AudioBuffer> {
    const n = Math.floor(seconds * RATE)
    const buffer = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: RATE })
    const out = buffer.getChannelData(0)
    const f = make()
    let until = performance.now() + SLICE
    let low = 0
    let top = 0
    for (let i = 0; i < n; i++) {
      low += (f(i / RATE) - low) * SMOOTH
      out[i] = low * Math.min(1, i / 24, (n - i) / 260)
      top = Math.max(top, Math.abs(out[i]))
      if (i % 256 === 0 && performance.now() > until) {
        await new Promise((r) => setTimeout(r, 12))
        until = performance.now() + SLICE
      }
    }
    // Too loud = turned down as a whole; its shape stays.
    if (top > PEAK) for (let i = 0; i < n; i++) out[i] *= PEAK / top
    return buffer
  }

  // Soft wind with a few birds, looped.
  ambience: GainNode | null = null
  // For sounds that run on (hole/music.ts): called once, when sound is allowed.
  onStart: ((ctx: AudioContext, out: GainNode) => void) | null = null
  private wind: AudioBuffer | null = null
  private makeWind(): Promise<AudioBuffer> {
    const seconds = 14
    const wind = lowNoise(0.02)
    const calls = Array.from({ length: 9 }, (_, i) => ({ at: 0.8 + i * 1.4 + Math.random() * 0.6, f: 2300 + Math.random() * 1500, n: 2 + (i % 3) }))
    return this.render(seconds, () => (t) => {
      let v = wind() * (1.1 + 0.5 * Math.sin((t / seconds) * TAU))
      for (const c of calls) {
        const k = t - c.at
        if (k < 0 || k > c.n * 0.13) continue
        const q = k % 0.13
        v += Math.sin(TAU * (c.f + 900 * Math.sin(q * 40)) * q) * Math.sin((Math.min(q, 0.1) / 0.1) * Math.PI) * 0.09
      }
      return v
    })
  }
  // Runs twice: when sound is allowed and when the wind is ready. The later one starts it.
  private startAmbience(): void {
    if (!this.ctx || !this.wind || this.ambience) return
    const source = this.ctx.createBufferSource()
    source.buffer = this.wind
    source.loop = true
    const gain = this.ctx.createGain()
    gain.gain.value = 0.22
    source.connect(gain).connect(this.master!)
    source.start()
    this.ambience = gain
  }

  // Weak devices get fewer voices (quality.ts decides from the measured frame rate).
  setTier(tier: keyof typeof VOICES): void {
    this.voices = VOICES[tier]
  }

  play(id: SoundId, volume = 1, pitch = 1, spread = 0.08): void {
    const buffer = this.buffers.get(id)
    if (!buffer || !this.ctx || !this.master || this.muted || this.ctx.state !== 'running' || volume < 0.02) return
    let same = this.same.get(id)
    if (!same) this.same.set(id, (same = { n: 0, last: -1 }))
    const now = this.ctx.currentTime
    if (this.playing >= this.voices || same.n >= SAME || now - same.last < APART) return
    same.last = now
    same.n++
    // Several of the same add up; each new one is a little quieter.
    volume *= 1 / Math.sqrt(same.n)
    const mine = same
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = Math.min(PITCH[1], Math.max(PITCH[0], pitch * (1 + (Math.random() * 2 - 1) * spread)))
    const gain = this.ctx.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(this.master)
    this.playing++
    source.onended = () => {
      this.playing--
      mine.n--
      gain.disconnect()
    }
    source.start()
  }

  toggleMute(): boolean {
    this.muted = !this.muted
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0')
    } catch {
      // Storage can be blocked in an embedded frame.
    }
    this.apply()
    return this.muted
  }

  private level(): number {
    return this.muted || this.held ? 0 : 0.7 * (this.volume / 0.8)
  }
  private apply(): void {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.03)
  }
  setVolume(v: number): void {
    this.volume = v
    this.apply()
  }
  setMusicVolume(v: number): void {
    this.musicVolume = v
    if (this.ctx && this.music) this.music.gain.setTargetAtTime(v / 0.8, this.ctx.currentTime, 0.03)
  }
  hold(on: boolean): void {
    this.held = on
    this.apply()
  }
}
