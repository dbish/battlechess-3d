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
import { Duel, duration, rallyChance } from '../src/combat.js'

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
  assert.equal(d.foe.hp, 3)
  d.hit(d.me, d.foe, d.foe.dir + Math.PI, {})
  assert.equal(d.foe.hp, 2)
  for (const defend of [false, true]) {
    const q = setup('n', 'r', defend)
    advance(q, duration * 100 + 1)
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
    assert.equal(d.me.hp + d.foe.hp, 6)
  }
})
test('every pairing and role has bounded movement and a finite result', () => {
  for (const a of pieces)
    for (const b of pieces)
      for (const def of [true, false]) {
        const d = new Duel(training(a, b, def, 1, true))
        for (let i = 0; i < duration * 100 + 1 && !d.done; i++) {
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
  const d = setup('n', 'r')
  d.me.x = 1.5
  d.me.z = 0
  d.me.dir = -Math.PI / 2
  d.foe.low = true
  const slash = { kind: 'light', prev: 0 }
  assert.ok(!d.sweep(d.me, d.foe, slash, 1))
  d.me.pitch = -0.44
  assert.ok(d.sweep(d.me, d.foe, slash, 1))
  assert.equal(d.foe.hp, 2)
  d.me.dir += Math.PI
  assert.ok(!d.sweep(d.me, d.foe, slash, 1))
})

test('skirmish limits the ranks and promotes on the last playable square', () => {
  const g = newGame('w', 1, 'rush', 'ice')
  assert.equal(g.board.filter(Boolean).length, 24)
  assert.equal(g.board.filter((x) => x === null).length, 28)
  assert.deepEqual(targets(g.board, 44), [36])
  assert.deepEqual(targets(g.board, 0), [])
  g.board[17] = 'P'
  resolve(g, { from: 17, to: 10 }, true, 'r')
  assert.equal(g.board[10], 'R')
})
test('fracture chasms block movement, attacks and support, knights leap across', () => {
  const g = newGame('w', 1, 'rift')
  const b = g.board.map((p) => (p === null ? null : ''))
  b[9] = 'B'
  assert.ok(!targets(b, 9).includes(27))
  assert.equal(support(b, { from: 36, to: 27 }, 'w'), -1)
  assert.ok(!danger(b, 'b').has(18))
  b[9] = 'N'
  assert.ok(targets(b, 9).includes(26))
  b[10] = 'p'
  assert.deepEqual(targets(b, 10), [])
})
test('both armies finish legal turns on every layout without occupying gaps', () => {
  for (const layout of ['classic', 'rift', 'rush']) {
    const g = newGame('b', 1, layout)
    const gaps = g.board.map((p) => p === null)
    for (let i = 0; i < 50 && !g.result; i++) {
      const m = chooseMove(g)
      assert.ok(targets(g.board, m.from).includes(m.to))
      resolve(g, m)
      assert.deepEqual(
        g.board.map((p) => p === null),
        gaps,
      )
    }
  }
})
test('frost lance reloads and roots without wounding, blocked by a guard or a sidestep', () => {
  for (const evasion of ['none', 'guard', 'step']) {
    const d = setup('b', 'p')
    d.me.load = 1
    d.decide = () => ({ guard: evasion === 'guard', right: evasion === 'step' ? 1 : 0 })
    d.step(0.01, { skill: true })
    advance(d, 94)
    assert.equal(d.me.load, 0)
    assert.equal(d.foe.ice > 0, evasion === 'none')
    assert.equal(d.foe.hp, 3)
    if (d.foe.ice) {
      const x = d.foe.x
      d.decide = () => ({ forward: 1 })
      advance(d, 45)
      assert.equal(d.foe.x, x)
      advance(d, 98)
      assert.notEqual(d.foe.x, x)
    }
  }
})
test('veil step breaks roots, phases through hits and pierces once', () => {
  const d = setup('q', 'r')
  d.foe.x = d.foe.z = 0
  d.me.ice = 1
  d.decide = () => ({ guard: true })
  d.step(0.01, { skill: true })
  d.hit(d.foe, d.me, d.me.dir, {})
  assert.equal(d.me.hp, 3)
  assert.equal(d.me.ice, 0)
  advance(d, 20)
  assert.ok(d.dist < 1.3)
  d.step(0.01, { strike: 0.1, cut: 'thrust' })
  advance(d, 55)
  assert.equal(d.foe.hp, 2)
  assert.equal(d.me.pierce, 0)
  d.hit(d.me, d.foe, d.foe.dir, { height: 1.4 })
  assert.equal(d.foe.hp, 2)
})
test('low sweeps slip under a standing guard but a crouched guard stops them', () => {
  for (const low of [true, false]) {
    const d = setup('n', 'q')
    d.foe.x = d.foe.z = 0
    d.me.x = 1
    d.me.z = 1
    d.decide = () => ({ guard: true, low })
    advance(d, 30)
    d.step(0.01, { strike: 0.1, cut: 'low' })
    advance(d, 43)
    assert.equal(d.foe.hp, low ? 3 : 2)
  }
})
test('feint from wind-up, parry on a short tap, then counter faster', () => {
  const d = setup('n', 'q')
  d.step(0.01, { strike: 0.1 })
  d.step(0.01, { tap: true })
  assert.equal(d.me.attack, null)
  advance(d, 6)
  assert.equal(d.me.guard, true)
  d.hit(d.foe, d.me, d.me.dir, { height: 1.3 })
  assert.equal(d.stats.parries, 1)
  d.step(0.01, { strike: 0.1, cut: 'right' })
  assert.ok(d.me.attack.wind < 0.25)
  assert.equal(d.me.counter, 0)
})
test('a single queued skill, dodge or cut fires at the end of recovery', () => {
  for (const input of [{ skill: true }, { dodge: true }, { strike: 0.4, cut: 'left' }]) {
    const d = setup()
    d.me.recover = 0.1
    d.step(0.01, input)
    advance(d, 11)
    if (input.skill) assert.equal(d.stats.skills, 1)
    if (input.dodge) assert.ok(d.me.dash > 0)
    if (input.strike) {
      assert.equal(d.me.attack.cut, 'left')
      assert.equal(d.me.attack.kind, 'heavy')
    }
  }
})
test('arena rules change stamina, cooldowns and playable space', () => {
  const ice = setup()
  ice.realm = 'ice'
  Object.assign(ice.me, { x: ice.rune.x, z: ice.rune.z, cool: 3, energy: 50 })
  const old = { ...ice.rune }
  advance(ice, 1)
  assert.equal(ice.me.cool, 0)
  assert.equal(ice.me.energy, 100)
  assert.ok(ice.rune.wait > 0 && ice.rune.z !== old.z)
  const fire = setup()
  fire.realm = 'fire'
  advance(fire, 50)
  assert.equal(fire.me.energy, 100)
  fire.time = 3
  advance(fire, 50)
  assert.ok(fire.me.burning && fire.me.energy < 80)
  fire.me.x = fire.me.z = 1
  advance(fire, 50)
  assert.ok(!fire.me.burning && fire.me.energy > 85)
})

test('practice moves the two fighters into the arena without thinning either army', () => {
  for (const a of pieces)
    for (const b of pieces)
      for (const open of [true, false]) {
        const g = training(a, b, false, 1, open)
        assert.deepEqual([...g.board].sort(), newGame().board.sort())
        assert.equal(g.board[36], a.toUpperCase())
        assert.equal(g.board[27], b)
        assert.equal(support(g.board, g.pending, 'w') >= 0, open)
      }
})
test('charged astral fire is a visible, avoidable projectile', () => {
  for (const defense of ['none', 'guard', 'dodge']) {
    const d = setup('q', 'p')
    d.step(0.01, { strike: 0.5 })
    assert.equal(d.me.attack.kind, 'astral')
    advance(d, 82)
    assert.ok(d.bolts[0].astral)
    assert.equal(d.foe.hp, 3)
    d.decide = () => ({ guard: defense === 'guard', right: defense === 'dodge' ? 1 : 0 })
    advance(d, 55)
    assert.equal(d.foe.hp, defense === 'none' ? 2 : 3)
  }
})
test('a pawn can turn a clean counter into a recharge, never a free wound through guard', (t) => {
  const d = setup('p', 'q')
  assert.equal(rallyChance(d.me, d.foe), 0.26)
  assert.equal(rallyChance(d.foe, d.me), 0.08)
  d.me.hp = 1
  assert.equal(rallyChance(d.me, d.foe), 0.36)
  t.mock.method(Math, 'random', () => 0.12)
  d.me.energy = 30
  d.me.cool = 3
  d.foe.guard = true
  d.hit(d.me, d.foe, d.foe.dir, {})
  assert.equal(d.me.energy, 30)
  assert.equal(d.foe.hp, 3)
  d.foe.guard = false
  d.hit(d.me, d.foe, d.foe.dir, {})
  assert.equal(d.me.energy, 100)
  assert.equal(d.me.cool, 0)
  assert.equal(d.foe.hp, 2)
  d.me.energy = 37
  advance(d, 120)
  d.me.cool = 2
  d.hit(d.me, d.foe, d.foe.dir, {})
  assert.equal(d.me.cool, 2)
  assert.equal(d.foe.hp, 1)
})
test('ordinary enemy attacks have enough warning and a response gap on all levels', () => {
  for (const t of pieces)
    for (const level of [0, 1, 2]) {
      const d = new Duel(training('p', t, false, level, false))
      advance(d, 120)
      assert.equal(d.me.hp, 3)
      d.start(d.foe, 'light', 0.2)
      assert.ok(d.foe.attack.wind > 0.63)
      d.damage(d.me, d.foe)
      assert.ok(d.me.ward > 1)
    }
})

test('a queen tap casts at point blank and at range, while guard alone never casts', () => {
  for (const close of [false, true]) {
    const d = setup('q', 'p')
    if (close) {
      d.foe.x = d.me.x - 0.85
      d.foe.z = d.me.z - 0.85
    }
    advance(d, 40, { guard: true })
    assert.equal(d.me.guard, true)
    assert.equal(d.me.attack, null)
    assert.equal(d.bolts.length, 0)
    d.step(0.01, { strike: 0.1 })
    assert.equal(d.me.attack.kind, 'astral')
    advance(d, 33)
    assert.ok(d.me.load > 0)
    advance(d, 66)
    assert.equal(d.foe.hp, 2)
  }
})
test('both ranged classes can shoot before contact in either role, then evade the return shot', () => {
  for (const t of ['b', 'q'])
    for (const def of [true, false]) {
      const d = def ? setup('p', t, true) : setup(t, 'p')
      assert.ok(d.dist > 6)
      d.step(0.01, { strike: 0.1 })
      assert.equal(d.me.attack.kind, t === 'b' ? 'bolt' : 'astral')
      advance(d, 40)
      assert.equal(d.bolts.length, 1)
      advance(d, 12)
      d.step(0.01, { right: 1, dodge: true })
      assert.ok(d.me.dash > 0)
    }
})
test('AI archers and casters wind up an opening shot while the opponent can still respond', () => {
  for (const t of ['b', 'q']) {
    const d = new Duel(training('p', t, false, 1, true))
    advance(d, 100)
    assert.equal(d.foe.attack.kind, t === 'b' ? 'bolt' : 'astral')
    assert.ok(d.dist > 4)
    assert.equal(d.me.hp, 3)
  }
})

test('a guarded projectile opens a window to rush forward without moving automatically', () => {
  const d = setup('p', 'q')
  const { me, foe } = d
  me.guard = true
  const start = d.dist
  d.hit(foe, me, me.dir, { projectile: true, height: 1.3 })
  assert.equal(d.dist, start)
  assert.equal(me.hp, 3)
  assert.ok(me.counter > 0)
  advance(d, 40, { forward: 1 })
  assert.ok(start - d.dist > me.stats.speed * 0.4)
  advance(d, 110)
  assert.equal(me.counter, 0)
})
