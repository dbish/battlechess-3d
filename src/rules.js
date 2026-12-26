// Board indices run from a8 (0) to h1 (63). Uppercase belongs to White.
export const names = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }
export const pieces = Object.keys(names)
export const side = (p) => (p ? (p === p.toLowerCase() ? 'b' : 'w') : '')
export const enemy = (s) => (s === 'w' ? 'b' : 'w')
export const rank = (i) => Math.floor(i / 8)
export const file = (i) => i % 8
export const square = (i) => 'abcdefgh'[file(i)] + (8 - rank(i))
export const color = (s) => (s === 'w' ? 'White' : 'Black')
export const label = (p) => color(side(p)) + ' ' + names[p.toLowerCase()]
export const asSide = (p, s) => (s === 'w' ? p.toUpperCase() : p.toLowerCase())
const start = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'
const position = (g) => g.board.map((p) => p || '.').join('') + g.turn
export function newGame(player = 'w', level = 1, layout = 'classic', realm = 'court') {
  const board = Array.from(start, (p) => (p === '.' ? '' : p))
  // Keep the same coordinate system for every layout. A null cell is impassable.
  if (layout === 'rush') {
    board.fill(null)
    const rows = ['rnbqkr', 'pppppp', '......', '......', 'PPPPPP', 'RNBQKR']
    rows.forEach((line, y) => [...line].forEach((p, x) => (board[9 + y * 8 + x] = p === '.' ? '' : p)))
  }
  if (layout === 'rift') {
    for (const i of [18, 29, 34, 45]) board[i] = null
  }
  const g = {
    player,
    level,
    turn: 'w',
    board,
    layout,
    realm,
    log: [],
    seen: {},
    pending: null,
    result: null,
  }
  g.seen[position(g)] = 1
  return g
}
export function training(a, b, defend, level, open, realm = 'court') {
  const g = newGame(defend ? 'b' : 'w', level)
  // Both ranks watch practice. Relocate the two combatants and the
  // supporting bishop, keeping every fighter on exactly one square.
  g.board[g.board.indexOf(a.toUpperCase())] = ''
  g.board[g.board.indexOf(b)] = ''
  g.board[g.board.lastIndexOf('B')] = 'P'
  g.board[54] = 'B'
  if (!open) {
    g.board[g.board.indexOf('P')] = ''
    g.board[45] = 'P'
  }
  g.board[36] = a.toUpperCase()
  g.board[27] = b
  g.realm = realm
  g.practice = { a, b, defend, level, open, realm }
  g.pending = { from: 36, to: 27 }
  return g
}

