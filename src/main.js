import { Clock, Group, NoToneMapping, PCFSoftShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three'
import { CAMERA, PHYSICS, graphicsPreset } from './config.js'
import * as bloxity from './bloxity.js'
import { inputState, install as installInput, onKey } from './input.js'
import { installTouch } from './touch.js'
import { createPlayerBody, interpolate as interpolatePlayer, player, resetPlayer, respawn } from './player.js'
import { getYaw, setCameraSensitivity, syncYawToPlayer, update as updateCamera } from './camera.js'
import { onModeChanged, toggleMode } from './modes.js'
import { bodyCount, initPhysics, stepPhysics } from './physics.js'
import { createLighting } from './lighting.js'
import { createHub } from './hub/index.ts'
import { REFERENCE_VIEWS, applyReferenceView } from './hub/referenceViews.ts'
import { createGameplay } from './hub/gameplay.ts'
import { Quality, deviceTier } from './hub/quality.ts'
import { DebugOverlay } from './hub/debug.ts'
import { createPostFx } from './postfx.js'
import { setNeonBloom } from './propkit.js'
import * as THREE from 'three'
import { buildDefaultCharacter } from './avatar/character.js'
import { buildLook } from './avatar/look.js'
import { ClipPlayer, loadEmotes } from './avatar/emotes.js'
import { applyProportions } from './avatar/loader.js'
import { disposeAnimator, makeAnimator } from './avatar/animator.js'

// Boot order: Bloxity SDK -> renderer -> Rapier (async wasm) -> hub + sky + lighting,
// player body -> avatar (async, swaps in when ready) -> loop. The SDK is optional at every step.
let lighting = null
let renderer = null
let postfx = null
let quality = null
let gameplay = null
let debug = null

// Settings come from the portal's settings menu (or their defaults offline).
function applySetting(key, value) {
  if (key === 'camera_sensitivity') setCameraSensitivity(value)
  else if (key === 'fullscreen') bloxity.requestFullscreen(value)
  else if (key === 'graphics_quality') quality?.setPreference(value)
  else if (key === 'show_fps') debug?.show(value)
  else if (key === 'master_volume') gameplay?.audio.setVolume(value / 100)
  else if (key === 'music_volume') gameplay?.audio.setMusicVolume(value / 100)
}

// Called by quality.ts, at start and whenever the measured frame rate asks for a change.
let applied = null
function applyGraphics(next) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, next.dpr))
  if (next.shadows !== applied?.shadows || next.shadowMap !== applied?.shadowMap) {
    renderer.shadowMap.enabled = next.shadows
    lighting?.setShadows(next)
  }
  if (next.bloom !== applied?.bloom || next.antialias !== applied?.antialias) postfx?.configure(next)
  setNeonBloom(next.bloom)
  postfx?.setSize(window.innerWidth, window.innerHeight)
  gameplay?.applySettings(next)
  gameplay?.setTier(quality.tier)
  applied = next
}
bloxity.onSetting(applySetting)
// Boxity draws its toolbar and chat over the top-left. The HUD's styles read how far down
// they reach at the right edge and in the middle, and how far right they reach half-way down.
bloxity.onReservedAreas((areas) => {
  const w = window.innerWidth
  const h = window.innerHeight
  const low = (reach) => Math.max(0, ...areas.filter((a) => a.left + a.width > reach).map((a) => a.top + a.height))
  const side = Math.max(0, ...areas.filter((a) => a.top + a.height > h * 0.36).map((a) => a.left + a.width))
  const { style } = document.documentElement
  style.setProperty('--taken-right', `${low(w - (h > w ? 105 : 230))}px`)
  style.setProperty('--taken-mid', `${low(w / 2 - 80)}px`)
  style.setProperty('--taken-side', `${side}px`)
})
bloxity.init()

// --- Renderer ---------------------------------------------------------------
const preset = graphicsPreset(deviceTier())
renderer = new WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance' })
renderer.outputColorSpace = SRGBColorSpace
renderer.toneMapping = NoToneMapping // colours are authored as they should appear
renderer.shadowMap.type = PCFSoftShadowMap
document.body.appendChild(renderer.domElement)
installInput(() => bloxity.showMenu(), renderer.domElement) // Esc opens the portal menu

