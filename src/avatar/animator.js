// Procedural locomotion animator, ported from Clean Leaves for Loot (itself from
// +1 Cut Grass Adventure's PlayerAnimator + LocomotionCycle). States idle / run /
// airborne / landing are blended through pose buffers; the walk and run are ONE
// cycle at two depths, its phase advancing with distance travelled so the feet
// stay planted at any speed. Writes only to bones and the avatar root's
// rotation / position.y (the player group owns world placement).
import { ANIM, PLAYER_DIMS } from '../config.js'
import { BONE_INDEX, PlayerRig, PoseBuffer } from './rig.js'

const TAU = Math.PI * 2
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const smoothstep = (e0, e1, v) => ease(clamp((v - e0) / (e1 - e0 || 1), 0, 1))
const kneeCurve = (phase) => {
  const raw = Math.sin(phase - Math.PI / 2.6)
  return raw > 0 ? raw * raw : 0
}

const L = ANIM.locomotion

export function makeAnimator(root) {
  if (!root) return null
  return new PlayerAnimator(root)
}

export function disposeAnimator(animator) {
  animator?.dispose()
}

class PlayerAnimator {
  constructor(root) {
    this.root = root
    this.rig = new PlayerRig(root)
    this.target = new PoseBuffer()
    this.from = new PoseBuffer()
    this.output = new PoseBuffer()
    this.scratch = new PoseBuffer()
    this.state = 'idle'
    this.stateTime = 0
    this.blendTime = 0
    this.blendDuration = 0
    this.phase = 0
    this.idleTime = 0
    this.airTime = 0
    this.bank = 0
    this.carrying = false // right arm held out
    this.carry = 0 // eased 0..1
    this.diving = false // falling down the Hole
    this.limp = false // out of health at the end of a dive
    this.steep = 0 // 1 = head-first, -1 = braking
    this.aim = 0 // eased steep
    this.tilt = 0 // eased 0..1 of the dive's forward tip
    this.spin = 0
    this.lift = null // { press 0..1, dip 0..1, strain 0..1 } while training (hub/gym.ts)
    this.time = 0
  }

  dispose() {
    this.rig.resetToBindPose()
    this.root.rotation.set(0, 0, 0)
    this.root.position.set(0, 0, 0)
  }

  // input: { grounded, speed, verticalVelocity, turn (-1..1) }
  update(dt, input) {
    if (!(dt > 0)) return
    this.stateTime += dt
    this.time += dt
    this.resolveState(dt, input)
    this.writePose(dt, input)
    this.blend(dt)
    this.carry += ((this.carrying ? 1 : 0) - this.carry) * (1 - Math.exp(-14 * dt))
    if (this.carry > 0.01) {
      this.scratch.copyFrom(this.output)
      for (const bone in ANIM.carry) {
        const at = BONE_INDEX[bone] * 3
        const pose = ANIM.carry[bone]
        const r = this.scratch.rotations
        r[at] = lerp(r[at], pose.x, this.carry)
        r[at + 1] = lerp(r[at + 1], 0, this.carry)
        r[at + 2] = lerp(r[at + 2], pose.z, this.carry)
      }
      this.rig.applyPose(this.scratch)
    } else this.rig.applyPose(this.output)
    this.applyVisual(dt, input)
  }

  resolveState(dt, input) {
    if (this.lift) {
      this.setState('train', ANIM.transitions.toTrain)
      return
    }
    if (this.diving) {
      this.setState('dive', ANIM.transitions.toDive)
      return
    }
    if (!input.grounded) {
      // Ignore the few frames of a step down a ledge; only a real drop is airborne.
      this.airTime += dt
      if (this.airTime > ANIM.airborneDelay) this.setState('airborne', ANIM.transitions.toAirborne)
      return
    }
    this.airTime = 0
    if (this.state === 'airborne' || this.state === 'dive') {
      this.setState('landing', ANIM.transitions.toLanding)
      return
    }
    if (this.state === 'landing' && this.stateTime < ANIM.landing.duration) return
    this.setState(input.speed < L.idleSpeed ? 'idle' : 'run', ANIM.transitions.toLocomotion)
  }

