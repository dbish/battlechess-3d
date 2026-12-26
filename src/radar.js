import { file, rank, square, label, side, danger, support } from './rules.js'
import { figure } from './figures.js'

// Keep the army's home rank at the bottom, including when playing Black.
export function neighborhood(center, player, radius) {
  const sign = player === 'w' ? 1 : -1
  const tiles = []
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const x = file(center) + dx * sign,
        y = rank(center) + dy * sign
      tiles.push(x < 0 || x > 7 || y < 0 || y > 7 ? -1 : y * 8 + x)
    }
  }
  return tiles
}

export function radar(game, index, options, duel, threats) {
  const { board, player, log } = game
  const last = log.at(-1)
  const risk = threats && !duel ? danger(board, player) : null
  const cells = neighborhood(index, player, duel ? 1 : 2).map((i) => {
    if (i < 0 || (board[i] === null && game.layout === 'rush')) return '<span class="outside"></span>'
    if (board[i] === null) return '<span class="chasm" title="Chasm"></span>'
    if (duel && i === index) return '<span class="closeup"><i id="bearing"></i><i id="rival"></i></span>'
    const p = duel && i === game.pending.from ? '' : board[i]
    const legal = options.some((o) => o.i === i)
    const friend = p && side(p) === player
    const classes = [
      (file(i) + rank(i)) % 2 ? 'slate' : 'sand',
      i === index ? 'current' : legal ? (p ? 'capture' : 'available') : '',
      p && !friend ? 'hostile' : '',
      last?.to === i ? 'recent' : '',
      risk?.has(i) ? 'danger' : '',
    ]
    const name = square(i) + (p ? ' · ' + label(p) : '')
    const contents =
      (p ? figure(p) : '') +
      (legal && p && support(board, { from: index, to: i }, player) >= 0 ? '<b>✦</b>' : '')
    const attrs = `class="${classes.join(' ')}" id="tile${i}" title="${name}" aria-label="${name}"`
    return !duel && friend && i !== index && game.turn === player
      ? `<button data-act="fighter:${i}" ${attrs}>${contents}</button>`
      : `<span ${attrs}>${contents}</span>`
  })
  const recent = last
    ? label(last.attacker) +
      ' · ' +
      square(last.from) +
      (last.defender ? ' × ' : ' → ') +
      square(last.to)
    : 'White moves first'
  return `<aside class="radar" aria-label="Nearby fighters"><div class="tiles">${cells.join('')}${duel ? '' : '<i id="bearing"></i>'}</div>${duel ? '' : `<small>${recent}</small>`}</aside>`
}

export function track(player, me, foe) {
  const sign = player === 'w' ? 1 : -1
  const bearing = document.getElementById('bearing')
  bearing.style.transform = `rotate(${(player === 'w' ? Math.PI : 0) - me.dir}rad)`
  if (!foe) return
  for (const [node, fighter] of [
    [bearing, me],
    [document.getElementById('rival'), foe],
  ]) {
    node.style.left = 50 + sign * fighter.x * 11 + '%'
    node.style.top = 50 + sign * fighter.z * 11 + '%'
  }
}