const scene = new Scene()
const camera = new PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far)
postfx = createPostFx(renderer, scene, camera)
const gpu = renderer.getContext().getExtension('WEBGL_debug_renderer_info')
quality = new Quality(deviceTier(gpu ? String(renderer.getContext().getParameter(gpu.UNMASKED_RENDERER_WEBGL)) : ''), applyGraphics)

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight)
  postfx.setSize(window.innerWidth, window.innerHeight)
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()

// --- Physics + ground + sky --------------------------------------------------
bloxity.loadingStep('Starting physics')
await initPhysics()

lighting = createLighting(scene, renderer, preset)
const hub = createHub(scene)
createPlayerBody()
syncYawToPlayer()

// --- Player avatar ----------------------------------------------------------
// The Bloxity base rig (player.glb; procedural fallback if it fails), dressed
// with the signed-in player's equipped cosmetics and body proportions. It
// rebuilds on customizer edits and sign-in/out.
const playerGroup = new Group()
scene.add(playerGroup)
gameplay = createGameplay(scene, hub, camera, playerGroup, renderer) // hotbar, eggs, pets, effects, sound
debug = new DebugOverlay(gameplay.hud, renderer, quality)
for (const key of Object.keys(bloxity.settings)) applySetting(key, bloxity.settings[key])
let avatar = null
let animator = null
let generation = 0
let avatarReady = false
let dressed = null // the look being worn: { root, dispose() }
let emotes = null // ClipPlayers on the current rig
let walker = null
let walkClip = null
let emoteId = ''

function setAvatar(next) {
  if (avatar) playerGroup.remove(avatar)
  disposeAnimator(animator)
  avatar = next
  playerGroup.add(avatar)
  gameplay.setRig(avatar.nodes) // before the animator poses it
  emotes = new ClipPlayer(avatar) // both remember the bind pose, so before it too
  walker = new ClipPlayer(avatar)
  animator = makeAnimator(avatar)
}

setAvatar(buildDefaultCharacter()) // visible immediately; replaced once the rig loads

// What the others dress their copy of this player with.
function myLook() {
  return { k: bloxity.getOutfitKey(), e: bloxity.getEquippedAvatar(), p: bloxity.getProportions() }
}

async function loadAvatar() {
  // The SDK fires twice per change (optimistic + confirmed); only the newest load may land.
  const mine = ++generation
  try {
    const look = myLook()
    gameplay.setLook(look)
    bloxity.getWalkById(look.e?.walkId).then((walk) => mine === generation && (walkClip = walk?.clip ?? null))
    const next = await buildLook(look)
    if (mine !== generation) return next.dispose()
    dressed?.dispose()
    dressed = next
    setAvatar(next.root)
  } catch (err) {
    console.warn('[main] avatar failed', err)
  } finally {
    if (mine === generation) avatarReady = true
  }
}

let signedIn = null
bloxity.subscribeAuth((s) => {
  const now = !!s.user
  if (now !== signedIn) {
    signedIn = now
    loadAvatar() // also runs once at start to swap in the real rig
  }
})
bloxity.onAvatarChanged(loadAvatar)
bloxity.onProportionsChanged(() => {
  gameplay.setLook(myLook())
  if (!dressed?.custom) applyProportions(avatar, bloxity.getProportions())
})
bloxity.onRespawnRequest(respawn)

// --- Emotes, chat bubbles, ad breaks ----------------------------------------------
bloxity.onEmote(async (id) => {
  emoteId = id
  if (!id) return emotes.stop()
  const clip = (await loadEmotes()).get(id)
  if (clip && emoteId === id) emotes.play(clip)
})
bloxity.onChat((m) => {
  if (m?.isLocalPlayer) bloxity.chatBubble(THREE, playerGroup, m, { height: 2.6 })
  else gameplay.remotes.bubble(m)
})
let adBreak = false
bloxity.onAdBreak((on) => {
  adBreak = on
  gameplay.audio.hold(on)
  if (on) {
    inputState.move.x = inputState.move.z = 0
    document.exitPointerLock?.()
  }
})

// --- Modes + keys --------------------------------------------------------------
onModeChanged((mode) => {
  playerGroup.visible = mode !== 'player' // first person: you are the camera
})
onKey('KeyV', toggleMode)
onKey('KeyN', () => lighting.toggleDayNight())
onKey('KeyR', respawn)
installTouch({ mode: toggleMode, day: () => lighting.toggleDayNight(), respawn })

