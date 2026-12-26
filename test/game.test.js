import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  newGame,
  training,
  side,
  targets,
  support,
  moves,
  resolve,
  chooseMove,
  danger,
  pieces,
} from '../src/rules.js'
import { Duel } from '../src/combat.js'

test('opening moves, occupied lanes and movement after the first turn', () => {
  const g = newGame()
  assert.equal(moves(g.board, 'w').length, 20)
  assert.equal(moves(g.board, 'b').length, 20)
  assert.deepEqual(targets(g.board, 56), [])
  assert.deepEqual(targets(g.board, 52), [44, 36])
  resolve(g, { from: 52, to: 36 })
  assert.deepEqual(targets(g.board, 36), [28])
  assert.ok(targets(g.board, 61).includes(16))
  assert.equal(g.turn, 'b')
})
test('pawn captures, board edges, attacks on empty squares and blocking', () => {
  const b = Array(64).fill('')
  b[32] = 'P'
  b[25] = 'q'
  b[23] = 'n'
  b[24] = 'p'
  assert.deepEqual(targets(b, 32), [25])
  assert.ok(danger(b, 'b').has(25))
  assert.ok(!danger(b, 'b').has(23))
  assert.ok(!danger(b, 'b').has(24))
  b[32] = 'B'
  assert.deepEqual(targets(b, 32).sort(), [25, 41, 50, 59])
})
test('support is evaluated after vacating the starting square', () => {
  const g = training('p', 'r', false, 1, true)
  assert.equal(support(g.board, g.pending, 'w'), 54)
  g.board[45] = 'P'
  assert.equal(support(g.board, g.pending, 'w'), -1)
  g.board[45] = ''
  g.board[54] = ''
  assert.equal(support(g.board, g.pending, 'w'), -1)
})
test('wins and holds remove only the losing fighter, including kings', () => {
  for (const win of [false, true]) {
    const g = training('k', 'k', false, 1, true)
    resolve(g, g.pending, win)
    assert.equal(g.board[27], win ? 'K' : 'k')
    assert.equal(g.board[36], '')
    assert.equal(g.result.winner, win ? 'w' : 'b')
    assert.equal(g.pending, null)
  }
})
test('promotion requires surviving a capture', () => {
  for (const win of [false, true]) {
    const g = newGame()
    g.board[9] = 'P'
    resolve(g, { from: 9, to: 0 }, win, 'n')
    assert.equal(g.board[0], win ? 'N' : 'r')
  }
})
test('three occurrences with the same side to play draw', () => {
  const g = newGame()
  for (let i = 0; i < 2; i++)
    for (const [from, to] of [
      [62, 45],
      [6, 21],
      [45, 62],
      [21, 6],
    ])
      resolve(g, { from, to })
  assert.equal(g.result.reason, 'Threefold repetition.')
})
test('AI selects legal moves, including king captures on all levels', () => {
  for (const level of [0, 1, 2]) {
    const g = newGame('b', level)
    g.board[12] = 'Q'
    assert.equal(chooseMove(g).to, 4)
    const match = newGame('b', level)
    for (let n = 0; n < 90 && !match.result; n++) {
      const m = chooseMove(match)
      assert.equal(side(match.board[m.from]), match.turn)
      assert.ok(targets(match.board, m.from).includes(m.to))
      resolve(match, m)
    }
  }
})
function setup(x = 'p', y = 'r', def = false) {
  const d = new Duel(training(x, y, def, 1, true))
  d.decide = () => ({})
  return d
}
function advance(d, n, c = {}) {
  for (let i = 0; i < n; i++) d.step(0.01, c)
}
test('attack and defense face the target for all approach angles', () => {
  for (const defend of [true, false])
    for (const from of [9, 11, 13, 25, 29, 41, 43, 45]) {
      const g = training('p', 'r', defend, 1, true)
      g.board[from] = 'P'
      g.pending.from = from
      const d = new Duel(g)
      assert.ok(Math.abs(d.off) < 0.0001)
      advance(d, 10, { assist: true, forward: 1 })
      assert.ok(d.dist < 3.1)
    }
})
test('front parry, unguarded back and timed defender advantage', () => {
  const d = setup()
  d.foe.guard = true
  d.foe.parry = 0.15
  d.hit(d.me, d.foe, d.foe.dir, {})
  assert.ok(d.me.stun > 0)
  assert.equal(d.foe.hp, 2)
  d.hit(d.me, d.foe, d.foe.dir + Math.PI, {})
  assert.equal(d.foe.hp, 1)
  for (const defend of [false, true]) {
    const q = setup('n', 'r', defend)
    advance(q, 1510)
    assert.equal(q.won, defend)
  }
})
test('support can stagger either fighter but never scores a wound', () => {
  for (const dodge of [false, true]) {
    const d = setup()
    d.step(0.01, { call: true })
    if (dodge) d.me.x -= 1.7
    advance(d, 119)
    assert.equal(d.me.assist, -1)
    assert.ok((dodge ? d.foe : d.me).stun > 0)
    assert.equal(d.me.hp + d.foe.hp, 4)
  }
})
test('every pairing and role has bounded movement and a finite result', () => {
  for (const a of pieces)
    for (const b of pieces)
      for (const def of [true, false]) {
        const d = new Duel(training(a, b, def, 1, true))
        for (let i = 0; i < 1510 && !d.done; i++) {
          d.step(0.01, {
            assist: true,
            forward: d.dist > 1.7 ? 1 : 0,
            skill: i % 512 === 0,
            call: i === 35,
            strike: i % 85 === 0 ? 0.22 : 0,
          })
          assert.ok(Number.isFinite(d.dist) && d.dist <= 10.5)
        }
        assert.equal(d.done, true)
        assert.equal(typeof d.won, 'boolean')
      }
})

test('a blade must cross the actual body height and bearing', () => {
  const d = setup('q', 'r')
  d.me.x = 1.5
  d.me.z = 0
  d.me.dir = -Math.PI / 2
  d.foe.low = true
  const slash = { kind: 'light', prev: 0 }
  assert.ok(!d.sweep(d.me, d.foe, slash, 1))
  d.me.pitch = -0.44
  assert.ok(d.sweep(d.me, d.foe, slash, 1))
  assert.equal(d.foe.hp, 1)
  d.me.dir += Math.PI
  assert.ok(!d.sweep(d.me, d.foe, slash, 1))
})
