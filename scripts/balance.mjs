import { Duel } from '../src/combat.js'
import { pieces, training } from '../src/rules.js'
let seed = 29221
Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
for (let l = 0; l < 3; l++)
  for (let tactic of ['stand', 'attack', 'mix']) {
    const wins = {},
      lengths = []
    let total = 0
    for (const a of pieces) {
      let won = 0,
        count = 0
      for (const b of pieces)
        for (let j = 0; j < 9; j++) {
          const d = new Duel(training(a, b, false, l, false, ['court', 'ice', 'fire'][j % 3]))
          let i = 0
          while (!d.done) {
            let c = { assist: true }
            if (tactic !== 'stand') {
              c.forward = d.dist > d.me.stats.reach * 0.8 ? 1 : 0
              if (i % 18 === 0) c.strike = 0.11
              if (tactic === 'mix') {
                if (!d.me.cool && i % 12 === 0) c.skill = true
                if (d.foe.attack && d.foe.attack.elapsed > 0.115) c.guard = true
                c.right = 0.26
                if (d.foe.guard) c.cut = 'low'
              }
            }
            d.step(1 / 60, c)
            i++
          }
          lengths.push(12 - d.time)
          total += +d.won
          won += +d.won
          count++
        }
      wins[a] = Math.round((won * 100) / count)
    }
    lengths.sort((a, b) => a - b)
    console.log(
      ['Squire', 'Knight', 'Legend'][l],
      tactic,
      Math.round((100 * total) / lengths.length) + '%',
      wins,
      'median s',
      lengths[lengths.length / 2].toFixed(2),
      'timeouts',
      lengths.filter((x) => x >= 12).length,
    )
  }
