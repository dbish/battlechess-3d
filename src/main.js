import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/cinzel/latin-800.css'
import '@fontsource/eb-garamond/latin-500.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-600.css'
import './style.css'
import { icon } from './icons.js'
import { enable, levels, sound } from './audio.js'
import {
  newGame,
  training,
  side,
  color,
  label,
  names,
  pieces,
  file,
  rank,
  square,
  targets,
  moves,
  danger,
  promotes,
  support,
  resolve,
  chooseMove,
  asSide,
} from './rules.js'
import { realms, boards, squares } from './modes.js'
import { Arena } from './arena.js'
import { BasicDuel } from './basic.js'
import { classes, Duel, duration, rallyChance } from './combat.js'

const $ = (id) => document.getElementById(id)
const ui = $('ui'),
  overlay = $('overlay')
const settings = {
  volume: 65,
  muted: false,
  assist: true,
  quality: 2,
  motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  fov: 69,
  sensitivity: 50,
  ...read('prefs'),
}
let game = null,
  phase = 'home',
  panel = '',
  selected = -1,
  duel,
  view,
  arena,
  travel,
  fieldDrag,
  basic = false
let saved = read('match')
let setup = {
  realm: 'court',
  layout: 'classic',
  hero: 'q',
  player: 'w',
  pov: 'field',
  level: 1,
  a: 'p',
  b: 'r',
  defend: false,
  open: true,
}
const difficulties = ['Squire', 'Knight', 'Legend']
function read(key) {
  try {
    return JSON.parse(localStorage.getItem('iron.' + key))
  } catch {
    return null
  }
}
function store(key, val) {
  try {
    localStorage.setItem('iron.' + key, JSON.stringify(val))
  } catch {
    toast('Storage unavailable. Keep this tab open to continue.')
  }
}
function save() {
  if (game && !game.practice) {
    saved = game.result ? null : structuredClone(game)
    store('match', saved)
  }
}
let toastTimer
function toast(message) {
  $('toast').textContent = message
  $('toast').classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 2400)
}
const button = (act, text, symbol, primary = false) =>
  `<button class="action ${primary ? 'gold' : ''}" data-act="${act}"><i>${icon(symbol, 24)}</i><span>${text}</span>${icon('ChevronRight', 18)}</button>`
const round = (act, hint, sym) =>
  `<button data-act="${act}" title="${hint}" aria-label="${hint}" class="round">${icon(sym, 20)}</button>`
const gem = '<b class="gem"></b>'
const ornament = `<div class="ornament"><i></i>${gem}<img src="/crest.svg" alt="">${gem}<i></i></div>`
function tools() {
  return `<nav class="tools">${round('audio', settings.muted ? 'Unmute' : 'Mute', settings.muted ? 'VolumeX' : 'Volume2')}${round('settings', 'Settings', 'Settings')}${document.fullscreenEnabled ? round('fullscreen', document.fullscreenElement ? 'Exit full screen' : 'Full screen', document.fullscreenElement ? 'Shrink' : 'Expand') : ''}</nav>`
}
function home() {
  phase = 'home'
  panel = ''
  overlay.innerHTML = ''
  $('home').hidden = false
  $('world').hidden = true
  ui.innerHTML = `${tools()}<section class="menu">
 <div class="brand">${ornament}<h1><span>Iron</span> <span>Gambit</span></h1>
 <div class="tagline">${gem} First-person battle chess ${gem}</div></div>
 <div class="menuButtons">${saved ? button('continue', 'Continue match', 'Play', true) : ''}
 ${button('new', saved ? 'New match' : 'Play match', 'Swords', !saved)}
 ${button('arcade', 'Gauntlet', 'Crown')}
 ${button('practice', 'Duel practice', 'Crosshair')}
 ${button('guide', 'How to play', 'BookOpen')}</div>
 </section>`
}
$('embers').innerHTML = Array.from(
  { length: 56 },
  (_, i) =>
    `<i style="left:${Math.random() * 98}%;bottom:${Math.random() * 83 - 12}%;animation-delay:-${Math.random() * 12}s;animation-duration:${Math.random() * 8 + 5}s;width:${1 + Math.random() * 2}px"></i>`,
).join('')
home()

import { figure } from './figures.js'
const noKeys = () => ({ forward: 0, right: 0 })
let keys = {},
  one = noKeys(),
  mouseGuard = false,
  charging = 0,
  looking = 0
let aiDue = 0,
  guidePage = 0,
  threats = false,
  pausedFrom = '',
  pendingPromo,
  frame = 0,
  previous = 0,
  finishTime = 0
const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
function release() {
  ui.querySelectorAll('.pressed').forEach((b) => b.classList.remove('pressed'))
  if ($('knob')) $('knob').style.transform = ''
  fieldDrag = null
  $('carried')?.remove()
  pad = null
  drag = null
  held.low = held.guard = false
  keys = {}
  one = noKeys()
  mouseGuard = false
  charging = 0
  if (document.pointerLockElement) document.exitPointerLock()
}
function dialog(name, title, html, eyebrow = '', lock = false) {
  release()
  const scroll = panel === name ? overlay.querySelector('.popup')?.scrollTop : 0
  panel = name
  overlay.innerHTML = `<div class="shade"><section class="popup ${name}" role="dialog" aria-modal="true" aria-label="${title}">
 ${lock ? '' : round('close', 'Close', 'X')}
 ${eyebrow ? `<div class="eyebrow">${gem} ${eyebrow} ${gem}</div>` : ''}
 <h2>${title}</h2>${html}</section></div>`
  if (scroll) overlay.querySelector('.popup').scrollTop = scroll
  ui.inert = true
  overlay.querySelector('.gold,button:not(.round)')?.focus({ preventScroll: true })
}
function clear() {
  panel = ''
  overlay.innerHTML = ''
  ui.inert = false
  previous = performance.now()
}
function close() {
  if (panel === 'guide' || panel === 'settings') {
    if (pausedFrom === 'pause') return pause()
    if (pausedFrom === 'ready') return ready()
  }
  if (['promotion', 'over', 'report'].includes(panel)) return
  if (panel === 'ready') return pause()
  if (phase === 'home' || (panel === 'practice' && duel?.done)) return menu()
  if (panel === 'pause') return resume()
  clear()
}
function menu() {
  if (phase === 'load') {
    ++loadId
    arena?.renderer?.dispose()
    arena = null
  }
  if (basic) {
    basic = false
    arena = null
  }
  travel = null
  skipBrief = false
  release()
  clear()
  cancelAnimationFrame(frame)
  game = null
  duel = null
  view = null
  pausedFrom = ''
  home()
}
function switcher(key, list, current) {
  return `<div class="switch">${list.map(([value, str]) => `<button data-act="set:${key}:${value}" aria-pressed="${value === current}">${str}</button>`).join('')}</div>`
}
function choices(title, key, values, current) {
  return `<div class="field"><label>${title}</label>${switcher(key, values, current)}</div>`
}
function toggle(key, title, on) {
  return `<button class="toggle" data-act="toggle:${key}" aria-pressed="${on}"><span>${title}</span><b></b></button>`
}
const realmPicker = () =>
  `<div class="field"><label>Arena</label><div class="realms">${Object.entries(realms)
    .map(
      ([id, r]) =>
        `<button data-act="set:realm:${id}" aria-pressed="${id === setup.realm}" class="${id}">${icon({ court: 'Castle', ice: 'Snowflake', fire: 'Flame' }[id], 25)}${r.name}</button>`,
    )
    .join('')}</div><p class="description">${realms[setup.realm].rule}</p></div>`