  setState(next, duration) {
    if (next === this.state) return
    this.from.copyFrom(this.output)
    this.state = next
    this.stateTime = 0
    this.blendTime = 0
    this.blendDuration = duration
  }

  writePose(dt, input) {
    const t = this.target
    switch (this.state) {
      case 'idle': {
        // Ease the stride back to a neutral standing phase.
        const goal = this.phase > Math.PI ? TAU : 0
        this.phase += (goal - this.phase) * (1 - Math.exp(-8 * dt))
        if (this.phase >= TAU - 1e-4) this.phase = 0
        this.idleTime += dt
        const breath = Math.sin(this.idleTime * ANIM.idle.breathFrequency * TAU)
        t.applyDefinition(ANIM.idle.basePose)
        t.add('Spine1', breath * ANIM.idle.breathAmount)
        t.add('Neck1', -breath * ANIM.idle.breathAmount * 0.6)
        t.bobY = breath * ANIM.idle.breathBob
        break
      }
      case 'run': {
        const frequency = clamp(input.speed / L.strideDistance, L.minFrequency, L.maxFrequency)
        this.phase = (this.phase + frequency * TAU * dt) % TAU
        this.writeLocomotion(t, input.speed)
        break
      }
      case 'airborne': {
        const rising = clamp(input.verticalVelocity / ANIM.airborne.velocityReference, -1, 1)
        t.applyDefinition(ANIM.airborne.fall)
        this.scratch.applyDefinition(ANIM.airborne.rise)
        t.lerpBetween(t, this.scratch, clamp(0.5 + rising * 0.5, 0, 1))
        t.bobY = 0
        break
      }
      case 'dive':
        this.writeDive(t)
        break
      case 'train':
        if (this.lift) this.writeLift(t, this.lift) // else hold the last pose until the next state
        break
      case 'landing': {
        const depth = 1 - ease(clamp(this.stateTime / ANIM.landing.duration, 0, 1))
        t.applyDefinition(ANIM.landing.pose, depth)
        t.bobY = ANIM.landing.bobY * depth
        break
      }
    }
  }

  writeDive(t) {
    const D = ANIM.dive
    t.applyDefinition(D.pose, this.limp ? 0.45 : 1)
    const w = this.time * D.frequency * TAU
    const f = D.flutter * (this.limp ? 0.3 : 1 - this.aim * 0.4)
    if (!this.limp && this.aim > 0.02) {
      // Head-first: arms back along the body, legs together.
      this.scratch.applyDefinition(D.dart)
      t.lerpBetween(t, this.scratch, this.aim)
    }
    t.add('ArmL1', Math.sin(w) * f, 0, Math.sin(w * 0.7 + 1) * f)
    t.add('ArmR1', Math.sin(w + 1.9) * f, 0, Math.sin(w * 0.7 + 2.4) * f)
    t.add('LegL1', Math.sin(w * 0.8 + 0.6) * f)
    t.add('LegR1', Math.sin(w * 0.8 + 3.1) * f)
    t.add('LegL2', Math.sin(w * 0.9) * f)
    t.add('LegR2', Math.sin(w * 0.9 + 2) * f)
    t.bobY = 0
  }

  writeLift(t, lift) {
    const T = ANIM.train
    t.applyDefinition(T.rack)
    this.scratch.applyDefinition(T.press)
    t.lerpBetween(t, this.scratch, lift.press)
    const a = T.dipAngle * lift.dip
    // Thigh forward, shin back by twice as much: the feet stay under the hips.
    t.add('LegL1', -a)
    t.add('LegR1', -a)
    t.add('LegL2', a * 2)
    t.add('LegR2', a * 2)
    t.add('Spine1', T.dipLean * lift.dip)
    t.add('Neck1', -T.dipLean * lift.dip)
    const shake = T.shake * lift.strain
    t.add('ArmL1', Math.sin(this.time * 61) * shake, 0, Math.sin(this.time * 47) * shake)
    t.add('ArmR1', Math.sin(this.time * 53 + 1) * shake, 0, Math.sin(this.time * 43 + 2) * shake)
    t.add('Spine1', Math.sin(this.time * 37) * shake * 0.4)
    t.bobY = -(1 - Math.cos(a)) * PLAYER_DIMS.height * 0.375 // legs are 2.4 of the rig's 6.4 units
  }

