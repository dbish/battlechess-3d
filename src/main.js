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
import { classes, Duel } from './combat.js'

const $ = (id) => document.getElementById(id)
const ui = $('ui'),
  overlay = $('overlay')
const settings = {
  volume: 65,
  muted: false,
  assist: true,
  quality: 1,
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
  loading
let saved = read('match')
let setup = { player: 'w', pov: true, level: 1, a: 'p', b: 'r', defend: false, open: true }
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
  panel = name
  overlay.innerHTML = `<div class="shade"><section class="popup ${name}" role="dialog" aria-modal="true" aria-label="${title}">
 ${lock ? '' : round('close', 'Close', 'X')}
 ${eyebrow ? `<div class="eyebrow">${gem} ${eyebrow} ${gem}</div>` : ''}
 <h2>${title}</h2>${html}</section></div>`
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
  if (['promotion', 'over', 'report', 'error'].includes(panel)) return
  if (panel === 'ready') return pause()
  if (phase === 'home' || (panel === 'practice' && duel?.done)) return menu()
  if (panel === 'pause') return resume()
  clear()
}
function menu() {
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
      `<p>Command your army and fight every capture. Defeat the enemy king to win.</p>${sideChoice}${choices(
        'Starting view',
        'pov',
        [
          [true, icon('Eye', 18) + ' First person'],
          [false, icon('Map', 17) + ' Tactical map'],
        ],
        setup.pov,
      )}${diff}
   ${saved ? '<p class="notice">Starting will replace your saved match.</p>' : '<p class="hint">Your match saves automatically in this browser.</p>'}
   ${button('start', 'Start match', 'Swords', true)}`,
      'Against the computer',
    )
  } else {
    const chooser = (
      key,
      title,
      t,
    ) => `<div class="field"><label>${title} <strong>${names[t]}</strong></label>
     <div class="pieces">${pieces.map((p) => `<button title="${names[p]}" aria-label="${title} ${names[p]}" data-act="set:${key}:${p}" aria-pressed="${t === p}">${figure(asSide(p, key === 'a' ? 'w' : 'b'))}</button>`).join('')}</div></div>`
    dialog(
      'practice',
      'Duel practice',
      `${choices(
        'Your role',
        'defend',
        [
          [false, 'White · Attack'],
          [true, 'Black · Defend'],
        ],
        defend,
      )}
   ${chooser('a', defend ? 'Opponent' : 'Your fighter', a)}${chooser('b', defend ? 'Your fighter' : 'Opponent', b)}
   ${diff}${toggle('open', 'White bishop support', open)}
   ${button('train', 'Enter duel', 'Swords', true)}`,
      'Training ground · d5',
    )
  }
}
const guidePages = ['Match', 'Combat', 'Fighters']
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
    `<p><strong>Defeat the opposing king.</strong> Select a piece and then a highlighted square. Use the map or switch to first person to move at ground level. White moves first.</p>
 <p>Pieces move as in chess, with no castling or en passant. Check is a warning. Kings can fight and may move into danger. A pawn reaching the far rank can promote.</p>
 <p>Captures start a duel. The winner holds the square and the loser is removed. Wounds reset. Three identical positions or a side with no moves ends the match in a draw.</p>`,
    `<p>Land two hits or lead after 15 seconds. Ties favor the defender. Guard in the direction of the attack and watch your stamina. A heavy strike drains more guard.</p>
 <div class="keys">${keyRows.map(([key, text]) => `<div><kbd>${key}</kbd>${text}</div>`).join('')}</div>
 <p>Call a bishop on a clear diagonal once per fight. Step away from the orange line. The bolt stuns either fighter, even you. On touchscreens, drag left to walk and right to look.</p>`,
    pieces
      .map(
        (t) =>
          `<div class="role">${figure(t.toUpperCase())}<div><strong>${names[t]} · ${classes[t].kit}</strong><p>${classes[t].skill} — ${classes[t].tip}</p></div></div>`,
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
 <p class="hint">${game.practice ? 'Practice does not affect your saved match.' : 'Match saved. An unfinished duel restarts when you continue from the menu.'}</p>`,
  )
}
function resume() {
  clear()
  if (phase === 'duel' && !duel.started) ready()
  if (phase === 'map') map()
}
function begin(g) {
  clear()
  game = g
  selected = -1
  threats = false
  duel = null
  aiDue = 0
  save()
  if (game.pending?.outcome != null) return finishMove(game.pending, game.pending.outcome)
  if (game.pending) return enter(true)
  if (game.pov && g.turn === g.player) return enter(false)
  map()
}
function choose(i) {
  if (game.turn !== game.player || panel) return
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
  } else finishMove(m, true)
}
function finishMove(m, won, upgrade) {
  if (won && promotes(game.board[m.from], m.to) && game.player === game.turn && !upgrade) {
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
  selected = -1
  aiDue = 0
  duel = null
  if (!game.result && game.pov && game.turn === game.player) return enter(false)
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
  for (let j = 0; j < 64; j++) {
    const i = reversed ? 63 - j : j,
      p = board[i],
      allows = options.includes(i)
    const cls = [
      (file(i) + rank(i)) % 2 ? 'black' : 'white',
      i === selected ? 'selected' : '',
      allows ? (p ? 'capture' : 'can') : '',
      last && [last.from, last.to].includes(i) ? 'recent' : '',
      threats && risk.has(i) ? 'danger' : '',
    ]
    cells.push(`<button data-act="square:${i}" class="${cls.join(' ')}" aria-label="${square(i)}${p ? ' ' + label(p) : ''}" ${!human ? 'disabled' : ''}>
     ${j % 8 === 0 ? '<small>' + square(i)[1] + '</small>' : ''}${j > 55 ? '<small class="file">' + square(i)[0] + '</small>' : ''}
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
 <div class="table"><div class="boardFrame"><div class="board">${cells.join('')}</div></div>
 <aside class="log"><div class="eyebrow">${gem} Turn ${Math.floor(log.length / 2) + 1} · You play ${color(player)}</div>
 <h2>${human ? 'Your move' : color(turn) + ' moves'}</h2><p class="${warning ? 'alert' : ''}">${status}</p>
 <div class="past"><div class="eyebrow">Move history</div><ol>${movesMade || '<li>White moves first.</li>'}</ol></div>
 <div class="legend"><span>● &nbsp;Move</span><span>◯ &nbsp;Duel</span><span>✦ &nbsp;Support</span></div>
 <div class="mapButtons"><button data-act="threats" aria-pressed="${threats}" class="sub">${icon('Shield', 17)} ${threats ? 'Hide' : 'Show'} threats</button>
 <button data-act="view" class="sub" ${human ? '' : 'disabled'}>${icon('Eye', 18)} First person <kbd>Tab</kbd></button></div></aside></div></section>`
  if (!human && !game.result) {
    const now = performance.now()
    aiDue = now + 900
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

const hp = (h) => [1, 2].map((n) => `<i class="${n <= h ? 'full' : ''}"></i>`).join('')
let flashUntil = 0,
  aimTarget = -1,
  loadId = 0
function feedback(kind, f) {
  const mine = f === duel.me
  const words = {
    block: mine ? 'Blocked' : 'Guarded',
    miss: mine ? 'Miss' : '',
    break: mine ? 'Guard broken' : 'Guard broken',
    hit: mine ? 'Wounded' : 'Hit',
    signal: mine ? 'Bishop firing' : 'Incoming bolt',
    parry: mine ? 'Parry' : 'Parried',
    stun: mine ? 'Stunned' : 'Staggered',
    exhaust: mine ? 'Exhausted' : '',
    reload: 'Reloading',
    skill: f.stats.skill,
  }
  if (kind !== 'reload') sound(kind)
  if (['block', 'hit', 'parry', 'break', 'stun'].includes(kind)) arena.flash(duel)
  if (!words[kind]) return
  flashUntil = performance.now() + 580
  $('feedback').textContent = words[kind]
  $('feedback').className = mine && ['stun', 'break', 'exhaust', 'hit'].includes(kind) ? 'red' : ''
}
function mobileControls(fight) {
  return `<div class="touchPad" id="movePad"><div id="knob"></div></div>
 ${
   fight
     ? `<div class="touchButtons">
   <button data-hold="skill">${icon('Crown')}Skill</button><button data-hold="call">${icon('BowArrow')}Call</button><button data-hold="low">${icon('ChevronDown')}Duck</button>
   <button data-hold="dodge">${icon('Footprints')}Dodge</button><button data-hold="guard">${icon('Shield')}Guard</button><button data-hold="strike">${icon('Swords')}Strike</button>
   </div>`
     : ''
 }`
}
function miniBoard() {
  const options = targets(game.board, selected)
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
  const tiles = Array.from({ length: 64 }, (_, j) => {
    const i = game.player === 'b' ? 63 - j : j,
      p = game.board[i]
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
  return `<button class="mini" data-act="map" aria-label="Open tactical map"><span>${tiles.join('')}</span><small>${threatened ? 'King under threat' : recent}</small></button>`
}
function hud() {
  const fight = phase === 'duel',
    p = fight ? duel.me.p : game.board[selected]
  const health = (f, id) =>
    `<div class="health">${figure(f.p)}<div><strong>${label(f.p)}</strong><div class="hearts" id="${id}">${hp(f.hp)}</div></div></div>`
  ui.innerHTML = `<div class="hud ${fight ? 'fight' : 'scout'}">
   <div class="vignette"></div><div class="look" id="look"></div>
   ${
     fight
       ? `<div id="damage"></div>
     <div class="score">${health(duel.me, 'myHP')}<div id="timer">15</div>${health(duel.foe, 'theirHP')}</div>
     <div id="direction"></div><div id="cue"></div><div id="feedback"></div>
     <div class="readiness">
       <div class="energy"><i id="stamina"></i></div><div id="reach"></div>
       <div class="abilities"><span id="ability"></span><span id="support"></span></div>
     </div>
     <div class="controls"><span><kbd>WASD</kbd> Move</span><span><kbd>Click</kbd> Strike</span><span><kbd>R</kbd> Guard</span><span><kbd>Space</kbd> Dodge</span><span><kbd>C</kbd> Duck</span></div>`
       : `<div class="portrait">${figure(p)}<span>${label(p)} · ${square(selected)}</span></div>
     <div id="markers"></div>${miniBoard()}
     <div class="scoutBottom"><p>${targets(game.board, selected).length ? 'Drag to look · Select a fighter or destination' : 'No moves here · Choose another fighter'}</p>
     <button class="sub" data-act="cycle">${icon('ChevronsRight', 18)} Next fighter</button>
     <button class="sub" data-act="map">${icon('Map', 18)} Tactical map <kbd>Tab</kbd></button></div>`
   }
   <div class="cross"></div><div class="pauseBtn">${round('pause', 'Pause game', 'Pause')}</div>
   ${mobileControls(fight)}</div>`
}
async function enter(fight) {
  release()
  clear()
  cancelAnimationFrame(frame)
  phase = 'load'
  const id = ++loadId
  ui.innerHTML = `<div class="loading">${ornament}<h2>Entering the courtyard</h2><div></div></div>`
  if (!fight && selected < 0) {
    const start = game.player === 'w' ? 52 : 12
    const last = game.log.findLast((m) => side(m.attacker) === game.player)?.to
    const playable = moves(game.board, game.player)
    selected = [last, start, playable[0]?.from].find((i) => playable.some((m) => m.from === i))
  }
  try {
    if (!loading)
      loading = import('./arena.js').then(async ({ Arena }) => {
        const world = new Arena($('world'))
        await world.ready
        return world
      })
    arena = await loading
    if (id !== loadId || phase !== 'load') return
    duel = fight ? new Duel(game, feedback) : null
    const i = fight ? duel.to : selected
    view = { x: 0, z: 0, dir: game.player === 'w' ? Math.PI : 0, pitch: -0.075, step: 0 }
    if (fight) duel.me.pitch = -0.082
    if (!fight) {
      game.pov = true
      save()
    }
    arena.mount(game, i, duel, settings, fight ? [] : targets(game.board, i))
    arena.draw(duel, view, 0, settings)
  } catch (error) {
    console.error(error)
    loading = null
    dialog(
      'error',
      'Courtyard unavailable',
      `<p>Enable WebGL 2 and hardware acceleration, then try again. Check that your browser can load the game assets.</p>${button(fight ? 'retry' : 'view', 'Retry', 'RotateCcw', true)}${fight ? '' : button('fallback', 'Tactical map', 'Map')}${button('menu', 'Main menu', 'Home')}`,
      'Graphics',
      true,
    )
    return
  }
  $('world').hidden = false
  $('home').hidden = true
  phase = fight ? 'duel' : 'view'
  hud()
  if (fight) {
    meters(performance.now())
    ready()
  } else markers()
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
  <p>${me.stats.kit} · ${me.stats.skill}</p>
  <p class="hint">${me.stats.tip} ${assist}</p>
  <div class="duelkeys">${touch ? 'Drag left to move · Drag right to aim' : 'WASD move · Click strike · R guard · E skill' + (myLine ? ' · Q call' : '')}</div>
  ${button('fight', 'Fight', 'Swords', true)}<button class="instructions" data-act="guide">How to play</button>`,
    `${attacking ? 'Attacking' : 'Defending'} ${square(duel.to)} · Two hits to win`,
  )
}
function report() {
  release()
  const { won, timeout, attacking, me, foe } = duel
  const why = timeout
    ? me.hp === foe.hp
      ? 'Time expired. The defender wins ties.'
      : 'Time expired. The fighter with more hits wins.'
    : 'Two clean hits decided the fight.'
  dialog(
    'report',
    won ? 'Duel won' : 'Duel lost',
    `<p>${label((won ? me : foe).p)} holds ${square(duel.to)}.</p><p class="hint">${why}</p>
 ${game.practice ? button('rematch', 'Fight again', 'RotateCcw', true) + button('swap', 'Switch sides', 'Shield') + button('practice', 'Change fighters', 'Swords') + button('menu', 'Main menu', 'Home') : button('finish', 'Continue', 'ArrowRight', true)}`,
    (attacking ? 'Attack' : 'Defense') + ' · ' + (2 - foe.hp) + ' – ' + (2 - me.hp),
    true,
  )
}
function text(id, str) {
  if ($(id).textContent !== str) $(id).textContent = str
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
  $('stamina').style.width = Math.max(0, me.energy) + '%'
  $('damage').style.opacity = me.flash * 2.65
  const visible = Math.abs(off) < 0.96
  text('direction', visible ? '' : off > 0 ? '◀' : '▶')
  $('direction').style.left = off > 0 ? '8%' : '92%'
  const cue = foe.attack
    ? 'Incoming strike'
    : foe.guard
      ? 'Guarding'
      : foe.buff
        ? foe.stats.skill
        : foe.stun
          ? 'Staggered'
          : ''
  text('cue', visible ? cue : '')
  $('cue').className = foe.attack ? 'warn' : ''
  if (flashUntil < now) text('feedback', '')
  const reach = dist <= me.stats.reach || (me.t === 'b' && !me.load)
  const state = me.stun
    ? 'Stunned'
    : me.guard
      ? 'Guarding'
      : me.buff
        ? me.stats.skill
        : charging
          ? now - charging > 520
            ? 'Heavy strike'
            : 'Winding up'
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
function markers() {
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
          c.call = c.skill = c.dodge = c.strike = false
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
      const fall = duel.done ? Math.min((now - finishTime) / 650, 1) : 0
      arena.draw(duel, view, now / 1000, settings, fall)
      if (duel.done && now - finishTime > 900) report()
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
function startStrike() {
  if (!charging) charging = performance.now()
}
function strike() {
  if (charging) {
    one.strike = Math.max(0.05, (performance.now() - charging) / 1000)
    charging = 0
  }
}
function cycle() {
  const available = game.board.map((p, i) => (side(p) === game.player ? i : -1)).filter((i) => i !== -1)
  selected = available[(available.indexOf(selected) + 1) % available.length]
  enter(false)
}
function changeMap() {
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
        setupPanel(panel === 'practice')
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
      begin({ ...newGame(setup.player, setup.level), pov: setup.pov })
      break
    case 'continue':
      begin(structuredClone(saved))
      break
    case 'again':
      begin({ ...newGame(game.player, game.level), pov: game.pov })
      break
    case 'train':
    case 'rematch':
    case 'swap': {
      const opt = action === 'train' ? setup : game.practice
      setup = { ...setup, ...opt, defend: action === 'swap' ? !opt.defend : opt.defend }
      begin(training(setup.a, setup.b, setup.defend, setup.level, setup.open))
      break
    }
    case 'view':
      enter(false)
      break
    case 'fallback':
      game.pov = false
      save()
      map()
      break
    case 'retry':
      enter(true)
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
    if (panel) arena.draw(duel, view, performance.now() / 1000, settings)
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
    if (k === 'KeyE' && aimTarget >= 0) choose(aimTarget)
    if (k === 'KeyF') cycle()
    return
  }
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
    const key = h.dataset.hold
    if (key === 'strike') startStrike()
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
  if (e.pointerType === 'mouse' && phase === 'duel') {
    if (e.button === 0) startStrike()
    if (e.button === 2) mouseGuard = true
  } else {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    e.target.setPointerCapture(e.pointerId)
  }
})
function endPointer(e) {
  if (pad?.id === e.pointerId) {
    pad = null
    if ($('knob')) $('knob').style.transform = ''
  }
  if (drag?.id === e.pointerId) drag = null
  const h = e.target.closest('[data-hold]')?.dataset.hold
  if (h) held[h] = false
  if (e.pointerType === 'mouse' && e.button === 2) mouseGuard = false
  if ((h === 'strike' || (e.pointerType === 'mouse' && e.button === 0)) && phase === 'duel') strike()
}
document.addEventListener('pointercancel', endPointer)
document.addEventListener('pointerup', endPointer)
document.addEventListener('pointermove', (e) => {
  if (panel || !['duel', 'view'].includes(phase)) return
  const scale = settings.sensitivity * 0.000052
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