const layoutPicker = () =>
  choices(
    'Board',
    'layout',
    Object.entries(boards).map(([id, b]) => [id, b.name]),
    setup.layout,
  ) + `<p class="description">${boards[setup.layout].hint}</p>`
const chooser = (
  key,
  title,
  t,
) => `<div class="field"><label>${title} <strong>${names[t]}</strong></label>
 <div class="pieces">${pieces.map((p) => `<button title="${names[p]}" aria-label="${title} ${names[p]}" data-act="set:${key}:${p}" aria-pressed="${t === p}">${figure(asSide(p, key === 'b' ? 'b' : 'w'))}</button>`).join('')}</div></div>`
function arcade() {
  const { hero } = setup
  dialog(
    'arcade',
    'Gauntlet',
    `<p>One fighter. Six rivals. Two lives.</p>
 <p class="hint">Fight through all three arenas. Consecutive hits, parries and quick wins earn bonus points.</p>
 ${chooser('hero', 'Your fighter', hero)}
 <div class="role">${figure(hero.toUpperCase())}<div><strong>${classes[hero].skill}</strong><p>${classes[hero].tip}</p></div></div>
 <p class="hint">Personal best · ${Number(read('record')) || 0} points</p>
 ${button('run', 'Begin run', 'Swords', true)}`,
    'Survival challenge',
  )
}
function roundGame(run) {
  const { hero, index } = run
  const realm = ['court', 'ice', 'fire', 'ice', 'court', 'fire'][index]
  const opponent = 'pnrbqk'[index]
  const g = training(hero, opponent, false, Math.floor(index / 2), index === 0 || index === 3, realm)
  g.run = run
  begin(g)
}
function endRound() {
  const r = game.run,
    d = duel
  const points =
    (d.won ? 200 + Math.ceil(d.time) * 10 : 0) +
    d.stats.parries * 25 +
    d.stats.hits * 20 +
    Math.max(0, d.stats.combo - 1) * 40
  r.score += points
  if (d.won) r.index++
  else r.lives--
  const done = r.index === 6 || r.lives === 0
  const best = Math.max(Number(read('record')) || 0, r.score)
  store('record', best)
  dialog(
    'report',
    done ? (r.lives ? 'Champion' : 'Run ended') : d.won ? 'Round won' : 'Life lost',
    `
  <p>${r.index} of 6 rivals defeated · ${r.lives} lives left</p>
  <p class="hint">${d.stats.hits} hits · ${d.stats.parries} parries · Best chain ×${d.stats.combo}</p>
  <div class="points">${r.score} pts <small>+${points}</small></div>
  <p class="hint">${done ? 'Personal best · ' + best : 'Next · ' + names['pnrbqk'[r.index]]}</p>
  ${button(done ? 'run' : 'next', done ? 'New run' : d.won ? 'Next duel' : 'Retry duel', 'Swords', true)}${button('menu', 'Main menu', 'Home')}`,
    'Gauntlet',
    true,
  )
}
function setupPanel(practice) {
  const { level, player, a, b, defend, open } = setup
  const diff = choices(
    'Opponent skill',
    'level',
    difficulties.map((name, i) => [i, name]),
    level,
  )
  const sideChoice = choices(
    'Your army',
    'player',
    [
      ['w', figure('K') + ' White'],
      ['b', figure('k') + ' Black'],
    ],
    player,
  )
  if (!practice) {
    dialog(
      'new',
      'Play match',
      `<div class="columns"><div>${sideChoice}${choices(
        'Starting view',
        'pov',
        [
          ['field', '3D field'],
          [true, 'First person'],
          [false, 'Map'],
        ],
        setup.pov,
      )}${diff}</div><div>${realmPicker()}${layoutPicker()}</div></div>
   ${saved ? '<p class="notice">Starting will replace your saved match.</p>' : '<p class="hint">Your match saves automatically in this browser.</p>'}
   ${button('start', 'Start match', 'Swords', true)}`,
      'Defeat the enemy king',
    )
  } else {
    dialog(
      'practice',
      'Duel practice',
      `<div class="columns"><div>${choices(
        'Your role',
        'defend',
        [
          [false, 'White · Attack'],
          [true, 'Black · Defend'],
        ],
        defend,
      )}
   ${chooser('a', defend ? 'Opponent' : 'Your fighter', a)}${chooser('b', defend ? 'Your fighter' : 'Opponent', b)}
   </div><div>${realmPicker()}${diff}${toggle('open', 'White bishop support', open)}</div></div>
   ${button('train', 'Enter duel', 'Swords', true)}`,
      'Training ground · d5',
    )
  }
}
const guidePages = ['Match', 'Combat', 'Moves', 'Fighters']
function guide() {
  const keyRows = [
    ['W A S D', 'Move'],
    ['Mouse / arrows', 'Look around'],
    ['Click / F', 'Strike · Hold for heavy'],
    ['Right click / R', 'Guard · Tap to parry'],
    ['Space', 'Dodge in move direction'],
    ['C / Ctrl', 'Crouch'],
    ['E', 'Use fighter skill'],
    ['Q', 'Call bishop support'],
    ['Tab', 'Map / first person on your turn'],
    ['Esc / P', 'Pause'],
  ]
  const pages = [
    `<p><strong>Defeat the opposing king.</strong> Drag a fighter onto a gold ring or tap a fighter and its destination. Red rings start duels. Switch to first person to walk with WASD or the stick. Aim and press E to move, or use a destination marker. White moves first.</p>
 <p>Pieces move as in chess, with no castling or en passant. Check is a warning. Kings can fight and may move into danger. A pawn reaching the far rank can promote.</p>
 <p>Captures start a duel. The winner holds the square and the loser is removed. Wounds reset. Three identical positions or a side with no moves ends the match in a draw.</p>`,
    `<p>Land three hits or lead after ${duration} seconds. Ties favor the defender. Guard in the direction of the attack and watch your stamina. A heavy strike drains more guard. The thin bar under your rival’s health shows their stamina.</p>
 <div class="keys">${keyRows.map(([key, text]) => `<div><kbd>${key}</kbd>${text}</div>`).join('')}</div>
 <p>Call a bishop on a clear diagonal once per fight. Step away from the orange line. The bolt stuns either fighter, even you. On touchscreens, drag left to walk and right to look.</p>`,
    `<p><strong>Direct the blade.</strong> Hold Strike and swipe on the button or drag the mouse, then release. Up thrusts for reach. Down cuts low under a high guard. Left and right sweep from opposite sides. Hold for 0.36 s to add weight.</p>
    <p><strong>Mix your attacks.</strong> Skilled opponents learn repeated cuts. Tap guard during an early wind-up to feint. Time a parry just before impact, then strike for a fast counter. Land another hit within 2.1 s to chain. A heavy strike drains extra guard.</p>
    <p><strong>Second wind.</strong> A clean hit can refill stamina, reload and refresh your skill once per fight. The chance starts at 8%, rises by 6 points per power tier above you, and gets 10 more on your last heart.</p>
    <p><strong>Control space.</strong> Move sideways and dodge to flank. Guard or sidestep a frost lance. Retreat when a violet queen blinks. On Frostveil, cross the blue rune to recharge. On Cinderfall, stay inside the shrinking ring.</p>
    <p>On phones, use the left stick to move. Drag the right side to aim. Tap or swipe the sword to attack. Landscape gives you a wider view.</p>`,
    pieces
      .map(
        (t) =>
          `<div class="role">${figure(t.toUpperCase())}<div><strong>${names[t]} · ${classes[t].kit} · Power ${classes[t].power}</strong><p>${classes[t].skill} — ${classes[t].tip}</p></div></div>`,
      )
      .join(''),
  ]
  dialog(
    'guide',
    'How to play',
    `${switcher(
      'page',
      guidePages.map((v, i) => [i, v]),
      guidePage,
    )}<div class="reading">${pages[guidePage]}</div>`,
    'Field manual',
  )
}
function preferences() {
  const range = (key, text, min, max) =>
    `<label class="range">${text} <output id="${key}">${settings[key]}</output><input aria-label="${text}" data-pref="${key}" type="range" min="${min}" max="${max}" value="${settings[key]}"></label>`
  dialog(
    'settings',
    'Settings',
    `${range('volume', 'Sound volume', 0, 100)}${range('sensitivity', 'Look sensitivity', 1, 100)}${range('fov', 'Field of view', 55, 90)}
 ${choices(
   'Graphics quality',
   'quality',
   [
     [0, 'Low'],
     [1, 'Medium'],
     [2, 'High'],
   ],
   settings.quality,
 )}
 ${toggle('assist', 'Face opponent automatically', settings.assist)}
 ${toggle('motion', 'Camera motion & embers', settings.motion)}
 ${button('close', 'Done', 'Check', true)}`,
    'Game options',
  )
}
function prefs() {
  store('prefs', settings)
  levels(settings)
  $('embers').hidden = !settings.motion
  if (phase === 'home') ui.querySelector('.tools').outerHTML = tools()
  else if (arena && ['duel', 'view'].includes(phase)) arena.resize(settings)
}
$('embers').hidden = !settings.motion
document.addEventListener('input', (e) => {
  const k = e.target.dataset.pref
  if (k) {
    settings[k] = Number(e.target.value)
    $(k).textContent = settings[k]
    if (k === 'volume') settings.muted = false
    prefs()
  }
})
function pause() {
  if (phase === 'home' || phase === 'load' || duel?.done) return
  pausedFrom = ''
  dialog(
    'pause',
    'Paused',
    `${button('resume', 'Resume', 'Play', true)}${button('guide', 'How to play', 'BookOpen')}${button('settings', 'Settings', 'Settings')}${button('menu', 'Main menu', 'Home')}
 <p class="hint">${game.run ? 'Leaving ends your run. Your best score is saved.' : game.practice ? 'Practice does not affect your saved match.' : 'Match saved. An unfinished duel restarts when you continue from the menu.'}</p>`,
  )
}
function resume() {
  clear()
  if (phase === 'duel' && !duel.started) ready()
  if (phase === 'map') map()
}
function begin(g) {
  travel = null
  clear()
  game = g
  game.realm ??= 'court'
  game.layout ??= 'classic'
  document.body.dataset.realm = game.realm
  selected = -1
  threats = false
  duel = null
  aiDue = 0
  save()
  if (game.pending?.outcome != null) return finishMove(game.pending, game.pending.outcome)
  if (game.pending) return enter(true)
  if (game.pov) return enter(false)
  map()
}
function choose(i) {
  if (game.turn !== game.player || panel || travel) return
  const board = game.board
  if (side(board[i]) === game.player) {
    selected = selected === i && phase === 'map' ? -1 : i
    if (phase === 'view') return enter(false)
    sound('ui')
    map()
    return
  }
  if (selected < 0 || !targets(board, selected).includes(i)) {
    if (selected >= 0) toast('Choose a highlighted square.')
    else toast('Choose one of your fighters first.')
    return
  }
  playMove({ from: selected, to: i })
}
function playMove(m) {
  if (game.board[m.to]) {
    game.pending = m
    save()
    enter(true)
  } else if (phase === 'view' && settings.motion) {
    release()
    travel = { ...m, elapsed: 0 }
    $('markers').replaceChildren()
    $('moveHint').textContent = label(game.board[m.from]) + ' → ' + square(m.to)
  } else finishMove(m, true)
}
function finishMove(m, won, upgrade) {
  if (won && promotes(game.board[m.from], m.to, game.board) && game.player === game.turn && !upgrade) {
    pendingPromo = m
    dialog(
      'promotion',
      'Promote pawn',
      `<div class="pieces">${['q', 'r', 'b', 'n'].map((t) => `<button data-act="promote:${t}">${figure(asSide(t, game.player))}${names[t]}</button>`).join('')}</div>`,
      'Choose a fighter',
      true,
    )
    return
  }
  clear()
  resolve(game, m, won, upgrade)
  save()
  sound('move')
  if (side(game.board[m.to]) === game.player) selected = m.to
  else if (side(game.board[selected]) !== game.player) selected = -1
  aiDue = 0
  duel = null
  if (!game.result && game.pov) return enter(false)
  selected = -1
  map()
  if (game.result) {
    const { winner, reason } = game.result
    dialog(
      'over',
      winner ? (winner === game.player ? 'Victory' : 'Defeat') : 'Draw',
      `<p>${reason}</p>
    <p class="hint">${game.log.length} ${game.log.length === 1 ? 'turn' : 'turns'} · ${game.log.filter((m) => m.defender).length} ${game.log.filter((m) => m.defender).length === 1 ? 'duel' : 'duels'}</p>
    ${button('again', 'Play again', 'RotateCcw', true)}${button('menu', 'Main menu', 'Home')}`,
      'Match complete',
      true,
    )
  }
}
function map() {
  travel = null
  release()
  clear()
  phase = 'map'
  cancelAnimationFrame(frame)
  $('home').hidden = false
  $('world').hidden = true
  const { turn, player, board, log } = game,
    human = turn === player,
    last = log.at(-1)
  const options = selected < 0 ? [] : targets(board, selected)
  const risk = danger(board, player),
    warning = risk.has(board.indexOf(asSide('k', player)))
  const reversed = player === 'b',
    cells = []
  const order = squares(game.layout, reversed),
    n = Math.sqrt(order.length)
  for (let j = 0; j < order.length; j++) {
    const i = order[j],
      p = board[i],
      allows = options.includes(i)
    if (p === null) {
      cells.push('<div class="gap" aria-label="Chasm"></div>')
      continue
    }
    const cls = [
      (file(i) + rank(i)) % 2 ? 'black' : 'white',
      i === selected ? 'selected' : '',
      allows ? (p ? 'capture' : 'can') : '',
      last && [last.from, last.to].includes(i) ? 'recent' : '',
      threats && risk.has(i) ? 'danger' : '',
    ]
    cells.push(`<button data-act="square:${i}" class="${cls.join(' ')}" aria-label="${square(i)}${p ? ' ' + label(p) : ''}" ${!human ? 'disabled' : ''}>
     ${j % n === 0 ? '<small>' + square(i)[1] + '</small>' : ''}${j >= order.length - n ? '<small class="file">' + square(i)[0] + '</small>' : ''}
     ${p ? figure(p) : ''}${allows && p && support(board, { from: selected, to: i }, player) >= 0 ? '<i class="bishopMark">✦</i>' : ''}</button>`)
  }
  const status = warning
    ? 'Your king is under threat'
    : !human
      ? 'Your opponent is planning…'
      : selected < 0
        ? 'Select a fighter to move.'
        : label(board[selected]) + ' · ' + square(selected)
  const movesMade = log
    .slice(-6)
    .reverse()
    .map(
      (
        m,
      ) => `<li>${figure(m.attacker)}<span>${square(m.from)} ${m.defender ? '×' : '→'} ${square(m.to)}</span>
  <small>${m.upgrade ? 'Promoted to ' + names[m.upgrade.toLowerCase()] : m.defender ? (m.win ? 'Captured' : 'Defended') : names[m.attacker.toLowerCase()]}</small></li>`,
    )
    .join('')
  ui.innerHTML = `<section class="mapScreen"><div class="mapTop"><div class="mapTitle"><img src="/crest.svg" alt="">Iron Gambit</div>
 <div class="mapActions">${round('guide', 'How to play', 'BookOpen')}${round('pause', 'Pause game', 'Pause')}</div></div>
 <div class="table"><div class="boardFrame"><div class="board" style="--cols:${n}">${cells.join('')}</div></div>
 <aside class="log"><div class="eyebrow">${gem} Turn ${Math.floor(log.length / 2) + 1} · You play ${color(player)}</div>
 <h2>${human ? 'Your move' : color(turn) + ' moves'}</h2><p class="${warning ? 'alert' : ''}">${status}</p>
 <div class="boardMeta">${realms[game.realm].name} · ${boards[game.layout].name}</div><div class="past"><div class="eyebrow">Move history</div><ol>${movesMade || '<li>White moves first.</li>'}</ol></div>
 <div class="legend"><span>● &nbsp;Move</span><span>◯ &nbsp;Duel</span><span>✦ &nbsp;Support</span></div>
 <div class="mapButtons"><button data-act="threats" aria-pressed="${threats}" class="sub">${icon('Shield', 17)} ${threats ? 'Hide' : 'Show'} threats</button>
 <button data-act="view" class="sub" ${human ? '' : 'disabled'}>${icon('Eye', 18)} 3D view <kbd>Tab</kbd></button></div></aside></div></section>`
  if (!human && !game.result) {
    const now = performance.now()
    aiDue = now + 380
    const think = () => {
      if (phase !== 'map' || game.turn === game.player) return
      if (panel || performance.now() < aiDue) {
        frame = requestAnimationFrame(think)
        return
      }
      playMove(chooseMove(game))
    }
    frame = requestAnimationFrame(think)
  }
}

