import { Group, InstancedMesh, Matrix4, Mesh } from 'three'
import type { MeshLambertMaterial, Scene } from 'three'
import { BOARD, PLOT_COUNT, plotAngle } from './layout'
import { buildGround } from './ground'
import { buildHole } from './hole'
import { buildBoard, buildPlot } from './plots'
import { buildLabels } from './labels'
import { buildScenery } from './scenery'
import { solidPole } from '../propkit.js'
import { createHubColliders } from './colliders'
import { buildClouds } from './sky'
import { createSurfaceMaterial, surfaceTime } from './surface'

export interface Hub {
  group: Group
  material: MeshLambertMaterial // shared by everything solid
  setText(id: string, text: string): void
  update(dt: number, x: number, z: number, night: number): void
}

// Builds the Hub: visuals into `scene`, colliders into the physics world.
// Everything solid shares one material (surface.ts).
export function createHub(scene: Scene): Hub {
  const material = createSurfaceMaterial()
  const group = new Group()
  group.name = 'hub'

  const ground = new Mesh(buildGround(), material)
  ground.receiveShadow = true
  const hole = new Mesh(buildHole(), material)
  hole.receiveShadow = true

  const plotGeometry = buildPlot()
  const plots = Array.from({ length: PLOT_COUNT }, (_, i) => {
    const mesh = new Mesh(plotGeometry, material) // one mesh each, so plots behind the camera are culled
    mesh.rotation.y = plotAngle(i)
    return mesh
  })
  const boards = new InstancedMesh(buildBoard(), material, BOARD.angles.length)
  const m = new Matrix4()
  BOARD.angles.forEach((a, i) => boards.setMatrixAt(i, m.makeRotationY(a).multiply(new Matrix4().makeTranslation(0, 0, BOARD.radius))))

  const scenery = buildScenery(material)
  for (const o of [...plots, boards, ...scenery.casters]) {
    o.castShadow = true
    o.receiveShadow = true
  }
  const clouds = buildClouds()
  const labels = buildLabels()
  group.add(ground, hole, ...plots, boards, scenery.group, labels.mesh, clouds.mesh)
  group.traverse((o) => {
    o.updateMatrix()
    o.matrixAutoUpdate = false
  })
  scene.add(group)

  createHubColliders()
  for (const p of scenery.trunks) solidPole(0.7 * p.s, 5, p.x, p.z)
  let lodIn = 0
  return {
    group,
    material,
    setText: labels.setText,
    update(dt, x, z, night) {
      surfaceTime.value += dt
      clouds.setNight(night)
      lodIn -= dt
      if (lodIn <= 0) {
        lodIn = 0.5
        scenery.updateLod(x, z)
      }
    },
  }
}
