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
    skill: 'Quickload',
    tip: 'Reload instantly and dodge backward. Close up to stab.',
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
    skill: 'Feint',
    tip: 'Slip past a guard with a deceptive second cut.',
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
  'skill',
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
    hp: 2,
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
    this.time = 15
    this.level = g.level
    this.notify = notify
    this.brain = { think: 0.42, wait: 1.2, strafe: 1 }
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
    if (controls.assist) {
      a.dir += this.off * Math.min(1, dt * (controls.activeLook ? 1.2 : 9))
      if (!controls.activeLook) a.pitch += (-0.08 - a.pitch) * dt * 3
    }
    const ai = this.decide(dt)
    this.update(a, b, controls, dt)
    this.update(b, a, ai, dt)
    if (this.dist < 0.9) {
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
    if (ai.think > 0) return output
    f.pitch = p.low ? Math.atan2(-0.55, Math.max(1, dist)) : -0.12
    ai.think = 0.13 + (2 - l) * 0.085 + Math.random() * 0.1
    if (Math.random() < 0.32) ai.strafe *= -1
    const far = f.t === 'b' && !f.load,
      reach = far ? 8 : f.stats.reach
    const threatened = (p.attack || p.buff) && dist < 3.25
    const guard = !!(threatened && Math.random() < 0.21 + 0.24 * l && f.energy > 16)
    ai.walk = {
      forward: dist > reach * 0.85 ? 1 : far && dist < 3 ? -1 : dist < 1.25 ? -0.45 : 0,
      right: (dist > 3 ? 0.24 : 0.62) * ai.strafe,
      guard,
    }
    if (ai.wait <= 0 && !guard && !f.stun && !f.recover && !f.attack) {
      if (f.assist >= 0 && this.time < 13) output.call = true
      if (!f.cool && Math.random() < 0.19 + l * 0.1 && dist < 3.6) output.skill = true
      else if (dist < reach + 0.08 && Math.abs(angle(bearing(f, p) - f.dir)) < 0.58) {
        output.strike = Math.random() < 0.25 ? 1 : 0.15
        ai.wait = 2.15 - 0.44 * l + Math.random() * 0.66
      }
    }
    if (threatened && !guard && Math.random() < 0.12 * l) output.dodge = true
    return Object.assign(output, ai.walk)
  }
  slide(f, a, d) {
    f.x = clamp(f.x + Math.sin(a) * d, -3.7, 3.7)
    f.z = clamp(f.z + Math.cos(a) * d, -3.7, 3.7)
  }
  update(f, o, c, dt) {
    for (const key of timers) f[key] = Math.max(0, f[key] - dt)
    f.low = !!c.low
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
    if (c.guard && !f.guard && free && f.energy > 6 && !f.guardDelay) {
      f.parry = 0.21
      f.guardDelay = 0.55
    }
    f.guard = !!(c.guard && free && f.energy > 1)
    if (f.guard) f.energy -= dt * 9
    else if (free) f.energy = Math.min(100, f.energy + dt * 24)
    if (f.energy <= 1) {
      f.stun = 0.5
      f.guard = false
      f.energy = 14
      this.notify('exhaust', f)
    }
    if (free && c.dodge && !f.evade && f.energy >= 19) {
      f.energy -= 18
      f.evade = 0.85
      f.dash = 0.18
      f.moveDir = f.dir - Math.atan2(c.right || 0, c.forward || (!c.right ? -1 : 0))
      this.notify('swing', f)
    }
    if (free && c.skill && !f.cool) {
      f.cool = 5
      f.guard = false
      this.notify('skill', f)
      if (f.t === 'p' || f.t === 'k') f.buff = 1.6
      if (f.t === 'b') {
        f.load = 0
        f.dash = 0.19
        f.moveDir = f.dir + Math.PI
      }
      if ('nrq'.includes(f.t)) {
        if (f.t !== 'q') {
          f.moveDir = f.dir
          f.dash = 0.2
        }
        this.start(f, 'skill', f.t === 'q' ? 0.48 : 0.23)
      }
    } else if (free && c.strike && !f.guard && f.energy > 16) {
      f.buff = 0
      const bow = f.t === 'b' && distance(f, o) > 1.52
      if (bow && f.load) {
        if (f === this.me) this.notify('reload', f)
      } else {
        const heavy = c.strike >= 0.52
        f.energy -= heavy ? 16 : 12
        this.start(f, bow ? 'bolt' : heavy ? 'heavy' : 'light', f.stats.wind + (heavy ? 0.12 : 0))
      }
    }
    if (f.dash) this.slide(f, f.moveDir, dt * 8.2)
    else if (c.forward || c.right) {
      const speed = f.stats.speed * (f.attack ? 0.47 : f.low ? 0.48 : f.guard ? 0.62 : f.buff ? 0.22 : 1)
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
      if (attack.kind !== 'bolt' && attack.elapsed >= attack.wind * 0.73 && !attack.contact) {
        const progress = clamp((attack.elapsed / attack.wind - 0.73) / 0.27, 0, 1)
        attack.contact = this.sweep(f, o, attack, progress)
        attack.prev = progress
        if (f.attack !== attack) return
      }
      if (f.attack.elapsed >= f.attack.wind) {
        const kind = f.attack.kind
        f.attack = null
        f.recover = kind === 'heavy' ? 0.72 : 0.5
        if (kind === 'bolt') {
          this.bolts.push({
            x: f.x,
            z: f.z,
            y: f.low ? 0.93 : 1.45,
            dir: f.dir,
            delay: 0,
            owner: f,
            pitch: f.pitch,
          })
          f.load = 2.25
          this.notify('bow', f)
        } else if (!attack.contact) this.notify('miss', f)
      }
    }
  }
  start(f, kind, wind) {
    f.attack = { kind, wind, elapsed: 0, prev: 0 }
    f.last = kind
    this.notify('swing', f)
  }
  // Sweep the weapon through the last part of the wind-up. Every sample
  // forms a 3D line segment, tested against the opponent's body cylinder.
  sweep(f, o, { kind, prev }, progress) {
    const heavy = kind === 'heavy',
      skill = kind === 'skill'
    const jab = f.t === 'p' || f.t === 'b' || (skill && f.t === 'r')
    const radius = (o.t === 'r' ? 0.39 : 0.32) + (jab ? 0.065 : 0.092)
    const reach = f.stats.reach + (heavy ? 0.22 : 0)
    const dx = o.x - f.x,
      dz = o.z - f.z
    const slices = Math.max(1, Math.ceil((progress - prev) * 14))
    for (let j = 1; j <= slices; j++) {
      const t = prev + ((progress - prev) * j) / slices
      const dir = f.dir + (jab ? 0 : (t - 0.62) * 1.15)
      const length = reach * (jab ? 0.41 + 0.59 * t : 1) * Math.cos(f.pitch)
      const vx = Math.sin(dir),
        vz = Math.cos(dir)
      const along = clamp(dx * vx + dz * vz, 0, length)
      if (Math.hypot(dx - along * vx, dz - along * vz) > radius) continue
      const height = (f.low ? 1 : 1.4) + Math.tan(f.pitch) * along
      if (height < 0.04 || height > (o.low ? 1.16 : 2)) continue
      this.hit(f, o, bearing(o, f), {
        height,
        heavy,
        breakGuard: skill && f.t === 'q',
        stagger: skill && f.t === 'r',
      })
      return true
    }
    return false
  }
  hit(f, o, source, opts) {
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
        f.stun = 0.87
        f.attack = null
        this.notify('parry', o)
        return
      }
      o.energy -= opts.heavy || opts.stagger ? 43 : 20
      if (o.energy <= 0) {
        o.guard = false
        o.stun = 0.85
        o.energy = 12
        this.notify('break', o)
      } else this.notify('block', o)
      this.slide(o, source, -0.26)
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
    o.hp--
    o.flash = 0.35
    o.stun = 0.48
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
    const step = dt * (b.help ? 13 : 16)
    b.x += Math.sin(b.dir) * step
    b.z += Math.cos(b.dir) * step
    b.y += Math.tan(b.pitch || 0) * step
    for (const f of [this.me, this.foe]) {
      if (f === b.owner && !b.help) continue
      if (distance(b, f) < 0.43 && b.y > 0 && b.y < (f.low ? 1.14 : 1.94)) {
        this.hit(b.owner, f, b.dir + Math.PI, { stagger: b.help, projectile: true, height: b.y })
        b.end = true
        return
      }
    }
    if (Math.max(Math.abs(b.x), Math.abs(b.z)) > 4.15) b.end = true
  }
}
