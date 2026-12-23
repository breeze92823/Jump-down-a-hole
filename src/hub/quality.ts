import { COARSE_POINTER, graphicsPreset } from '../config.js'

// Picks Low / Medium / High for the device, then trades quality for speed from
// measured frame times. Things are given up in a fixed order: resolution,
// shadows, post-processing, particles. Layout, models and colours never change.
export type Tier = 'Low' | 'Medium' | 'High' | 'Ultra'
export type Settings = ReturnType<typeof graphicsPreset>

type Step = (s: Settings) => Settings
const STEPS: Step[] = [
  (s) => ({ ...s, dpr: s.dpr * 0.85 }),
  (s) => ({ ...s, dpr: s.dpr * 0.82 }),
  (s) => ({ ...s, dpr: s.dpr * 0.8 }),
  (s) => ({ ...s, shadows: false }),
  (s) => ({ ...s, bloom: false }),
  (s) => ({ ...s, particles: s.particles * 0.6 }),
  (s) => ({ ...s, particles: s.particles * 0.5 }),
]
// A step only counts if it changes something on this preset.
const matters = (a: Settings, b: Settings): boolean => a.dpr !== b.dpr || a.shadows !== b.shadows || a.bloom !== b.bloom || a.particles !== b.particles

const WINDOW = 1.5 // s per measurement
const SLOW = 52 // average FPS below this gives something up
const FAST = 58 // and above this, for long enough, takes it back

export function deviceTier(gpu = ''): Tier {
  const cores = navigator.hardwareConcurrency || 4
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? (COARSE_POINTER ? 4 : 8)
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) return 'Low'
  if (COARSE_POINTER) return cores <= 4 || memory <= 3 ? 'Low' : 'Medium'
  if (cores <= 2 || memory <= 2) return 'Low'
  if (cores <= 4 || memory <= 4 || /intel|iris|uhd|mali|adreno/i.test(gpu)) return 'Medium'
  return 'High'
}

export class Quality {
  fps = 60
  level = 0
  tier: Tier
  private base: Settings
  private time = 0
  private frames = 0
  private good = 0
  private slow = 0 // slow measurements in a row; one alone is just a hitch
  private patience = 12 // s of good frames before going back up; doubles after each relapse
  private settle = 3 // s ignored after start-up or a change

  constructor(private device: Tier, private apply: (s: Settings) => void) {
    this.tier = device
    this.base = graphicsPreset(device)
  }

  // The portal's graphics setting. It reports High by default, so High means
  // "whatever suits the device"; Low, Medium and Ultra are the player's choice.
  setPreference(name: Tier): void {
    this.tier = name === 'High' ? this.device : name === 'Medium' && this.device === 'Low' ? 'Low' : name
    this.base = graphicsPreset(this.tier)
    this.level = 0
    this.settle = 3
    this.apply(this.current())
  }

  current(): Settings {
    let s = this.base
    for (let i = 0; i < this.level; i++) s = STEPS[i](s)
    return s
  }

  private change(by: 1 | -1): void {
    const before = this.current()
    let level = this.level
    do {
      level += by
      if (level < 0 || level > STEPS.length) return
      this.level = level
    } while (!matters(before, this.current()))
    this.settle = 1
    this.apply(this.current())
  }

  // Real, unclamped frame time in seconds.
  frame(dt: number): void {
    if (dt > 0.4 || document.hidden) {
      this.settle = 1 // tab switch or a one-off stall, not a slow device
      this.time = this.frames = 0
      return
    }
    this.time += dt
    this.frames++
    if (this.time < WINDOW) return
    this.fps = this.frames / this.time
    const span = this.time
    this.time = this.frames = 0
    if (this.settle > 0) {
      this.settle -= span
      return
    }
    this.slow = this.fps < SLOW ? this.slow + 1 : 0
    if (this.slow >= 2) {
      this.slow = 0
      if (this.good < 0) this.patience = Math.min(240, this.patience * 2) // the last raise was too much
      this.good = 0
      this.change(1)
    } else if (this.fps > FAST && this.level > 0) {
      this.good = Math.max(0, this.good) + span
      if (this.good > this.patience) {
        this.good = -1
        this.change(-1)
      }
    } else this.good = Math.max(0, this.good)
  }
}
