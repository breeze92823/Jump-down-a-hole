import { inputState } from './input.js'
import { getYaw, syncYawToPlayer } from './camera.js'
import { isFirstPerson } from './modes.js'
import { PLAYER_GROUPS, RAPIER, alpha, onTick, world } from './physics.js'
import { PHYSICS, PLAYER_DIMS, SPAWN, SPAWN_FACING } from './config.js'

// The local player singleton, mutated in place. A kinematic Rapier capsule
// driven by Rapier's KinematicCharacterController: it slides along walls,
// autosteps small ledges, climbs slopes up to PHYSICS.maxSlope, snaps down
// steps and shoves dynamic bodies (crates, balls) with PHYSICS.pushMass.
// Gravity, jumping (with coyote time and a jump buffer) and acceleration are
// ours; collision resolution is Rapier's. Stepped once per physics tick.
export const player = {
  position: { x: 0, y: 0, z: 0 }, // capsule base (feet), at the latest tick
  renderPosition: { x: 0, y: 0, z: 0 }, // feet, interpolated for this frame
  velocity: { x: 0, y: 0, z: 0 },
  grounded: true,
  facing: SPAWN_FACING, // yaw the character model faces, radians
  dims: { ...PLAYER_DIMS },
  // Set by the Hole (hole/dive.ts) while the player is in it:
  //   fall(dt, wishX, wishZ, velocity)  moves the velocity while airborne
  //   touch(collider, normalY, speed)   what a contact does: 'stop', 'pass' (smashed) or 'bounce'
  //   walk, slide                       ground speed factor, downhill pull on slippery ground
  /** @type {any} */
  shaft: null,
  held: false, // true = the game places the player (gym, end of a dive): no input, no gravity
}

// Live events (the server's `events`) may turn these up for a while, in the Hub.
export const boost = { speed: 1, jump: 1 }

const HALF = PLAYER_DIMS.height / 2 // capsule centre above the feet
const prev = { x: 0, y: 0, z: 0 }
const desired = { x: 0, y: 0, z: 0 }
const contact = new RAPIER.CharacterCollision()
const passed = new Set() // colliders smashed during this tick
const notPassed = (c) => !passed.has(c.handle)
let body = null
let collider = null
let controller = null
let sinceGrounded = 0
let jumpQueued = 0 // s left on a buffered jump

export function createPlayerBody() {
  const r = PLAYER_DIMS.radius
  body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(SPAWN.x, SPAWN.y + HALF, SPAWN.z))
  collider = world.createCollider(RAPIER.ColliderDesc.capsule(HALF - r, r).setFriction(0).setCollisionGroups(PLAYER_GROUPS), body)

  controller = world.createCharacterController(0.02)
  controller.setUp({ x: 0, y: 1, z: 0 })
  controller.enableAutostep(PHYSICS.stepHeight, 0.15, false)
  controller.enableSnapToGround(PHYSICS.snapToGround)
  controller.setMaxSlopeClimbAngle((PHYSICS.maxSlope * Math.PI) / 180)
  controller.setMinSlopeSlideAngle(((PHYSICS.maxSlope + 5) * Math.PI) / 180)
  controller.setApplyImpulsesToDynamicBodies(true)
  controller.setCharacterMass(PHYSICS.pushMass)

  resetPlayer()
  onTick(step)
}

export function resetPlayer(spawn = SPAWN, facing = SPAWN_FACING) {
  player.position.x = prev.x = player.renderPosition.x = spawn.x
  player.position.y = prev.y = player.renderPosition.y = spawn.y
  player.position.z = prev.z = player.renderPosition.z = spawn.z
  player.velocity.x = player.velocity.y = player.velocity.z = 0
  player.held = false
  player.shaft = null
  player.grounded = true
  player.facing = facing
  body?.setTranslation({ x: spawn.x, y: spawn.y + HALF, z: spawn.z }, true)
  body?.setNextKinematicTranslation({ x: spawn.x, y: spawn.y + HALF, z: spawn.z })
}

// Moves a held player; the frame still interpolates between ticks.
export function place(x, y, z) {
  player.position.x = x
  player.position.y = y
  player.position.z = z
  body?.setNextKinematicTranslation({ x, y: y + HALF, z })
}

// Sets a player down somewhere else at once, free to move on. (place() is only for a held one:
// the next step starts from where the body really is.)
export function setDown(x, y, z) {
  player.position.x = prev.x = x
  player.position.y = prev.y = y
  player.position.z = prev.z = z
  player.velocity.x = player.velocity.y = player.velocity.z = 0
  player.grounded = false
  body?.setTranslation({ x, y: y + HALF, z }, true)
  body?.setNextKinematicTranslation({ x, y: y + HALF, z })
}

export function respawn() {
  resetPlayer()
  syncYawToPlayer()
}

const TAU = Math.PI * 2
// Turns angle `from` toward `to` by at most maxDelta, the short way round.
function rotateTowards(from, to, maxDelta) {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  if (Math.abs(diff) <= maxDelta) return to
  return (from + Math.sign(diff) * maxDelta) % TAU
}

// Moves the (x, z) velocity toward the target as one 2D vector so it curves
// straight instead of warping axis-by-axis.
function approach2D(v, targetX, targetZ, maxDelta) {
  const dx = targetX - v.x
  const dz = targetZ - v.z
  const dist = Math.hypot(dx, dz)
  if (dist <= maxDelta || dist === 0) {
    v.x = targetX
    v.z = targetZ
  } else {
    v.x += (dx / dist) * maxDelta
    v.z += (dz / dist) * maxDelta
  }
}

