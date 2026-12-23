// One character in one player's Bloxity look, for the local player and everybody else alike.
// look = { k: outfit key, e: equipped ids, p: body proportions }
//   1. the SDK character kit, from the outfit key (every cosmetic it knows);
//   2. else by hand: their own custom character if they wear one, else the base rig with
//      skin, body parts and accessories (loader.js).
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { characterKit, getCharacterFor, skinTextureUrlFor } from '../bloxity.js'
import { PLAYER_DIMS, RIG_HEIGHT } from '../config.js'
import { loadBaseCharacter } from './character.js'
import { applyProportions, attachCustomAccessories, attachEquippedAccessories } from './loader.js'
import { isEquipped } from './cdn.js'

const customs = new Map() // glbUrl -> promise of a gltf

async function customCharacter(character) {
  let load = customs.get(character.glbUrl)
  if (!load) customs.set(character.glbUrl, (load = new GLTFLoader().loadAsync(character.glbUrl)))
  const gltf = await load
  const root = cloneSkeleton(gltf.scene)
  root.name = 'character'
  root.animations = []
  root.nodes = {}
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.frustumCulled = false
    }
    if (o.name) root.nodes[o.name] = o
  })
  root.scale.setScalar(PLAYER_DIMS.height / RIG_HEIGHT)
  return root
}

// Resolves to { root, dispose() }. Never rejects: a failed slot keeps the default.
export async function buildLook(look) {
  const e = look?.e ?? null
  if (e && isEquipped(e.characterId)) {
    try {
      const character = await getCharacterFor(e)
      if (character?.glbUrl) {
        const root = await customCharacter(character)
        await attachCustomAccessories(root, e, character)
        return { root, custom: true, dispose() {} }
      }
    } catch (err) {
      console.warn('[look] custom character failed', err)
    }
  }
  const root = await loadBaseCharacter()
  const kit = characterKit()
  if (look?.k && kit) {
    try {
      const handle = await kit.dress({ THREE, GLTFLoader, root, outfitKey: String(look.k) })
      if (handle) return { root, dispose: () => handle.dispose() }
    } catch (err) {
      console.warn('[look] kit failed', err)
    }
  }
  if (e) {
    await attachEquippedAccessories(root, e, { skinTextureUrl: skinTextureUrlFor(e) })
    applyProportions(root, look.p ?? null)
  }
  return { root, dispose() {} }
}
