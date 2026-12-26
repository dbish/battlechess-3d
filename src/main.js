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
  square,
  moves,
  danger,
  promotes,
  resolve,
  chooseMove,
  asSide,
} from './rules.js'
import { radar, track } from './radar.js'
import { destinations, sight, walk, move } from './scout.js'
import { realms, boards } from './modes.js'
import { Arena } from './arena.js'
import { BasicArena } from './basic.js'
import { classes, Duel, duration, rallyChance, primaryAttack, ranged } from './combat.js'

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
  basic = false
let saved = read('match')
let setup = {
  realm: 'court',
  layout: 'classic',
  hero: 'q',
  player: 'w',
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
 <div class="brand">${ornament}<h1><span>Bishop's</span> <span>Gambit <small>3D</small></span></h1>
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
  if (view) view.headingTo = null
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
      `<div class="columns"><div>${sideChoice}${diff}</div><div>${realmPicker()}${layoutPicker()}</div></div>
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
    ['Click / F', 'Strike, cast or shoot · Hold for heavy'],
    ['Right click / R', 'Guard · Tap to parry'],
    ['Space', 'Dodge in move direction'],
    ['C / Ctrl', 'Crouch'],
    ['E', 'Use fighter skill'],
    ['Q', 'Call bishop support'],
    ['F', 'Next fighter between duels'],
    ['Esc / P', 'Pause'],
  ]
  const pages = [
    `<p><strong>Defeat the opposing king.</strong> Walk across your square’s edge toward a gold mark to move or a red mark to fight. Use WASD or the stick, and drag to look. For a longer move, look at the distant mark before walking. You can also tap the marked ground.</p>
 <p>Switch fighters with F, Next fighter, or a nearby ally on the radar. Your home rank stays at the bottom. The pointer turns with you. Gold dots show moves, red rings mark duels and stars show bishop support.</p>
 <p>Pieces move as in chess, with no castling or en passant. Check is a warning. Kings can fight and may move into danger. A pawn reaching the far rank can promote.</p>
 <p>Captures start a duel. The winner holds the square and the loser is removed. Wounds reset. Three identical positions or a side with no moves ends the match in a draw.</p>`,
    `<p>Land three hits or lead after ${duration} seconds. Ties favor the defender. Guard toward the attack. Blocking a shot with a melee fighter lets you rush forward and counter. A heavy strike drains more guard. The thin bar under your rival’s health shows their stamina.</p>
 <div class="keys">${keyRows.map(([key, text]) => `<div><kbd>${key}</kbd>${text}</div>`).join('')}</div>
 <p>Call a bishop on a clear diagonal once per fight. Step away from the orange line. The bolt stuns either fighter, even you. On touchscreens, drag left to walk and right to look.</p>`,
    `<p><strong>Open at range.</strong> Queens and bishops start farther apart from their rivals. Tap Cast to fire a queen’s spell at any distance. Veil step recharges it and lets it pierce a guard. Tap Shoot to fire the bishop’s crossbow. It switches to Stab up close.</p>
    <p><strong>Direct the blade.</strong> Hold Strike and swipe on the button or drag the mouse, then release. Up thrusts for reach. Down cuts low under a high guard. Left and right sweep from opposite sides. Hold for 0.36 s to add weight.</p>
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
  const recent = game.log
    .slice(-6)
    .map(
      (m) =>
        `<li>${figure(m.attacker)} ${label(m.attacker)} <span>${square(m.from)} ${m.defender ? '×' : '→'} ${square(m.to)}${m.upgrade ? ' · ' + label(m.upgrade) : m.defender && !m.win ? ' · Held' : ''}</span></li>`,
    )
    .join('')
  dialog(
    'pause',
    'Paused',
    `${button('resume', 'Resume', 'Play', true)}${button('guide', 'How to play', 'BookOpen')}${button('settings', 'Settings', 'Settings')}${button('menu', 'Main menu', 'Home')}
 ${recent ? `<details class="history"><summary>Recent moves</summary><ol>${recent}</ol></details>` : ''}
 <p class="hint">${game.run ? 'Leaving ends your run. Your best score is saved.' : game.practice ? 'Practice does not affect your saved match.' : 'Match saved. An unfinished duel restarts when you continue from the menu.'}</p>`,
  )
}
function resume() {
  clear()
  if (phase === 'duel' && !duel.started) ready()
}
function begin(g) {
  travel = null
  view = null
  clear()
  game = g
  // Older saves may contain a map or overhead camera preference.
  delete game.pov
  delete game.field
  game.realm ??= 'court'
  game.layout ??= 'classic'
  selected = -1
  threats = false
  duel = null
  aiDue = 0
  save()
  if (game.pending?.outcome != null) return finishMove(game.pending, game.pending.outcome)
  enter(!!game.pending)
}
function choose(i) {
  if (phase !== 'view' || game.turn !== game.player || panel || travel || i < 0) return
  if (side(game.board[i]) === game.player) {
    if (selected === i) return
    selected = i
    return enter(false)
  }
  if (!view.options.some((o) => o.i === i)) return
  playMove({ from: selected, to: i })
}
function playMove(m) {
  if (game.board[m.to]) {
    game.pending = m
    save()
    enter(true)
  } else if (phase === 'view' && settings.motion) {
    release()
    travel = { ...m, elapsed: 0, startX: view.x, startZ: view.z }
    view.focus = -1
    view.options = []
    $('moveHint').textContent = label(game.board[m.from]) + ' advances'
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
  if (side(game.board[m.to]) === game.player) {
    if (phase === 'view' && view.index === m.from) view.index = m.to
    selected = m.to
  } else if (side(game.board[selected]) !== game.player) selected = -1
  aiDue = 0
  duel = null
  if (!game.result) return enter(false)
  cancelAnimationFrame(frame)
  phase = 'over'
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
    reload: f.t === 'q' ? 'Recharging' : 'Reloading',
    skill: f.stats.skill,
    freeze: mine ? 'Rooted' : 'Frozen',
    feint: mine ? 'Feint' : '',
    rune: mine ? 'Skill refreshed' : 'Rune claimed',
    blink: mine ? 'Piercing spell ready' : 'Veil step',
  }
  if (kind !== 'reload') sound(kind, kind === 'hit' && !f.hp)
  if (kind === 'parry' || kind === 'hit') arena.react?.(kind)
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
   <button data-hold="dodge">${icon('Footprints')}Dodge</button><button data-hold="guard">${icon('Shield')}Guard</button><button data-hold="strike">${icon(duel.me.t === 'q' ? 'Sparkles' : duel.me.t === 'b' ? 'BowArrow' : 'Swords', 27)}<span id="attackLabel"></span></button>
   </div>`
     : ''
 }`
}
function hud() {
  const fight = phase === 'duel',
    p = fight ? duel.me.p : game.board[selected]
  const underThreat =
    !fight && danger(game.board, game.player).has(game.board.indexOf(asSide('k', game.player)))
  const hint = fight
    ? ''
    : game.turn !== game.player
      ? color(game.turn) + ' moves…'
      : underThreat
        ? 'Your king is under threat'
        : !view.options.length
          ? 'No moves here · Choose another fighter'
          : touch
            ? 'Drag to look · Walk toward a glowing mark'
            : 'Drag to look · Walk toward a glowing mark with WASD'
  const health = (f, id) =>
    `<div class="health">${figure(f.p)}<div><strong>${label(f.p)}</strong><div class="hearts" id="${id}">${hp(f.hp)}</div>${f === duel.foe ? '<div class="guardMeter"><i id="guardMeter"></i></div>' : ''}</div></div>`
  ui.innerHTML = `<div class="hud ${fight ? 'fight' : 'scout'}">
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
     <div class="controls"><span><kbd>WASD</kbd> Move</span><span><kbd>Click</kbd> <span id="mouseAttack"></span></span><span><kbd>R</kbd> Guard</span><span><kbd>Space</kbd> Dodge</span><span><kbd>C</kbd> Duck</span></div>`
       : `<div class="portrait">${figure(p)}<span>${label(p)} · ${square(selected)}</span></div>
     <div class="scoutBottom"><p id="moveHint">${hint}</p>
     <button class="sub" data-act="cycle">${icon('ChevronsRight', 16)} Next fighter</button>
     <button class="sub" data-act="threats" aria-pressed="${threats}">${icon('Shield', 16)} ${threats ? 'Hide' : 'Show'} threats</button></div>`
   }
   ${radar(game, fight ? duel.to : selected, view.options, duel, threats)}
   <div class="cross"></div><div class="pauseBtn">${round('pause', 'Pause game', 'Pause')}</div>
   ${mobileControls(fight)}</div>`
  track(game.player, duel?.me ?? view, duel?.foe)
}
function mountArena() {
  arena.mount(game, duel ? duel.to : selected, duel, settings, view.options)
  arena.draw(duel, view, 0, settings)
}
function useBasic(error) {
  if (error) console.warn('Using basic graphics', error)
  basic = true
  arena?.renderer?.dispose()
  arena = new BasicArena($('world'))
  mountArena()
}
function lostGraphics(event) {
  event.preventDefault()
  if (event.target !== arena?.renderer?.domElement) return
  if (phase === 'load') return skipLoad()
  if (phase === 'duel' || phase === 'view') {
    useBasic()
    if (panel === 'ready') ready()
    else if (!panel && !duel?.done) pause()
    toast('Switched to basic graphics')
  } else {
    arena = null
  }
}
function skipLoad() {
  if (phase !== 'load') return
  ++loadId
  useBasic()
  showArena()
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
    pitch: keepView ? view.pitch : -0.18,
    options: fight ? [] : destinations(game, selected),
    focus: -1,
    step: 0,
  }
  if (fight) duel.me.pitch = -0.082
  aimTarget = -1
  let deadline
  try {
    if (!arena) {
      ui.innerHTML = `<div class="loading">${ornament}<h2>Entering ${realms[game.realm].name}</h2>
        <button class="sub" data-act="basic">Play with basic graphics</button>
        <button class="sub" data-act="menu">Main menu</button><div></div></div>`
      arena = new Arena($('world'))
      arena.renderer.domElement.addEventListener('webglcontextlost', lostGraphics)
      deadline = setTimeout(() => {
        if (id === loadId) skipLoad()
      }, 15000)
      await arena.ready
      if (id !== loadId || phase !== 'load') return
    }
    mountArena()
  } catch (error) {
    if (id !== loadId || phase !== 'load') return
    useBasic(error)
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
    focusMove()
  }
  previous = performance.now()
  frame = requestAnimationFrame(loop)
}
function ready() {
  const { me, foe, attacking } = duel
  const myLine = me.assist >= 0,
    theirLine = foe.assist >= 0
  const attackHint = me.t === 'q' ? 'Cast astral fire' : me.t === 'b' ? 'Shoot or stab' : 'Strike'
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
  <div class="duelkeys">${touch ? 'Left stick moves · ' + (ranged(me.t) ? attackHint : 'Swipe Strike to aim a cut') : 'WASD move · Click to ' + attackHint.toLowerCase() + ' · R guard · E skill' + (myLine ? ' · Q call' : '')}</div>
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
  track(game.player, me, foe)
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
  const shot = duel.bolts.find((b) => b.owner === foe && !b.help)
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
  const warning = shot
    ? shot.pierce
      ? 'Piercing spell · Dodge'
      : 'Incoming · Guard or dodge'
    : cue + response
  text('cue', visible || shot ? warning : '')
  $('cue').style.setProperty(
    '--wind',
    foe.attack ? Math.min(1, foe.attack.elapsed / foe.attack.wind / 0.8) : 0,
  )
  $('cue').className = foe.attack || shot ? 'warn' : ''
  if (flashUntil < now) text('feedback', '')
  const attack = primaryAttack(me, dist)
  const action = { astral: 'Cast', bolt: 'Shoot', dagger: 'Stab', melee: 'Strike' }[attack]
  const cast = attack === 'astral'
  const shooting = cast || attack === 'bolt'
  text('mouseAttack', cast ? 'Cast astral fire' : action)
  text('attackLabel', action)
  ui.querySelector('[data-hold=strike]').classList.toggle('dim', shooting && me.load > 0)
  const effect = me.ice
    ? 'Rooted'
    : me.burning
      ? 'Return to the ring'
      : me.counter
        ? dist > me.stats.reach
          ? 'Rush forward'
          : 'Counter now'
        : me.pierce
          ? 'Piercing spell'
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
      : me.attack?.kind === 'astral'
        ? 'Casting'
        : me.attack?.kind === 'bolt'
          ? 'Shooting'
          : shooting && me.load
            ? (cast ? 'Recharge ' : 'Reload ') + me.load.toFixed(1) + 's'
            : me.recover > 0.32
              ? 'Recovering'
              : me.buff
                ? me.stats.skill
                : charging
                  ? (now - charging > 360 ? 'Heavy ' : '') +
                    (cast ? 'Astral fire' : shooting ? 'Bolt' : cutName(gesture()))
                  : cast
                    ? 'Astral fire ready'
                    : shooting
                      ? 'Crossbow ready'
                      : dist <= me.stats.reach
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
function focusMove() {
  track(game.player, view)
  if (game.turn !== game.player || travel) return
  aimTarget = sight(arena.camera, game.board, selected, view.options)
  const focus = view.headingTo?.i ?? aimTarget
  if (view.focus === focus) return
  $('tile' + view.focus)?.classList.remove('focused')
  view.focus = focus
  $('tile' + focus)?.classList.add('focused')
  const cross = ui.querySelector('.cross')
  cross.classList.toggle('targeted', focus >= 0)
  cross.classList.toggle(
    'enemy',
    focus >= 0 && !!game.board[focus] && side(game.board[focus]) !== game.player,
  )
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
          arena.react?.('finish')
          sound('finish')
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
      move(travel, t * t * (3 - 2 * t), view, arena.watchers)
      arena.draw(null, view, now / 1000, settings)
      if (t === 1) {
        const { from, to } = travel
        travel = null
        return finishMove({ from, to }, true)
      }
    } else if (game.turn !== game.player && now >= aiDue) {
      playMove(chooseMove(game))
      if (!travel) return
    } else {
      const oldStep = Math.floor(view.step / Math.PI)
      const to = walk(view, view.options, aimTarget, forward, right, delta)
      if (oldStep !== Math.floor(view.step / Math.PI)) sound('step')
      if (to != null) {
        choose(to)
        if (!travel) return
      }
      arena.draw(null, view, now / 1000, settings)
      focusMove()
    }
  }
  previous = now
  frame = requestAnimationFrame(loop)
}
function look(x, y) {
  looking = performance.now()
  if (duel) duel.look(x, y)
  else if (view) {
    if (Math.abs(y) > 0.001) view.headingTo = null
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
function clickAction(act) {
  const [action, k, v] = act.split(':')
  sound('ui')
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
      begin(newGame(setup.player, setup.level, setup.layout, setup.realm))
      break
    case 'continue':
      begin(structuredClone(saved))
      break
    case 'again':
      begin(newGame(game.player, game.level, game.layout, game.realm))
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
    case 'basic':
      skipLoad()
      break
    case 'cycle':
      cycle()
      break
    case 'threats':
      threats = !threats
      ui.querySelector('.radar').outerHTML = radar(game, selected, view.options, null, threats)
      $('tile' + view.focus)?.classList.add('focused')
      track(game.player, view)
      ui.querySelector('[data-act=threats]').setAttribute('aria-pressed', threats)
      ui.querySelector('[data-act=threats]').lastChild.textContent = threats
        ? ' Hide threats'
        : ' Show threats'
      break
    case 'fighter':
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
    if (phase === 'view') focusMove()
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
  if (!['duel', 'view'].includes(phase)) return
  if (k === 'Space' || k === 'Tab' || k.startsWith('Arrow')) e.preventDefault()
  keys[k] = true
  if (phase === 'view') {
    if (k === 'KeyE' && view.focus >= 0) choose(view.focus)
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
  if (phase === 'view' && (travel || e.button !== 0)) return
  if (e.pointerType === 'mouse' && phase === 'duel') {
    if (e.button === 0) startStrike(e)
    if (e.button === 2) mouseGuard = one.tap = true
  } else {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY }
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
  if (pad?.id === e.pointerId) {
    pad = null
    if ($('knob')) $('knob').style.transform = ''
  }
  if (drag?.id === e.pointerId) {
    const tap = !drag.moved && e.type === 'pointerup'
    drag = null
    if (tap && phase === 'view' && !travel && game.turn === game.player)
      choose(
        sight(
          arena.camera,
          game.board,
          selected,
          view.options,
          (2 * e.clientX) / innerWidth - 1,
          1 - (2 * e.clientY) / innerHeight,
        ),
      )
  }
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
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6) return
    drag.moved = true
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