  // One cycle at two depths (walk -> run), derived from actual speed.
  writeLocomotion(out, speed) {
    const run = smoothstep(L.walkSpeed, L.runSpeed, speed)
    const sprint = smoothstep(L.runSpeed, L.sprintSpeed, speed) * 0.4
    const depth = (d) => lerp(lerp(d.walk, d.run, run), d.sprint, sprint)
    const phase = this.phase
    const swing = Math.sin(phase)
    const opposite = -swing
    const hip = depth(L.hipSwing)
    const knee = depth(L.kneeBend)
    const arm = depth(L.armSwing)
    const elbow = depth(L.elbowBend)
    const twist = depth(L.torsoTwist)
    const lean = depth(L.torsoLean)
    const headTwist = depth(L.headCounterTwist)
    const roll = depth(L.torsoRoll)
    const bob = depth(L.bob)

    out.reset()
    // Thighs half a cycle apart; the stride is pushed back more than forward at speed.
    const back = 1 + sprint * 0.35
    out.set('LegL1', hip * (swing > 0 ? swing : swing * back))
    out.set('LegR1', hip * (opposite > 0 ? opposite : opposite * back))
    out.set('LegL2', knee * kneeCurve(phase))
    out.set('LegR2', knee * kneeCurve(phase + Math.PI))
    // Arms counter-swing against the leg on the same side.
    out.set('ArmL1', arm * opposite - sprint * 0.25, 0, sprint * 0.12)
    out.set('ArmR1', arm * swing - sprint * 0.25, 0, -sprint * 0.12)
    out.set('ArmL2', elbow + elbow * 0.35 * Math.max(0, opposite))
    out.set('ArmR2', elbow + elbow * 0.35 * Math.max(0, swing))
    // Torso leans in, twists with the stride and rolls on the footfall.
    out.set('Spine1', lean, twist * opposite, roll * Math.sin(phase * 2))
    out.set('Spine2', lean * 0.4, twist * 0.5 * opposite, 0)
    out.set('Neck1', -lean * 0.7, headTwist * swing, 0)
    out.bobY = -bob * Math.cos(phase * 2)
  }

  blend(dt) {
    if (this.blendDuration > 0) {
      this.blendTime += dt
      const t = clamp(this.blendTime / this.blendDuration, 0, 1)
      this.output.lerpBetween(this.from, this.target, ease(t))
      if (t >= 1) this.blendDuration = 0
    } else {
      this.output.copyFrom(this.target)
    }
  }

  applyVisual(dt, input) {
    const wantBank = this.state === 'run' ? -input.turn * L.bankAngle * 0.6 : 0
    this.bank += (wantBank - this.bank) * (1 - Math.exp(-L.bankRate * dt))
    this.tilt += ((this.state === 'dive' ? 1 : 0) - this.tilt) * (1 - Math.exp(-ANIM.dive.ease * dt))
    this.spin = this.limp ? this.spin + dt * 5 : 0
    this.aim += (this.steep - this.aim) * (1 - Math.exp(-7 * dt))
    const pitch = this.tilt * (ANIM.dive.pitch + this.aim * (this.aim > 0 ? ANIM.dive.nose : ANIM.dive.flare))
    this.root.rotation.set(pitch, 0, this.bank + this.spin + (this.state === 'dive' ? Math.sin(this.time * 2.3) * 0.12 * this.tilt : 0))
    // Tip about the middle of the body rather than the feet.
    const middle = PLAYER_DIMS.height * 0.5
    this.root.position.set(0, this.output.bobY + middle * (1 - Math.cos(pitch)), -middle * Math.sin(pitch))
  }
}