function step(dt) {
  prev.x = player.position.x
  prev.y = player.position.y
  prev.z = player.position.z
  if (player.held) {
    player.velocity.x = player.velocity.y = player.velocity.z = 0
    inputState.jump = false
    jumpQueued = 0
    return
  }

  // Camera-relative ground basis.
  const yaw = getYaw()
  const fwdX = -Math.sin(yaw)
  const fwdZ = -Math.cos(yaw)
  const rightX = Math.cos(yaw)
  const rightZ = -Math.sin(yaw)
  const mv = inputState.move
  const len = Math.hypot(mv.x, mv.z)
  const scale = len > 1 ? 1 / len : 1
  const wishX = (fwdX * mv.z + rightX * mv.x) * scale
  const wishZ = (fwdZ * mv.z + rightZ * mv.x) * scale
  const speed = (inputState.sprint ? PHYSICS.sprintSpeed : PHYSICS.walkSpeed) * (player.shaft ? 1 : boost.speed)

  const shaft = player.shaft
  if (!shaft || player.grounded) {
    const rate = !player.grounded ? PHYSICS.airAccel : len > 0.01 ? PHYSICS.accel : PHYSICS.decel
    const k = shaft ? shaft.walk : 1
    const slide = shaft?.slide // slippery ground: little grip, and it pulls downhill
    if (slide) approach2D(player.velocity, wishX * speed * 0.4 + slide.x, wishZ * speed * 0.4 + slide.z, 26 * dt)
    else approach2D(player.velocity, wishX * speed * k, wishZ * speed * k, rate * dt)
  }

  // Jump: buffered a little before landing, and allowed a little after leaving a ledge.
  if (inputState.jump) {
    jumpQueued = PHYSICS.jumpBuffer
    inputState.jump = false
  }
  sinceGrounded = player.grounded ? 0 : sinceGrounded + dt
  let jumped = false
  if (jumpQueued > 0 && sinceGrounded <= PHYSICS.coyoteTime) {
    player.velocity.y = PHYSICS.jumpSpeed * (player.shaft ? 1 : boost.jump)
    jumpQueued = 0
    sinceGrounded = PHYSICS.coyoteTime + 1
    jumped = true
  }
  jumpQueued = Math.max(0, jumpQueued - dt)

  if (shaft && !player.grounded) shaft.fall(dt, wishX, wishZ, player.velocity)
  else player.velocity.y = Math.max(player.velocity.y + PHYSICS.gravity * dt, -PHYSICS.maxFall)
  if (player.grounded && !jumped && player.velocity.y < -2) player.velocity.y = -2 // stay pressed to slopes

  // The controller casts the capsule along the whole step, so nothing is ever
  // skipped however fast the fall. Smashing something frees the way: cast again.
  passed.clear()
  let moved = null
  let bounced = false
  for (let tries = 0; tries < 6; tries++) {
    // What one stands on takes one along.
    const carry = player.grounded && !jumped ? shaft?.carry : null
    desired.x = (player.velocity.x + (carry?.x ?? 0)) * dt
    desired.y = (player.velocity.y + (carry?.y ?? 0)) * dt
    desired.z = (player.velocity.z + (carry?.z ?? 0)) * dt
    controller.computeColliderMovement(collider, desired, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, PLAYER_GROUPS, passed.size ? notPassed : undefined)
    moved = controller.computedMovement()
    let again = false
    for (let i = 0; shaft && i < controller.numComputedCollisions(); i++) {
      const c = controller.computedCollision(i, contact)
      if (!c?.collider) continue
      const what = shaft.touch(c.collider, c.normal1.y, player.velocity)
      if (what === 'pass') {
        passed.add(c.collider.handle)
        again = true
        break
      }
      if (what === 'bounce') bounced = true
    }
    if (!again) break
  }
  player.grounded = !jumped && !bounced && controller.computedGrounded()

  // Blocked vertically: a ceiling stops the rise, the floor stops the fall.
  if (!bounced && player.velocity.y > 0 && moved.y < desired.y * 0.5) player.velocity.y = 0
  if (player.grounded && player.velocity.y < 0) player.velocity.y = Math.max(player.velocity.y, -2)
  // Horizontal velocity is left alone: the controller already slides along walls,
  // and scaling it by moved/desired would also bleed speed on every ramp and step.

  const t = body.translation()
  const next = { x: t.x + moved.x, y: t.y + moved.y, z: t.z + moved.z }
  body.setNextKinematicTranslation(next)
  player.position.x = next.x
  player.position.y = next.y - HALF
  player.position.z = next.z

  if (player.position.y < PHYSICS.killY) {
    respawn()
    return
  }

  // The body turns toward its heading; in first person it always faces the view.
  if (isFirstPerson()) player.facing = yaw + Math.PI
  else if (Math.hypot(wishX, wishZ) > 0.05) {
    player.facing = rotateTowards(player.facing, Math.atan2(wishX, wishZ), PHYSICS.turnSpeed * dt)
  }
}

// Called once per frame after the physics ticks: interpolated feet position.
export function interpolate() {
  const p = player.position
  const r = player.renderPosition
  r.x = prev.x + (p.x - prev.x) * alpha
  r.y = prev.y + (p.y - prev.y) * alpha
  r.z = prev.z + (p.z - prev.z) * alpha
}
