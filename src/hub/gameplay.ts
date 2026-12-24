import type { Object3D, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { inputState, onKey } from '../input.js'
import { isFirstPerson } from '../modes.js'
import { player } from '../player.js'
import { cameraMood } from '../camera.js'
import { LAYERS, WINS_SHOP, WORLDS } from '../hole/balance'
import { eggKind, petKind } from '../hole/catalog'
import { Dive } from '../hole/dive'
import { isFree, toughnessGate } from '../hole/economy'
import { petPays } from '../hole/game'
import { finished } from '../hole/game'
import { DiveHud } from '../hole/hud'
import { LAYER_LOOKS } from '../hole/themes'
import { HubAudio } from './audio'
import { Effects } from './effects'
import { Collector } from './farm'
import { COLLECTOR, Guide, PAD, RACK } from './guide'
import { Gym } from './gym'
import { HatchingView } from './hatching'
import type { Holder } from './hatching'
import { Hotbar } from './hotbar'
import type { Hub } from './index'
import { Interaction } from './interaction'
import type { Offer } from './interaction'
import { LOCAL_PLOT, PLOT, PLOT_COUNT, STATIONS, groundAt, plotToHub } from './layout'
import { Menu } from './menu'
import type { Diver } from './net'
import { PetIcons } from './petIcons'
import { Progress } from './progress'
import { ProgressHud } from './progressHud'
import type { Settings } from './quality'
import { Session } from './session'
import { installAds } from './ads'
import { Remotes } from './remotes'
import { boost } from '../player.js'
import { HOTBAR_SLOTS, HubState, RARITY, cash, depthText, perSecond, petName } from './state'

const STRIDE = 1.9 // m per footstep, half of ANIM.locomotion.strideDistance
const STEP_SOUND = { grass: 'stepGrass', gravel: 'stepGravel', wood: 'stepWood' } as const
const HUB_DEPTH = 5 // m down, from where nothing of the Hub can be seen
const DRAW = { Low: 130, Medium: 150, High: 200, Ultra: 200 } // m of shaft below the player
const SHOP = plotToHub(LOCAL_PLOT, PLOT.shop.x1 + 1.2, (PLOT.shop.z0 + PLOT.shop.z1) / 2)
const SHOP_REACH = 3.4

// Wires session, views, input and sound together. main.js calls update() once a
// frame, after the player and the camera have been placed.
export function createGameplay(scene: Scene, hub: Hub, camera: PerspectiveCamera, playerGroup: Object3D, renderer: WebGLRenderer) {
  const already = new Set(scene.children)
  const session = new Session()
  const state = new HubState(session)
  const progress = new Progress(session)
  const audio = new HubAudio()
  const effects = new Effects(scene)
  const shared = new Set(scene.children)
  const view = new HatchingView(scene, hub.material, state, effects, audio, hub.setText)
  const clock = (): number => state.seconds()
  const interact = (): void => {
    if (dive.phase === 'run') dive.end()
    else if (!diveHud.open && !menu.open) interaction.interact(clock())
  }
  const hotbar = new Hotbar(state, audio, interact)
  const toast = (text: string): void => hotbar.toast(text)
  const progressHud = new ProgressHud(progress, hotbar, audio)
  progressHud.camera = camera
  const gym = new Gym(scene, hub.material, progress, effects, audio, progressHud)
  const collector = new Collector(scene, state, progress, effects, audio, progressHud)
  const menu = new Menu(hotbar.root, progress, state, new PetIcons(renderer, hub.material), audio, toast)
  gym.openUpgrades = () => menu.show('upgrades')
  // Everything the Hub itself put into the scene; it goes away once the player is deep. Eggs lie down there too.
  const hubThings = [hub.group, ...scene.children.filter((o) => !shared.has(o) && !already.has(o) && o !== view.eggs.mesh)]
  const diveHud = new DiveHud(hotbar.root, audio)
  diveHud.camera = camera
  const dive = new Dive(scene, hub.material, progress, state, effects, audio, diveHud)
  const guide = new Guide(scene)
  const shopOffer = (x: number, z: number): Offer | null => (Math.hypot(x - SHOP.x, z - SHOP.z) < SHOP_REACH ? { text: 'Shop', enabled: true, x: SHOP.x, y: 1.6, z: SHOP.z, run: () => menu.show('shop') } : null)
  const interaction = new Interaction(state, hotbar, audio, (x, z) => gym.offer(x, z) ?? shopOffer(x, z))
  const holder: Holder = { group: playerGroup, camera, firstPerson: false }
  // The others in the room. Made after hubThings: they also show down in the shaft.
  const remotes = new Remotes(scene, state, session.net, hub.setText)
  view.others = () => remotes.eggs()
  installAds(session, menu, toast)
  session.net.onEvents = (e) => {
    boost.speed = e.knobs.move_speed ?? 1
    boost.jump = e.knobs.jump_power ?? 1
    if (e.events.length) toast(`${e.events[0].emoji} ${e.events[0].name}`.trim())
  }
  let look: object | null = null // what the others dress this player with
  let emote = ''
  let rack: number[] = []
  function report(): void {
    const p = player.position
    const deep = dive.active
    const flags = (player.grounded ? 1 : 0) | (gym.training ? 2 : 0) | (dive.falling && !dive.knockedOut ? 4 : 0) | (dive.knockedOut ? 8 : 0) | (state.heldEgg && !dive.active ? 16 : 0)
    const r = (n: number): number => Math.round(n * 100) / 100
    session.net.tell('move', {
      x: r(p.x), y: r(p.y), z: r(p.z), yaw: r(player.facing), speed: r(gym.walkSpeed || Math.hypot(player.velocity.x, player.velocity.z)), vy: r(player.velocity.y),
      flags, layer: deep ? dive.layer : 0, egg: (deep ? dive.run?.egg?.id : state.heldEgg?.id) ?? '', emote,
    })
    if (look) session.net.tell('look', look)
    session.net.tell('base', state.plotReport())
  }
  // The rack signs and barbells of the other plots.
  function neighbours(): void {
    const training = remotes.training()
    for (let i = 1; i < PLOT_COUNT; i++) {
      const weight = state.other(i)?.t ?? 0
      gym.neighbour(i, weight, training.get(i))
      if (rack[i] === weight) continue
      rack[i] = weight
      const now = progress.weightAt(weight)
      const next = progress.weightAt(weight + 1)
      hub.setText(`p${i}.rack0`, `Weight: ${now.lbs.toLocaleString('en-US')}lbs > ${next.lbs.toLocaleString('en-US')}lbs`)
      hub.setText(`p${i}.rack1`, cash(next.price))
      hub.setText(`p${i}.rack2`, `${next.hp.toLocaleString('en-US')} HP/REP`)
    }
  }
  let sendIn = 0

  const page = (id: Parameters<Menu['show']>[0]) => () => !dive.active && !diveHud.open && !gym.training && menu.toggle(id)
  for (let i = 0; i < HOTBAR_SLOTS; i++) onKey(`Digit${i + 1}`, () => hotbar.pick(i))
  onKey('KeyE', interact)
  onKey('KeyQ', () => dive.useTool())
  onKey('KeyM', hotbar.toggleMute)
  onKey('KeyU', page('upgrades'))
  onKey('KeyJ', page('map'))
  onKey('KeyB', page('book'))
  onKey('KeyC', page('pets'))
  onKey('Escape', () => {
    menu.close()
    if (diveHud.open) diveHud.onClose()
  })

  let discovered = 0 // a layer still to be celebrated
  let toughen = false // knocked out for want of weights: the way to the gym is shown until the next jump

  // --- What gets announced ----------------------------------------------------------
  const tell = (text: string, color = '#ffffff'): void => (dive.active ? diveHud.news(text, color) : toast(text))
  session.game.on((e) => {
    switch (e.type) {
      case 'hatched': {
        const { rarity } = petKind(e.pet.id)
        return tell(`${e.isNew ? 'NEW! ' : ''}${petName(e.pet)} hatched! ${perSecond(petPays(session.save, e.pet))}`, RARITY[rarity].color)
      }
      case 'left':
        return tell(`${petName(e.pet)} moved out and left you ${cash(e.gift)}`)
      case 'merged':
        return toast(`${petName(e.pet)}! ${perSecond(petPays(session.save, e.pet))}`)
      case 'item':
        return toast(`${WINS_SHOP[e.i].name.split(':')[0]} is yours!`)
      case 'tool':
        return toast(`${WORLDS[e.world].tool.name}: press Q or its button while you fall`)
      case 'trip':
        return toast(e.egg ? `It found a ${eggKind(e.egg.id).name}!` : 'It came back')
      case 'dive':
        toughen = e.result.out && progress.needsWeights
        if (e.result.dare) window.setTimeout(() => toast(`Daredevil badge: ${LAYERS[e.result.layer].name}!`), 900)
        return
      case 'opened':
        // The first new layer gets the screen to itself, once the results are closed.
        if (isFree(e.layer - 1)) {
          discovered = e.layer
          return
        }
        window.setTimeout(() => {
          audio.play('Mythic', 0.8)
          big(`${LAYERS[e.layer].name} is open!`, LAYERS[e.layer].world !== LAYERS[e.layer - 1].world ? `A new world: ${WORLDS[LAYERS[e.layer].world - 1].name}` : LAYERS[e.layer].mechanic)
        }, 900)
        return
      case 'ending':
        window.setTimeout(() => {
          audio.play('Legendary', 1)
          big('THE END', 'Nobody dug this hole. It was waiting for you.')
          menu.show('map')
        }, 1600)
    }
  })
  progress.on((e) => {
    if (e.type !== 'weight') return
    const open = LAYERS.findIndex((_, i) => !isFree(i) && toughnessGate(i) === progress.weight)
    if (open < 0 || open >= progress.layer) return
    audio.play('goal', 0.9)
    big('Shortcut unlocked!', `You now drop straight past ${LAYERS[open].name}`)
  })
  // A large line over the Hub.
  const banner = document.createElement('div')
  banner.className = 'hub-banner'
  hotbar.root.append(banner)
  function big(title: string, text: string): void {
    banner.innerHTML = '<b></b><span></span>'
    banner.querySelector('b')!.textContent = title
    banner.querySelector('span')!.textContent = text
    banner.classList.remove('show')
    void banner.offsetWidth
    banner.classList.add('show')
  }

  // --- The server ----------------------------------------------------------------------
  session.onTrouble = toast
  session.onBoard = (rows) => {
    for (let i = 0; i < 6; i++) hub.setText(`board${i}`, rows[i] ? `${i + 1}. ${rows[i].name.replace(/\|/g, '')}   ${depthText(rows[i].depth)}` : `${i + 1}.  - - - - - - -`)
  }
  session.onMoved = () => {
    const box = document.createElement('div')
    box.className = 'menu moved'
    box.innerHTML = '<div class="sheet"><h2>You are playing somewhere else</h2><p>Your game goes on where you opened it last.</p><button type="button">PLAY HERE</button></div>'
    hotbar.root.append(box)
    box.addEventListener('pointerdown', (ev) => ev.stopPropagation())
    box.querySelector('button')!.addEventListener('click', () => {
      box.remove()
      session.net.resume()
    })
  }
  const away = (session.now() - session.save.at) / 1000
  if (away > 120 && state.bank >= 1) toast(`Welcome back! Your pets earned ${cash(state.bank)}`)
  view.restoreNow()

  // The next thing to do in the plot, before the guide's goal.
  const stationAt = STATIONS.map((s) => plotToHub(state.localPlot, s.x, s.z))
  function errand(): { text: string; at: { x: number; z: number } } | null {
    const free = state.hotbar.some(Boolean) ? state.freeStation() : -1
    if (free >= 0) return { text: 'Place your egg on a hatching slot!', at: stationAt[free] }
    if (state.rate > 0 && state.bank >= state.store * 0.5) return { text: "Collect your pets' money!", at: COLLECTOR }
    // The first goals of all lead to the weights by themselves.
    if (toughen && (progress.goal === 'free' || progress.goal === 'dive-deeper')) {
      if (progress.canUpgrade) return { text: progress.nextText, at: PAD }
      if (!progress.atCap) return { text: 'Train with your weight to survive deeper!', at: RACK }
    }
    return null
  }
  // Walking off closes the results too. Keys still held from the dive do not count.
  let resultsFor = 0
  let released = false
  function results(dt: number): void {
    if (!diveHud.open) {
      resultsFor = 0
      released = false
      return
    }
    resultsFor += dt
    const moving = Math.hypot(inputState.move.x, inputState.move.z) > 0.5
    if (!moving) released = true
    else if (released && resultsFor > 0.45) diveHud.onClose()
  }

  let walked = 0
  let grounded = true
  function feet(dt: number): void {
    const p = player.renderPosition
    const onLand = player.grounded && p.y > -1
    if (onLand && !gym.training) walked += Math.hypot(player.velocity.x, player.velocity.z) * dt
    if (onLand && walked > STRIDE) {
      walked = 0
      audio.play(STEP_SOUND[groundAt(p.x, p.z)], 0.35)
    }
    if (player.grounded !== grounded && !dive.active) {
      grounded = player.grounded
      if (!grounded && player.velocity.y > 1) audio.play('jump', 0.5)
      if (grounded) {
        audio.play('land', 0.55)
        effects.dust(p.x, p.y, p.z, 8, 0.7)
      }
    }
    grounded = player.grounded
  }

  const divers: Diver[] = []
  // What is on screen, for Boxity's screen ads.
  const screen = (): string => (diveHud.open ? 'results' : menu.open ? 'panel' : 'gameplay')
  let headsIn = 0
  let shadows = true
  return {
    state,
    session,
    progress,
    menu,
    herd: view.herd,
    dive,
    audio,
    hud: hotbar.root,
    remotes,
    screen,
    setLook(next: object): void {
      look = next
    },
    setEmote(id: string): void {
      emote = id
    },
    pose(): { carrying: boolean; lift: typeof gym.lift; walkSpeed: number; diving: boolean; limp: boolean; steep: number; scale: number } {
      return { carrying: !!state.heldEgg && !dive.active, lift: gym.lift, walkSpeed: gym.walkSpeed, diving: dive.falling && !dive.knockedOut, limp: dive.knockedOut, steep: dive.steep, scale: dive.scale }
    },
    setRig(nodes: Record<string, Object3D> | undefined): void {
      holder.arm = nodes?.ArmR2 ?? nodes?.ArmR1
      gym.setRig(nodes)
    },
    applySettings(s: Settings): void {
      effects.particleScale = s.particles
      shadows = s.shadows
      dive.shards = Math.max(0.4, s.particles)
    },
    // The quality settings' name decides how far down the shaft is drawn.
    setTier(tier: keyof typeof DRAW): void {
      dive.view = DRAW[tier]
      audio.setTier(tier)
    },
    update(dt: number, real: number): void {
      const now = clock()
      const p = player.renderPosition
      session.update(real)
      state.update(real)
      feet(dt)
      gym.update(dt)
      effects.calm = cameraMood.calm = diveHud.calm = hotbar.calm
      dive.update(dt, real)
      results(real)
      diveHud.tick(real)
      if (dive.active) toughen = false
      else if (discovered && !diveHud.open) {
        audio.play('Mythic', 0.8)
        effects.burst(p.x, p.y + 1.5, p.z, LAYER_LOOKS[discovered].light, 2)
        big(`New layer discovered: ${LAYERS[discovered].name}!`, LAYERS[discovered].mechanic)
        discovered = 0
      }
      const near = p.y > -HUB_DEPTH
      if (near !== hub.group.visible) for (const o of hubThings) o.visible = near
      collector.update(real, p.x, p.y, p.z, camera)
      menu.update(real)
      if (menu.open && (dive.active || Math.hypot(inputState.move.x, inputState.move.z) > 0.5)) menu.close()
      if ((headsIn -= real) < 0) {
        headsIn = 0.25
        session.net.depth(dive.active && dive.run ? dive.run.depth : -1)
        if (dive.active) diveHud.divers(session.net.divers(divers))
      }
      const todo = gym.training || dive.active ? null : errand()
      guide.errand = todo?.at ?? null
      progressHud.update(todo?.text ?? null, real, dive.health, gym.training, { loot: diveHud.loot, threat: diveHud.threatShare })
      guide.way = dive.guide
      guide.update(dt, progress.goal, progress.canUpgrade, gym.training || p.y < -1 || diveHud.open || menu.open || finished(session.save), p.x, p.z)
      holder.firstPerson = isFirstPerson()
      view.wildLayer = dive.layer
      view.wild = near && p.y > -1 && !dive.active ? [] : dive.eggs
      view.carried = dive.active ? (dive.run?.egg ?? null) : null
      if ((sendIn -= real) <= 0) {
        sendIn = 1 / 12
        report()
      }
      remotes.update(dt, dive.layer)
      neighbours()
      view.update(dt, now, holder)
      effects.beginBlobs()
      if (!shadows) {
        if (!holder.firstPerson && p.y > -0.5) effects.blob(p.x, p.z, p.y, 0.62)
        for (const pet of view.herd.pets) effects.blob(pet.mesh.position.x, pet.mesh.position.z, pet.mesh.position.y, 0.5 * pet.size)
      }
      effects.update(dt)
      interaction.update(dt, now, p.x, p.z, camera)
      effects.applyCamera(camera, dt)
    },
  }
}