const diag = [
  [-1, -1],
  [-1, 1],
  [1, 1],
  [1, -1],
]
const straight = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
]
const around = diag.concat(straight)
const jumps = diag.flatMap(([x, y]) => [
  [x * 2, y],
  [x, y * 2],
])
export function targets(board, i, attacksOnly = false) {
  const p = board[i],
    s = side(p),
    t = p?.toLowerCase(),
    out = []
  if (!p) return out
  const x = file(i),
    y = rank(i)
  function test(dx, dy) {
    if (x + dx < 0 || x + dx > 7 || y + dy < 0 || y + dy > 7) return false
    const j = i + dy * 8 + dx
    if (board[j] === null) return false
    if (attacksOnly || side(board[j]) !== s) out.push(j)
    return !board[j]
  }
  if (t === 'p') {
    const d = s === 'w' ? -1 : 1
    for (const f of [-1, 1]) {
      if (attacksOnly || side(board[i + d * 8 + f]) === enemy(s)) test(f, d)
    }
    if (
      !attacksOnly &&
      !board[i + d * 8] &&
      test(0, d) &&
      y === (s === 'w' ? 6 : 1) &&
      !board[i + d * 16]
    )
      test(0, 2 * d)
  } else {
    for (const [dx, dy] of t === 'n' ? jumps : t === 'b' ? diag : t === 'r' ? straight : around) {
      for (let n = 1; n <= (t === 'k' || t === 'n' ? 1 : 7); n++) if (!test(dx * n, dy * n)) break
    }
  }
  return out
}
export function moves(board, s) {
  const list = []
  for (let from = 0; from < 64; from++)
    if (side(board[from]) === s) {
      for (const to of targets(board, from)) list.push({ from, to })
    }
  return list
}
export function danger(board, s) {
  const set = new Set()
  board.forEach((p, i) => {
    if (side(p) === enemy(s)) for (const j of targets(board, i, true)) set.add(j)
  })
  return set
}
export function support(board, { from, to }, s) {
  const b = board.slice()
  b[from] = b[to] = ''
  return b.findIndex((p, i) => p === asSide('b', s) && targets(b, i).includes(to))
}
export const promotes = (p, to, board) => {
  const edge = board?.[0] === null ? 1 : 0
  return p.toLowerCase() === 'p' && (rank(to) === edge || rank(to) === 7 - edge)
}
export function resolve(game, move, win = true, promotion = 'q') {
  const { from, to } = move,
    { board, turn } = game
  const attacker = board[from],
    defender = board[to]
  const lost = win ? defender : attacker
  const upgrade = win && promotes(attacker, to, board)
  if (win) board[to] = upgrade ? asSide(promotion, turn) : attacker
  board[from] = ''
  game.log.push({ from, to, attacker, defender, lost, win, upgrade: upgrade ? board[to] : '' })
  game.pending = null
  game.turn = enemy(turn)
  const key = position(game)
  game.seen[key] = (game.seen[key] || 0) + 1
  if (lost.toLowerCase() === 'k')
    game.result = {
      winner: enemy(side(lost)),
      reason: 'The ' + color(side(lost)) + ' king fell in battle.',
    }
  else if (game.seen[key] >= 3) game.result = { winner: '', reason: 'Threefold repetition.' }
  else if (!moves(board, game.turn).length) game.result = { winner: '', reason: 'No moves remain.' }
}

const value = { p: 1, n: 3, b: 3.5, r: 5, q: 8, k: 90 }
const worth = (p) => value[p.toLowerCase()] || 0
// Assess both material outcomes, then price in the opponent's best immediate threat.
export function chooseMove({ board, turn, level, log }) {
  const options = moves(board, turn)
  const exposed = danger(board, turn),
    king = board.indexOf(asSide('k', turn))
  const theirKing = board.indexOf(asSide('k', enemy(turn)))
  const risks = [0.18, 0.48, 0.72]
  let best,
    high = -Infinity
  for (const m of options) {
    const { from, to } = m,
      p = board[from],
      t = p?.toLowerCase(),
      victim = board[to]
    const future = board.slice()
    future[to] = promotes(p, to, board) ? asSide('q', turn) : p
    future[from] = ''
    const attacked = danger(future, turn)
    const guarded = danger(future, enemy(turn))
    let score = Math.random() * [3, 1, 0.45][level]
    score += 0.15 * (7 - Math.abs(3.5 - file(to)) - Math.abs(3.5 - rank(to)))
    if (victim) {
      const assist = Number(support(board, m, turn) >= 0) - Number(support(board, m, enemy(turn)) >= 0)
      score += 1.4 + worth(victim) * 1.35 - worth(p) * risks[level] * 0.6 + assist * 1.15
    }
    if (attacked.has(to)) score -= worth(p) * risks[level] * (guarded.has(to) ? 0.5 : 1)
    if (exposed.has(from) && !attacked.has(to)) score += worth(p) * risks[level] * 0.72
    if (attacked.has(t === 'k' ? to : king)) score -= 18 * level
    if (guarded.has(theirKing)) score += 2.2
    if (promotes(p, to, board)) score += 7
    if (t === 'p') score += 0.21 * (turn === 'w' ? 6 - rank(to) : rank(to) - 1)
    if (t === 'n' || t === 'b') score += 0.08 * targets(future, to).length
    if (log.at(-2)?.from === to && log.at(-2)?.to === from) score -= 2
    if (score > high) {
      high = score
      best = m
    }
  }
  return best
}
