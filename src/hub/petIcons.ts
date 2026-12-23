import { AmbientLight, Color, DirectionalLight, Mesh, PerspectiveCamera, Scene, WebGLRenderTarget } from 'three'
import type { Material, WebGLRenderer } from 'three'
import type { PetId } from '../hole/catalog'
import { petModel } from './petModels'

// Pictures of pets for the menu, taken of the real models with the game's own renderer.
const SIZE = 128
export class PetIcons {
  private icons = new Map<PetId, string>()
  private scene = new Scene()
  private camera = new PerspectiveCamera(28, 1, 0.1, 20)
  private mesh: Mesh
  private target: WebGLRenderTarget | null = null

  constructor(private renderer: WebGLRenderer, material: Material) {
    this.mesh = new Mesh(undefined, material)
    const sun = new DirectionalLight('#fff4e0', 2.6)
    sun.position.set(2, 4, 5)
    this.scene.add(this.mesh, sun, new AmbientLight('#dfe8ff', 1.7))
    this.camera.position.set(1.5, 1.55, 4.1)
    this.camera.lookAt(0, 0.82, 0)
  }

  get(id: PetId): string {
    let url = this.icons.get(id)
    if (!url) this.icons.set(id, (url = this.shoot(id)))
    return url
  }
  private shoot(id: PetId): string {
    const { renderer } = this
    this.target ??= new WebGLRenderTarget(SIZE, SIZE, { samples: 4 })
    this.mesh.geometry = petModel(id)
    const before = renderer.getRenderTarget()
    const color = renderer.getClearColor(new Color())
    const alpha = renderer.getClearAlpha()
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(this.scene, this.camera)
    const px = new Uint8Array(SIZE * SIZE * 4)
    renderer.readRenderTargetPixels(this.target, 0, 0, SIZE, SIZE, px)
    renderer.setRenderTarget(before)
    renderer.setClearColor(color, alpha)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const ctx = canvas.getContext('2d')!
    const image = ctx.createImageData(SIZE, SIZE)
    // Upside down and linear, as the GPU hands it over.
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const [from, to] = [((SIZE - 1 - y) * SIZE + x) * 4, (y * SIZE + x) * 4]
      for (let k = 0; k < 3; k++) image.data[to + k] = Math.min(255, (px[from + k] / 255) ** (1 / 2.2) * 255)
      image.data[to + 3] = px[from + 3]
    }
    ctx.putImageData(image, 0, 0)
    return canvas.toDataURL()
  }
}
