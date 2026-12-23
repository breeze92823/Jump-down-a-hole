import type { PerspectiveCamera } from 'three'

// Dev only: the camera poses recovered from the reference screenshots, so the
// Hub can be compared from exactly the same angle. Open /?ref=8 at 1920x991.
// Each pose orbits a point 1.52 m above the player at (x, z), 8.37 m away.
const FOV = 70.88
const FOCUS = 1.52
const DISTANCE = 8.37
interface View {
  x: number
  z: number
  yaw: number
  pitch: number
}
export const REFERENCE_VIEWS: Record<string, View> = {
  '1': { x: 0.489, z: 40.839, yaw: 1.059, pitch: 0.4397 },
  '2': { x: 0.268, z: 40.454, yaw: 3.239, pitch: 0.4231 },
  '3': { x: -0.084, z: 40.616, yaw: 4.3149, pitch: 0.2139 },
  '4': { x: 2.704, z: 45.898, yaw: 3.8766, pitch: 0.7136 },
  '5': { x: 3.242, z: 46.503, yaw: 3.8774, pitch: 0.7139 },
  '7': { x: -0.678, z: 22.083, yaw: 0.136, pitch: 0.5563 },
  '8': { x: 0.275, z: 41.003, yaw: 0.002, pitch: 0.3846 },
  '9': { x: 14.996, z: 55.41, yaw: 3.8831, pitch: 0.7315 },
}

export function applyReferenceView(camera: PerspectiveCamera, id: string): boolean {
  const v = REFERENCE_VIEWS[id]
  if (!v) return false
  const back = Math.cos(v.pitch) * DISTANCE
  camera.position.set(v.x + Math.sin(v.yaw) * back, FOCUS + Math.sin(v.pitch) * DISTANCE, v.z + Math.cos(v.yaw) * back)
  camera.lookAt(v.x, FOCUS, v.z)
  camera.fov = FOV
  camera.updateProjectionMatrix()
  return true
}
