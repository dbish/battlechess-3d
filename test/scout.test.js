import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { newGame, targets, moves, training } from '../src/rules.js'
import { destinations, loc, sight, walk, move } from '../src/scout.js'
import { neighborhood, radar } from '../src/radar.js'
import { Duel } from '../src/combat.js'

test('radar stays local, flips for Black and never wraps across a board edge', () => {
  assert.deepEqual(neighborhood(0, 'w', 1), [-1, -1, -1, -1, 0, 1, -1, 8, 9])
  assert.deepEqual(neighborhood(63, 'b', 1), [-1, -1, -1, -1, 63, 62, -1, 55, 54])
  for (const player of ['w', 'b']) {
    const g = newGame(player)
    const i = player === 'w' ? 52 : 12
    const tiles = neighborhood(i, player, 2)
    assert.equal(tiles[12], i)
    assert.equal(tiles[7], player === 'w' ? 44 : 20)
    assert.equal(tiles.length, 25)
  }
  const g = training('p', 'q', false, 1, true)
  const html = radar(g, 27, [], new Duel(g), false)
  assert.ok(!html.includes('White Pawn'))
  assert.ok(!html.includes('data-act'))
})

test('walking picks either step of an opening pawn, keeping the chosen distance to the edge', () => {
  const g = newGame()
  const options = destinations(g, 52)
  for (const [aim, expected] of [
    [-1, 44],
    [44, 44],
    [36, 36],
  ]) {
    const view = { index: 52, dir: Math.PI, x: 0, z: 0, step: 0 }
    for (let i = 0; i < 9; i++) assert.equal(walk(view, options, i ? 44 : aim, 1, 0, 0.1), undefined)
    assert.equal(walk(view, options, 44, 1, 0, 0.11), expected)
    move({ from: 52, to: expected, startX: view.x, startZ: view.z }, 0.5, view, [])
    assert.ok(view.z < -4)
  }
})
test('every legal opening move can be walked for both armies on every board', () => {
  for (const layout of ['classic', 'rift', 'rush'])
    for (const player of ['w', 'b']) {
      const g = newGame(player, 1, layout)
      g.turn = player
      for (const { from, to } of moves(g.board, player)) {
        const [sx, sz] = loc(from),
          [ex, ez] = loc(to)
        const view = { index: from, dir: Math.atan2(ex - sx, ez - sz), x: 0, z: 0, step: 0 }
        let landed
        for (let i = 0; i < 20 && landed == null; i++)
          landed = walk(view, destinations(g, from), to, 1, 0, 0.1)
        assert.equal(landed, to)
      }
    }
})
test('walking into an illegal lane stops, then a legal diagonal can engage an enemy', () => {
  const g = newGame()
  g.board[43] = 'r'
  const opts = destinations(g, 52)
  const v = { index: 52, dir: Math.PI, x: 0, z: 0, step: 0 }
  for (let i = 0; i < 20; i++) assert.equal(walk(v, opts, 43, 0, 1, 0.1), undefined)
  assert.ok(v.x < 4)
  let to
  for (let i = 0; i < 20 && to == null; i++) to = walk(v, opts, 43, 1, -1, 0.1)
  assert.equal(to, 43)
  assert.ok(targets(g.board, 52).includes(to))
})
test('reticle selects floor and fighter at eye height, ignoring sky and blocked moves', () => {
  const g = newGame()
  g.board[45] = 'r'
  const opts = destinations(g, 52)
  const camera = new T.PerspectiveCamera()
  const [x, z] = loc(52)
  camera.position.set(x, 1.515, z)
  for (const [i, height, expected] of [
    [44, 0, 44],
    [36, 0, 36],
    [45, 1.4, 45],
    [51, 1.5, 51],
    [45, 15, -1],
    [28, 0, -1],
  ]) {
    const [px, pz] = loc(i)
    camera.lookAt(px, height, pz)
    camera.updateMatrixWorld()
    assert.equal(sight(camera, g.board, 52, opts), expected)
  }
})
