export const realms = {
  court: {
    name: 'Highcourt',
    rule: 'Open ground. Win with steel, spells and footwork.',
    accent: '#e3ba76',
    tiles: [0xe5dccc, 0x414046],
  },
  ice: {
    name: 'Frostveil',
    rule: 'Cross the blue rune to refresh your skill. It moves after each use.',
    accent: '#94dcff',
    tiles: [0xb8e9ff, 0x213f6a],
  },
  fire: {
    name: 'Cinderfall',
    rule: 'The fire ring closes in. Outside it, stamina burns and guards break.',
    accent: '#ffa069',
    tiles: [0xe6955d, 0x31262e],
  },
}
export const boards = {
  classic: { name: 'Classic', hint: '8 × 8 · Full armies, conventional opening.' },
  rush: { name: 'Skirmish', hint: '6 × 6 · Twelve fighters per side. Pawns take one step.' },
  rift: { name: 'Fracture', hint: '8 × 8 · Four chasms block lines. Knights can leap across.' },
}
export function squares(layout, black = false) {
  const n = layout === 'rush' ? 6 : 8,
    start = n === 6 ? 9 : 0
  const list = Array.from({ length: n * n }, (_, i) => start + (i % n) + 8 * Math.floor(i / n))
  return black ? list.reverse() : list
}