const hp = (h) => [1, 2, 3].map((n) => `<i class="${n <= h ? 'full' : ''}"></i>`).join('')
let skipBrief = false
let flashUntil = 0,
  aimTarget = -1,
  loadId = 0
function feedback(kind, f) {
  const mine = f === duel.me
  const words = {
    rally: mine ? 'Second wind · Recharged' : 'Enemy recharged',
    block: mine ? 'Blocked' : 'Guarded',
    miss: mine ? 'Miss' : '',
    break: mine ? 'Guard broken' : 'Guard shattered',
    hit: mine ? 'Wounded' : duel.me.combo > 1 ? 'Chain ×' + duel.me.combo : 'Hit',
    signal: mine ? 'Bishop firing' : 'Incoming bolt',
    parry: mine ? 'Parry' : 'Parried',
    stun: mine ? 'Stunned' : 'Staggered',
    exhaust: mine ? 'Exhausted' : '',
    reload: 'Reloading',
    skill: f.stats.skill,
    freeze: mine ? 'Rooted' : 'Frozen',
    feint: mine ? 'Feint' : '',
    rune: mine ? 'Skill refreshed' : 'Rune claimed',
    blink: mine ? 'Piercing strike ready' : 'Veil step',
  }
  if (kind !== 'reload') sound(kind)
  if (touch && settings.motion && navigator.vibrate && (kind === 'parry' || (kind === 'hit' && mine)))
    navigator.vibrate(kind === 'parry' ? 14 : 28)
  if (['block', 'hit', 'parry', 'break', 'stun'].includes(kind)) arena.flash(duel)
  if (!words[kind]) return
  flashUntil = performance.now() + 1050
  $('feedback').textContent = words[kind]
  $('feedback').className = mine && ['stun', 'break', 'exhaust', 'hit'].includes(kind) ? 'red' : ''
}
function mobileControls(fight) {
  return `<div class="touchPad" id="movePad"><div id="knob"></div></div>
 ${
   fight
     ? `<div class="touchButtons">
   <button data-hold="skill">${icon('Crown')}<span id="skillLabel">Skill</span></button><button data-hold="call" ${duel.me.assist < 0 ? 'hidden' : ''}>${icon('BowArrow')}Call</button><button data-hold="low">${icon('ChevronDown')}Duck</button>
   <button data-hold="dodge">${icon('Footprints')}Dodge</button><button data-hold="guard">${icon('Shield')}Guard</button><button data-hold="strike">${icon('Swords', 27)}Strike</button>
   </div>`
     : ''
 }`
}
function miniBoard() {
  const options = game.turn === game.player ? targets(game.board, selected) : []
  const last = game.log.at(-1)
  const recent = last
    ? label(last.attacker) +
      ' · ' +
      square(last.from) +
      ' ' +
      (last.defender ? '×' : '→') +
      ' ' +
      square(last.to)
    : 'White moves first'
  const threatened = danger(game.board, game.player).has(game.board.indexOf(asSide('k', game.player)))
  const tiles = squares(game.layout, game.player === 'b').map((i) => {
    const p = game.board[i]
    if (p === null) return '<i class="gap"></i>'
    const mark =
      selected === i
        ? 'current'
        : options.includes(i)
          ? p
            ? 'duelTarget'
            : 'available'
          : last?.to === i
            ? 'last'
            : ''
    return `<i class="${(rank(i) + file(i)) % 2 ? 'slate' : 'sand'} ${mark}">${p ? figure(p) : ''}</i>`
  })
  return `<button class="mini" data-act="map" aria-label="Open tactical map"><span style="--cols:${Math.sqrt(tiles.length)}">${tiles.join('')}</span><small>${threatened ? 'King under threat' : recent}</small></button>`
}
function hud() {
  const fight = phase === 'duel',
    p = fight ? duel.me.p : game.board[selected]
  const field = !fight && game.field
  const last = game.log.at(-1)
  const underThreat =
    !fight && danger(game.board, game.player).has(game.board.indexOf(asSide('k', game.player)))
  const hint = fight
    ? ''
    : game.turn !== game.player
      ? color(game.turn) + ' moves…'
      : underThreat
        ? 'Your king is under threat'
        : !targets(game.board, selected).length
          ? 'No moves here · Choose another fighter'
          : field
            ? 'Drag a fighter or tap a ring to move'
            : touch
              ? 'Drag to look · Tap a destination'
              : 'WASD walk · Drag to look · E to move'
  const health = (f, id) =>
    `<div class="health">${figure(f.p)}<div><strong>${label(f.p)}</strong><div class="hearts" id="${id}">${hp(f.hp)}</div>${f === duel.foe ? '<div class="guardMeter"><i id="guardMeter"></i></div>' : ''}</div></div>`
  ui.innerHTML = `<div class="hud ${fight ? 'fight' : field ? 'scout overview' : 'scout'}">
   <div class="vignette"></div><div class="look" id="look"></div>
   ${
     fight
       ? `<div id="damage"></div>
     <div class="score">${health(duel.me, 'myHP')}<div id="timer">${duration}</div>${health(duel.foe, 'theirHP')}</div>
     <div id="direction"></div><div id="cue"></div><div id="feedback"></div>
     <div id="condition"></div><div class="readiness">
       <div class="energy"><i id="stamina"></i></div><div id="reach"></div>
       <div class="abilities"><span id="ability"></span><span id="support"></span></div>
     </div>
     <div class="controls"><span><kbd>WASD</kbd> Move</span><span><kbd>Click</kbd> Strike</span><span><kbd>R</kbd> Guard</span><span><kbd>Space</kbd> Dodge</span><span><kbd>C</kbd> Duck</span></div>`
       : `<div class="portrait">${figure(p)}<span>${label(p)} · ${square(selected)}</span></div>
     ${field ? `<div id="badges"></div>${last ? `<div class="turnNote">${label(last.attacker)} · ${square(last.from)} ${last.defender ? '×' : '→'} ${square(last.to)}</div>` : ''}` : ''}<div id="markers"></div>${field ? '' : miniBoard()}
     <div class="scoutBottom"><p id="moveHint">${hint}</p>
     <button class="sub" data-act="cycle">${icon('ChevronsRight', 16)} Next fighter</button>
     <button class="sub" data-act="camera">${icon('Eye', 16)} ${field ? 'First person' : 'All pieces'}</button>
     <button class="sub" data-act="map">${icon('Map', 16)} Map <kbd>Tab</kbd></button></div>`
   }
   <div class="cross"></div><div class="pauseBtn">${round('pause', 'Pause game', 'Pause')}</div>
   ${mobileControls(fight)}</div>`
}
function mountArena() {
  const options = !duel && game.turn === game.player ? targets(game.board, selected) : []
  arena.mount(game, duel ? duel.to : selected, duel, settings, options)
  arena.draw(duel, view, 0, settings)
}
function useBasic(error) {
  if (error) console.warn('Using basic graphics', error)
  basic = true
  arena?.renderer?.dispose()
  arena = null
  if (!duel) {
    game.pov = false
    save()
    map()
    toast('Using the map. Select 3D view to try again.')
    return false
  }
  arena = new BasicDuel($('world'))
  mountArena()
  return true
}
function lostGraphics(event) {
  event.preventDefault()
  if (event.target !== arena?.renderer?.domElement) return
  if (phase === 'load') return skipLoad()
  if (phase === 'duel' || phase === 'view') {
    if (useBasic()) {
      if (panel === 'ready') ready()
      else if (!panel && !duel.done) pause()
      toast('Switched to basic graphics')
    }
  } else {
    arena = null
  }
}
function skipLoad() {
  if (phase !== 'load') return
  ++loadId
  if (useBasic()) showArena()
}
async function enter(fight) {
  const keepView = phase === 'view' && !fight && view?.index === selected
  release()
  clear()
  cancelAnimationFrame(frame)
  travel = null
  phase = 'load'
  const id = ++loadId
  if (!fight && selected < 0) {
    const start = game.player === 'w' ? 52 : 12
    const last = game.log.findLast((m) => side(m.attacker) === game.player)?.to
    const playable = moves(game.board, game.player)
    selected =
      [last, start, playable[0]?.from].find((i) => playable.some((m) => m.from === i)) ??
      game.board.indexOf(asSide('k', game.player))
  }
  duel = fight ? new Duel(game, feedback) : null
  view = {
    index: selected,
    x: 0,
    z: 0,
    dir: keepView ? view.dir : game.player === 'w' ? Math.PI : 0,
    pitch: keepView ? view.pitch : -0.075,
    step: 0,
  }
  if (fight) duel.me.pitch = -0.082
  if (!fight) {
    game.pov = true
    basic = false
    save()
  }
  let deadline
  try {
    if (!basic && (!arena || arena instanceof BasicDuel)) {
      ui.innerHTML = `<div class="loading">${ornament}<h2>Entering ${realms[game.realm].name}</h2>
        <button class="sub" data-act="basic">${fight ? 'Play with basic graphics' : 'Open tactical map'}</button>
        <button class="sub" data-act="menu">Main menu</button><div></div></div>`
      arena = new Arena($('world'))
      arena.renderer.domElement.addEventListener('webglcontextlost', lostGraphics)
      deadline = setTimeout(() => {
        if (id === loadId) skipLoad()
      }, 15000)
      await arena.ready
      if (id !== loadId || phase !== 'load') return
    }
    if (basic && !arena) arena = new BasicDuel($('world'))
    mountArena()
  } catch (error) {
    if (id !== loadId || phase !== 'load') return
    if (!useBasic(error)) return
  } finally {
    clearTimeout(deadline)
  }
  showArena()
}
function showArena() {
  const fight = !!duel
  $('world').hidden = false
  $('home').hidden = true
  phase = fight ? 'duel' : 'view'
  hud()
  if (fight) {
    meters(performance.now())
    if (skipBrief) {
      skipBrief = false
      duel.started = true
    } else ready()
  } else {
    aiDue = game.turn !== game.player ? performance.now() + 420 : 0
    markers()
  }
  previous = performance.now()
  frame = requestAnimationFrame(loop)
}
function ready() {
  const { me, foe, attacking } = duel
  const myLine = me.assist >= 0,
    theirLine = foe.assist >= 0
  const assist = myLine
    ? 'Your bishop on ' + square(me.assist) + ' can fire once. Step aside before calling.'
    : theirLine
      ? 'Enemy bishop covering the diagonal. Watch for a bolt.'
      : 'No clear line for bishop support.'
  dialog(
    'ready',
    names[me.t] + ' vs ' + names[foe.t],
    `
  <p>${basic ? 'Basic graphics · ' : ''}${me.stats.kit} · ${me.stats.skill}</p>
  <p class="hint">${me.stats.tip} ${assist}</p><p class="odds">Power ${me.stats.power} vs ${foe.stats.power} · ${Math.round(rallyChance(me, foe) * 100)}% second wind on hit</p><div class="arenaRule">${realms[game.realm].name} · ${realms[game.realm].rule}</div>
  <div class="duelkeys">${touch ? 'Left stick moves · Swipe Strike to aim a cut' : 'WASD move · Drag strike · R guard · E skill' + (myLine ? ' · Q call' : '')}</div>
  ${button('fight', 'Fight', 'Swords', true)}<button class="instructions" data-act="guide">How to play</button>`,
    game.run
      ? `Gauntlet · ${game.run.index + 1} of 6 · ${game.run.lives} lives`
      : `${attacking ? 'Attacking' : 'Defending'} ${square(duel.to)} · Three hits to win`,
  )
}
function report() {
  release()
  if (game.run) return endRound()
  const { won, timeout, attacking, me, foe } = duel
  const why = timeout
    ? me.hp === foe.hp
      ? 'Time expired. The defender wins ties.'
      : 'Time expired. The fighter with more hits wins.'
    : 'Three clean hits decided the fight.'
  dialog(
    'report',
    won ? 'Duel won' : 'Duel lost',
    `<p>${label((won ? me : foe).p)} holds ${square(duel.to)}.</p><p class="hint">${why}</p>
 ${game.practice ? button('rematch', 'Fight again', 'RotateCcw', true) + button('swap', 'Switch sides', 'Shield') + button('practice', 'Change fighters', 'Swords') + button('menu', 'Main menu', 'Home') : button('finish', 'Continue', 'ArrowRight', true)}`,
    (attacking ? 'Attack' : 'Defense') + ' · ' + (3 - foe.hp) + ' – ' + (3 - me.hp),
    true,
  )
}
function text(id, str) {
  const el = $(id)
  if (el.textContent !== String(str)) el.textContent = str
}
function meters(now) {
  const { me, foe, time, dist, off } = duel
  for (const [f, id] of [
    [me, 'myHP'],
    [foe, 'theirHP'],
  ]) {
    if ($(id).dataset.hp != f.hp) {
      $(id).innerHTML = hp(f.hp)
      $(id).dataset.hp = f.hp
    }
  }
  text('timer', Math.max(0, Math.ceil(time)))
  $('timer').classList.toggle('red', time < 4)
  for (const [id, f] of [
    ['stamina', me],
    ['guardMeter', foe],
  ]) {
    const el = $(id)
    el.style.transform = 'scaleX(' + Math.max(0, f.energy / 100) + ')'
    el.classList.toggle('depleted', f.energy < 25)
  }
  $('damage').style.opacity = me.flash * 1.35
  const visible = Math.abs(off) < 0.96
  text('direction', visible ? '' : off > 0 ? '◀' : '▶')
  $('direction').style.left = off > 0 ? '8%' : '92%'
  const cue = foe.attack
    ? foe.attack.kind === 'astral'
      ? 'Astral fire'
      : foe.attack.kind === 'frost'
        ? 'Frost lance'
        : foe.attack.kind === 'bolt'
          ? 'Crossbow'
          : foe.attack.kind === 'skill'
            ? foe.stats.skill
            : (foe.attack.kind === 'heavy' ? 'Heavy ' : '') + cutName(foe.attack.cut)
    : foe.ward > 0.1
      ? 'Recovering'
      : foe.guard
        ? 'Guarding'
        : foe.buff
          ? foe.stats.skill
          : foe.stun
            ? 'Staggered'
            : ''
  const response = !foe.attack
    ? ''
    : foe.attack.pierce || ['astral', 'frost', 'bolt'].includes(foe.attack.kind)
      ? ' · Dodge'
      : foe.attack.cut === 'low'
        ? ' · Guard low'
        : ' · Guard'
  text('cue', visible ? cue + response : '')
  $('cue').style.setProperty(
    '--wind',
    foe.attack ? Math.min(1, foe.attack.elapsed / foe.attack.wind / 0.8) : 0,
  )
  $('cue').className = foe.attack ? 'warn' : ''
  if (flashUntil < now) text('feedback', '')
  const cast = me.t === 'q' && dist > 2.75 && !me.load && !me.pierce
  const reach = dist <= me.stats.reach || (me.t === 'b' && !me.load)
  const effect = me.ice
    ? 'Rooted'
    : me.burning
      ? 'Return to the ring'
      : me.counter
        ? 'Counter now'
        : me.pierce
          ? 'Piercing strike'
          : me.runeFlash
            ? 'Recharged'
            : me.chain && me.combo > 1
              ? 'Chain ×' + me.combo
              : ''
  text('condition', effect)
  $('condition').className = me.ice ? 'frost' : me.burning ? 'burn' : me.pierce ? 'veil' : ''
  const skillBtn = ui.querySelector('[data-hold="skill"]')
  skillBtn.classList.toggle('dim', !!me.cool)
  text('skillLabel', me.cool ? me.cool.toFixed(1) + 's' : 'Skill')
  ui.querySelector('[data-hold="call"]').hidden = me.assist < 0
  const state = me.stun
    ? 'Stunned'
    : me.guard
      ? 'Guarding'
      : me.recover > 0.32
        ? 'Recovering'
        : me.buff
          ? me.stats.skill
          : charging
            ? cast && now - charging >= 360
              ? 'Astral fire'
              : (now - charging > 360 ? 'Heavy ' : '') + cutName(gesture())
            : cast
              ? 'Hold strike to cast'
              : me.t === 'b' && me.load && dist > 1.52
                ? 'Reloading'
                : reach
                  ? 'In reach'
                  : 'Close distance'
  text('reach', state + ' · ' + dist.toFixed(1) + ' m')
  text(
    'ability',
    (touch ? '' : 'E  ') + me.stats.skill + (me.cool ? '  ' + Math.ceil(me.cool) + 's' : ''),
  )
  $('ability').classList.toggle('dim', !!me.cool)
  text('support', me.assist >= 0 ? (touch ? '' : 'Q  ') + 'Bishop · ' + square(me.assist) : '')
}
function badges() {
  const layer = $('badges')
  if (!layer) return
  if (!layer.children.length) {
    layer.innerHTML = arena.watchers
      .map(
        ({ index }) =>
          `<span class="insignia ${side(game.board[index])} ${selected === index ? 'chosen' : ''}" aria-label="${label(game.board[index])} ${square(index)}">${figure(game.board[index])}</span>`,
      )
      .join('')
  }
  arena.badges().forEach(({ index, x, y }, i) => {
    const badge = layer.children[i]
    badge.style.left = x + '%'
    badge.style.top = y + '%'
    badge.classList.toggle('chosen', selected === index)
  })
}
function markers() {
  if (game.field) badges()
  if (game.turn !== game.player || travel) return
  if (game.field) {
    const list = arena.labels()
    $('markers').innerHTML = list
      .map(
        (t) =>
          `<button class="destination ${t.piece ? 'opp' : ''}" data-act="square:${t.i}" style="left:${t.left}%;top:${t.top}%" aria-label="${t.piece ? 'Duel' : 'Move'} ${square(t.i)}">${square(t.i)}</button>`,
      )
      .join('')
    return
  }
  const list = arena.labels().sort((a, b) => b.depth - a.depth)
  // Destinations along the same file can project to nearly identical pixels.
  const gap = (100 * (innerWidth < 760 ? 25 : 34)) / innerHeight
  for (let i = 0; i < list.length; i++) {
    for (let j = 0; j < i; j++) {
      if (
        Math.abs(list[i].left - list[j].left) * innerWidth < 9000 &&
        Math.abs(list[i].top - list[j].top) < gap
      )
        list[i].top = list[j].top + gap
    }
  }
  aimTarget = -1
  let best = 6
  for (const t of list) {
    const d = Math.hypot(t.left - 50, t.top - 50)
    if (d < best) {
      aimTarget = t.i
      best = d
    }
  }
  const ids = list.map((t) => t.i).join()
  const m = $('markers')
  if (m.dataset.ids !== ids) {
    m.dataset.ids = ids
    m.innerHTML = list
      .map(
        (t) =>
          `<button class="marker ${t.friend ? 'friend' : t.piece ? 'opp' : ''}" data-act="square:${t.i}">${t.friend ? names[t.piece.toLowerCase()] : t.piece ? 'Duel' : 'Move'} · ${square(t.i)}</button>`,
      )
      .join('')
  }
  list.forEach((t, i) => {
    const el = m.children[i]
    el.style.left = t.left + '%'
    el.style.top = t.top + '%'
    el.classList.toggle('aimed', t.i === aimTarget)
  })
}
let pad = null,
  drag = null
