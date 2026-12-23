import { AddEquation, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from 'three'
import type { Texture } from 'three'

// A pool of camera-facing quads drawn in one call. Premultiplied blending lets
// glowing (additive) and solid quads share it. Refill it every frame:
// begin(), add()..., commit(). Nothing is allocated after construction.
export class Billboards {
  readonly mesh: Mesh
  private count = 0
  private geometry = new InstancedBufferGeometry()
  private at: InstancedBufferAttribute
  private color: InstancedBufferAttribute
  private size: InstancedBufferAttribute
  private misc: InstancedBufferAttribute

  constructor(private capacity: number, map: Texture, cols: number, rows: number) {
    const quad = new PlaneGeometry(1, 1)
    this.geometry.index = quad.index
    this.geometry.setAttribute('position', quad.getAttribute('position'))
    this.geometry.setAttribute('uv', quad.getAttribute('uv'))
    const attribute = (name: string, items: number): InstancedBufferAttribute => {
      const a = new InstancedBufferAttribute(new Float32Array(capacity * items), items)
      a.setUsage(DynamicDrawUsage)
      this.geometry.setAttribute(name, a)
      return a
    }
    this.at = attribute('aAt', 3)
    this.color = attribute('aColor', 4)
    this.size = attribute('aSize', 2)
    this.misc = attribute('aMisc', 3) // atlas cell, additive 0..1, rotation
    this.geometry.instanceCount = 0
    const material = new ShaderMaterial({
      uniforms: { map: { value: map }, grid: { value: [cols, rows] } },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec3 aAt; attribute vec4 aColor; attribute vec2 aSize; attribute vec3 aMisc;
        uniform vec2 grid;
        varying vec2 vUv; varying vec4 vColor; varying float vAdd;
        void main() {
          float c = cos(aMisc.z), s = sin(aMisc.z);
          vec2 p = position.xy * aSize;
          vec4 mv = viewMatrix * vec4(aAt, 1.0);
          mv.xy += vec2(p.x * c - p.y * s, p.x * s + p.y * c);
          gl_Position = projectionMatrix * mv;
          vec2 cell = vec2(mod(aMisc.x, grid.x), floor(aMisc.x / grid.x + 0.001));
          vUv = vec2((cell.x + uv.x) / grid.x, 1.0 - (cell.y + 1.0 - uv.y) / grid.y);
          vColor = aColor;
          vAdd = aMisc.y;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        varying vec2 vUv; varying vec4 vColor; varying float vAdd;
        void main() {
          vec4 t = texture2D(map, vUv);
          float a = t.a * vColor.a;
          if (a < 0.004) discard;
          gl_FragColor = vec4(t.rgb * vColor.rgb, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vAdd));
        }`,
    })
    this.mesh = new Mesh(this.geometry, material)
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    this.mesh.renderOrder = 5
  }

  begin(): void {
    this.count = 0
  }

  add(x: number, y: number, z: number, w: number, h: number, r: number, g: number, b: number, a: number, cell: number, additive = 0, rotation = 0): void {
    const i = this.count
    if (i >= this.capacity || a <= 0) return
    this.at.setXYZ(i, x, y, z)
    this.color.setXYZW(i, r, g, b, a)
    this.size.setXY(i, w, h)
    this.misc.setXYZ(i, cell, additive, rotation)
    this.count++
  }

  commit(): void {
    this.geometry.instanceCount = this.count
    this.mesh.visible = this.count > 0
    this.flush(this.at)
    this.flush(this.color)
    this.flush(this.size)
    this.flush(this.misc)
  }

  private flush(a: InstancedBufferAttribute): void {
    a.clearUpdateRanges()
    a.addUpdateRange(0, this.count * a.itemSize)
    a.needsUpdate = true
  }
}
