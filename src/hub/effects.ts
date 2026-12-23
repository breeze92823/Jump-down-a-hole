import { BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Quaternion, SRGBColorSpace, SphereGeometry, Vector3 } from 'three'
import type { Scene } from 'three'
import { DEBRIS_GROUPS, RAPIER, alpha, onTick, world } from '../physics.js'
import { Billboards } from './billboards'
import { shellColor } from './eggs'
import type { EggId } from './state'

export const SPRITE = { dot: 0, star: 1, puff: 2, ring: 3 } as const

function spriteAtlas(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const ctx = c.getContext('2d')!
  const radial = (x: number, stops: [number, string][]): void => {
    const g = ctx.createRadialGradient(x, 64, 0, x, 64, 62)
    for (const [t, color] of stops) g.addColorStop(t, color)
    ctx.fillStyle = g
    ctx.fillRect(x - 64, 0, 128, 128)
  }
  radial(64, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [0.6, 'rgba(255,255,255,.15)'], [1, 'rgba(255,255,255,0)']])
  radial(192, [[0, 'rgba(255,255,255,.8)'], [0.35, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']])
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const r = i % 2 ? 11 : 58
    ctx.lineTo(192 + Math.cos(a) * r, 64 + Math.sin(a) * r)
  }
  ctx.fill()
  radial(320, [[0, 'rgba(255,255,255,.95)'], [0.55, 'rgba(255,255,255,.8)'], [0.85, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']])
  radial(448, [[0, 'rgba(255,255,255,0)'], [0.68, 'rgba(255,255,255,0)'], [0.84, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']])
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

interface Particle {
  life: number // s left, 0 = free
  max: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  size: number
  grow: number // m/s
  gravity: number
  drag: number
  r: number
  g: number
  b: number
  sprite: number
  additive: number
  spin: number
  stretch: number // height / width
}
interface Glow {
  x: number
  y: number
  z: number
  w: number
  h: number
  color: Color
  strength: number
}
interface Shell {
  body: InstanceType<typeof RAPIER.RigidBody>
  life: number
  prev: Vector3
  now: Vector3
  prevQ: Quaternion
  nowQ: Quaternion
}

const PARTICLES = 420
const FLARES = 72 // glows that are set anew every frame
const SHELLS = 28
const BLOBS = 6
const rnd = (a: number, b: number): number => a + Math.random() * (b - a)

// All pooled effects of the Hub: particles and glows (one draw call), shell
// pieces with real physics, soft contact shadows and the camera kick.
export class Effects {
  particleScale = 1 // set by the quality settings
  private sprites = new Billboards(PARTICLES + FLARES + 64, spriteAtlas(), 4, 1)
  private pool: Particle[] = Array.from({ length: PARTICLES }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 0, gravity: 0, drag: 0, r: 1, g: 1, b: 1, sprite: 0, additive: 0, spin: 0, stretch: 1 }))
  private cursor = 0
  calm = false // reduced motion: no shake, no zoom, softer flashes
  private glows: Glow[] = []
  private flares: Glow[] = Array.from({ length: FLARES }, () => ({ x: 0, y: 0, z: 0, w: 0, h: 0, color: new Color(), strength: 0 }))
  private flareCount = 0
  private shells: Shell[] = []
  private shellMesh: InstancedMesh
  private blobMesh: InstancedMesh
  private tint = new Color()
  private matrix = new Matrix4()
  private scale = new Vector3()
  private at = new Vector3()
  private turn = new Quaternion()
  private time = 0
  private trauma = 0
  private zoom = 0

  constructor(scene: Scene) {
    // Shell pieces: bodies live in the pool for good and are only switched on for a burst.
    const piece = new SphereGeometry(0.42, 4, 3, 0, 1, 1, 0.8) as BufferGeometry
    piece.computeBoundingBox()
    piece.center()
    this.shellMesh = new InstancedMesh(piece, new MeshLambertMaterial({ side: DoubleSide, flatShading: true }), SHELLS)
    this.shellMesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.shellMesh.frustumCulled = false
    this.shellMesh.castShadow = true
    this.shellMesh.visible = false
    for (let i = 0; i < SHELLS; i++) {
      this.shellMesh.setColorAt(i, this.tint.set('#fff'))
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -20, 0).setAngularDamping(0.8))
      world.createCollider(RAPIER.ColliderDesc.cuboid(0.15, 0.05, 0.13).setRestitution(0.45).setFriction(0.7).setCollisionGroups(DEBRIS_GROUPS), body)
      body.setEnabled(false)
      this.shells.push({ body, life: 0, prev: new Vector3(), now: new Vector3(), prevQ: new Quaternion(), nowQ: new Quaternion() })
    }
    onTick(() => {
      for (const s of this.shells) {
        if (s.life <= 0) continue
        s.prev.copy(s.body.translation() as Vector3)
        s.prevQ.copy(s.body.rotation() as Quaternion)
      }
    })

    // Contact shadows, used when real shadows are off.
    const blob = new CircleGeometry(1, 20).rotateX(-Math.PI / 2)
    this.blobMesh = new InstancedMesh(blob, new MeshBasicMaterial({ color: '#1c1420', transparent: true, opacity: 0.3, depthWrite: false }), BLOBS)
    this.blobMesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.blobMesh.frustumCulled = false
    this.blobMesh.count = 0
    scene.add(this.sprites.mesh, this.shellMesh, this.blobMesh)
  }

  addGlow(x: number, y: number, z: number, w: number, h: number, color: string, strength: number): Glow {
    const g = { x, y, z, w, h, color: new Color(color), strength }
    this.glows.push(g)
    return g
  }

  // A glow for this frame only: lamps, mushrooms and creatures that come and go.
  flare(x: number, y: number, z: number, size: number, color: string, strength: number, height = size): void {
    if (this.flareCount >= FLARES) return
    const g = this.flares[this.flareCount++]
    g.x = x
    g.y = y
    g.z = z
    g.w = size
    g.h = height
    g.color.set(color)
    g.strength = strength
  }

  private emit(x: number, y: number, z: number, color: string, sprite: number, additive: number): Particle {
    const p = this.pool[this.cursor]
    this.cursor = (this.cursor + 1) % PARTICLES
    this.tint.set(color)
    p.x = x
    p.y = y
    p.z = z
    p.r = this.tint.r
    p.g = this.tint.g
    p.b = this.tint.b
    p.sprite = sprite
    p.additive = additive
    p.grow = p.gravity = p.spin = 0
    p.drag = 1.5
    p.stretch = 1
    return p
  }
  private amount = (n: number): number => Math.max(1, Math.round(n * this.particleScale))

  dust(x: number, y: number, z: number, n: number, power = 1, color = '#d8c0a0'): void {
    for (let i = this.amount(n); i > 0; i--) {
      const a = Math.random() * Math.PI * 2
      const p = this.emit(x + Math.sin(a) * 0.5 * power, y + 0.1, z + Math.cos(a) * 0.5 * power, color, SPRITE.puff, 0)
      const v = rnd(1.2, 2.8) * power
      p.vx = Math.sin(a) * v
      p.vz = Math.cos(a) * v
      p.vy = rnd(0.4, 1.4) * power
      p.drag = 3.5
      p.size = rnd(0.25, 0.5) * power
      p.grow = 0.7
      p.life = p.max = rnd(0.4, 0.75)
    }
  }

  // A mote drifting up from a hatching egg.
  mote(x: number, y: number, z: number, color: string, power: number): void {
    const a = Math.random() * Math.PI * 2
    const r = rnd(0.5, 0.95)
    const p = this.emit(x + Math.sin(a) * r, y, z + Math.cos(a) * r, color, power > 2 && Math.random() < 0.5 ? SPRITE.star : SPRITE.dot, 0.9)
    p.vy = rnd(0.7, 1.6)
    p.vx = -Math.sin(a) * 0.25
    p.vz = -Math.cos(a) * 0.25
    p.drag = 0
    p.size = rnd(0.12, 0.24) * (0.8 + power * 0.25)
    p.spin = rnd(-3, 3)
    p.life = p.max = rnd(0.7, 1.3)
  }

  // Drops of sweat flung off the head.
  sweat(x: number, y: number, z: number, n: number): void {
    for (let i = this.amount(n); i > 0; i--) {
      const a = Math.random() * Math.PI * 2
      const p = this.emit(x + Math.sin(a) * 0.3, y, z + Math.cos(a) * 0.3, '#a9e4ff', SPRITE.dot, 0.2)
      p.vx = Math.sin(a) * rnd(1, 2.2)
      p.vz = Math.cos(a) * rnd(1, 2.2)
      p.vy = rnd(1.5, 3)
      p.gravity = 11
      p.size = rnd(0.12, 0.2)
      p.stretch = 1.5
      p.life = p.max = rnd(0.45, 0.7)
    }
  }

  // Air rushing past a falling player.
  streak(x: number, y: number, z: number, speed: number, color: string): void {
    if (Math.random() > this.particleScale) return
    const a = Math.random() * Math.PI * 2
    const r = rnd(2, 9)
    const p = this.emit(x + Math.sin(a) * r, y - rnd(6, 16), z + Math.cos(a) * r, Math.random() < 0.5 ? '#ffffff' : color, SPRITE.dot, 0.8)
    p.vx = p.vz = p.vy = 0
    p.drag = 0
    p.size = rnd(0.07, 0.13)
    p.stretch = 10 + speed * 0.6
    p.life = p.max = rnd(0.4, 0.7)
  }

  // Air and seeds carried up by a draft.
  rise(x: number, y: number, z: number, radius: number, color: string): void {
    const a = Math.random() * Math.PI * 2
    const r = Math.sqrt(Math.random()) * radius
    const p = this.emit(x + Math.sin(a) * r, y, z + Math.cos(a) * r, color, SPRITE.dot, 0.7)
    p.vx = p.vz = 0
    p.vy = rnd(14, 22)
    p.drag = 0
    p.size = rnd(0.08, 0.16)
    p.stretch = rnd(5, 14)
    p.life = p.max = rnd(0.7, 1.3)
  }

  // Glowing specks left hanging in the air of the shaft.
  drift(x: number, y: number, z: number, color: string, size: number): void {
    const p = this.emit(x, y, z, color, SPRITE.dot, 0.85)
    p.vx = rnd(-0.6, 0.6)
    p.vz = rnd(-0.6, 0.6)
    p.vy = rnd(-0.3, 0.6)
    p.drag = 0
    p.size = size
    p.life = p.max = rnd(1.4, 2.6)
  }

  chips(x: number, y: number, z: number, color: string): void {
    for (let i = this.amount(6); i > 0; i--) {
      const p = this.emit(x, y, z, color, SPRITE.dot, 0)
      p.vx = rnd(-2, 2)
      p.vz = rnd(-2, 2)
      p.vy = rnd(1, 3)
      p.gravity = 9
      p.size = rnd(0.08, 0.16)
      p.life = p.max = rnd(0.35, 0.6)
    }
  }

  burst(x: number, y: number, z: number, color: string, power: number): void {
    const flash = this.emit(x, y, z, '#ffffff', SPRITE.dot, 1)
    flash.vx = flash.vy = flash.vz = 0
    flash.size = (2 + power) * (this.calm ? 0.4 : 1)
    flash.grow = this.calm ? 0 : 7 * power
    flash.life = flash.max = 0.28
    for (let i = 0; i < (power > 2 ? 3 : power > 1.5 ? 2 : 1); i++) {
      const ring = this.emit(x, y, z, i % 2 ? '#ffffff' : color, SPRITE.ring, 1)
      ring.vx = ring.vy = ring.vz = 0
      ring.size = 0.6 - i * 0.2
      ring.grow = (6 + i * 2.5) * Math.sqrt(power)
      ring.life = ring.max = 0.5 + i * 0.12
    }
    for (let i = this.amount(26 * power); i > 0; i--) {
      const a = Math.random() * Math.PI * 2
      const up = rnd(0.1, 1)
      const v = rnd(3, 7) * (0.7 + power * 0.25)
      const star = Math.random() < 0.2 + power * 0.15
      const p = this.emit(x, y, z, Math.random() < 0.3 ? '#ffffff' : color, star ? SPRITE.star : SPRITE.dot, 0.85)
      p.vx = Math.sin(a) * v * (1 - up * 0.5)
      p.vz = Math.cos(a) * v * (1 - up * 0.5)
      p.vy = v * up
      p.gravity = 6
      p.drag = 1.8
      p.size = rnd(0.16, 0.42) * (star ? 1.6 : 1)
      p.spin = rnd(-5, 5)
      p.life = p.max = rnd(0.6, 1.1) * (0.8 + power * 0.2)
    }
  }

  shatter(egg: EggId, x: number, y: number, z: number, power: number): void {
    const n = Math.min(SHELLS, Math.max(6, Math.round((9 + power * 4) * Math.sqrt(this.particleScale))))
    let made = 0
    for (let i = 0; i < SHELLS && made < n; i++) {
      const s = this.shells[i]
      if (s.life > 0) continue
      const a = (made / n) * Math.PI * 2 + rnd(-0.2, 0.2)
      s.life = rnd(2, 2.8)
      this.at.set(x + Math.sin(a) * 0.35, y + rnd(-0.2, 0.5), z + Math.cos(a) * 0.35)
      s.body.setEnabled(true)
      s.body.setTranslation(this.at, true)
      const v = rnd(2.2, 4.2) * (0.85 + power * 0.1)
      s.body.setLinvel({ x: Math.sin(a) * v, y: rnd(3, 6.5), z: Math.cos(a) * v }, true)
      s.body.setAngvel({ x: rnd(-12, 12), y: rnd(-12, 12), z: rnd(-12, 12) }, true)
      s.prev.copy(this.at)
      s.prevQ.copy(s.body.rotation() as Quaternion)
      this.shellMesh.setColorAt(i, shellColor(egg, made, this.tint))
      made++
    }
    this.shellMesh.instanceColor!.needsUpdate = true
  }

  // strength 0..1
  kick(strength: number): void {
    if (this.calm) return
    this.trauma = Math.max(this.trauma, strength)
    this.zoom = Math.max(this.zoom, strength)
  }

  // After the camera has been placed for this frame.
  applyCamera(camera: PerspectiveCamera, dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.7)
    this.zoom += (0 - this.zoom) * (1 - Math.exp(-3.2 * dt))
    if (this.zoom > 0.01) {
      camera.fov -= 9 * this.zoom
      camera.updateProjectionMatrix()
    }
    if (this.trauma > 0) {
      const k = this.trauma * this.trauma * 0.022
      camera.rotateX(k * Math.sin(this.time * 47))
      camera.rotateY(k * Math.sin(this.time * 39 + 2))
      camera.rotateZ(k * 0.7 * Math.sin(this.time * 31 + 4))
    }
  }

  beginBlobs(): void {
    this.blobMesh.count = 0
  }
  blob(x: number, z: number, height: number, radius: number): void {
    if (this.blobMesh.count >= BLOBS) return
    const k = radius * Math.max(0.3, 1 - height * 0.3)
    this.matrix.makeScale(k, 1, k).setPosition(x, 0.19, z)
    this.blobMesh.setMatrixAt(this.blobMesh.count++, this.matrix)
    this.blobMesh.instanceMatrix.needsUpdate = true
  }

  update(dt: number): void {
    this.time += dt
    const s = this.sprites
    s.begin()
    for (const g of this.glows) {
      const k = g.strength * (0.88 + 0.12 * Math.sin(this.time * 2.2 + g.x))
      s.add(g.x, g.y, g.z, g.w, g.h, g.color.r, g.color.g, g.color.b, k, SPRITE.dot, 1)
    }
    for (let i = 0; i < this.flareCount; i++) {
      const g = this.flares[i]
      s.add(g.x, g.y, g.z, g.w, g.h, g.color.r, g.color.g, g.color.b, g.strength, SPRITE.dot, 1)
    }
    this.flareCount = 0
    for (const p of this.pool) {
      if (p.life <= 0) continue
      p.life -= dt
      const slow = Math.exp(-p.drag * dt)
      p.vx *= slow
      p.vz *= slow
      p.vy = p.vy * slow - p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.size += p.grow * dt
      const k = MathUtils.clamp(p.life / p.max, 0, 1)
      s.add(p.x, p.y, p.z, p.size, p.size * p.stretch, p.r, p.g, p.b, Math.min(1, k * 1.8) * (p.sprite === SPRITE.puff ? 0.55 : 1), p.sprite, p.additive, p.spin * p.life)
    }
    s.commit()
    this.updateShells(dt)
  }

  private updateShells(dt: number): void {
    let any = false
    for (let i = 0; i < SHELLS; i++) {
      const s = this.shells[i]
      if (s.life > 0) {
        any = true
        s.life -= dt
        s.now.copy(s.body.translation() as Vector3)
        s.nowQ.copy(s.body.rotation() as Quaternion)
        this.at.lerpVectors(s.prev, s.now, alpha)
        this.turn.slerpQuaternions(s.prevQ, s.nowQ, alpha)
        this.scale.setScalar(MathUtils.smoothstep(s.life, 0, 0.6))
        if (s.life <= 0) s.body.setEnabled(false)
      } else this.scale.setScalar(0)
      this.shellMesh.setMatrixAt(i, this.matrix.compose(this.at, this.turn, this.scale))
    }
    this.shellMesh.visible = any
    if (any) this.shellMesh.instanceMatrix.needsUpdate = true
  }
}
