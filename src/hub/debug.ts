import type { WebGLRenderer } from 'three'
import { bodyCount } from '../physics.js'
import type { Quality } from './quality'

// F3 overlay. renderer.info is reset by hand once per frame, so the numbers
// cover every pass (shadows and bloom included).
export class DebugOverlay {
  private box = document.createElement('pre')
  private wait = 0

  constructor(parent: HTMLElement, private renderer: WebGLRenderer, private quality: Quality) {
    renderer.info.autoReset = false
    this.box.className = 'debug'
    this.box.hidden = true
    parent.append(this.box)
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'F3') return
      e.preventDefault()
      this.show(this.box.hidden)
    })
  }
  show(on: boolean): void {
    this.box.hidden = !on
    this.wait = 0
  }
  update(dt: number): void {
    if (this.box.hidden) return
    this.wait -= dt
    if (this.wait > 0) return
    this.wait = 0.25
    const { calls, triangles } = this.renderer.info.render
    const s = this.quality.current()
    this.box.textContent = [
      `FPS        ${this.quality.fps.toFixed(0)}`,
      `Draw calls ${calls}`,
      `Triangles  ${triangles.toLocaleString('en-US')}`,
      `Preset     ${this.quality.tier} -${this.quality.level}`,
      `Resolution ${this.renderer.domElement.width}x${this.renderer.domElement.height}`,
      `Shadows    ${s.shadows ? 'on' : 'off'}  Bloom ${s.bloom ? 'on' : 'off'}`,
      `Particles  ${Math.round(s.particles * 100)}%`,
      `Bodies     ${bodyCount()}`,
    ].join('\n')
  }
}
