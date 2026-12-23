// Boxity emotes and walks (docs.bloxity.io). Both are clips for the standard player.glb rig:
// { len, loop, tracks: { bone: [[time, xDeg, yDeg, zDeg], ...] } }, degree deltas over the bind
// pose (euler XYZ, right-multiplied onto the bone's bind quaternion), smoothstep between keys.
// A ClipPlayer blends one over whatever the animator posed. Create it before the animator runs,
// while the rig is still in its bind pose.
import { Euler, Quaternion } from 'three'
import { environment } from '../bloxity.js'

const BLEND = 0.1
const DEG = Math.PI / 180
const BONES = ['Rig1', 'Spine1', 'Spine2', 'Neck_Offset', 'Neck1', 'ArmR_Offset', 'ArmR1', 'ArmR2', 'ArmL_Offset', 'ArmL1', 'ArmL2', 'LegR_Offset', 'LegR1', 'LegR2', 'LegL_Offset', 'LegL1', 'LegL2']

let catalogue = null
let loading = null

// The emote catalogue (id -> clip), fetched once.
export function loadEmotes() {
  if (catalogue) return Promise.resolve(catalogue)
  const api = environment()?.apiUrl || 'https://api.bloxity.io'
  loading ||= fetch(`${String(api).replace(/\/$/, '')}/v1/avatar/emotes`)
    .then((r) => r.json())
    .then((body) => (catalogue = new Map((body?.emotes ?? []).filter((e) => e?.clip?.tracks).map((e) => [e.id, e.clip]))))
    .catch(() => {
      loading = null
      return new Map()
    })
  return loading
}

function sample(keys, t) {
  if (!Array.isArray(keys) || !keys.length) return null
  if (t <= keys[0][0]) return keys[0]
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]
    const b = keys[i]
    if (t <= b[0]) {
      let s = (t - a[0]) / (b[0] - a[0] || 1)
      s = s * s * (3 - 2 * s)
      return [t, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s, a[3] + (b[3] - a[3]) * s]
    }
  }
  return keys[keys.length - 1]
}

const euler = new Euler()
const delta = new Quaternion()
const target = new Quaternion()

export class ClipPlayer {
  constructor(root) {
    this.nodes = root?.nodes ?? {}
    this.bind = new Map()
    for (const name of BONES) if (this.nodes[name]) this.bind.set(name, this.nodes[name].quaternion.clone())
    this.clip = null
    this.t = 0
    this.w = 0
    this.stopping = false
  }
  get playing() {
    return !!this.clip && !this.stopping
  }
  play(clip) {
    if (!(clip?.len > 0) || !clip.tracks) return
    if (this.clip !== clip) this.t = 0
    this.clip = clip
    this.stopping = false
  }
  stop() {
    if (this.clip) this.stopping = true
  }
  // After the animator has posed the bones. rate = playback speed (walks follow the ground speed).
  update(dt, rate = 1) {
    const c = this.clip
    if (!c) return
    this.t += dt * rate
    this.w = Math.max(0, Math.min(1, this.w + (this.stopping ? -dt : dt) / BLEND))
    if (!c.loop && this.t >= c.len) this.stopping = true
    if (this.stopping && this.w <= 0) return void (this.clip = null)
    const time = c.loop ? this.t % c.len : Math.min(this.t, c.len)
    for (const [bone, keys] of Object.entries(c.tracks)) {
      const node = this.nodes[bone]
      const bind = this.bind.get(bone)
      const v = node && bind && sample(keys, time)
      if (!v) continue
      delta.setFromEuler(euler.set(v[1] * DEG, v[2] * DEG, v[3] * DEG, 'XYZ'))
      node.quaternion.slerp(target.copy(bind).multiply(delta), this.w)
    }
  }
}
