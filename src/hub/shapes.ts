import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Quaternion, Shape, ShapeGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Rect } from './layout'
import { SURFACE_OF } from './palette'
import { SURFACE_TILE } from './surface'

export interface Placement {
  x: number
  y: number // centre
  z: number
  rx?: number
  ry?: number
  rz?: number
  layer?: number // texture layer, when it is not the colour's usual one
  sway?: number // metres of wind sway per metre of height
}

// Collects simple coloured shapes and merges them into ONE vertex-coloured
// geometry, so a whole plot is a single draw call however many parts it has.
export class ShapeBuilder {
  private parts: BufferGeometry[] = []

  get empty(): boolean {
    return !this.parts.length
  }

  // `color` may be a function of the triangle index, for hand-shaded meshes.
  add(geometry: BufferGeometry, color: string | ((triangle: number) => string), at: Placement, scale = new Vector3(1, 1, 1)): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    if (typeof color !== 'string' || !g.getAttribute('normal')) g.computeVertexNormals()
    const n = g.getAttribute('position').count
    const rgb = new Float32Array(n * 3)
    const surf = new Float32Array(n * 2)
    const c = new Color()
    let layer = 0
    for (let i = 0; i < n; i++) {
      if (i === 0 || (typeof color !== 'string' && i % 3 === 0)) {
        const name = typeof color === 'string' ? color : color(i / 3)
        c.set(name)
        layer = at.layer ?? SURFACE_OF[name] ?? 0
      }
      rgb.set([c.r, c.g, c.b], i * 3)
      surf[i * 2] = layer
    }
    this.writeUv(g, layer, scale)
    const q = new Quaternion().setFromEuler(new Euler(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0, 'YXZ'))
    g.applyMatrix4(new Matrix4().compose(new Vector3(at.x, at.y, at.z), q, scale))
    if (at.sway) {
      const p = g.getAttribute('position')
      for (let i = 0; i < n; i++) surf[i * 2 + 1] = Math.max(0, p.getY(i)) * at.sway
    }
    g.setAttribute('color', new Float32BufferAttribute(rgb, 3))
    g.setAttribute('surf', new Float32BufferAttribute(surf, 2))
    this.parts.push(g)
    return this
  }

  // Box-projected UVs in texture tiles, taken before placement so the grain
  // follows each part's own longest side.
  private writeUv(g: BufferGeometry, layer: number, scale: Vector3): void {
    g.computeBoundingBox()
    const size = g.boundingBox!.getSize(new Vector3()).multiply(scale).toArray()
    const pos = g.getAttribute('position')
    const nor = g.getAttribute('normal')
    const uv = new Float32Array(pos.count * 2)
    const tile = SURFACE_TILE[layer]
    const shift = (this.parts.length * 0.618) % 1
    const k = scale.toArray()
    for (let i = 0; i < pos.count; i += 3) {
      const a = [0, 0, 0]
      for (let v = i; v < i + 3; v++) for (let d = 0; d < 3; d++) a[d] += nor.getComponent(v, d)
      const m = a.map(Math.abs)
      const face = m[0] > m[1] && m[0] > m[2] ? 0 : m[1] > m[2] ? 1 : 2
      let [u, w] = [0, 1, 2].filter((d) => d !== face)
      if (size[w] > size[u]) [u, w] = [w, u]
      for (let v = i; v < i + 3; v++) {
        uv[v * 2] = (pos.getComponent(v, u) * k[u]) / tile + shift
        uv[v * 2 + 1] = (pos.getComponent(v, w) * k[w]) / tile + shift * 2.3
      }
    }
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  }

  // Stamps an already built geometry (a rock, a plant...) with a matrix and brightness.
  stamp(built: BufferGeometry, matrix: Matrix4, shade = 1): this {
    const g = built.clone().applyMatrix4(matrix)
    const c = g.getAttribute('color')
    for (let i = 0; i < c.count * 3; i++) (c.array as Float32Array)[i] *= shade
    this.parts.push(g)
    return this
  }

  box(w: number, h: number, d: number, color: string, at: Placement): this {
    return this.add(new BoxGeometry(w, h, d), color, at)
  }

  cylinder(rTop: number, rBottom: number, h: number, sides: number, color: string, at: Placement): this {
    return this.add(new CylinderGeometry(rTop, rBottom, h, sides), color, at)
  }

  rock(r: number, color: string, at: Placement, squash = 0.65): this {
    return this.add(new IcosahedronGeometry(r, 0), color, at, new Vector3(1.2, squash, 1))
  }

  // A beam between two points.
  beam(a: Vector3, b: Vector3, thickness: number, color: string, sides = 4): this {
    const g = new CylinderGeometry(thickness / 2, thickness / 2, a.distanceTo(b), sides)
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()))
    const mid = a.clone().add(b).multiplyScalar(0.5)
    return this.add(g, color, { x: mid.x, y: mid.y, z: mid.z })
  }

  // A flat cut-out standing up, facing +z before rotation.
  plate(shape: Shape, color: string, at: Placement): this {
    return this.add(new ShapeGeometry(shape, 4), color, at)
  }

  // Flat slab filling a rect, from the ground up to `top`.
  slab(r: Rect, top: number, color: string): this {
    return this.box(r.x1 - r.x0, top, r.z1 - r.z0, color, { x: (r.x0 + r.x1) / 2, y: top / 2, z: (r.z0 + r.z1) / 2 })
  }

  // Edging boards just inside a rect's outline.
  border(r: Rect, width: number, top: number, color: string): this {
    const cx = (r.x0 + r.x1) / 2
    const cz = (r.z0 + r.z1) / 2
    for (const x of [r.x0 + width / 2, r.x1 - width / 2]) this.box(width, top, r.z1 - r.z0, color, { x, y: top / 2, z: cz })
    for (const z of [r.z0 + width / 2, r.z1 - width / 2]) this.box(r.x1 - r.x0, top, width, color, { x: cx, y: top / 2, z })
    return this
  }

  // Rounded floor pad: dark frame + coloured plate.
  pad(x: number, z: number, w: number, d: number, base: number, frame: string, plate: string): this {
    this.flat(roundedRect(w, d, 0.6), frame, x, base + 0.1, z)
    return this.flat(roundedRect(w - 0.5, d - 0.5, 0.45), plate, x, base + 0.13, z)
  }

  flat(shape: Shape, color: string, x: number, y: number, z: number): this {
    return this.add(new ShapeGeometry(shape, 5), color, { x, y, z, rx: -Math.PI / 2 })
  }

  build(): BufferGeometry {
    const merged = mergeGeometries(this.parts)
    for (const p of this.parts) p.dispose()
    this.parts = []
    return merged
  }
}

export function roundedRect(w: number, h: number, r: number): Shape {
  const x = w / 2
  const y = h / 2
  const s = new Shape()
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r)
  s.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r)
  s.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y)
  return s
}

// Hand-cut sign board: a rectangle with clipped, slightly uneven corners.
export function cutBoard(w: number, h: number): Shape {
  const x = w / 2
  const y = h / 2
  const c = h * 0.2
  const s = new Shape()
  s.moveTo(-x + c, -y).lineTo(-w * 0.1, -y + h * 0.03).lineTo(x - c * 1.2, -y).lineTo(x - c * 0.3, -y + c)
  s.lineTo(x, y - c * 1.3).lineTo(x - c, y).lineTo(w * 0.14, y - h * 0.03).lineTo(-x + c * 1.3, y)
  s.lineTo(-x + c * 0.2, y - c).lineTo(-x, -y + c * 1.2).closePath()
  return s
}