const held = {}
function loop(now) {
  if (phase !== 'view' && phase !== 'duel') return
  if (!panel) {
    const delta = Math.min(Math.max((now - previous) / 1000, 0), 0.12)
    const forward = Number(!!keys.KeyW) - Number(!!keys.KeyS) + (pad?.y || 0)
    const right = Number(!!keys.KeyD) - Number(!!keys.KeyA) + (pad?.x || 0)
    const dx = (Number(!!keys.ArrowRight) - Number(!!keys.ArrowLeft)) * delta * 2.55
    const dy = (Number(!!keys.ArrowDown) - Number(!!keys.ArrowUp)) * delta * 1.78
    if (dx || dy) look(dx, dy)
    if (phase === 'duel') {
      const c = {
        ...one,
        forward,
        right,
        low: keys.KeyC || keys.ControlLeft || held.low,
        guard: mouseGuard || keys.KeyR || held.guard,
        assist: settings.assist,
        activeLook: now - looking < 550,
      }
      if (!duel.done) {
        const oldStep = Math.floor(duel.me.step / Math.PI)
        const count = Math.max(1, Math.ceil(delta * 90))
        for (let i = 0; i < count; i++) {
          duel.step(delta / count, c)
          c.tap = c.call = c.skill = c.dodge = c.strike = false
        }
        if (oldStep !== Math.floor(duel.me.step / Math.PI)) sound('step')
        if (duel.done) {
          finishTime = now
          release()
          game.pending.outcome = duel.attacking === duel.won
          save()
        }
      }
      one = noKeys()
      meters(now)
      const fall = duel.done ? Math.min((now - finishTime) / 800, 1) : 0
      arena.draw(duel, view, now / 1000, settings, fall)
      if (duel.done && now - finishTime > 1150) report()
    } else if (travel) {
      travel.elapsed += Math.min(delta, 0.1)
      const t = Math.min(1, travel.elapsed / 0.64)
      arena.move(travel, t * t * (3 - 2 * t), view)
      arena.draw(null, view, now / 1000, settings)
      if (game.field) badges()
      if (t === 1) {
        const { from, to } = travel
        travel = null
        return finishMove({ from, to }, true)
      }
    } else if (game.turn !== game.player && now >= aiDue) {
      playMove(chooseMove(game))
      if (!travel) return
    } else if (game.field) {
      // No camera motion in the overview. Keep idle sentries alive without
      // spinning a full render loop on mobile while the player plans.
      if (settings.motion && now - (view.lastFrame || 0) > 80) {
        view.lastFrame = now
        arena.draw(null, view, now / 1000, settings)
      }
    } else {
      view.walking = Math.min(1, Math.hypot(forward, right))
      const oldStep = Math.floor(view.step / Math.PI)
      view.step += view.walking * delta * 10
      if (oldStep !== Math.floor(view.step / Math.PI)) sound('step')
      const ang = view.dir - Math.atan2(right, forward)
      view.x = Math.max(-3.62, Math.min(3.62, view.x + Math.sin(ang) * view.walking * delta * 4))
      view.z = Math.max(-3.62, Math.min(3.62, view.z + Math.cos(ang) * view.walking * delta * 4))
      arena.draw(null, view, now / 1000, settings)
      markers()
    }
  }
  previous = now
  frame = requestAnimationFrame(loop)
}
function look(x, y) {
  looking = performance.now()
  if (duel) duel.look(x, y)
  else if (view) {
    view.dir -= x
    view.pitch = Math.min(1.2, Math.max(-1.3, view.pitch - y))
  }
}
let gestureX = 0,
  gestureY = 0,
  strikePointer = null,
  originX,
  originY