// --- Loop -------------------------------------------------------------------
const clock = new Clock()
// Dev only: /?ref=8 pins the camera to that reference screenshot's angle.
let refView = import.meta.env.DEV ? new URLSearchParams(location.search).get('ref') : null
if (refView in REFERENCE_VIEWS) {
  const v = REFERENCE_VIEWS[refView]
  resetPlayer({ x: v.x, y: 0.05, z: v.z }, v.yaw + Math.PI)
}
let speed = 1 // dev only: __game.fast(12) for test bots, in steps per picture
let paused = false // dev only: __game.pause(true) holds a moment for a screenshot
let shownLoading = true
let readySince = 0

renderer.compile(scene, camera) // so the first egg or burst does not hitch
renderer.setAnimationLoop(() => {
  const elapsed = clock.getDelta()
  quality.frame(elapsed)
  renderer.info.reset()
  // Test bots run many exact steps per picture; the rules' clock goes along.
  for (let i = 1; i < speed && !paused; i++) step(1 / 60)
  if (speed > 1) gameplay.session.skew += (speed - 1) * (1000 / 60)
  const dt = paused || adBreak ? 0 : Math.min(elapsed, 0.1) // clamp huge frames (tab switch, breakpoint)
  step(dt)
  postfx.render()
  debug.update(dt)

  // Loading ends once the scene has drawn and the avatar has had its chance (max ~5 s).
  if (shownLoading) {
    readySince += dt
    if (avatarReady || readySince > 5) {
      shownLoading = false
      bloxity.notifyFirstFrame()
    }
  }
  bloxity.adScreen(gameplay.screen())
})

function step(dt) {

  const scaled = dt * gameplay.dive.timeScale // a hard hit holds everything for an instant
  stepPhysics(scaled) // runs the player controller + world at the fixed rate, interpolates bodies
  interpolatePlayer()

  const p = player.renderPosition
  playerGroup.position.set(p.x, p.y, p.z)
  playerGroup.rotation.y = player.facing
  const pose = gameplay.pose()
  playerGroup.scale.setScalar(playerGroup.scale.x + (pose.scale - playerGroup.scale.x) * Math.min(1, dt * 12))
  animator.carrying = pose.carrying
  animator.lift = pose.lift
  animator.diving = pose.diving
  animator.limp = pose.limp
  animator.steep = pose.steep
  const speed = pose.walkSpeed || Math.hypot(player.velocity.x, player.velocity.z)
  animator.update(scaled, {
    grounded: player.grounded,
    speed,
    verticalVelocity: player.velocity.y,
    turn: 0,
  })
  // The bought walk replaces the walk only; sprint, jump and fall stay the game's own.
  const free = player.grounded && !pose.diving && !pose.lift
  if (walkClip && free && speed > 0.6 && speed <= PHYSICS.walkSpeed + 0.5) walker.play(walkClip)
  else walker.stop()
  walker.update(scaled, speed / PHYSICS.walkSpeed)
  if (emoteId && (!free || speed > 0.6)) {
    emoteId = ''
    emotes.stop()
  }
  emotes.update(scaled)
  gameplay.setEmote(emoteId)

  updateCamera(camera, dt)
  gameplay.update(scaled, dt)
  hub.update(dt, p.x, p.z, lighting.nightAmount())
  if (refView) applyReferenceView(camera, refView)
  lighting.setAbyss(gameplay.dive.abyss, gameplay.dive.dark)
  lighting.update(dt, playerGroup.position)
}

window.addEventListener('beforeunload', bloxity.teardown)

// Dev-only console hook, e.g. __game.teleport(-24, 0, 6, Math.PI / 2)
if (import.meta.env.DEV) {
  const teleport = (x, y, z, facing = player.facing) => {
    resetPlayer({ x, y, z }, facing)
    syncYawToPlayer()
  }
  const setRef = (id) => {
    refView = id
  }
  const pause = (on) => {
    paused = on
  }
  const fast = (n) => {
    speed = n
  }
  // One whole frame right now, drawn and finished: for measuring (sim/browser/perf.js).
  const pixel = new Uint8Array(4)
  const frame = (dt = 1 / 60) => {
    renderer.info.reset()
    step(dt)
    postfx.render()
    const gl = renderer.getContext()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  }
  window.__game = { frame, step, pause, fast, input: inputState, getYaw, setRef, hub, gameplay, quality, player, scene, renderer, camera, postfx, bodies: bodyCount, toggleMode, teleport }
}
