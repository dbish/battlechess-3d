import { file, rank, side, support } from './rules.js'

export const classes = {
  p: {
    kit: 'Spear & buckler',
    skill: 'Brace',
    tip: 'Plant your spear. A foe who closes in gets impaled.',
    speed: 3.4,
    reach: 2.6,
    wind: 0.36,
    guard: 66,
  },
  n: {
    kit: 'Sabre',
    skill: 'Lunge',
    tip: 'Dash forward with a fast, low slash.',
    speed: 4.2,
    reach: 1.87,
    wind: 0.29,
    guard: 46,
  },
  b: {
    kit: 'Crossbow & dagger',
    skill: 'Frost lance',
    tip: 'Fire an ice shard that roots on impact and reloads your bow. Sidestep or guard to resist.',
    speed: 3.45,
    reach: 1.43,
    wind: 0.32,
    guard: 40,
  },
  r: {
    kit: 'Hammer & tower shield',
    skill: 'Bash',
    tip: 'Charge behind your shield to stun a nearby foe.',
    speed: 2.85,
    reach: 1.82,
    wind: 0.49,
    guard: 95,
  },
  q: {
    kit: 'Longsword',
    skill: 'Veil step',
    tip: 'Blink in your movement direction. Strike within a second to pierce a guard.',
    speed: 3.75,
    reach: 2.28,
    wind: 0.34,
    guard: 52,
  },
  k: {
    kit: 'Mace & shield',
    skill: 'Riposte',
    tip: 'Counter an incoming melee attack automatically for 1.6 seconds.',
    speed: 3.22,
    reach: 1.82,
    wind: 0.38,
    guard: 73,
  },
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
const rad = Math.PI / 180
const timers = [
  'dash',
  'ice',
  'phase',
  'pierce',
  'chain',
  'counter',
  'buffer',
  'ward',
  'runeFlash',
  'dodgeBuffer',
  'skillBuffer',
  'guardTap',
  'cool',
  'stun',
  'parry',
  'flash',
  'load',
  'recover',
  'buff',
  'evade',
  'guardDelay',
]
function fighter(p, x, z, dir, assist) {
  const t = p.toLowerCase()
  return {
    p,
    t,
    stats: classes[t],
    x,
    z,
    dir,
    pitch: 0,
    assist,
    hp: 3,
    combo: 0,
    energy: 100,
    guard: false,
    low: false,
    walking: 0,
    attack: null,
    step: 0,
    ...Object.fromEntries(timers.map((k) => [k, 0])),
  }
}
export class Duel {
  constructor(g, notify = () => {}) {
    const { from, to } = g.pending
    const dx = file(from) - file(to),
      dz = rank(from) - rank(to),
      a = Math.atan2(dx, dz)
    const first = fighter(
      g.board[from],
      Math.sin(a) * 3.35,
      Math.cos(a) * 3.35,
      a + Math.PI,
      support(g.board, g.pending, g.turn),
    )
    const other = fighter(g.board[to], 0, 0, a, support(g.board, g.pending, side(g.board[to])))
    this.attacking = g.player === g.turn
    this.me = this.attacking ? first : other
    this.foe = this.attacking ? other : first
    this.to = to
    this.time = 12
    this.realm = g.realm || 'court'
    this.limit = 5.3
    this.rune = { x: -1.5, z: 1.5, wait: 0 }
    this.stats = { hits: 0, parries: 0, combo: 0, blocks: 0, skills: 0 }
    this.level = g.level
    this.notify = notify
    this.brain = { think: 0.21, wait: 0.85, strafe: 1 }
    this.bolts = []
  }
  look(x, y) {
    this.me.dir -= x
    this.me.pitch = clamp(this.me.pitch - y, -1.12, 1.08)
  }
  get dist() {
    return distance(this.me, this.foe)
  }
  get off() {
    return angle(bearing(this.me, this.foe) - this.me.dir)
  }
  step(dt, controls) {
    if (this.done) return
    this.time -= dt
    const a = this.me,
      b = this.foe
    if (this.realm === 'fire') this.limit = Math.min(4.45, 1.78 + Math.max(0, this.time) * 0.31)
    if (this.realm === 'ice') this.rune.wait = Math.max(0, this.rune.wait - dt)
    if (controls.assist) {
      a.dir += this.off * Math.min(1, dt * (controls.activeLook ? 0 : 13))
      if (!controls.activeLook) a.pitch += (-0.08 - a.pitch) * dt * 3
    }
    const ai = this.decide(dt)
    this.update(a, b, controls, dt)
    this.update(b, a, ai, dt)
    if (this.dist < 0.9 && !a.phase && !b.phase) {
      const d = 0.9 - this.dist,
        y = bearing(a, b)
      for (const [f, n] of [
        [a, -1],
        [b, 1],
      ])
        this.slide(f, y, d * n * 0.52)
    }
    for (const bolt of this.bolts) this.fly(bolt, dt)
    this.bolts = this.bolts.filter((o) => !o.end)
    if (a.hp <= 0 || b.hp <= 0 || this.time <= 0) {
      this.done = true
      this.won = a.hp === b.hp ? !this.attacking : a.hp > b.hp
      this.timeout = this.time <= 0
    }
  }
  decide(dt) {
    const f = this.foe,
      p = this.me,
      l = this.level,
      ai = this.brain,
      dist = this.dist
    const turn = clamp(angle(bearing(f, p) - f.dir), -dt * (3 + l * 2), dt * (3 + l * 2))
    f.dir += turn
    ai.think -= dt
    ai.wait -= dt
    const output = { ...ai.walk }
    // A repeated attack is easier to read. Punish predictable patterns,
    // but leave gaps for a feint, a delayed attack or a change of height.
    const read = p.attack?.predictable && l > 0 && p.attack.recognized
    const react = read && !p.attack.seen && p.attack.elapsed > 0.09
    if (ai.think > 0 && !react && !(f.counter && ai.wait > 0)) return output
    if (react) p.attack.seen = true
    if (f.counter) ai.wait = 0
    f.pitch = p.low ? Math.atan2(-0.55, Math.max(1, dist)) : -0.12
    ai.think = 0.11 + (2 - l) * 0.069 + Math.random() * 0.08
    if (Math.random() < 0.24) ai.strafe *= -1
    const far = f.t === 'b' && !f.load,
      reach = far ? 8 : f.stats.reach
    const threatened = (p.attack || p.buff) && dist < 3.25
    const guard = !!(
      threatened &&
      !f.counter &&
      Math.random() < 0.21 + 0.24 * l + (read ? 0.29 : 0) &&
      f.energy > 16
    )
    if (guard && read && p.attack.cut === 'low') f.pitch = -0.4
    ai.walk = {
      forward: dist > reach * 0.85 ? 1 : far && dist < 3 ? -1 : dist < 1.25 ? -0.45 : 0,
      right: (dist > 3 ? 0.24 : 0.62) * ai.strafe,
      guard,
    }
    if (
      (this.realm === 'fire' && Math.hypot(f.x, f.z) > this.limit - 0.3) ||
      (this.realm === 'ice' && f.cool > 1.9 && !this.rune.wait && dist > 1.65)
    ) {
      const target = this.realm === 'fire' ? { x: 0, z: 0 } : this.rune
      const way = f.dir - bearing(f, target)
      ai.walk.forward = Math.cos(way)
      ai.walk.right = Math.sin(way)
    }
    if (ai.wait <= 0 && !guard && !f.stun && !f.recover && !f.attack) {
      if (f.assist >= 0 && this.time < 10) output.call = true
      if (!f.counter && !f.cool && Math.random() < 0.19 + l * 0.1 && dist < 3.6) output.skill = true
      else if (dist < reach + 0.08 && Math.abs(angle(bearing(f, p) - f.dir)) < 0.58) {
        output.strike = Math.random() < 0.25 ? 1 : 0.15
        output.cut =
          p.guard && l > 0 && Math.random() < 0.55
            ? 'low'
            : ['left', 'right', 'thrust', 'over'][Math.floor(Math.random() * 4)]
        ai.wait = 1.63 - 0.34 * l + Math.random() * 0.42
      }
    }
    if (threatened && !guard && !f.counter && Math.random() < 0.12 * l) output.dodge = true
    return Object.assign(output, ai.walk)
  }
  slide(f, a, d) {
    f.x = clamp(f.x + Math.sin(a) * d, -3.7, 3.7)
    f.z = clamp(f.z + Math.cos(a) * d, -3.7, 3.7)
  }
  terrain(f, dt) {
    f.burning = this.realm === 'fire' && Math.hypot(f.x, f.z) > this.limit
    if (f.burning) f.energy = Math.max(0, f.energy - 48 * dt)
    if (
      this.realm === 'ice' &&
      !this.rune.wait &&
      distance(f, this.rune) < 0.87 &&
      (f.cool || f.energy < 80)
    ) {
      f.cool = 0
      f.energy = 100
      f.runeFlash = 0.42
      this.rune = { x: -this.rune.z, z: this.rune.x, wait: 1.65 }
      this.notify('rune', f)
    }
  }
  update(f, o, c, dt) {
    for (const key of timers) f[key] = Math.max(0, f[key] - dt)
    this.terrain(f, dt)
    f.low = !!c.low
    if (!f.chain) f.combo = 0
    // Keep a single deliberate attack queued through the end of recovery.
    if (c.dodge) f.dodgeBuffer = 0.18
    if (c.skill) f.skillBuffer = 0.19
    if (c.tap) f.guardTap = 0.14
    if (c.strike) {
      f.guardTap = 0
      f.buffer = 0.24
      f.input = { strike: c.strike, cut: c.cut }
    }
    if (f.buffer && !c.strike) c = { ...c, ...f.input }
    const guarding = c.guard || f.guardTap > 0
    if (
      f.attack &&
      guarding &&
      f.attack.elapsed < f.attack.wind * 0.55 &&
      !f.attack.contact &&
      f.energy > 10
    ) {
      f.attack = null
      f.energy -= 8
      f.buffer = 0
      this.notify('feint', f)
    }
    f.walking = 0
    if (f.hp <= 0 || f.stun) {
      f.guard = false
      return
    }
    if (c.call && f.assist >= 0) {
      const y = Math.atan2(file(this.to) - file(f.assist), rank(this.to) - rank(f.assist))
      const d = 4 / Math.max(Math.abs(Math.cos(y)), Math.abs(Math.sin(y)))
      this.bolts.push({
        x: -Math.sin(y) * d,
        z: -Math.cos(y) * d,
        y: 1.28,
        dir: y,
        delay: 0.72,
        help: true,
        owner: f,
      })
      this.notify('signal', f)
      f.assist = -1
    }
    const free = !f.attack && !f.recover && !f.dash
    if (guarding && !f.guard && free && f.energy > 6 && !f.guardDelay) {
      f.parry = 0.21
      f.guardDelay = 0.55
    }
    f.guard = !!(guarding && free && f.energy > 1)
    if (f.guard) f.energy -= dt * 9
    else if (free && !f.burning) f.energy = Math.min(100, f.energy + dt * 32)
    if (f.energy <= 1) {
      f.stun = 0.5
      f.guard = false
      f.energy = 40
      this.notify('exhaust', f)
      return
    }
    if (free && !f.ice && f.dodgeBuffer && !f.evade && f.energy >= 19) {
      f.dodgeBuffer = 0
      f.guard = false
      f.energy -= 18
      f.evade = 0.58
      f.dash = 0.16
      f.moveDir = f.dir - Math.atan2(c.right || 0, c.forward || (!c.right ? -1 : 0))
      this.notify('swing', f)
    }
    if (free && !f.dash && f.skillBuffer && !f.cool) {
      f.skillBuffer = 0
      f.cool = 3.65
      f.buffer = 0
      if (f === this.me) this.stats.skills++
      f.guard = false
      this.notify('skill', f)
      if (f.t === 'p' || f.t === 'k') f.buff = 1.6
      if (f.t === 'b') {
        f.load = 0
        this.start(f, 'frost', 0.26)
      }
      if (f.t === 'q') {
        f.ice = 0
        f.phase = 0.16
        f.pierce = 1.14
        f.dash = 0.135
        f.moveDir = f.dir - Math.atan2(c.right || 0, c.forward || 0)
        f.origin = { x: f.x, z: f.z }
        this.notify('blink', f)
      }
      if ('nr'.includes(f.t)) {
        if (!f.ice) {
          f.moveDir = f.dir
          f.dash = 0.2
        }
        this.start(f, 'skill', 0.244, f.t === 'n' ? 'low' : 'thrust')
      }
    } else if (free && !f.dash && c.strike && f.buffer && !f.guard && f.energy > 14) {
      f.buffer = 0
      f.buff = 0
      const bow = f.t === 'b' && distance(f, o) > 1.52
      if (bow && f.load) {
        if (f === this.me) this.notify('reload', f)
      } else {
        const heavy = c.strike >= 0.36
        f.energy -= heavy ? 23 : 12
        const cut = c.cut || (f.t === 'p' || f.t === 'b' ? 'thrust' : f.combo % 2 ? 'left' : 'right')
        const fast = f.counter ? 0.53 : f.combo ? 0.81 : 1
        this.start(
          f,
          bow ? 'bolt' : heavy ? 'heavy' : 'light',
          (f.stats.wind * 0.9 + (heavy ? 0.095 : 0)) * fast,
          cut,
        )
        const pattern = (c.cut || 'tap') + (heavy ? 'heavy' : 'light')
        f.attack.predictable = pattern === f.pattern && f.patternTime - this.time < 1.35
        if (f.attack.predictable && f === this.me)
          f.attack.recognized = Math.random() < (this.level === 1 ? 0.68 : 0.88)
        f.pattern = pattern
        f.patternTime = this.time
        f.counter = 0
      }
    }
    if (f.dash && !f.ice) this.slide(f, f.moveDir, dt * (f.phase ? 19 : 9.6))
    else if (!f.ice && (c.forward || c.right)) {
      const speed =
        1.12 * f.stats.speed * (f.attack ? 0.57 : f.low ? 0.48 : f.guard ? 0.62 : f.buff ? 0.22 : 1)
      f.walking = Math.min(1, Math.hypot(c.forward || 0, c.right || 0))
      this.slide(f, f.dir - Math.atan2(c.right || 0, c.forward || 0), speed * dt * f.walking)
      f.step += speed * dt * 3.45
    }
    if (f.buff && f.t === 'p' && distance(f, o) < 2.3 && Math.abs(angle(bearing(f, o) - f.dir)) < 0.62) {
      f.buff = 0
      this.start(f, 'brace', 0.07)
    }
    if (f.attack) {
      f.attack.elapsed += dt
      const attack = f.attack
      if (
        !['bolt', 'frost'].includes(attack.kind) &&
        attack.elapsed >= attack.wind * 0.73 &&
        !attack.contact
      ) {
        const progress = clamp((attack.elapsed / attack.wind - 0.73) / 0.27, 0, 1)
        attack.contact = this.sweep(f, o, attack, progress)
        attack.prev = progress
        if (f.attack !== attack) return
      }
      if (f.attack.elapsed >= f.attack.wind) {
        const kind = f.attack.kind
        f.attack = null
        f.recover = kind === 'heavy' ? 0.43 : attack.contact ? 0.248 : 0.322
        if (kind === 'bolt' || kind === 'frost') {
          this.bolts.push({
            x: f.x,
            z: f.z,
            y: f.low ? 0.93 : 1.45,
            dir: f.dir,
            delay: 0,
            owner: f,
            pitch: f.pitch,
            frost: kind === 'frost',
          })
          if (kind === 'bolt') f.load = 1.67
          this.notify('bow', f)
        } else if (!attack.contact) this.notify('miss', f)
      }
    }
  }
  start(f, kind, wind, cut = 'thrust') {
    f.cut = cut
    f.attack = { kind, wind, cut, elapsed: 0, prev: 0, pierce: !!f.pierce }
    f.pierce = 0
    f.last = kind
    this.notify('swing', f)
  }
  // Sweep the weapon through the last part of the wind-up. Every sample
  // forms a 3D line segment, tested against the opponent's body cylinder.
  sweep(f, o, { kind, prev, cut, pierce }, progress) {
    const heavy = kind === 'heavy',
      skill = kind === 'skill'
    const jab = cut === 'thrust' || cut === 'over' || (!cut && f.t === 'p')
    const radius = (o.t === 'r' ? 0.39 : 0.32) + (jab ? 0.065 : 0.092)
    const reach =
      f.stats.reach + (heavy ? 0.2 : 0) + (cut === 'thrust' ? 0.17 : cut === 'low' ? -0.18 : 0)
    const dx = o.x - f.x,
      dz = o.z - f.z
    const slices = Math.max(1, Math.ceil((progress - prev) * 14))
    for (let j = 1; j <= slices; j++) {
      const t = prev + ((progress - prev) * j) / slices
      const dir = f.dir + (jab ? 0 : (t - 0.55) * (cut === 'left' ? -1 : 1) * 1.32)
      const length = reach * (jab ? 0.41 + 0.59 * t : 1) * Math.cos(f.pitch)
      const vx = Math.sin(dir),
        vz = Math.cos(dir)
      const along = clamp(dx * vx + dz * vz, 0, length)
      if (Math.hypot(dx - along * vx, dz - along * vz) > radius) continue
      const height =
        (cut === 'low' ? 0.58 : cut === 'over' ? 1.86 - 0.3 * t : f.low ? 1 : 1.4) +
        Math.tan(f.pitch) * along
      if (height < 0.04 || height > (o.low ? 1.16 : 2)) continue
      this.hit(f, o, bearing(o, f), {
        height,
        heavy,
        breakGuard: pierce,
        stagger: skill && f.t === 'r',
      })
      return true
    }
    return false
  }
  hit(f, o, source, opts) {
    if (o.phase || o.ward || o.hp <= 0) return
    const front = Math.abs(angle(source - o.dir)) < o.stats.guard * rad
    if (front && o.buff && o.t === 'k' && !opts.projectile) {
      o.buff = 0
      this.damage(f, o)
      return
    }
    const guardCenter = (o.low ? 0.82 : 1.32) + Math.sin(o.pitch) * 0.6
    const covered =
      opts.height == null || Math.abs(opts.height - guardCenter) < (o.t === 'r' ? 0.89 : 0.59)
    if (front && covered && o.guard && !opts.breakGuard) {
      if (o.parry && !opts.projectile) {
        f.stun = 0.66
        o.counter = 0.85
        o.energy = Math.min(100, o.energy + 18)
        if (o === this.me) this.stats.parries++
        f.attack = null
        this.notify('parry', o)
        return
      }
      if (o === this.me) this.stats.blocks++
      o.energy -= opts.heavy || opts.stagger ? 53 : 23
      if (o.energy <= 0) {
        o.guard = false
        o.stun = 0.85
        o.energy = 12
        this.notify('break', o)
      } else this.notify('block', o)
      this.slide(o, source, -0.26)
      return
    }
    if (opts.frost) {
      o.ice = 1.24
      o.dash = 0
      this.notify('freeze', o)
      return
    }
    if (opts.stagger) {
      o.stun = 1.05
      o.attack = null
      o.guard = false
      this.notify('stun', o)
      return
    }
    this.damage(o, f)
  }
  damage(o, f) {
    f.combo++
    f.chain = 1.2
    o.combo = 0
    o.chain = 0
    o.ward = 0.29
    if (f === this.me) {
      this.stats.hits++
      this.stats.combo = Math.max(f.combo, this.stats.combo)
    }
    o.hp--
    o.flash = 0.35
    o.stun = 0.23
    o.guard = false
    o.attack = null
    o.buff = 0
    this.slide(o, bearing(f, o), 0.43)
    this.notify('hit', o)
  }
  fly(b, dt) {
    if (b.delay > 0) {
      b.delay -= dt
      if (b.delay <= 0) this.notify('bow', b.owner)
      return
    }
    const step = dt * (b.frost ? 10 : b.help ? 13 : 16)
    b.x += Math.sin(b.dir) * step
    b.z += Math.cos(b.dir) * step
    b.y += Math.tan(b.pitch || 0) * step
    for (const f of [this.me, this.foe]) {
      if (f === b.owner && !b.help) continue
      if (distance(b, f) < 0.43 && b.y > 0 && b.y < (f.low ? 1.14 : 1.94)) {
        this.hit(b.owner, f, b.dir + Math.PI, {
          stagger: b.help,
          frost: b.frost,
          projectile: true,
          height: b.y,
        })
        b.end = true
        return
      }
    }
    if (Math.max(Math.abs(b.x), Math.abs(b.z)) > 4.15) b.end = true
  }
}
