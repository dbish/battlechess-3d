import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { actor, hands, batch, box, group } from '../src/armor.js'
import { wetPaving } from '../src/reflections.js'
import { newGame, pieces } from '../src/rules.js'

test('plant feet and keep the rig finite across attack, guard, crouch and knockdown poses', () => {
  const palette = Object.fromEntries(
    ['steel', 'edge', 'dark', 'trim', 'cloth', 'mail', 'hide', 'wood'].map((name) => [
      name,
      new T.MeshStandardMaterial(),
    ]),
  )
  for (const t of pieces) {
    const model = actor(t, palette)
    const arms = hands(t, palette)
    const standing = new T.Box3().setFromObject(model.root, true)
    assert.ok(standing.min.y > -0.04 && standing.min.y < 0.1, t + ' planted on ground ' + standing.min.y)
    for (const [i, cut] of ['thrust', 'left', 'low', 'right', 'over'].entries()) {
      const f = {
        cut,
        walking: 0.9,
        step: i * 1.5,
        low: i === 1,
        guard: i === 3,
        attack: { elapsed: 0.12, wind: 0.18 },
      }
      model.pose(f, i, i === 4 ? 1 : 0)
      arms.pose(f, i, i % 2 ? 0.46 : 1.8, 55 + 8 * i)
      for (const root of [model.root, arms.root]) {
        root.updateMatrixWorld()
        root.traverse((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
      }
    }
  }
})
test('spatial batching keeps the wings separate and preserves indexed and non-indexed triangles', () => {
  const root = group()
  const mat = new T.MeshBasicMaterial()
  const west = group(root, -38, 0, 0)
  box(west, mat, 0, 0, 0, 1, 1, 1)
  const relief = box(west, mat, 1, 0, 0, 1, 1, 1)
  relief.geometry = relief.geometry.toNonIndexed()
  box(root, mat, 38, 0, 0, 1, 1, 1)
  root.updateMatrixWorld()
  const initial = new T.Box3().setFromObject(root, true)
  batch(root, true)
  assert.equal(root.children.length, 2)
  assert.deepEqual(initial, new T.Box3().setFromObject(root, true))
  assert.equal(
    root.children.reduce((n, m) => n + m.geometry.index.count, 0),
    108,
  )
})
test('the reflection surface never covers a chasm or the edges of the small board', () => {
  for (const layout of ['classic', 'rift', 'rush']) {
    const { board } = newGame('w', 1, layout)
    const mirror = wetPaving(board, {}, true)
    const pos = mirror.geometry.attributes.position
    const tiles = new Set()
    for (let i = 0; i < pos.count; i++) {
      const square = Math.floor((pos.getX(i) + 32) / 8) + 8 * Math.floor((32 - pos.getY(i)) / 8)
      assert.notEqual(board[square], null)
      tiles.add(square)
    }
    assert.equal(tiles.size, board.filter((p) => p !== null).length)
    mirror.geometry.dispose()
    mirror.dispose()
  }
})

test('the crowd follows the player and raises arms on a parry, respecting reduced motion', async () => {
  const { audience } = await import('../src/crowd.js')
  const scene = new T.Scene()
  const crowd = audience(scene)
  const eye = new T.Vector3()
  const arms = scene.children[1]
  const pose = (time, motion) => {
    crowd.update(time, eye, motion)
    const poses = arms.instanceMatrix.array.slice()
    assert.ok(poses.every(Number.isFinite))
    return poses
  }
  const t = performance.now() / 1000 + 0.5
  const idle = pose(t, true),
    still = pose(t, false)
  crowd.react('parry')
  assert.notDeepEqual(pose(t, true), idle)
  assert.deepEqual(pose(t, false), still)
  crowd.reset()
  assert.deepEqual(pose(t, true), idle)
  eye.x = 24
  assert.notDeepEqual(pose(t, true), idle)
})