function gesture() {
  if (Math.max(Math.abs(gestureX), Math.abs(gestureY)) < 13) return
  return Math.abs(gestureX) > Math.abs(gestureY)
    ? gestureX > 0
      ? 'right'
      : 'left'
    : gestureY > 0
      ? 'low'
      : 'thrust'
}
function cutName(cut) {
  return (
    { thrust: 'Thrust', low: 'Low sweep', right: 'Right slash', left: 'Left slash', over: 'Overhead' }[
      cut
    ] || 'Strike'
  )
}
function startStrike(e) {
  if (!charging) {
    charging = performance.now()
    gestureX = gestureY = 0
    strikePointer = e?.pointerId
    originX = e?.clientX
    originY = e?.clientY
  }
}
function strike() {
  if (charging) {
    one.cut = gesture()
    one.strike = Math.max(0.05, (performance.now() - charging) / 1000)
    charging = 0
  }
}
function cycle() {
  if (travel || game.turn !== game.player) return
  const available = [...new Set(moves(game.board, game.player).map((m) => m.from))]
  selected = available[(available.indexOf(selected) + 1) % available.length]
  enter(false)
}
function changeMap() {
  if (travel) return
  if (phase === 'view') {
    game.pov = false
    save()
    map()
  } else if (phase === 'map' && game.turn === game.player) enter(false)
}
function clickAction(act) {
  const [action, k, v] = act.split(':')
  if (action !== 'square') sound('ui')
  switch (action) {
    case 'arcade':
      arcade()
      break
    case 'run':
      roundGame({ hero: setup.hero, lives: 2, score: 0, index: 0 })
      break
    case 'next':
      roundGame(game.run)
      break
    case 'new':
    case 'practice':
      setupPanel(action === 'practice')
      break
    case 'close':
      close()
      break
    case 'guide':
    case 'settings':
      pausedFrom = panel
      guidePage = 0
      action === 'guide' ? guide() : preferences()
      break
    case 'set': {
      const value = v === 'true' ? true : v === 'false' ? false : isNaN(Number(v)) ? v : Number(v)
      if (k === 'page') {
        guidePage = value
        guide()
      } else if (k === 'quality') {
        settings.quality = value
        prefs()
        preferences()
      } else {
        setup[k] = value
        if (panel === 'arcade') arcade()
        else setupPanel(panel === 'practice')
      }
      break
    }
    case 'toggle':
      if (k === 'open') {
        setup.open = !setup.open
        setupPanel(true)
      } else {
        settings[k] = !settings[k]
        prefs()
        preferences()
      }
      break
    case 'fullscreen':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => toast('Full screen is unavailable in this window.'))
      break
    case 'audio':
      settings.muted = !settings.muted
      if (!settings.volume) settings.volume = 60
      prefs()
      break
    case 'start':
      begin({
        ...newGame(setup.player, setup.level, setup.layout, setup.realm),
        pov: !!setup.pov,
        field: setup.pov === 'field',
      })
      break
    case 'continue':
      begin(structuredClone(saved))
      break
    case 'again':
      begin({
        ...newGame(game.player, game.level, game.layout, game.realm),
        pov: game.pov,
        field: game.field,
      })
      break
    case 'train':
    case 'rematch':
    case 'swap': {
      skipBrief = action === 'rematch'
      const opt = action === 'train' ? setup : game.practice
      setup = { ...setup, ...opt, defend: action === 'swap' ? !opt.defend : opt.defend }
      begin(training(setup.a, setup.b, setup.defend, setup.level, setup.open, setup.realm))
      break
    }
    case 'view':
      enter(false)
      break
    case 'basic':
      skipLoad()
      break
    case 'camera':
      if (!travel) {
        game.field = !game.field
        enter(false)
      }
      break
    case 'map':
      changeMap()
      break
    case 'cycle':
      cycle()
      break
    case 'threats':
      threats = !threats
      map()
      break
    case 'square':
      choose(+k)
      break
    case 'promote':
      finishMove(pendingPromo, true, k)
      break
    case 'finish':
      finishMove(game.pending, duel.won === duel.attacking)
      break
    case 'fight':
      clear()
      duel.started = true
      previous = performance.now()
      if (!touch && $('look').requestPointerLock) {
        try {
          $('look')
            .requestPointerLock()
            ?.catch(() => {})
        } catch {}
      }
      break
    case 'pause':
      pause()
      break
    case 'resume':
      resume()
      break
    case 'menu':
      menu()
      break
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]')
  if (b && !b.disabled) {
    enable(settings)
    clickAction(b.dataset.act)
  } else if (e.target.classList.contains('shade') && panel !== 'ready') close()
})
document.addEventListener('fullscreenchange', () => {
  if (phase === 'home') ui.querySelector('.tools').outerHTML = tools()
})
window.addEventListener('resize', () => {
  if (['view', 'duel'].includes(phase)) {
    arena.resize(settings)
    if (phase === 'view' || panel) arena.draw(duel, view, performance.now() / 1000, settings)
    if (phase === 'view') markers()
  }
})
window.addEventListener('blur', () => {
  if (!panel) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !panel) pause()
})
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && phase === 'duel' && !panel && duel.started && !duel.done) pause()
})
document.addEventListener('contextmenu', (e) => {
  if (phase === 'duel' || phase === 'view') e.preventDefault()
})
document.addEventListener('keydown', (e) => {
  const k = e.code
  if (e.repeat) return
  if (k === 'Escape' || k === 'KeyP') {
    if (panel) close()
    else pause()
    return
  }
  if (panel || phase === 'home' || phase === 'load') return
  if (k === 'Tab' && phase !== 'duel') {
    e.preventDefault()
    changeMap()
    return
  }
  if (!['duel', 'view'].includes(phase)) return
  if (k === 'Space' || k === 'Tab' || k.startsWith('Arrow')) e.preventDefault()
  keys[k] = true
  if (phase === 'view') {
    if (!game.field && k === 'KeyE' && aimTarget >= 0) choose(aimTarget)
    if (k === 'KeyF') cycle()
    return
  }
  if (k === 'KeyR') one.tap = true
  if (k === 'KeyF') startStrike()
  if (k === 'KeyE') one.skill = true
  if (k === 'KeyQ') one.call = true
  if (k === 'Space') one.dodge = true
})
document.addEventListener('keyup', (e) => {
  keys[e.code] = false
  if (e.code === 'KeyF' && phase === 'duel') strike()
})
function point(e) {
  const r = $('movePad').getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2
  const d = Math.max(r.width * 0.36, Math.hypot(x, y))
  pad = { id: e.pointerId, x: x / d, y: -y / d }
  $('knob').style.transform = 'translate(' + pad.x * 32 + 'px,' + -pad.y * 32 + 'px)'
}
document.addEventListener('pointerdown', (e) => {
  if (panel || !['duel', 'view'].includes(phase)) return
  const h = e.target.closest('[data-hold]')
  if (h) {
    e.preventDefault()
    h.setPointerCapture(e.pointerId)
    h.classList.add('pressed')
    const key = h.dataset.hold
    if (key === 'guard') one.tap = true
    if (key === 'strike') startStrike(e)
    else if (['low', 'guard'].includes(key)) held[key] = true
    else one[key] = true
    return
  }
  if (e.target.closest('#movePad')) {
    $('movePad').setPointerCapture(e.pointerId)
    point(e)
    return
  }
  if (e.target.id !== 'look') return
  if (phase === 'view' && game.field) {
    if (travel || game.turn !== game.player) return
    if (fieldDrag !== null || e.button !== 0) return
    const i = arena.pick(e.clientX, e.clientY)
    if (i < 0) return
    if (side(game.board[i]) === game.player) {
      selected = i
      view.index = i
      arena.select(game, i, targets(game.board, i))
      $('markers').replaceChildren()
      markers()
      ui.querySelector('.portrait').innerHTML =
        figure(game.board[i]) + '<span>' + label(game.board[i]) + ' · ' + square(i) + '</span>'
      $('moveHint').textContent = targets(game.board, i).length
        ? 'Drag onto a ring or tap it to move'
        : 'No moves here · Choose another fighter'
      fieldDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }
      e.target.setPointerCapture(e.pointerId)
    } else choose(i)
    return
  }
  if (e.pointerType === 'mouse' && phase === 'duel') {
    if (e.button === 0) startStrike(e)
    if (e.button === 2) mouseGuard = one.tap = true
  } else {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    e.target.setPointerCapture(e.pointerId)
  }
})
// Mouse events also fire when a second mouse button is pressed or released.
document.addEventListener('mousedown', (e) => {
  if (phase !== 'duel' || panel || e.target.id !== 'look') return
  if (e.button === 2) mouseGuard = one.tap = true
  if (e.button === 0 && !charging) startStrike(e)
})
document.addEventListener('mouseup', (e) => {
  if (e.button === 2) mouseGuard = false
  if (e.button === 0 && phase === 'duel') strike()
})
function endPointer(e) {
  if (fieldDrag?.id === e.pointerId) {
    fieldDrag = null
    $('carried')?.remove()
    ui.querySelector('.dropping')?.classList.remove('dropping')
    if (e.type === 'pointerup') {
      const i = arena.pick(e.clientX, e.clientY)
      if (targets(game.board, selected).includes(i)) choose(i)
    }
  }
  if (pad?.id === e.pointerId) {
    pad = null
    if ($('knob')) $('knob').style.transform = ''
  }
  if (drag?.id === e.pointerId) drag = null
  const h = e.target.closest('[data-hold]')?.dataset.hold
  if (h) {
    held[h] = false
    e.target.closest('[data-hold]').classList.remove('pressed')
  }
  if (e.pointerType === 'mouse' && e.button === 2) mouseGuard = false
  if ((h === 'strike' || (e.pointerType === 'mouse' && e.button === 0)) && phase === 'duel') strike()
}
document.addEventListener('pointercancel', (e) => {
  if (e.pointerId === strikePointer) charging = 0
  endPointer(e)
})
document.addEventListener('pointerup', endPointer)
document.addEventListener('pointermove', (e) => {
  if (panel || !['duel', 'view'].includes(phase)) return
  if (fieldDrag?.id === e.pointerId) {
    if (!$('carried') && Math.hypot(fieldDrag.x - e.clientX, fieldDrag.y - e.clientY) > 7) {
      const badge = ui.querySelector('.insignia.chosen').cloneNode(true)
      badge.id = 'carried'
      badge.setAttribute('aria-hidden', 'true')
      $('badges').append(badge)
    }
    if ($('carried')) {
      $('carried').style.left = e.clientX + 'px'
      $('carried').style.top = e.clientY + 'px'
      const index = arena.pick(e.clientX, e.clientY)
      for (const button of $('markers').children)
        button.classList.toggle('dropping', button.dataset.act === 'square:' + index)
    }
    return
  }
  const scale = settings.sensitivity * 0.000052
  if (charging && e.pointerId === strikePointer) {
    if (document.pointerLockElement) {
      gestureX += e.movementX
      gestureY += e.movementY
    } else {
      gestureX = e.clientX - originX
      gestureY = e.clientY - originY
    }
    return
  }
  if (e.pointerId === pad?.id) point(e)
  else if (drag?.id === e.pointerId) {
    look((e.clientX - drag.x) * scale * 2, (e.clientY - drag.y) * scale * 2)
    drag.x = e.clientX
    drag.y = e.clientY
  } else if (
    e.pointerType === 'mouse' &&
    phase === 'duel' &&
    (document.pointerLockElement || e.target.id === 'look')
  ) {
    look(e.movementX * scale, e.movementY * scale)
  }
})
