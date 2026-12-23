import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, MeshLambertMaterial, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three'
import { fbm, mulberry32 } from '../textures.js'

// The one material every solid Hub object shares. Colour comes from vertex
// colours; wood grain, grass, gravel and rust come from a texture ARRAY (an
// atlas whose tiles can repeat and mip without bleeding). Each vertex carries
// `surf` = (texture layer, sway amount), so all of it batches together.
export const SURFACE = { plain: 0, wood: 1, grass: 2, gravel: 3, rust: 4 } as const
export const SURFACE_TILE = [1, 3.4, 4.5, 3, 2.2] // metres one texture tile covers, per layer

const SIZE = 256
type Texel = (i: number, x: number, y: number) => [number, number, number]

// Texels are multipliers: 128 = leave the vertex colour alone.
function detailTexture(): DataArrayTexture {
  const layers = Object.keys(SURFACE).length
  const data = new Uint8Array(SIZE * SIZE * 4 * layers)
  const paint = (layer: number, texel: Texel): void => {
    let o = layer * SIZE * SIZE * 4
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const c = texel(y * SIZE + x, x, y)
        for (let k = 0; k < 3; k++) data[o++] = Math.max(0, Math.min(255, c[k] * 128))
        data[o++] = 255
      }
    }
  }
  const rand = mulberry32(5)
  const speck = Float32Array.from({ length: SIZE * SIZE }, () => rand())
  const soft = fbm(SIZE, 4, 4, 11)
  const fine = fbm(SIZE, 24, 3, 12)
  const TAU = Math.PI * 2

  paint(SURFACE.plain, () => [1, 1, 1])
  paint(SURFACE.wood, (i, x, y) => {
    // Long wavy streaks along u, with the odd darker line.
    const bend = soft[i] * 26 + Math.sin((x / SIZE) * TAU) * 3
    const a = 0.5 + 0.5 * Math.sin((y / SIZE) * TAU * 13 + bend * 0.55)
    const b = 0.5 + 0.5 * Math.sin((y / SIZE) * TAU * 41 + bend * 1.3)
    const c = 0.5 + 0.5 * Math.sin((y / SIZE) * TAU * 67 + bend * 2.1)
    const v = 0.86 + a * 0.13 + b * 0.1 + c * 0.08 - (a > 0.9 ? (a - 0.9) * 1.8 : 0) + (speck[i] - 0.5) * 0.05
    return [v, v * 0.98, v * 0.93]
  })
  paint(SURFACE.grass, (i) => {
    const v = 0.88 + soft[i] * 0.2 + (fine[i] - 0.5) * 0.75 + (speck[i] - 0.5) * 0.3
    return [v * (0.9 + speck[i] * 0.16), v, v * 0.88]
  })
  paint(SURFACE.gravel, (i) => {
    const v = 0.88 + (fine[i] - 0.5) * 0.95 + soft[i] * 0.22 + (speck[i] - 0.5) * 0.36
    return [v, v * 0.99, v * 0.97]
  })
  paint(SURFACE.rust, (i) => {
    const t = Math.min(1, Math.max(0, (soft[i] * 0.6 + fine[i] * 0.4 - 0.4) * 5))
    return [1.12 - t * 0.12, 0.78 + t * 0.42, 0.62 + t * 0.72] // orange patches <-> grey-pink metal
  })

  const t = new DataArrayTexture(data, SIZE, SIZE, layers)
  t.format = RGBAFormat
  t.type = UnsignedByteType
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

export const surfaceTime = { value: 0 } // seconds, drives the foliage sway

export function createSurfaceMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const detail = detailTexture()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDetail = { value: detail }
    shader.uniforms.uTime = surfaceTime
    shader.vertexShader = `attribute vec2 surf;\nvarying vec3 vSurf;\nuniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      vSurf = vec3(uv, surf.x);
      if (surf.y > 0.0) {
        vec3 anchor = position;
        #ifdef USE_INSTANCING
          anchor = (instanceMatrix * vec4(position, 1.0)).xyz;
        #endif
        transformed.x += surf.y * sin(uTime * 1.4 + anchor.x * 0.35 + anchor.z * 0.2);
        transformed.z += surf.y * 0.7 * cos(uTime * 1.1 + anchor.z * 0.3);
      }`,
    )
    shader.fragmentShader = `uniform highp sampler2DArray uDetail;\nvarying vec3 vSurf;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= texture(uDetail, vSurf).rgb * 1.992;`,
    )
  }
  return material
}
