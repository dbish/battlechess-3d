import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { group, box, tube, batch, actor, hands, sentry } from './armor.js'
import { realms } from './modes.js'
import { wilderness, sky, effects } from './realms.js'
import { rank, file, side } from './rules.js'

const pi = Math.PI,
  asset = '/assets/'
const loc = (i) => [(file(i) - 3.5) * 8, (rank(i) - 3.5) * 8]
function surface(color, metalness, roughness, map, normalMap, strength = 1) {
  const mat = new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    map: map || null,
    normalMap: normalMap || null,
  })
  mat.normalScale.setScalar(strength)
  return mat
}
function palette(light, tex) {
  const metal = (color, r) => surface(color, 0.51, r, null, tex.floorN, 0.45)
  return {
    steel: metal(light ? 0xe4dcca : 0x4c545f, 0.37),
    edge: surface(light ? 0xffffff : 0xa4afbb, 0.8, 0.25, null, tex.floorN, 0.23),
    trim: surface(light ? 0xf3c97e : 0xbe8c49, 0.76, 0.35, null, tex.floorN, 0.27),
    dark: surface(0x18151a, 0.26, 0.78, tex.steel),
    cloth: surface(light ? 0xffeee0 : 0x31202a, 0.03, 0.91, null, tex.sn, 0.28),
    hide: surface(0xd9ad82, 0.07, 0.67, tex.hide),
  }
}
function buildYard(scene, tex, game) {
  const realm = game.realm || 'court',
    size = game.layout === 'rush' ? 48 : 64
  const wall = surface(0xc3b09a, 0.02, 0.92, tex.brick, tex.bn, 0.85)
  const stone = surface(0xd7c3a6, 0.07, 0.78, tex.brick)
  const aged = surface(0xa89580, 0.08, 0.8, tex.brick)
  const roof = surface(0x252533, 0.19, 0.83, tex.steel)
  const gold = surface(0xc39950, 0.53, 0.41)
  const dark = surface(0x181417, 0.1, 0.79)
  const block = group(scene)
  box(block, wall, 0, -1.56, 0, 84, 1, 84)
  if (game.layout !== 'rift') box(block, gold, 0, -0.293, 0, size + 0.3, 0.52, size + 0.3)
  const rim =
    game.layout === 'rift'
      ? new T.MeshBasicMaterial({ color: realm === 'ice' ? 0x65e9ff : 0xff7822, toneMapped: false })
      : null
  for (const [i, base] of realms[realm].tiles.entries()) {
    const floor = surface(base, 0.19, 0.67, tex.stone, tex.floorN, 0.54)
    floor.roughnessMap = tex.rough
    for (let j = 0; j < 64; j++)
      if ((rank(j) + file(j)) % 2 === i) {
        const [x, z] = loc(j)
        if (game.board[j] === null) {
          if (rim) {
            box(block, dark, x, -1, z, 8, 0.16, 8)
            for (let side = 0; side < 4; side++) {
              const edge = group(block, x, 0, z)
              edge.rotation.y = (side * pi) / 2
              box(edge, aged, 0, -0.54, 3.96, 8, 0.94, 0.08)
              box(edge, rim, 0, -0.094, 3.9, 7.9, 0.04, 0.07)
              for (let k = -3; k <= 3; k++)
                box(edge, rim, k, -0.39, 3.9, 0.024, 0.42 + 0.23 * Math.cos(k * 9), 0.03)
            }
          }
          continue
        }
        const tile = box(block, floor, x, -0.059, z, 7.975, 0.118, 7.975)
        tile.rotation.y = (j % 4) * pi * 0.5
      }
  }
  if (realm !== 'court') wilderness(block, tex, realm === 'ice')
  else
    for (let k = 0; k < 4; k++) {
      const arcade = group(block)
      arcade.rotation.y = (k * pi) / 2
      const banner = surface(k === 0 || k === 1 ? 0x40202a : 0xe9dac0, 0.1, 0.86, null, tex.sn, 0.24)
      for (let j = -5; j <= 5; j++) {
        const x = j * 7.5,
          z = -37.5
        box(arcade, wall, x, 3.9, z, 1.68, 8.8, 2.8)
        for (const i of [-1, 1]) {
          tube(arcade, stone, x + i * 0.665, 3.795, z + 1.3, 0.34, 0.408, 7.56, 10)
          for (const h of [0.37, 6.914, 7.32]) box(arcade, stone, x + i * 0.66, h, z + 1.3, 1, 0.285, 1)
        }
        box(arcade, stone, x, 7.75, z, 2.57, 0.62, 3.8)
        box(arcade, aged, x, 0.53, z, 2.69, 1.22, 3.8)
        if (j % 2 === 0) {
          box(arcade, gold, x, 9.68, z + 2.15, 2.41, 0.088, 0.1)
          box(arcade, banner, x, 6.506, z + 2.15, 1.969, 6.34, 0.059)
          for (const w of [-0.887, 0.887]) box(arcade, gold, x + w, 6.506, z + 2.196, 0.04, 6.34, 0.01)
          for (const i of [-1, 1])
            box(arcade, gold, x, 6.416, z + 2.194, 0.098, 1.69, 0.037).rotation.z = i * 0.544
          box(arcade, gold, x, 7.215, z + 2.2, 0.52, 0.52, 0.06).rotation.z = pi / 4
        }
        if (j < 5) {
          for (let q = 0; q < 17; q++) {
            const a = ((q + 0.5) / 17) * pi
            box(
              arcade,
              q % 2 ? stone : aged,
              x + 3.75 + Math.cos(a) * 3.4,
              8 + 3.4 * Math.sin(a),
              z,
              0.958,
              0.665,
              2.64,
            ).rotation.z = a
          }
          box(arcade, wall, x + 3.75, 12.25, z, 7.5, 1.48, 2.15)
          box(arcade, aged, x + 3.75, 13.034, z, 7.5, 0.4, 2.69)
          for (let h = 0; h < 4; h++) box(arcade, wall, x + 1.875 * h, 13.74, z, 0.989, 1.34, 1.5)
        }
      }
      for (const x of [-37.5, 0]) {
        const z = x === 0 ? -41 : -37.5,
          h = x === 0 ? 24 : 21
        const tower = group(arcade, x, 0, z)
        tube(tower, wall, 0, h / 2, 0, 4.59, 5.1, h, 16)
        for (let j = 0; j < 12; j++) {
          const a = (j / 6) * pi
          const side = group(tower)
          side.rotation.y = a
          box(side, wall, 0, h + 0.8, 4.48, 1.54, 1.6, 1.56)
          box(side, dark, 0, h - 3.5, 4.64, 0.338, 2.3, 0.18)
        }
        for (const y of [h, h - 1, h - 6]) tube(tower, stone, 0, y, 0, 5, 4.876, 0.485, 16)
        tube(tower, roof, 0, h + 4.64, 0, 0.04, 4.26, 9.5, 12)
        tube(tower, gold, 0, h + 9.14, 0, 0.036, 0.083, 3, 8)
        box(tower, banner, 1.59, h + 9.83, 0, 3.16, 1.51, 0.069)
      }
      for (let i = -6; i <= 6; i++) {
        const h = 13 + Math.abs(Math.sin(i * 32.71 + k)) * 16
        const x = i * 11,
          z = -64 - Math.abs(i % 4) * 6
        box(arcade, wall, x, h / 2, z, 10.6, h, 6)
        tube(arcade, roof, x, h + 3, z, 0.53, 7, 7.8, 4).rotation.y = 0.785
      }
    }
  // World scale UVs on large masonry surfaces.
  block.updateMatrixWorld(true)
  block.traverse((m) => {
    if (!m.isMesh || m.material.map !== tex.brick) return
    const { position, normal, uv } = m.geometry.attributes
    if (!m.geometry.isBufferGeometry) return
    const v = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      uv.setXY(
        i,
        (Math.abs(normal.getX(i)) > 0.7 ? v.z : v.x) / 4,
        (Math.abs(normal.getY(i)) > 0.7 ? v.z : v.y) / 4,
      )
    }
  })
  batch(block)
  for (const m of block.children) m.castShadow = false
  return block
}
function shadowMap() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 96
  const context = cv.getContext('2d')
  const grad = context.createRadialGradient(48, 48, 3, 48, 48, 47)
  grad.addColorStop(0, 'rgba(12,9,7,.84)')
  grad.addColorStop(0.44, 'rgba(12,9,7,.5)')
  grad.addColorStop(1, 'rgba(12,9,7,0)')
  context.fillStyle = grad
  context.fillRect(0, 0, 96, 96)
  return new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false })
}
export class Arena {
  constructor(element) {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', {
      antialias: !matchMedia('(pointer:coarse)').matches,
      powerPreference: 'high-performance',
    })
    if (!context) throw new Error('WebGL 2 required')
    const debug = context.getExtension('WEBGL_debug_renderer_info')
    this.soft =
      debug && /swiftshader|llvmpipe|software/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL))
    this.renderer = new T.WebGLRenderer({ canvas, context })
    element.replaceChildren(this.renderer.domElement)
    const r = this.renderer
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.13
    r.shadowMap.type = T.PCFSoftShadowMap
    const s = (this.scene = new T.Scene())
    s.background = new T.Color(0xd5d5d1)
    s.fog = new T.FogExp2(0xb8b6b3, 0.0165)
    this.camera = new T.PerspectiveCamera(69, 1, 0.033, 215)
    this.camera.rotation.order = 'YXZ'
    s.add(this.camera)
    const light = (this.sun = new T.DirectionalLight(0xffe1b8, 3.02))
    light.castShadow = true
    light.shadow.mapSize.set(1024, 1024)
    Object.assign(light.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, near: 0.5, far: 60 })
    light.shadow.normalBias = 0.015
    light.shadow.bias = -0.0002
    s.add(light, light.target, new T.HemisphereLight(0xdde9ff, 0xb3987d, 1.03))
    const fill = (this.fill = new T.DirectionalLight(0xd5e5ff, this.soft ? 2.15 : 0.82))
    fill.position.set(6, 4, 10)
    s.add(fill)
    this.climate = group(s)
    this.fx = effects(s, this.climate)
    this.static = group(s)
    this.local = group(s)
    this.staticCache = {}
    this.dynamicCache = {}
    this.handCache = {}
    this.shadow = shadowMap()
    this.targets = []
    this.ready = this.load()
  }
  async load() {
    const tex = {}
    const loader = new T.TextureLoader()
    const maps = {
      brick: 'brick',
      bn: 'brick-n',
      stone: 'stone',
      floorN: 'stone-n',
      rough: 'stone-r',
      steel: 'steel',
      sn: 'steel-n',
      hide: 'hide',
    }
    await Promise.all([
      !this.soft &&
        new HDRLoader().loadAsync(asset + 'alps.hdr').then((bg) => {
          bg.mapping = T.EquirectangularReflectionMapping
          this.bg = bg
          if (!this.soft) this.scene.environment = bg
          this.scene.environmentIntensity = 0.81
          this.scene.backgroundIntensity = 0.71
        }),
      ...Object.entries(maps).map(async ([key, id]) => {
        const t = (tex[key] = await loader.loadAsync(asset + id + '.webp'))
        t.wrapS = t.wrapT = T.RepeatWrapping
        if (!['sn', 'bn', 'floorN', 'rough'].includes(key)) t.colorSpace = T.SRGBColorSpace
        t.anisotropy = this.soft ? 1 : 4
      }),
    ])
    this.tex = tex
    this.pal = { w: palette(true, tex), b: palette(false, tex) }
    if (this.soft)
      for (const team of Object.values(this.pal))
        for (const mat of Object.values(team)) mat.userData.lite = true
    const border = (this.border = group())
    const amber = new T.MeshBasicMaterial({ color: 0xffbd4d, toneMapped: false })
    for (let i of [-1, 1]) {
      box(border, amber, 3.986 * i, 0.011, 0, 0.037, 0.02, 8)
      box(border, amber, 0, 0.011, 3.986 * i, 8, 0.02, 0.037)
    }
    this.ring = new T.Mesh(new T.RingGeometry(0.72, 0.775, 36), amber)
    this.ring.rotation.x = -pi / 2
    this.magic = group()
    tube(
      this.magic,
      new T.MeshBasicMaterial({ color: 0x88fcff }),
      0,
      0,
      0,
      0,
      0.137,
      0.87,
      6,
    ).rotation.x = Math.PI / 2
    this.bolt = group()
    const projectile = new T.MeshBasicMaterial({ color: 0xffea9e })
    box(this.bolt, projectile, 0, 0, 0, 0.037, 0.034, 0.64)
    const warning = new T.MeshBasicMaterial({ color: 0xff5a24, transparent: true, opacity: 0.72 })
    this.warning = box(group(), warning, 0, 0, 0, 0.095, 0.02, 12)
    this.shade = new T.Mesh(new T.PlaneGeometry(1.93, 1.65), this.shadow)
    this.shade.rotation.x = -pi / 2
    this.sparks = []
    for (let i = 0; i < 14; i++) {
      const s = box(this.scene, amber, 0, 0, 0, 0.009, 0.009, 0.056)
      s.visible = false
      this.sparks.push(s)
    }
    this.flare = new T.PointLight(0xff9044, 0, 5)
    this.scene.add(this.flare)
  }
  setField(game) {
    const realm = game.realm || 'court',
      key = realm + '-' + game.layout
    if (this.fieldKey === key) return
    if (this.yard) {
      this.yard.removeFromParent()
      for (const m of this.yard.children) {
        m.geometry.dispose()
        m.material.dispose()
      }
      if (this.sky) {
        this.sky.removeFromParent()
        this.sky.material.dispose()
        this.sky.geometry.dispose()
        this.sky = null
      }
    }
    this.fieldKey = key
    this.realm = realm
    const ice = realm === 'ice',
      fire = realm === 'fire'
    this.scene.fog.color.setHex(ice ? 0x6d9ebd : fire ? 0xad4130 : 0xb8b6b3)
    this.scene.fog.density = ice ? 0.019 : fire ? 0.017 : 0.014
    this.sun.color.setHex(ice ? 0xabcaff : fire ? 0xffa35a : 0xffe1b8)
    this.fill.color.setHex(ice ? 0x92fff6 : fire ? 0xffb895 : 0xd5e5ff)
    this.scene.background = this.bg || new T.Color(0xabc6df)
    if (ice || fire) {
      this.sky = sky(ice)
      this.scene.add(this.sky)
    }
    this.yard = buildYard(this.scene, this.tex, game)
    if (this.soft)
      for (const part of this.yard.children) {
        const m = part.material
        if (!m.isMeshStandardMaterial) continue
        part.material = new T.MeshLambertMaterial({ map: m.map, color: m.color, emissive: m.emissive })
        m.dispose()
      }
  }
  resize(settings) {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = settings.fov
    this.camera.updateProjectionMatrix()
    const r = this.renderer
    const mobile = matchMedia('(pointer:coarse)').matches
    const cap = (
      this.soft
        ? [54000, 112000, 280000]
        : mobile
          ? [365000, 710000, 1220000]
          : [720000, 1520000, 2660000]
    )[settings.quality]
    const ratio = Math.min(devicePixelRatio, Math.sqrt(cap / (innerWidth * innerHeight)), 1.7)
    if (!this.scale || this.quality !== settings.quality) this.scale = 1
    this.quality = settings.quality
    const pixelRatio = ratio * this.scale
    if (
      r.getPixelRatio() !== pixelRatio ||
      r.domElement.style.width !== innerWidth + 'px' ||
      r.domElement.style.height !== innerHeight + 'px'
    ) {
      r.setPixelRatio(pixelRatio)
      r.setSize(innerWidth, innerHeight)
    }
    r.shadowMap.enabled = settings.quality > (mobile ? 1 : 0) && !this.soft
  }
  mount(game, index, duel, settings, options = []) {
    this.resize(settings)
    this.setField(game)
    const [x, z] = loc(index)
    this.base = { x, z }
    this.climate.position.set(x, 0, z)
    this.samples = 0
    this.elapsed = 0
    this.prevTime = 0
    this.sun.position.set(x - 12, 16, z - 8)
    this.sun.target.position.set(x, 0, z)
    const s = this.static
    s.clear()
    this.local.clear()
    this.local.position.set(x, 0, z)
    this.local.add(this.border)
    this.hands?.root.removeFromParent()
    this.targets = []
    game.board.forEach((piece, i) => {
      if (!piece || index === i || (duel && i === game.pending.from)) return
      const [px, pz] = loc(i)
      if (!this.staticCache[piece]) {
        const obj = sentry(piece, this.pal[side(piece)])
        this.staticCache[piece] = obj
        obj.children.forEach((m) => {
          m.castShadow = false
        })
      }
      const model = this.staticCache[piece].clone()
      model.position.set(px, 0, pz)
      model.rotation.y = side(piece) === 'w' ? pi : 0
      s.add(model)
      const spot = this.shade.clone()
      spot.position.set(px, 0.016, pz)
      s.add(spot)
      if (!duel && side(piece) === game.player)
        this.targets.push({ i, x: px, z: pz, friend: true, piece })
    })
    if (!duel)
      for (const i of options) {
        const [px, pz] = loc(i)
        const ring = this.ring.clone()
        ring.position.set(px, 0.026, pz)
        s.add(ring)
        this.targets.push({ i, x: px, z: pz, piece: game.board[i] })
      }
    const p = duel ? duel.me.p : game.board[index]
    this.hands = this.handCache[p] ??= hands(p.toLowerCase(), this.pal[side(p)])
    this.camera.add(this.hands.root)
    this.hands.root.rotation.y = pi
    this.vfx = []
    if (duel) {
      const q = duel.foe.p
      this.enemy = this.dynamicCache[q] ??= actor(q, this.pal[side(q)])
      this.foeShade = this.shade.clone()
      this.local.add(this.enemy.root, this.foeShade)
      for (let j = 0; j < 4; j++) {
        const bolt = this.bolt.clone(),
          magic = this.magic.clone(),
          line = this.warning.clone()
        this.local.add(bolt, line, magic)
        this.vfx.push({ bolt, line, magic })
      }
    }
    this.low = 0
    this.sparkTime = -1
  }
  draw(duel, view, time, settings, fall = 0) {
    const f = duel ? duel.me : view
    const cam = this.camera
    const bob = settings.motion && f.walking ? 0.026 * Math.sin(f.step * 2) : 0
    this.low += ((f.low ? 0.55 : 0) - this.low) * 0.29
    cam.position.set(
      this.base.x + f.x,
      1.618 - this.low + bob - (duel && !duel.won ? fall : 0),
      this.base.z + f.z,
    )
    cam.rotation.set(f.pitch, f.dir + pi, duel && !duel.won ? fall * 0.74 : 0, 'YXZ')
    if (duel && settings.motion && !duel.done) {
      // Weight the impact without shifting the player's actual aim.
      const impulse = T.MathUtils.clamp(1 - (time - this.sparkTime) / 0.17, 0, 1)
      cam.rotation.z += impulse * impulse * (f.flash ? -0.042 : 0.016)
      cam.position.y -= impulse * (f.flash ? 0.049 : 0.014)
    }
    this.hands.pose(f, time, cam.aspect)
    this.flare.intensity *= 0.74
    for (const spark of this.sparks) {
      const age = time - this.sparkTime
      spark.visible = !!duel && age >= 0 && age < 0.265
      if (spark.visible) {
        spark.position.copy(this.flare.position).addScaledVector(spark.userData.speed, age)
        spark.position.y -= 5 * age * age
        spark.scale.setScalar(1 - age * 3.76)
      }
    }
    if (duel) {
      const b = duel.foe
      this.enemy.root.position.set(b.x, 0, b.z)
      this.foeShade.position.set(b.x, 0.016, b.z)
      this.enemy.root.rotation.y = b.dir
      this.enemy.pose(b, time, duel.won ? fall : 0)
      this.vfx.forEach(({ bolt, line, magic }, i) => {
        const o = duel.bolts[i]
        line.visible = !!o && o.delay > 0
        magic.visible = !!o?.frost
        bolt.visible = !!o && !line.visible && !o.frost
        if (!o) return
        bolt.position.set(o.x, o.y, o.z)
        magic.position.copy(bolt.position)
        magic.rotation.y = o.dir
        line.position.set(0, 0.022, 0)
        bolt.rotation.y = line.rotation.y = o.dir
      })
    }
    this.fx(duel, time, this.realm, settings.motion)
    this.renderer.render(this.scene, cam)
    // Ignore paused or hidden tabs, sample sustained frame time, avoid resizing every frame.
    const dt = time - this.prevTime
    this.prevTime = time
    if (dt > 0 && dt < 0.3 && !this.soft) {
      this.elapsed += dt
      if (++this.samples >= 48) {
        const before = this.scale,
          ms = (this.elapsed * 1000) / this.samples
        if (ms > 26) this.scale = Math.max(0.58, this.scale - 0.14)
        else if (ms < 17.7) this.scale = Math.min(1, this.scale + 0.04)
        if (before !== this.scale) this.resize(settings)
        this.samples = 0
        this.elapsed = 0
      }
    }
  }
  flash(d) {
    const a = d.me,
      b = d.foe
    this.flare.position.set(this.base.x + (a.x + b.x) / 2, 1.33, this.base.z + (a.z + b.z) / 2)
    this.flare.intensity = 12
    this.sparkTime = performance.now() / 1000
    for (const spark of this.sparks) {
      const v = new T.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.27,
        Math.random() - 0.5,
      ).multiplyScalar(3.7)
      spark.userData.speed = v
      spark.rotation.set(Math.random() * pi, Math.random() * pi, 0)
    }
  }
  labels() {
    const v = new T.Vector3()
    return this.targets
      .map((t) => {
        v.set(t.x, t.piece ? 2.57 : 0.33, t.z).project(this.camera)
        return { ...t, left: (1 + v.x) * 50, top: (1 - v.y) * 50, depth: v.z }
      })
      .filter((t) => t.depth < 1 && t.depth > 0 && t.left > 2 && t.left < 98 && t.top > 10 && t.top < 88)
  }
}
